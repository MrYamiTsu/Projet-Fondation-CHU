import {
  getAllReservations,
  createReservation,
  getReservationById,
  getReservationsByEmplacementId,
  getReservationsByStatus,
  getReservationsByUserId,
  confirmReservation,
  updateMyPendingReservation,
  cancelMyPendingReservation,
  getConfirmedReservations,
  cancelReservationById,
  getValeurToponymiqueEmplacement
} from "../models/reservation.mjs";
import { calculerPrixReservation } from "../utils/prixReservation.mjs";

const STATUTS_BLOQUANTS = ["pending", "confirmed"];
const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/;

const MESSAGE_ID_RESERVATION = "Identifiant de réservation invalide";
const MESSAGE_ID_EMPLACEMENT = "Identifiant d'emplacement invalide";
const MESSAGE_CONFLIT = "Cet emplacement est déjà réservé pour cette période";
const MESSAGE_INTROUVABLE = "Réservation introuvable";
// Messages à garder synchronisés avec api/reservations.js.
const MESSAGE_HOPITAL_INACTIF = "Cet hôpital est désactivé : ses emplacements ne peuvent plus être réservés";
const MESSAGE_EMPLACEMENT_INACTIF = "Cet emplacement est désactivé : il ne peut plus être réservé";


function creerErreur(message, status) {
  const erreur = new Error(message);
  erreur.status = status;
  return erreur;
}

function validerId(id, message) {
  const nombre = Number(id);

  if (!Number.isSafeInteger(nombre) || nombre <= 0) {
    throw creerErreur(message, 400);
  }

  return nombre;
}

function estDateValide(valeur) {
  if (typeof valeur !== "string" || !FORMAT_DATE.test(valeur)) return false;
  const date = new Date(valeur);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === valeur;
}

// pg lit les colonnes timestamp à minuit heure locale : on compare des jours AAAA-MM-JJ.
function versJour(valeur) {
  if (!(valeur instanceof Date)) return String(valeur).slice(0, 10);
  const mois = String(valeur.getMonth() + 1).padStart(2, "0");
  const jour = String(valeur.getDate()).padStart(2, "0");
  return `${valeur.getFullYear()}-${mois}-${jour}`;
}

function validerPeriode(dateDebut, dateFin) {
  if (!estDateValide(dateDebut) || !estDateValide(dateFin) || dateDebut > dateFin) {
    throw creerErreur("Dates invalides", 400);
  }
}


async function verifierDisponibilite(emplacementId, dateDebut, dateFin, idAIgnorer = null) {
  const reservations = await getReservationsByEmplacementId(Number(emplacementId));

  const conflit = reservations.some(
    (reservation) =>
      Number(reservation.id) !== idAIgnorer &&
      STATUTS_BLOQUANTS.includes(reservation.statut) &&
      versJour(reservation.date_debut) <= versJour(dateFin) &&
      versJour(reservation.date_fin) >= versJour(dateDebut),
  );

  if (conflit) {
    throw creerErreur(MESSAGE_CONFLIT, 409);
  }
}

async function lireEmplacement(emplacementId) {
  const emplacement = await getValeurToponymiqueEmplacement(emplacementId);

  if (!emplacement) {
    throw creerErreur("Emplacement introuvable", 404);
  }
  if (emplacement.hopital_actif === false) {
    throw creerErreur(MESSAGE_HOPITAL_INACTIF, 409);
  }
  if (emplacement.emplacement_actif === false) {
    throw creerErreur(MESSAGE_EMPLACEMENT_INACTIF, 409);
  }

  return emplacement;
}

async function calculerPrix(emplacementId, dateDebut, dateFin) {
  const emplacement = await lireEmplacement(emplacementId);
  return calculerPrixReservation(emplacement.valeur_toponymique, dateDebut, dateFin);
}


export async function obtenirToutesLesReservations() {
  return getAllReservations();
}

export async function obtenirReservationsConfirmees() {
  return getConfirmedReservations();
}

export async function getMyReservations(utilisateurId) {
  return getReservationsByUserId(utilisateurId);
}

export async function obtenirReservationParId(id) {
  const reservation = await getReservationById(validerId(id, MESSAGE_ID_RESERVATION));

  if (!reservation) {
    throw creerErreur(MESSAGE_INTROUVABLE, 404);
  }

  return reservation;
}

export async function obtenirReservationsParEmplacement(emplacementId) {
  return getReservationsByEmplacementId(validerId(emplacementId, MESSAGE_ID_EMPLACEMENT));
}

export async function obtenirReservationsParStatut(status) {
  if (typeof status !== "string" || status.trim() === "") {
    throw creerErreur("Statut invalide", 400);
  }

  return getReservationsByStatus(status.trim());
}


export async function addReservation(utilisateurId, { emplacementId, dateDebut, dateFin }) {
  const idEmplacement = validerId(emplacementId, MESSAGE_ID_EMPLACEMENT);
  validerPeriode(dateDebut, dateFin);

  const emplacement = await lireEmplacement(idEmplacement);
  const prix = calculerPrixReservation(emplacement.valeur_toponymique, dateDebut, dateFin);
  await verifierDisponibilite(idEmplacement, dateDebut, dateFin);

  return createReservation(idEmplacement, utilisateurId, dateDebut, dateFin, prix);
}

export async function updateMyReservation(utilisateurId, id, { dateDebut, dateFin }) {
  const idReservation = validerId(id, MESSAGE_ID_RESERVATION);
  validerPeriode(dateDebut, dateFin);

  const reservation = await getReservationById(idReservation);

  if (!reservation || Number(reservation.utilisateur_id) !== Number(utilisateurId)) {
    throw creerErreur(MESSAGE_INTROUVABLE, 404);
  }

  if (reservation.statut !== "pending") {
    throw creerErreur("Seule une réservation en attente peut être modifiée", 409);
  }

  await verifierDisponibilite(reservation.emplacement_id, dateDebut, dateFin, idReservation);
  const prix = await calculerPrix(reservation.emplacement_id, dateDebut, dateFin);

  const reservationModifiee = await updateMyPendingReservation(
    idReservation,
    utilisateurId,
    dateDebut,
    dateFin,
    prix,
  );

  if (!reservationModifiee) {
    throw creerErreur("La réservation ne peut plus être modifiée", 409);
  }

  return reservationModifiee;
}

export async function cancelMyReservation(utilisateurId, id) {
  const idReservation = validerId(id, MESSAGE_ID_RESERVATION);

  const reservation = await cancelMyPendingReservation(idReservation, utilisateurId);

  if (!reservation) {
    throw creerErreur("Réservation introuvable ou non annulable", 409);
  }

  return reservation;
}


export async function approveReservation(id) {
  const idReservation = validerId(id, MESSAGE_ID_RESERVATION);

  const demande = await getReservationById(idReservation);

  if (!demande) {
    throw creerErreur(MESSAGE_INTROUVABLE, 404);
  }

  await lireEmplacement(demande.emplacement_id);
  await verifierDisponibilite(
    demande.emplacement_id,
    demande.date_debut,
    demande.date_fin,
    idReservation,
  );

  const reservation = await confirmReservation(idReservation);

  if (!reservation) {
    throw creerErreur("Cette réservation n'est pas en attente", 409);
  }

  return reservation;
}
export async function cancelReservationAsAdmin(id) {
  const idReservation = validerId(id, MESSAGE_ID_RESERVATION);
  const reservation = await cancelReservationById(idReservation);

  if (!reservation) {
    throw creerErreur("Réservation introuvable ou non annulable", 409);
  }

  return reservation;
}