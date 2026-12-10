export const STATUT_TERMINE = 'completed'

export function avecStatutTermine(reservation, aujourdHui) {
  const fin = reservation.date_fin ? String(reservation.date_fin).slice(0, 10) : null
  const finie = reservation.statut === 'confirmed' && fin !== null && fin < aujourdHui
  return finie ? { ...reservation, statut: STATUT_TERMINE } : reservation
}
