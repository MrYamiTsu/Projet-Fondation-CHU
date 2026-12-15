import pool from './_db.js';
import {
  HttpError,
  setCors,
  sendError,
  sendSuccess,
  parseId,
  routeSegments,
  requireAdmin,
  inclureInactifs,
} from './_http.js';
import { SELECT_EMPLACEMENT } from './_emplacements.js';
import { CHAMPS_ADRESSE, validerAdresse, validerCoordonnees } from './_adresseHopital.js';
import { validerApparence, garderApparenceAbsente } from './_apparenceHopital.js';
import { uploadImage, deleteImage, lireImage } from './_cloudinary.js';

// Longueurs à garder synchronisées avec la table hopital et le contrôleur Express.
const LONGUEUR_MAX_ACRONYME = 50;
const LONGUEUR_MAX_NOM = 255;
const UNIQUE_VIOLATION = '23505';
// Nom à garder synchronisé avec 01_creation_bd.sql et la migration 002.
const INDEX_ACRONYME_UNIQUE = 'hopital_acronyme_unique_lower';
const MESSAGE_ID = "Identifiant d'hôpital invalide";
const DOSSIER_IMAGES = 'hopitaux';
const METHODES = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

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

function adresseModifiee(hopital, body) {
  const actuelle = adresseActuelle(hopital);
  const recue = champsRecus(body);
  return Object.keys(recue).length === 0 ? actuelle : validerAdresse({ ...actuelle, ...recue });
}

function positionHopital(adresse, { latitude, longitude }) {
  return [...CHAMPS_ADRESSE.map((champ) => adresse[champ]), latitude, longitude];
}

