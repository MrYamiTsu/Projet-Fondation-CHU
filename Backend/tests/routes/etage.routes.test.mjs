import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import * as modele from '../../src/models/etage.mjs';
import * as cloudinary from '../../src/utils/cloudinary.mjs';
import * as pins from '../../src/models/pin.mjs';

vi.mock('../../src/models/etage.mjs', () => ({
  findEtageById: vi.fn(),
  findAllEtageByHospital: vi.fn(),
  findAllEtageByHopitalId: vi.fn(),
  createEtage: vi.fn(),
  updateEtageActif: vi.fn(),
  AddImageToEtage: vi.fn(),
  DeleteImageFromEtage: vi.fn(),
}));
vi.mock('../../src/utils/cloudinary.mjs', () => ({
  uploadImage: vi.fn(),
  deleteImage: vi.fn(),
  verifierImage: vi.fn(),
}));
vi.mock('../../src/models/pin.mjs', () => ({ deletePinsByEtage: vi.fn(), createPin: vi.fn() }));

const SECRET = 'secret-de-test';
let app;
const jetons = {};

beforeAll(async () => {
  process.env.JWT_SECRET = SECRET;
  jetons.admin = jwt.sign({ id: 1, role: 'admin' }, SECRET);
  jetons.user = jwt.sign({ id: 2, role: 'user' }, SECRET);
  ({ default: app } = await import('../../src/app.mjs'));
});

function avecRole(requete, role) {
  return jetons[role] ? requete.set('Authorization', `Bearer ${jetons[role]}`) : requete;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /etages?hopital_id et étages inactifs', () => {
  it.each([
    ['public', '/etages?hopital_id=4', null, 200, false],
    ['admin avec tous=true', '/etages?hopital_id=4&tous=true', 'admin', 200, true],
    ['tous=true sans jeton', '/etages?hopital_id=4&tous=true', null, 401, undefined],
    ['tous=true non admin', '/etages?hopital_id=4&tous=true', 'user', 403, undefined],
  ])('%s', async (_cas, chemin, role, status, inclureInactifs) => {
    modele.findAllEtageByHopitalId.mockResolvedValue([]);

    const res = await avecRole(request(app).get(chemin), role);

    expect(res.status).toBe(status);
    if (inclureInactifs === undefined) expect(modele.findAllEtageByHopitalId).not.toHaveBeenCalled();
    else expect(modele.findAllEtageByHopitalId).toHaveBeenCalledWith(4, inclureInactifs);
  });
});

describe('PATCH /etages/:id/actif', () => {
  it.each([
    ['sans jeton', null, { actif: false }, 401],
    ['par un utilisateur', 'user', { actif: false }, 403],
    ['sans booléen', 'admin', { actif: 'false' }, 400],
  ])('refuse la requête %s', async (_cas, role, corps, status) => {
    const res = await avecRole(request(app).patch('/api/etages/5/actif').send(corps), role);

    expect(res.status).toBe(status);
    expect(modele.updateEtageActif).not.toHaveBeenCalled();
  });

  it('retourne 404 si l’étage n’existe pas', async () => {
    modele.updateEtageActif.mockResolvedValue(undefined);

    const res = await avecRole(request(app).patch('/api/etages/99/actif').send({ actif: true }), 'admin');

    expect(res.status).toBe(404);
  });

  it.each([false, true])('enregistre actif = %s sans supprimer le plan ni les repères', async (actif) => {
    modele.updateEtageActif.mockResolvedValue({ id: 5, actif, image_public_id: 'etages/plan' });

    const res = await avecRole(request(app).patch('/api/etages/5/actif').send({ actif }), 'admin');

    expect(res.status).toBe(200);
    expect(res.body.actif).toBe(actif);
    expect(modele.updateEtageActif).toHaveBeenCalledWith(5, actif);
    expect(cloudinary.deleteImage).not.toHaveBeenCalled();
    expect(pins.deletePinsByEtage).not.toHaveBeenCalled();
  });

  it('ne propose plus de DELETE sur un étage', async () => {
    const res = await avecRole(request(app).delete('/api/etages/5'), 'admin');

    expect(res.status).toBe(404);
  });
});
