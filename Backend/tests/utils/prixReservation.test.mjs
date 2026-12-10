import { describe, it, expect } from 'vitest';
import { compterJours, calculerPrixReservation } from '../../src/utils/prixReservation.mjs';

describe('compterJours', () => {
  it.each([
    ['la même date', '2026-01-01', '2026-01-01', 1],
    ['dix jours inclus', '2026-01-01', '2026-01-10', 10],
    ['un changement d’année', '2026-12-30', '2027-01-02', 4],
    ['un 29 février', '2028-02-28', '2028-03-01', 3],
  ])('compte %s', (_cas, debut, fin, jours) => {
    expect(compterJours(debut, fin)).toBe(jours);
  });
});

describe('calculerPrixReservation', () => {
  it('calcule au prorata de 365 jours, même une année bissextile', () => {
    expect(calculerPrixReservation(36500, '2028-01-01', '2028-12-31')).toBe(36600);
  });

  it('arrondit au dollar le plus proche', () => {
    expect(calculerPrixReservation(1000, '2026-01-01', '2026-01-01')).toBe(3);
    expect(calculerPrixReservation(1000, '2026-01-01', '2026-01-02')).toBe(5);
  });

  it('retourne null si la valeur annuelle est absente', () => {
    expect(calculerPrixReservation(null, '2026-01-01', '2026-01-10')).toBeNull();
  });
});
