import { describe, it, expect } from 'vitest';
import { compterAnnees, calculerPrixReservation } from '../../src/utils/prixReservation.mjs';

describe('compterAnnees', () => {
  it.each([
    ['la même date', '2026-01-15', '2026-01-15', 1],
    ['moins d’un an', '2026-01-15', '2026-12-31', 1],
    ['un an pile', '2026-01-15', '2027-01-14', 1],
    ['un an et un jour', '2026-01-15', '2027-01-15', 2],
    ['trois ans avec une année bissextile', '2027-03-01', '2030-02-28', 3],
    ['un début le 29 février', '2028-02-29', '2029-02-28', 1],
    ['une date avec heure', '2026-01-15T05:00:00.000Z', '2027-01-14T05:00:00.000Z', 1],
  ])('compte %s', (_cas, debut, fin, annees) => {
    expect(compterAnnees(debut, fin)).toBe(annees);
  });
});

describe('calculerPrixReservation', () => {
  it('multiplie la valeur annuelle par le nombre d’années', () => {
    expect(calculerPrixReservation(36500, '2026-01-15', '2029-01-14')).toBe(109500);
  });

  it('retourne null si la valeur annuelle est absente', () => {
    expect(calculerPrixReservation(null, '2026-01-15', '2027-01-14')).toBeNull();
  });
});
