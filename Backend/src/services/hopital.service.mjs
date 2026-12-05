import {
  findHospitalById,
  findAllHospitals,
  findHospitalEmplacements,
  createHospital,
  updateHospital,
} from '../models/hopital.mjs';
import { geocoderAdresse } from '../utils/geocodage.mjs';
import { CHAMPS_ADRESSE, validerAdresse, validerCoordonnees } from '../utils/adresseHopital.mjs';

// Longueurs à garder synchronisées avec la table hopital et api/hopitaux.js.
const LONGUEUR_MAX_ACRONYME = 50;
const LONGUEUR_MAX_NOM = 255;
const UNIQUE_VIOLATION = '23505';
// Nom à garder synchronisé avec creation_bd.sql et la migration 002.
const INDEX_ACRONYME_UNIQUE = 'hopital_acronyme_unique_lower';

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

function memeAdresse(adresse, autre) {
  return CHAMPS_ADRESSE.every((champ) => adresse[champ] === autre[champ]);
}

async function localiser(adresse, coordonnees) {
  const { latitude, longitude } = coordonnees ?? (await geocoderAdresse(adresse));
  return { ...adresse, latitude, longitude };
}

async function localisationModifiee(hopital, donnees) {
  const actuelle = adresseActuelle(hopital);
  const recue = champsRecus(donnees);
  const adresse = Object.keys(recue).length === 0 ? actuelle : validerAdresse({ ...actuelle, ...recue });
  const coordonnees = validerCoordonnees(donnees);
  const dejaPlace = hopital.latitude != null && hopital.longitude != null;

  if (!coordonnees && memeAdresse(adresse, actuelle) && (dejaPlace || !adresse.adresse)) {
    return { ...adresse, latitude: hopital.latitude, longitude: hopital.longitude };
  }

  return localiser(adresse, coordonnees);
}

function toDuplicateError(erreur, acronyme) {
  if (erreur.code === UNIQUE_VIOLATION && erreur.constraint === INDEX_ACRONYME_UNIQUE) {
    return createError(`Un hôpital avec l'acronyme « ${acronyme} » existe déjà`, 409);
  }

  return erreur;
}

export async function getAllHospitals() {
  return findAllHospitals();
}

export async function getHospitalById(id) {
  const hopital = await findHospitalById(validateId(id, 'Veuillez fournir un id valide'));

  if (!hopital) {
    throw createError('Aucun hôpital trouvé avec cet id', 404);
  }

  return hopital;
}

export async function getHospitalEmplacements(id) {
  const idValide = validateId(id, "Identifiant d'hôpital invalide");
  const hopital = await findHospitalById(idValide);

  if (!hopital) {
    throw createError('Hôpital introuvable', 404);
  }

  const emplacements = await findHospitalEmplacements(idValide);
  return { hopital, emplacements };
}

export async function locateAddress(donnees) {
  return geocoderAdresse(validerAdresse(donnees));
}

export async function addHospital(donnees) {
  const { acronyme, nom } = validateDonnees(donnees);
  const localisation = await localiser(validerAdresse(donnees), validerCoordonnees(donnees));

  try {
    return await createHospital({ acronyme, nom, ...localisation });
  } catch (erreur) {
    throw toDuplicateError(erreur, acronyme);
  }
}

export async function modifyHospital(id, donnees) {
  const idValide = validateId(id, "Identifiant d'hôpital invalide");
  const { acronyme, nom } = validateDonnees(donnees);
  const hopitalActuel = await findHospitalById(idValide);

  if (!hopitalActuel) {
    throw createError('Hôpital introuvable', 404);
  }

  const localisation = await localisationModifiee(hopitalActuel, donnees);
  let hopital;

  try {
    hopital = await updateHospital(idValide, { acronyme, nom, ...localisation });
  } catch (erreur) {
    throw toDuplicateError(erreur, acronyme);
  }

  if (!hopital) {
    throw createError('Hôpital introuvable', 404);
  }

  return hopital;
}
