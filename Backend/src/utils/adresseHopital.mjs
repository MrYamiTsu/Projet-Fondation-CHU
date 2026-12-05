// Codes de Postes Canada, à garder synchronisés avec Frontend/src/utils/adresseHopital.js, Frontend/api/_adresseHopital.js et la migration 003.
export const PROVINCES = new Map([
  ['AB', 'Alberta'],
  ['BC', 'Colombie-Britannique'],
  ['MB', 'Manitoba'],
  ['NB', 'Nouveau-Brunswick'],
  ['NL', 'Terre-Neuve-et-Labrador'],
  ['NS', 'Nouvelle-Écosse'],
  ['NT', 'Territoires du Nord-Ouest'],
  ['NU', 'Nunavut'],
  ['ON', 'Ontario'],
  ['PE', 'Île-du-Prince-Édouard'],
  ['QC', 'Québec'],
  ['SK', 'Saskatchewan'],
  ['YT', 'Yukon'],
]);

export const CHAMPS_ADRESSE = ['adresse', 'ville', 'province', 'code_postal'];

const LONGUEUR_MAX_ADRESSE = 255;
const LONGUEUR_MAX_VILLE = 100;
const FORMAT_CODE_POSTAL = /^[A-Z]\d[A-Z] \d[A-Z]\d$/;
const FORMAT_NOMBRE = /^[-+]?\d+(\.\d+)?$/;

function createError(message) {
  const erreur = new Error(message);
  erreur.status = 400;
  return erreur;
}

function texteObligatoire(valeur, libelle, longueurMax) {
  if (typeof valeur !== 'string' || valeur.trim() === '') {
    throw createError(`${libelle} est obligatoire`);
  }
  if (valeur.trim().length > longueurMax) {
    throw createError(`${libelle} ne doit pas dépasser ${longueurMax} caractères`);
  }
  return valeur.trim();
}

function validerProvince(province) {
  const code = typeof province === 'string' ? province.trim().toUpperCase() : '';

  if (!PROVINCES.has(code)) {
    throw createError('Choisissez une province ou un territoire du Canada');
  }
  return code;
}

function normaliserCodePostal(codePostal) {
  if (codePostal == null || (typeof codePostal === 'string' && codePostal.trim() === '')) {
    return null;
  }

  const compact = typeof codePostal === 'string' ? codePostal.replace(/\s+/g, '').toUpperCase() : '';
  const normalise = compact.length === 6 ? `${compact.slice(0, 3)} ${compact.slice(3)}` : compact;

  if (!FORMAT_CODE_POSTAL.test(normalise)) {
    throw createError('Le code postal doit avoir le format A1A 1A1');
  }
  return normalise;
}

export function validerAdresse(donnees) {
  const { adresse, ville, province, code_postal: codePostal } = donnees ?? {};

  return {
    adresse: texteObligatoire(adresse, "L'adresse", LONGUEUR_MAX_ADRESSE),
    ville: texteObligatoire(ville, 'La ville', LONGUEUR_MAX_VILLE),
    province: validerProvince(province),
    code_postal: normaliserCodePostal(codePostal),
  };
}

function enNombre(valeur) {
  if (typeof valeur === 'number') {
    return valeur;
  }

  const texte = String(valeur).trim().replace(',', '.');
  return FORMAT_NOMBRE.test(texte) ? Number(texte) : NaN;
}

function lireCoordonnee(valeur, limite, message) {
  if (valeur == null || (typeof valeur === 'string' && valeur.trim() === '')) {
    return null;
  }

  const nombre = enNombre(valeur);

  if (!(Math.abs(nombre) <= limite)) {
    throw createError(message);
  }
  return nombre;
}

export function validerCoordonnees(donnees) {
  const latitude = lireCoordonnee(donnees?.latitude, 90, 'La latitude doit être un nombre entre -90 et 90');
  const longitude = lireCoordonnee(donnees?.longitude, 180, 'La longitude doit être un nombre entre -180 et 180');

  if ((latitude === null) !== (longitude === null)) {
    throw createError('Indiquez la latitude et la longitude, ou laissez les deux vides');
  }
  return latitude === null ? null : { latitude, longitude };
}
