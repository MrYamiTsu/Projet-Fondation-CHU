import pool from './_db.js';
import {
  HttpError,
  setCors,
  sendError,
  sendSuccess,
  parseId,
  routeSegments,
  requireAdmin,
} from './_http.js';
import { SELECT_EMPLACEMENT } from './_emplacements.js';
import { geocoderAdresse } from './_geocodage.js';
import { CHAMPS_ADRESSE, validerAdresse, validerCoordonnees } from './_adresseHopital.js';

// Longueurs à garder synchronisées avec la table hopital et le contrôleur Express.
const LONGUEUR_MAX_ACRONYME = 50;
const LONGUEUR_MAX_NOM = 255;
const UNIQUE_VIOLATION = '23505';
// Nom à garder synchronisé avec creation_bd.sql et la migration 002.
const INDEX_ACRONYME_UNIQUE = 'hopital_acronyme_unique_lower';

function donneesHopital(body) {
  const { acronyme, nom } = body ?? {};

  if (typeof acronyme !== 'string' || acronyme.trim() === '' || typeof nom !== 'string' || nom.trim() === '') {
    throw new HttpError(400, "Le nom et l'acronyme sont obligatoires");
  }
  if (acronyme.trim().length > LONGUEUR_MAX_ACRONYME) {
    throw new HttpError(400, `L'acronyme ne doit pas dépasser ${LONGUEUR_MAX_ACRONYME} caractères`);
  }
  if (nom.trim().length > LONGUEUR_MAX_NOM) {
    throw new HttpError(400, `Le nom ne doit pas dépasser ${LONGUEUR_MAX_NOM} caractères`);
  }

  return [acronyme.trim(), nom.trim()];
}

function adresseActuelle(hopital) {
  return Object.fromEntries(CHAMPS_ADRESSE.map((champ) => [champ, hopital[champ] ?? null]));
}

function champsRecus(body) {
  return Object.fromEntries(
    CHAMPS_ADRESSE.filter((champ) => body[champ] !== undefined).map((champ) => [champ, body[champ]]),
  );
}

function memeAdresse(adresse, autre) {
  return CHAMPS_ADRESSE.every((champ) => adresse[champ] === autre[champ]);
}

async function localiser(adresse, coordonnees) {
  const { latitude, longitude } = coordonnees ?? (await geocoderAdresse(adresse));
  return [...CHAMPS_ADRESSE.map((champ) => adresse[champ]), latitude, longitude];
}

async function localisationModifiee(hopital, body) {
  const actuelle = adresseActuelle(hopital);
  const recue = champsRecus(body);
  const adresse = Object.keys(recue).length === 0 ? actuelle : validerAdresse({ ...actuelle, ...recue });
  const coordonnees = validerCoordonnees(body);
  const dejaPlace = hopital.latitude != null && hopital.longitude != null;

  if (!coordonnees && memeAdresse(adresse, actuelle) && (dejaPlace || !adresse.adresse)) {
    return localiser(adresse, { latitude: hopital.latitude, longitude: hopital.longitude });
  }
  return localiser(adresse, coordonnees);
}

function toDuplicateError(err, acronyme) {
  if (err.code === UNIQUE_VIOLATION && err.constraint === INDEX_ACRONYME_UNIQUE) {
    return new HttpError(409, `Un hôpital avec l'acronyme « ${acronyme} » existe déjà`);
  }
  return err;
}

async function ecrireHopital(acronyme, sql, params) {
  try {
    return await pool.query(sql, params);
  } catch (err) {
    throw toDuplicateError(err, acronyme);
  }
}

async function hopitalParId(id) {
  const { rows } = await pool.query('SELECT * FROM hopital WHERE id = $1', [id]);
  return rows[0] ?? null;
}

async function lister(req, res) {
  const { rows } = await pool.query('SELECT * FROM hopital ORDER BY id');
  return sendSuccess(req, res, 200, 'Hôpitaux récupérés avec succès', { hopitaux: rows, count: rows.length });
}

