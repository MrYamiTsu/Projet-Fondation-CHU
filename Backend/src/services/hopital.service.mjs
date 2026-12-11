import {
  findHospitalById,
  findAllHospitals,
  findHospitalEmplacements,
  createHospital,
  updateHospital,
  updateHospitalImage,
  updateHospitalActif,
} from '../models/hopital.mjs';
import { CHAMPS_ADRESSE, validerAdresse, validerCoordonnees } from '../utils/adresseHopital.mjs';
import { validerApparence, garderApparenceAbsente } from '../utils/apparenceHopital.mjs';
import { uploadImage, deleteImage, verifierImage } from '../utils/cloudinary.mjs';

// Longueurs à garder synchronisées avec la table hopital et api/hopitaux.js.
const LONGUEUR_MAX_ACRONYME = 50;
const LONGUEUR_MAX_NOM = 255;
const UNIQUE_VIOLATION = '23505';
// Nom à garder synchronisé avec 01_creation_bd.sql et la migration 002.
const INDEX_ACRONYME_UNIQUE = 'hopital_acronyme_unique_lower';
// Limite à garder synchronisée avec api/_cloudinary.js (Vercel refuse les requêtes de plus de 4,5 Mo).
const TAILLE_MAX_IMAGE_MO = 4;
const DOSSIER_IMAGES = 'hopitaux';

function createError(message, status) {
  const erreur = new Error(message);
  erreur.status = status;
  return erreur;
}

function validateId(id, message) {
  const nombre = Number(id);

  if (!Number.isSafeInteger(nombre) || nombre <= 0) {
    throw createError(message, 400);
  }

  return nombre;
}

function validateDonnees(donnees) {
  const { acronyme, nom } = donnees ?? {};

  if (typeof acronyme !== 'string' || acronyme.trim() === '' || typeof nom !== 'string' || nom.trim() === '') {
    throw createError("Le nom et l'acronyme sont obligatoires", 400);
  }

  if (acronyme.trim().length > LONGUEUR_MAX_ACRONYME) {
    throw createError(`L'acronyme ne doit pas dépasser ${LONGUEUR_MAX_ACRONYME} caractères`, 400);
  }

  if (nom.trim().length > LONGUEUR_MAX_NOM) {
    throw createError(`Le nom ne doit pas dépasser ${LONGUEUR_MAX_NOM} caractères`, 400);
  }

  return { acronyme: acronyme.trim(), nom: nom.trim() };
}

function adresseActuelle(hopital) {
  return Object.fromEntries(CHAMPS_ADRESSE.map((champ) => [champ, hopital[champ] ?? null]));
}

function champsRecus(donnees) {
  return Object.fromEntries(
    CHAMPS_ADRESSE.filter((champ) => donnees[champ] !== undefined).map((champ) => [champ, donnees[champ]]),
  );
}

function adresseModifiee(hopital, donnees) {
  const actuelle = adresseActuelle(hopital);
  const recue = champsRecus(donnees);
  return Object.keys(recue).length === 0 ? actuelle : validerAdresse({ ...actuelle, ...recue });
}

function toDuplicateError(erreur, acronyme) {
  if (erreur.code === UNIQUE_VIOLATION && erreur.constraint === INDEX_ACRONYME_UNIQUE) {
    return createError(`Un hôpital avec l'acronyme « ${acronyme} » existe déjà`, 409);
  }

  return erreur;
}

export async function getAllHospitals(inclureInactifs) {
  return findAllHospitals(inclureInactifs);
}

export async function getHospitalById(id, inclureInactifs = false) {
  const hopital = await findHospitalById(validateId(id, 'Veuillez fournir un id valide'));

  if (!hopital || (hopital.actif === false && !inclureInactifs)) {
    throw createError('Aucun hôpital trouvé avec cet id', 404);
  }

  return hopital;
}

