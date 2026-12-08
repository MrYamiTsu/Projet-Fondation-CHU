import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const TYPES_IMAGE = ["image/jpeg", "image/png", "image/webp"];
const OCTETS_PAR_MO = 1024 * 1024;

function erreurImage(message) {
  const erreur = new Error(message);
  erreur.status = 400;
  return erreur;
}

export function verifierImage(fichier, tailleMaxMo) {
  if (!fichier || !Buffer.isBuffer(fichier.buffer)) {
    throw erreurImage("Veuillez fournir une image");
  }
  if (!TYPES_IMAGE.includes(fichier.mimetype)) {
    throw erreurImage("L'image doit être au format JPEG, PNG ou WebP");
  }
  if (fichier.size > tailleMaxMo * OCTETS_PAR_MO) {
    throw erreurImage(`L'image ne doit pas dépasser ${tailleMaxMo} Mo`);
  }
}

export function uploadImage(buffer, dossier) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: dossier,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

export async function deleteImage(publicId) {
  return await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    invalidate: true,
  });
}