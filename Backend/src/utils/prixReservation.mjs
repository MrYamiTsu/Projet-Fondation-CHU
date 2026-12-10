// Règle à garder synchronisée avec Frontend/api/_prixReservation.js, Frontend/src/utils/prixReservation.js et la migration 010.
function lireDate(date) {
  const [annee, mois, jour] = String(date).slice(0, 10).split('-').map(Number);
  return { annee, mois, jour };
}

// Une année entamée compte comme une année entière, avec un minimum d'un an.
export function compterAnnees(dateDebut, dateFin) {
  const debut = lireDate(dateDebut);
  const fin = lireDate(dateFin);
  const anniversaireAtteint = fin.mois > debut.mois || (fin.mois === debut.mois && fin.jour >= debut.jour);
  return Math.max(1, fin.annee - debut.annee + (anniversaireAtteint ? 1 : 0));
}

export function calculerPrixReservation(valeurAnnuelle, dateDebut, dateFin) {
  if (valeurAnnuelle == null) return null;
  return Number(valeurAnnuelle) * compterAnnees(dateDebut, dateFin);
}
