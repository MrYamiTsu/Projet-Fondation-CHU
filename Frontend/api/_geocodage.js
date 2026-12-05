import { HttpError } from './_http.js';
import { PROVINCES } from './_adresseHopital.js';

// Garder synchronisé avec Backend/src/utils/geocodage.mjs.
const URL_ADRESSES_QUEBEC =
  'https://servicescarto.mrnf.gouv.qc.ca/pes/rest/services/Territoire/Adresse_Geocodage/GeocodeServer/findAddressCandidates';
const URL_GEOLOCATOR = 'https://geolocator.api.geo.ca/';
// Deux appels au plus par recherche : le total reste sous la limite d'exécution des fonctions Vercel.
const DELAI_MAX_MS = 4000;
// Seuil fixé d'après les adresses civiques réelles des hôpitaux (scores de 83,25 à 85,03).
const SCORE_MIN_ADRESSES_QUEBEC = 80;
const LOCALISATEUR_ADRESSE_CIVIQUE = 'RQA_Adresse';

const SOURCES = { ADRESSES_QUEBEC: 'adresses-quebec', OPENSTREETMAP: 'openstreetmap', RNCAN: 'rncan' };

const MESSAGE_INTROUVABLE = "Adresse introuvable au Canada. Vérifiez le numéro, la rue et la ville, ou saisissez la latitude et la longitude.";
const MESSAGE_INDISPONIBLE = 'Le service de localisation ne répond pas. Réessayez dans quelques instants.';
const MESSAGE_REPONSE_INVALIDE = 'Le service de localisation a renvoyé une réponse inutilisable. Réessayez plus tard.';

function createError(message, status) {
  const erreur = new HttpError(status, message);
  erreur.expose = true;
  return erreur;
}

async function lireJson(url) {
  let reponse;
  try {
    reponse = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(DELAI_MAX_MS) });
  } catch {
    throw createError(MESSAGE_INDISPONIBLE, 503);
  }

  if (!reponse.ok) {
    console.error(`Géocodage HTTP ${reponse.status} : ${new URL(url).hostname}`);
    throw createError(MESSAGE_INDISPONIBLE, 502);
  }
  return reponse.json().catch(() => null);
}

function position(latitude, longitude, details) {
  if (!(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) {
    throw createError(MESSAGE_REPONSE_INVALIDE, 502);
  }
  return { latitude, longitude, ...details };
}

function codePostalCompact(code) {
  const compact = String(code ?? '').toUpperCase();
  return /^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(compact) ? `${compact.slice(0, 3)} ${compact.slice(3)}` : null;
}

async function chercherAdressesQuebec({ adresse, ville }) {
  const parametres = new URLSearchParams({
    SingleLine: [adresse, ville].filter(Boolean).join(', '),
    outFields: 'Loc_name,ZIP',
    maxLocations: '5',
    outSR: '4326',
    f: 'json',
  });
  const resultat = await lireJson(`${URL_ADRESSES_QUEBEC}?${parametres}`);
  if (!Array.isArray(resultat?.candidates)) {
    throw createError(MESSAGE_REPONSE_INVALIDE, 502);
  }

  const candidat = resultat.candidates.find(
    (c) => c.attributes?.Loc_name === LOCALISATEUR_ADRESSE_CIVIQUE && c.score >= SCORE_MIN_ADRESSES_QUEBEC,
  );
  if (!candidat) return null;

  return position(Number(candidat.location?.y), Number(candidat.location?.x), {
    adresseTrouvee: String(candidat.address ?? ''),
    codePostal: codePostalCompact(candidat.attributes.ZIP),
    source: SOURCES.ADRESSES_QUEBEC,
  });
}

function mentionneNumero(nom, numeroCivique) {
  return String(nom ?? '').split(/[\s,]+/).includes(numeroCivique);
}

async function chercherGeolocator({ adresse, ville, province }) {
  const numeroCivique = /^\s*(\d+)/.exec(adresse ?? '')?.[1];
  if (!numeroCivique) return null;

  const parametres = new URLSearchParams({
    q: [adresse, ville, province].filter(Boolean).join(', '),
    lang: 'fr',
    keys: 'nominatim,locate',
  });
  const resultats = await lireJson(`${URL_GEOLOCATOR}?${parametres}`);
  if (!Array.isArray(resultats)) {
    throw createError(MESSAGE_REPONSE_INVALIDE, 502);
  }

  const nomProvince = PROVINCES.get(province);
  const resultat = resultats.find(
    (r) => mentionneNumero(r.name, numeroCivique) && (!nomProvince || r.province === nomProvince),
  );
  if (!resultat) return null;

  return position(Number(resultat.lat), Number(resultat.lng), {
    adresseTrouvee: String(resultat.name ?? ''),
    codePostal: null,
    source: resultat.key === 'nominatim' ? SOURCES.OPENSTREETMAP : SOURCES.RNCAN,
  });
}

async function essayer(recherche) {
  try {
    return { position: await recherche() };
  } catch (erreur) {
    return { erreur };
  }
}

export async function geocoderAdresse(adresse) {
  const quebec = adresse.province === 'QC' ? await essayer(() => chercherAdressesQuebec(adresse)) : {};
  if (quebec.position) return quebec.position;

  const canada = await essayer(() => chercherGeolocator(adresse));
  if (canada.position) return canada.position;

  throw canada.erreur ?? quebec.erreur ?? createError(MESSAGE_INTROUVABLE, 400);
}
