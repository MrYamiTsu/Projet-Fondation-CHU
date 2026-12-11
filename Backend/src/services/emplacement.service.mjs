import * as EmplacementRepository from '../repository/emplacement.repository.mjs';
import { uploadImage, deleteImage, verifierImage } from '../utils/cloudinary.mjs';

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const TAILLE_MAX_IMAGE_MO = 5;
const MESSAGE_RESERVATIONS_ACTIVES =
  'Impossible de supprimer : cet emplacement a des réservations en attente ou confirmées. Annulez-les d’abord.';

function createError(message, status) {
  const erreur = new Error(message);
  erreur.status = status;
  return erreur;
}

function validateId(id) {
  const nombre = Number(id);

  if (!Number.isSafeInteger(nombre) || nombre <= 0) {
    throw createError("Identifiant d'emplacement invalide", 400);
  }

  return nombre;
}

function duplicateError(lieu) {
  return createError(`Un emplacement « ${String(lieu).trim()} » existe déjà pour cet hôpital`, 409);
}

async function ensureLieuAvailable(donnees, ignoredId = null) {
  const doublon = await EmplacementRepository.getPlotByComposanteAndLieu(
    donnees.composante_id,
    donnees.lieu_specifique,
    ignoredId,
  );

  if (doublon) {
    throw duplicateError(donnees.lieu_specifique);
  }
}

function toDuplicateError(erreur, lieu) {
  return erreur.code === UNIQUE_VIOLATION ? duplicateError(lieu) : erreur;
}

async function supprimerImageCloudinary(publicId, message) {
  try {
    await deleteImage(publicId);
  } catch (erreur) {
    console.error(`${message} :`, erreur);
  }
}

export async function getPlotByLieu(lieu) {
  if (typeof lieu !== 'string' || lieu.trim() === '') {
    throw createError('Veuillez fournir un lieu à rechercher', 400);
  }

  const lieuNettoye = lieu.trim();
  const emplacements = await EmplacementRepository.getPlotByLieu(lieuNettoye);

  if (emplacements.length > 0) {
    return emplacements;
  }

  return EmplacementRepository.getPlotByDescription(lieuNettoye);
}

export async function getPlotById(id) {
  const emplacement = await EmplacementRepository.getPlotById(validateId(id));

  if (!emplacement) {
    throw createError('Aucun emplacement trouvé avec cet id', 404);
  }

  return emplacement;
}

export async function getFacteurs() {
  return EmplacementRepository.getFacteurs();
}

export async function getAllPlots(inclureInactifs) {
  return EmplacementRepository.getAllPlots(inclureInactifs);
}

export async function addPlot(donnees) {
  await ensureLieuAvailable(donnees);

  try {
    return await EmplacementRepository.createPlot(donnees);
  } catch (erreur) {
    throw toDuplicateError(erreur, donnees.lieu_specifique);
  }
}

export async function modifyPlot(id, donnees) {
  const idValide = validateId(id);
  await ensureLieuAvailable(donnees, idValide);

  let emplacement;

  try {
    emplacement = await EmplacementRepository.updatePlot(idValide, donnees);
  } catch (erreur) {
    throw toDuplicateError(erreur, donnees.lieu_specifique);
  }

  if (!emplacement) {
    throw createError('Emplacement introuvable', 404);
  }
  return emplacement;
}

export async function deleteAPlot(id) {
  const idValide = validateId(id);

  // on garde l'image pour la supprimer de Cloudinary après la suppression ;
  // si cette lecture échoue, la suppression de l'emplacement doit quand même se faire
  const emplacement = await EmplacementRepository.getPlotById(idValide).catch(() => null);

  let resultat;
  try {
    resultat = await EmplacementRepository.deletePlot(idValide);
  } catch (erreur) {
    if (erreur.code === FOREIGN_KEY_VIOLATION) {
      throw createError(MESSAGE_RESERVATIONS_ACTIVES, 409);
    }
    throw erreur;
  }

  if (resultat.reservationsActives) {
    throw createError(MESSAGE_RESERVATIONS_ACTIVES, 409);
  }

  if (!resultat.supprime) {
    throw createError('Emplacement introuvable', 404);
  }

  if (emplacement?.image_public_id) {
    await supprimerImageCloudinary(emplacement.image_public_id, "Suppression de l'image Cloudinary impossible");
  }
}

export async function addImageToPlot(id, fichier) {
  const idValide = validateId(id);
  verifierImage(fichier, TAILLE_MAX_IMAGE_MO);

  const emplacement = await EmplacementRepository.getPlotById(idValide);
  if (!emplacement) {
    throw createError('Emplacement introuvable', 404);
  }

  const upload = await uploadImage(fichier.buffer, 'emplacements');

  let emplacementMaj;
  try {
    emplacementMaj = await EmplacementRepository.addImageToPlot(
      idValide,
      upload.secure_url,
      upload.public_id,
    );
  } catch (erreur) {
    await deleteImage(upload.public_id).catch(() => {});
    throw erreur;
  }

  if (!emplacementMaj) {
    await deleteImage(upload.public_id).catch(() => {});
    throw createError('Emplacement introuvable', 404);
  }

  if (emplacement.image_public_id) {
    await supprimerImageCloudinary(emplacement.image_public_id, "Suppression de l'ancienne image impossible");
  }

  return emplacementMaj;
}

export async function deleteImageFromPlot(id) {
  const idValide = validateId(id);

  const emplacement = await EmplacementRepository.getPlotById(idValide);
  if (!emplacement) {
    throw createError('Emplacement introuvable', 404);
  }

  if (!emplacement.image_public_id) {
    throw createError("Cet emplacement n'a pas d'image", 404);
  }

  const emplacementMaj = await EmplacementRepository.deleteImageFromPlot(idValide);

  await supprimerImageCloudinary(emplacement.image_public_id, "Suppression de l'image Cloudinary impossible");

  return emplacementMaj;
}