export async function getHospitalEmplacements(id, inclureInactifs) {
  const idValide = validateId(id, "Identifiant d'hôpital invalide");
  const hopital = await findHospitalById(idValide);

  if (!hopital || (hopital.actif === false && !inclureInactifs)) {
    throw createError('Hôpital introuvable', 404);
  }

  const emplacements = await findHospitalEmplacements(idValide, inclureInactifs);
  return { hopital, emplacements };
}

export async function addHospital(donnees) {
  const { acronyme, nom } = validateDonnees(donnees);
  const adresse = validerAdresse(donnees);
  const coordonnees = validerCoordonnees(donnees);
  const apparence = validerApparence(donnees);

  try {
    return await createHospital({ acronyme, nom, ...adresse, ...coordonnees, ...apparence });
  } catch (erreur) {
    throw toDuplicateError(erreur, acronyme);
  }
}

export async function modifyHospital(id, donnees) {
  const idValide = validateId(id, "Identifiant d'hôpital invalide");
  const { acronyme, nom } = validateDonnees(donnees);
  const coordonnees = validerCoordonnees(donnees);
  const apparence = validerApparence(donnees);
  const hopitalActuel = await findHospitalById(idValide);

  if (!hopitalActuel) {
    throw createError('Hôpital introuvable', 404);
  }

  const adresse = adresseModifiee(hopitalActuel, donnees);
  const apparenceFinale = garderApparenceAbsente(apparence, donnees, hopitalActuel);
  let hopital;

  try {
    hopital = await updateHospital(idValide, { acronyme, nom, ...adresse, ...coordonnees, ...apparenceFinale });
  } catch (erreur) {
    throw toDuplicateError(erreur, acronyme);
  }

  if (!hopital) {
    throw createError('Hôpital introuvable', 404);
  }

  return hopital;
}

async function trouverHopital(id) {
  const hopital = await findHospitalById(id);

  if (!hopital) {
    throw createError('Hôpital introuvable', 404);
  }

  return hopital;
}

export async function setHospitalActif(id, donnees) {
  const idValide = validateId(id, "Identifiant d'hôpital invalide");
  const actif = donnees?.actif;

  if (typeof actif !== 'boolean') {
    throw createError("Le champ actif doit être vrai ou faux", 400);
  }

  const hopital = await updateHospitalActif(idValide, actif);

  if (!hopital) {
    throw createError('Hôpital introuvable', 404);
  }

  return hopital;
}

async function supprimerImageCloudinary(publicId, contexte) {
  try {
    await deleteImage(publicId);
  } catch (erreur) {
    console.error(`${contexte} :`, erreur);
  }
}

export async function addHospitalImage(id, fichier) {
  const idValide = validateId(id, "Identifiant d'hôpital invalide");
  verifierImage(fichier, TAILLE_MAX_IMAGE_MO);
  const hopitalActuel = await trouverHopital(idValide);
  const upload = await uploadImage(fichier.buffer, DOSSIER_IMAGES);
  let hopital;

  try {
    hopital = await updateHospitalImage(idValide, upload.secure_url, upload.public_id);
  } catch (erreur) {
    await supprimerImageCloudinary(upload.public_id, "Suppression de l'image orpheline impossible");
    throw erreur;
  }

  if (hopitalActuel.image_public_id) {
    await supprimerImageCloudinary(hopitalActuel.image_public_id, "Suppression de l'ancienne image impossible");
  }

  return hopital;
}

export async function deleteHospitalImage(id) {
  const idValide = validateId(id, "Identifiant d'hôpital invalide");
  const hopitalActuel = await trouverHopital(idValide);

  if (!hopitalActuel.image_public_id) {
    throw createError("Cet hôpital n'a pas d'image", 404);
  }

  const hopital = await updateHospitalImage(idValide, null, null);
  await supprimerImageCloudinary(hopitalActuel.image_public_id, "Suppression de l'image Cloudinary impossible");

  return hopital;
}
