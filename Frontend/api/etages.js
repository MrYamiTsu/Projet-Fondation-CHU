import pool from './_db.js';
import {
  HttpError,
  setCors,
  sendError,
  parseId,
  routeSegments,
  requireAdmin,
  inclureInactifs,
} from './_http.js';
import { uploadImage, deleteImage, lireImage } from './_cloudinary.js';

const MESSAGE_ID = 'Veuillez fournir un id entier positif valide';
const MESSAGE_HOPITAL_ID = "Veuillez fournir un id d'hôpital entier positif valide";
// Limite du type integer de PostgreSQL : au-delà, la requête échoue en 500.
const ID_HOPITAL_MAX = 2147483647;

const SELECT_ETAGES = `
  SELECT etage.*, hopital.acronyme, hopital.nom AS hopital_nom,
         hopital.adresse, hopital.ville, hopital.province, hopital.code_postal
    FROM etage
    JOIN hopital ON etage.hopital_id = hopital.id
`;

const REQUETE_PINS = `
  SELECT p.id, p.hopital_id, p.etage_id, p.emplacement_id, p.x, p.y,
         e.no_local_pavillon, e.lieu_specifique, e.description, e.valeur_toponymique,
         e.statut, e.type_lieu, e.categorie, e.superficie
    FROM pin_emplacement p
    JOIN emplacement e ON p.emplacement_id = e.id AND e.actif
   WHERE p.etage_id = ANY($1::int[])
   ORDER BY p.id ASC
`;

async function ajouterPins(etages) {
  if (etages.length === 0) return etages;

  const { rows } = await pool.query(REQUETE_PINS, [etages.map((e) => e.id)]);
  const pinsParEtage = {};
  for (const pin of rows) {
    (pinsParEtage[pin.etage_id] ||= []).push(pin);
  }
  for (const etage of etages) {
    etage.pins = pinsParEtage[etage.id] || [];
  }
  return etages;
}

async function etageParId(id) {
  const { rows } = await pool.query('SELECT * FROM etage WHERE id = $1', [id]);
  if (!rows[0]) {
    throw new HttpError(404, 'Étage non trouvé');
  }
  return rows[0];
}

async function envoyerImage(req, res, idBrut) {
  requireAdmin(req);
  const id = parseId(idBrut, MESSAGE_ID);
  const fichier = await lireImage(req);

  const etage = await etageParId(id);
  const upload = await uploadImage(fichier, 'etages');

  let maj;
  try {
    const { rows } = await pool.query(
      'UPDATE etage SET image_url = $1, image_public_id = $2 WHERE id = $3 RETURNING *',
      [upload.secure_url, upload.public_id, id],
    );
    maj = rows[0];
  } catch (err) {
    await deleteImage(upload.public_id).catch(() => {});
    throw err;
  }

  if (etage.image_public_id) {
    await deleteImage(etage.image_public_id).catch((err) =>
      console.error("Suppression de l'ancienne image impossible :", err),
    );
  }

  return res.status(200).json(maj);
}

async function supprimerImage(req, res, idBrut) {
  requireAdmin(req);
  const id = parseId(idBrut, MESSAGE_ID);
  const etage = await etageParId(id);

  if (!etage.image_public_id) {
    throw new HttpError(404, "Cet étage n'a pas d'image");
  }

  const { rows } = await pool.query(
    'UPDATE etage SET image_url = NULL, image_public_id = NULL WHERE id = $1 RETURNING *',
    [id],
  );
  await pool.query('DELETE FROM pin_emplacement WHERE etage_id = $1', [id]);

  await deleteImage(etage.image_public_id).catch((err) =>
    console.error("Suppression de l'image Cloudinary impossible :", err),
  );

  return res.status(200).json(rows[0]);
}

