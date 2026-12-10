import { describe, it, expect } from 'vitest'
import * as frontend from '../src/utils/prixReservation.js'
import * as vercel from '../api/_prixReservation.js'
import * as express from '../../Backend/src/utils/prixReservation.mjs'

describe.each([
  ['frontend', frontend],
  ['Vercel', vercel],
  ['Express', express],
])('prix de réservation (%s)', (_copie, { compterAnnees, calculerPrixReservation }) => {
  it.each([
    ['la même date', '2026-01-15', '2026-01-15', 1],
    ['moins d’un an', '2026-01-15', '2026-12-31', 1],
    ['un an pile', '2026-01-15', '2027-01-14', 1],
    ['un an et un jour', '2026-01-15', '2027-01-15', 2],
    ['trois ans avec une année bissextile', '2027-03-01', '2030-02-28', 3],
    ['un début le 29 février', '2028-02-29', '2029-02-28', 1],
    ['une date avec heure', '2026-01-15T05:00:00.000Z', '2027-01-14T05:00:00.000Z', 1],
  ])('compte %s', (_cas, debut, fin, annees) => {
    expect(compterAnnees(debut, fin)).toBe(annees)
  })

  it('multiplie la valeur annuelle par le nombre d’années', () => {
    expect(calculerPrixReservation(36500, '2026-01-15', '2029-01-14')).toBe(109500)
  })

  it('retourne null si la valeur annuelle est absente', () => {
    expect(calculerPrixReservation(null, '2026-01-15', '2027-01-14')).toBeNull()
  })
})

describe('dateFinPourAnnees', () => {
  it.each([
    ['2026-01-15', 1, '2027-01-14'],
    ['2026-03-01', 1, '2027-02-28'],
    ['2028-02-29', 1, '2029-02-28'],
    ['2026-01-01', 3, '2028-12-31'],
  ])('%s + %i an(s) se termine le %s, et compte exactement ce nombre d’années', (debut, annees, fin) => {
    expect(frontend.dateFinPourAnnees(debut, annees)).toBe(fin)
    expect(frontend.compterAnnees(debut, fin)).toBe(annees)
  })
})
