// Règle à garder synchronisée avec Frontend/api/_prixReservation.js, Frontend/src/utils/prixReservation.js et la migration 009.
const MS_PAR_JOUR = 86_400_000;
const JOURS_PAR_AN = 365;

export function compterJours(dateDebut, dateFin) {
  return Math.round((new Date(dateFin) - new Date(dateDebut)) / MS_PAR_JOUR) + 1;
}

export function calculerPrixReservation(valeurAnnuelle, dateDebut, dateFin) {
  if (valeurAnnuelle == null) {
    return null;
  }
  return Math.round((Number(valeurAnnuelle) * compterJours(dateDebut, dateFin)) / JOURS_PAR_AN);
}
