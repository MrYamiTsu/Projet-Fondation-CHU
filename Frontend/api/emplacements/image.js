import pool from '../_db.js';
import { HttpError, setCors, sendSuccess, sendError, parseId, requireAdmin } from '../_http.js';
import { uploadImage, deleteImage, lireImage } from '../_cloudinary.js';
import { emplacementParId } from '../_emplacements.js';

const MESSAGE_INTROUVABLE = 'Emplacement introuvable';

async function emplacementExistant(id) {
  const emplacement = await emplacementParId(id);
  if (!emplacement) {
    throw new HttpError(404, MESSAGE_INTROUVABLE);
  }
  return emplacement;
}

async function enregistrerImage(id, upload) {
  try {
    const { rows } = await pool.query(
      'UPDATE emplacement SET image_url = $1, image_public_id = $2 WHERE id = $3 RETURNING id',
      [upload.secure_url, upload.public_id, id],
    );
    if (!rows[0]) throw new HttpError(404, MESSAGE_INTROUVABLE);
  } catch (err) {
    await deleteImage(upload.public_id).catch(() => {});
    throw err;
  }
}

async function supprimerDeCloudinary(publicId, message) {
  await deleteImage(publicId).catch((err) => console.error(`${message} :`, err));
}

async function envoyerImage(req, res, id) {
  const fichier = await lireImage(req);
  const emplacement = await emplacementExistant(id);
  const upload = await uploadImage(fichier, 'emplacements');

  await enregistrerImage(id, upload);
  if (emplacement.image_public_id) {
    await supprimerDeCloudinary(emplacement.image_public_id, "Suppression de l'ancienne image impossible");
  }

  return sendSuccess(req, res, 200, "Image de l'emplacement enregistrée avec succès", {
    emplacement: await emplacementParId(id),
  });
}

async function supprimerImage(req, res, id) {
  const emplacement = await emplacementExistant(id);
  if (!emplacement.image_public_id) {
    throw new HttpError(404, "Cet emplacement n'a pas d'image");
  }

  await pool.query('UPDATE emplacement SET image_url = NULL, image_public_id = NULL WHERE id = $1', [id]);
  await supprimerDeCloudinary(emplacement.image_public_id, "Suppression de l'image Cloudinary impossible");

  return sendSuccess(req, res, 200, "Image de l'emplacement supprimée avec succès", {
    emplacement: await emplacementParId(id),
  });
}

export default async function handler(req, res) {
  setCors(res, 'PUT, DELETE');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    requireAdmin(req);
    const id = parseId(req.query?.id, "Identifiant d'emplacement invalide");

    if (req.method === 'PUT') return await envoyerImage(req, res, id);
    if (req.method === 'DELETE') return await supprimerImage(req, res, id);
    throw new HttpError(405, 'Méthode non autorisée');
  } catch (err) {
    return sendError(res, err);
  }
}
