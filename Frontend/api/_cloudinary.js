import { createHash } from 'node:crypto';
import { HttpError, readMultipartFile } from './_http.js';

const TYPES_IMAGE = ['image/jpeg', 'image/png', 'image/webp'];
// Vercel refuse les requêtes de plus de 4,5 Mo : on reste en dessous.
const TAILLE_MAX_IMAGE = 4 * 1024 * 1024;

export async function lireImage(req) {
  const fichier = await readMultipartFile(req, 'image', TAILLE_MAX_IMAGE);

  if (!TYPES_IMAGE.includes(fichier.type)) {
    throw new HttpError(400, "L'image doit être au format JPEG, PNG ou WebP");
  }
  if (fichier.size > TAILLE_MAX_IMAGE) {
    throw new HttpError(400, "L'image ne doit pas dépasser 4 Mo");
  }
  return fichier;
}

function config() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    console.error('Variables CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET manquantes');
    throw new HttpError(500, 'Stockage des images non configuré');
  }
  return { cloudName, apiKey, apiSecret };
}

export function signer(params, apiSecret) {
  const chaine = Object.keys(params)
    .sort()
    .map((cle) => `${cle}=${params[cle]}`)
    .join('&');
  return createHash('sha1').update(chaine + apiSecret).digest('hex');
}

async function appeler(action, params, fichier) {
  const { cloudName, apiKey, apiSecret } = config();
  const signes = { ...params, timestamp: Math.floor(Date.now() / 1000) };

  const form = new FormData();
  for (const [cle, valeur] of Object.entries(signes)) {
    form.append(cle, String(valeur));
  }
  form.append('api_key', apiKey);
  form.append('signature', signer(signes, apiSecret));
  if (fichier) {
    form.append('file', new Blob([fichier.buffer], { type: fichier.type }), fichier.name || 'image');
  }

  const reponse = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/${action}`, {
    method: 'POST',
    body: form,
  });
  const resultat = await reponse.json().catch(() => ({}));

  if (!reponse.ok || resultat.error) {
    const erreur = new Error(resultat.error?.message || `Cloudinary HTTP ${reponse.status}`);
    erreur.status = 502;
    throw erreur;
  }
  return resultat;
}

export function uploadImage(fichier, dossier) {
  return appeler('upload', { folder: dossier, allowed_formats: 'jpg,jpeg,png,webp' }, fichier);
}

export function deleteImage(publicId) {
  return appeler('destroy', { public_id: publicId, invalidate: 'true' });
}
