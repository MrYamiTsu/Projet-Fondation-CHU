import { describe, it, expect, vi } from 'vitest';

import { validateReservation } from '../../src/middlewares/reservation.middleware.mjs';

const valider = (body) => {
  const next = vi.fn();
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  validateReservation({ body }, res, next);
  return { next, res };
};

describe('validateReservation', () => {
  it('accepte une réservation d’un seul jour', () => {
    const { next } = valider({ emplacementId: 3, dateDebut: '2027-01-01', dateFin: '2027-01-01' });
    expect(next).toHaveBeenCalled();
  });

  it('refuse une date de fin avant la date de début (400)', () => {
    const { next, res } = valider({ emplacementId: 3, dateDebut: '2027-01-10', dateFin: '2027-01-01' });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