async function afficher(req, res, idBrut) {
  const hopital = await hopitalParId(parseId(idBrut, 'Veuillez fournir un id valide'));
  if (!hopital) {
    throw new HttpError(404, 'Aucun hôpital trouvé avec cet id');
  }
  return sendSuccess(req, res, 200, 'Hôpital récupéré avec succès', { hopital });
}

async function listerEmplacements(req, res, idBrut) {
  const id = parseId(idBrut, "Identifiant d'hôpital invalide");
  const hopital = await hopitalParId(id);
  if (!hopital) {
    throw new HttpError(404, 'Hôpital introuvable');
  }

  const { rows } = await pool.query(
    `${SELECT_EMPLACEMENT} WHERE emplacement.composante_id = $1 ORDER BY emplacement.id`,
    [id],
  );
  return sendSuccess(req, res, 200, 'Emplacements récupérés avec succès', {
    hopital,
    emplacements: rows,
    count: rows.length,
  });
}

async function localiserAdresse(req, res) {
  requireAdmin(req);
  const localisation = await geocoderAdresse(validerAdresse(req.body));
  return sendSuccess(req, res, 200, 'Adresse localisée avec succès', { localisation });
}

async function creer(req, res) {
  requireAdmin(req);
  const [acronyme, nom] = donneesHopital(req.body);
  const localisation = await localiser(validerAdresse(req.body), validerCoordonnees(req.body));
  const { rows } = await ecrireHopital(
    acronyme,
    `INSERT INTO hopital (acronyme, nom, adresse, ville, province, code_postal, latitude, longitude)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [acronyme, nom, ...localisation],
  );
  return sendSuccess(req, res, 201, 'Hôpital créé avec succès', { hopital: rows[0] });
}

async function modifier(req, res, idBrut) {
  requireAdmin(req);
  const id = parseId(idBrut, "Identifiant d'hôpital invalide");
  const [acronyme, nom] = donneesHopital(req.body);
  const hopitalActuel = await hopitalParId(id);
  if (!hopitalActuel) {
    throw new HttpError(404, 'Hôpital introuvable');
  }

  const localisation = await localisationModifiee(hopitalActuel, req.body);
  const { rows } = await ecrireHopital(
    acronyme,
    `UPDATE hopital SET acronyme = $1, nom = $2, adresse = $3, ville = $4, province = $5, code_postal = $6,
     latitude = $7, longitude = $8 WHERE id = $9 RETURNING *`,
    [acronyme, nom, ...localisation, id],
  );
  if (!rows[0]) {
    throw new HttpError(404, 'Hôpital introuvable');
  }
  return sendSuccess(req, res, 200, 'Hôpital modifié avec succès', { hopital: rows[0] });
}

export default async function handler(req, res) {
  setCors(res, 'GET, POST, PUT');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (!['GET', 'POST', 'PUT'].includes(req.method)) {
    return res.status(405).json({ erreur: 'Méthode non autorisée' });
  }

  try {
    const segments = routeSegments(req);
    const [id, sousRessource, ...reste] = segments;

    if (req.method === 'POST') {
      if (segments.length === 0) return await creer(req, res);
      if (segments.length === 1 && id === 'geocodage') return await localiserAdresse(req, res);
      throw new HttpError(404, 'Route introuvable');
    }
    if (req.method === 'PUT') {
      if (segments.length !== 1) throw new HttpError(404, 'Route introuvable');
      return await modifier(req, res, id);
    }
    if (id === undefined) {
      return await lister(req, res);
    }
    if (sousRessource === undefined) {
      return await afficher(req, res, id);
    }
    if (sousRessource === 'emplacements' && reste.length === 0) {
      return await listerEmplacements(req, res, id);
    }
    throw new HttpError(404, 'Route introuvable');
  } catch (err) {
    return sendError(res, err);
  }
}