function valeursApparence({ icone, nom_court: nomCourt, specialite, quartier }) {
  return [icone, nomCourt, specialite, quartier];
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

async function hopitalExistant(id) {
  const hopital = await hopitalParId(id);
  if (!hopital) {
    throw new HttpError(404, 'Hôpital introuvable');
  }
  return hopital;
}

async function majImage(id, imageUrl, imagePublicId) {
  const { rows } = await pool.query(
    'UPDATE hopital SET image_url = $1, image_public_id = $2 WHERE id = $3 RETURNING *',
    [imageUrl, imagePublicId, id],
  );
  return rows[0];
}

function supprimerImageCloudinary(publicId, contexte) {
  return deleteImage(publicId).catch((err) => console.error(`${contexte} :`, err));
}

async function lister(req, res) {
  const { rows } = await pool.query('SELECT * FROM hopital WHERE $1 OR actif ORDER BY id', [inclureInactifs(req)]);
  return sendSuccess(req, res, 200, 'Hôpitaux récupérés avec succès', { hopitaux: rows, count: rows.length });
}

async function afficher(req, res, idBrut) {
  const id = parseId(idBrut, 'Veuillez fournir un id valide');
  const tous = inclureInactifs(req);
  const hopital = await hopitalParId(id);
  if (!hopital || (hopital.actif === false && !tous)) {
    throw new HttpError(404, 'Aucun hôpital trouvé avec cet id');
  }
  return sendSuccess(req, res, 200, 'Hôpital récupéré avec succès', { hopital });
}

async function listerEmplacements(req, res, idBrut) {
  const id = parseId(idBrut, MESSAGE_ID);
  const tous = inclureInactifs(req);
  const hopital = await hopitalParId(id);
  if (!hopital || (hopital.actif === false && !tous)) {
    throw new HttpError(404, 'Hôpital introuvable');
  }

  const { rows } = await pool.query(
    `${SELECT_EMPLACEMENT} WHERE emplacement.composante_id = $1 AND ($2 OR emplacement.actif) ORDER BY emplacement.id`,
    [id, tous],
  );
  return sendSuccess(req, res, 200, 'Emplacements récupérés avec succès', {
    hopital,
    emplacements: rows,
    count: rows.length,
  });
}

async function creer(req, res) {
  requireAdmin(req);
  const [acronyme, nom] = donneesHopital(req.body);
  const position = positionHopital(validerAdresse(req.body), validerCoordonnees(req.body));
  const apparence = valeursApparence(validerApparence(req.body));
  const { rows } = await ecrireHopital(
    acronyme,
    `INSERT INTO hopital (acronyme, nom, adresse, ville, province, code_postal, latitude, longitude,
     icone, nom_court, specialite, quartier)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
    [acronyme, nom, ...position, ...apparence],
  );
  return sendSuccess(req, res, 201, 'Hôpital créé avec succès', { hopital: rows[0] });
}

async function modifier(req, res, idBrut) {
  requireAdmin(req);
  const id = parseId(idBrut, MESSAGE_ID);
  const [acronyme, nom] = donneesHopital(req.body);
  const coordonnees = validerCoordonnees(req.body);
  const apparence = validerApparence(req.body);
  const hopitalActuel = await hopitalParId(id);
  if (!hopitalActuel) {
    throw new HttpError(404, 'Hôpital introuvable');
  }

  const position = positionHopital(adresseModifiee(hopitalActuel, req.body), coordonnees);
  const apparenceFinale = valeursApparence(garderApparenceAbsente(apparence, req.body, hopitalActuel));
  const { rows } = await ecrireHopital(
    acronyme,
    `UPDATE hopital SET acronyme = $1, nom = $2, adresse = $3, ville = $4, province = $5, code_postal = $6,
     latitude = $7, longitude = $8, icone = $9, nom_court = $10, specialite = $11, quartier = $12
     WHERE id = $13 RETURNING *`,
    [acronyme, nom, ...position, ...apparenceFinale, id],
  );
  if (!rows[0]) {
    throw new HttpError(404, 'Hôpital introuvable');
  }
  return sendSuccess(req, res, 200, 'Hôpital modifié avec succès', { hopital: rows[0] });
}

async function changerActif(req, res, idBrut) {
  requireAdmin(req);
  const id = parseId(idBrut, MESSAGE_ID);
  const actif = req.body?.actif;
  if (typeof actif !== 'boolean') {
    throw new HttpError(400, 'Le champ actif doit être vrai ou faux');
  }

  const { rows } = await pool.query(
    `WITH hopital_modifie AS (UPDATE hopital SET actif = $1 WHERE id = $2 RETURNING *),
          emplacements AS (UPDATE emplacement SET actif = $1 WHERE composante_id = (SELECT id FROM hopital_modifie))
     SELECT * FROM hopital_modifie`,
    [actif, id],
  );
  if (!rows[0]) {
    throw new HttpError(404, 'Hôpital introuvable');
  }
  const message = actif ? 'Hôpital réactivé avec succès' : 'Hôpital désactivé avec succès';
  return sendSuccess(req, res, 200, message, { hopital: rows[0] });
}

async function envoyerImage(req, res, idBrut) {
  requireAdmin(req);
  const id = parseId(idBrut, MESSAGE_ID);
  const fichier = await lireImage(req);
  const hopitalActuel = await hopitalExistant(id);
  const upload = await uploadImage(fichier, DOSSIER_IMAGES);

  let hopital;
  try {
    hopital = await majImage(id, upload.secure_url, upload.public_id);
  } catch (err) {
    await supprimerImageCloudinary(upload.public_id, "Suppression de l'image orpheline impossible");
    throw err;
  }

  if (hopitalActuel.image_public_id) {
    await supprimerImageCloudinary(hopitalActuel.image_public_id, "Suppression de l'ancienne image impossible");
  }
  return sendSuccess(req, res, 200, "Image de l'hôpital enregistrée avec succès", { hopital });
}

async function retirerImage(req, res, idBrut) {
  requireAdmin(req);
  const id = parseId(idBrut, MESSAGE_ID);
  const hopitalActuel = await hopitalExistant(id);

  if (!hopitalActuel.image_public_id) {
    throw new HttpError(404, "Cet hôpital n'a pas d'image");
  }

  const hopital = await majImage(id, null, null);
  await supprimerImageCloudinary(hopitalActuel.image_public_id, "Suppression de l'image Cloudinary impossible");
  return sendSuccess(req, res, 200, "Image de l'hôpital supprimée avec succès", { hopital });
}

export default async function handler(req, res) {
  setCors(res, METHODES.join(', '));

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (!METHODES.includes(req.method)) {
    return res.status(405).json({ erreur: 'Méthode non autorisée' });
  }

  try {
    const segments = routeSegments(req);
    const [id, sousRessource, ...reste] = segments;

    // Aiguillée avant tout accès à req.body : readMultipartFile doit lire le flux lui-même.
    if (sousRessource === 'image' && reste.length === 0) {
      if (req.method === 'PUT') return await envoyerImage(req, res, id);
      if (req.method === 'DELETE') return await retirerImage(req, res, id);
    }
    if (req.method === 'DELETE') {
      throw new HttpError(405, 'Méthode non autorisée');
    }
    if (req.method === 'PATCH') {
      if (sousRessource === 'actif' && reste.length === 0) return await changerActif(req, res, id);
      throw new HttpError(404, 'Route introuvable');
    }
    if (req.method === 'POST') {
      if (segments.length === 0) return await creer(req, res);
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