async function creerEtage(req, res) {
  requireAdmin(req);
  const { hopital_id, niveau, nom } = req.body ?? {};
  const hopitalId = Number(hopital_id);
  const niveauNum = Number(niveau);

  if (!Number.isInteger(hopitalId) || hopitalId <= 0 || hopitalId > ID_HOPITAL_MAX) {
    throw new HttpError(400, MESSAGE_HOPITAL_ID);
  }
  if (typeof nom !== 'string' || nom.trim() === '') {
    throw new HttpError(400, "Veuillez fournir un nom d'étage valide");
  }
  if (niveau === '' || niveau === null || niveau === undefined || !Number.isInteger(niveauNum)) {
    throw new HttpError(400, "Veuillez fournir un niveau d'étage entier valide");
  }

  try {
    const { rows } = await pool.query(
      'INSERT INTO etage (hopital_id, niveau, nom) VALUES ($1, $2, $3) RETURNING *',
      [hopitalId, niveauNum, nom.trim()],
    );
    return res.status(201).json({ ...rows[0], pins: [] });
  } catch (err) {
    if (err?.code === '23505') {
      throw new HttpError(409, 'Cet hôpital possède déjà un étage pour ce niveau');
    }
    throw err;
  }
}

async function changerActif(req, res, idBrut) {
  requireAdmin(req);
  const id = parseId(idBrut, MESSAGE_ID);
  const actif = req.body?.actif;
  if (typeof actif !== 'boolean') {
    throw new HttpError(400, 'Le champ actif doit être vrai ou faux');
  }

  const { rows } = await pool.query('UPDATE etage SET actif = $1 WHERE id = $2 RETURNING *', [actif, id]);
  if (!rows[0]) {
    throw new HttpError(404, 'Étage non trouvé');
  }
  return res.status(200).json(rows[0]);
}

export default async function handler(req, res) {
  setCors(res, 'GET, POST, PUT, PATCH, DELETE');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const [id, sousRoute, ...reste] = routeSegments(req);

    if (sousRoute === 'actif' && reste.length === 0 && req.method === 'PATCH') {
      return await changerActif(req, res, id);
    }

    if (sousRoute !== undefined) {
      if (sousRoute !== 'image' || reste.length > 0) {
        throw new HttpError(404, 'Route introuvable');
      }
      if (req.method === 'PUT') return await envoyerImage(req, res, id);
      if (req.method === 'DELETE') return await supprimerImage(req, res, id);
      throw new HttpError(405, 'Méthode non autorisée');
    }

    if (req.method === 'POST' && id === undefined) {
      return await creerEtage(req, res);
    }

    if (req.method !== 'GET') {
      throw new HttpError(405, 'Méthode non autorisée');
    }

    if (id !== undefined) {
      const { rows } = await pool.query(
        `SELECT etage.*, hopital.acronyme, hopital.nom AS hopital_nom
           FROM etage
           JOIN hopital ON etage.hopital_id = hopital.id
          WHERE etage.id = $1`,
        [parseId(id, 'Veuillez fournir un id entier positif valide')],
      );
      if (!rows[0]) {
        throw new HttpError(404, 'Étage non trouvé');
      }
      const [etage] = await ajouterPins(rows);
      return res.status(200).json(etage);
    }

    const hopitalId = req.query?.hopital_id;
    if (hopitalId !== undefined) {
      const idHopital = parseId(hopitalId, MESSAGE_HOPITAL_ID);
      if (idHopital > ID_HOPITAL_MAX) {
        throw new HttpError(400, MESSAGE_HOPITAL_ID);
      }
      const { rows } = await pool.query(
        `${SELECT_ETAGES} WHERE etage.hopital_id = $1 AND ($2 OR (etage.actif AND hopital.actif)) ORDER BY etage.niveau ASC`,
        [idHopital, inclureInactifs(req)],
      );
      return res.status(200).json(await ajouterPins(rows));
    }

    const nom = req.query?.nom;
    if (typeof nom !== 'string' || nom.trim() === '') {
      throw new HttpError(400, "Veuillez fournir un nom d'hôpital valide");
    }

    const { rows } = await pool.query(
      `${SELECT_ETAGES} WHERE (hopital.nom ILIKE $1 OR hopital.acronyme ILIKE $1) AND etage.actif AND hopital.actif ORDER BY etage.niveau ASC`,
      [`%${nom.trim()}%`],
    );
    return res.status(200).json(await ajouterPins(rows));
  } catch (err) {
    return sendError(res, err);
  }
}
