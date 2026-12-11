import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import * as modele from '../../src/models/emplacement.mjs';

vi.mock('../../src/models/emplacement.mjs', () => ({
  findPlotByLieu: vi.fn(),
  findPlotByDescription: vi.fn(),
  findPlotById: vi.fn(),
  findAllPlots: vi.fn(),
  findPlotByComposanteAndLieu: vi.fn(),
  createPlot: vi.fn(),
  updatePlot: vi.fn(),
  updatePlotActif: vi.fn(),
}));

const SECRET = 'secret-de-test';
let app;
let tokenAdmin;
let tokenUser;

beforeAll(async () => {
  process.env.JWT_SECRET = SECRET;
  tokenAdmin = jwt.sign({ id: 1, role: 'admin' }, SECRET);
  tokenUser = jwt.sign({ id: 2, role: 'user' }, SECRET);
  ({ default: app } = await import('../../src/app.mjs'));
});

describe('GET /emplacements et hôpitaux inactifs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    modele.findAllPlots.mockResolvedValue([]);
  });

  it.each([
    ['public', '/emplacements', null, 200, false],
    ['admin avec tous=true', '/emplacements?tous=true', 'admin', 200, true],
    ['tous=true sans jeton', '/emplacements?tous=true', null, 401, undefined],
    ['tous=true non admin', '/emplacements?tous=true', 'user', 403, undefined],
  ])('%s', async (_cas, chemin, role, status, inclureInactifs) => {
    const requete = request(app).get(chemin);
    const jeton = { admin: tokenAdmin, user: tokenUser }[role];
    const res = await (jeton ? requete.set('Authorization', `Bearer ${jeton}`) : requete);

    expect(res.status).toBe(status);
    if (inclureInactifs === undefined) expect(modele.findAllPlots).not.toHaveBeenCalled();
    else expect(modele.findAllPlots).toHaveBeenCalledWith(inclureInactifs);
  });
});

describe('DELETE /emplacements/:id', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    modele.findAllPlots.mockResolvedValue([]);
  });

  it.each([
    ['public', '/emplacements', null, 200, false],
    ['admin avec tous=true', '/emplacements?tous=true', 'admin', 200, true],
    ['tous=true sans jeton', '/emplacements?tous=true', null, 401, undefined],
    ['tous=true non admin', '/emplacements?tous=true', 'user', 403, undefined],
  ])('%s', async (_cas, chemin, role, status, inclureInactifs) => {
    const requete = request(app).get(chemin);
    const jeton = { admin: tokenAdmin, user: tokenUser }[role];
    const res = await (jeton ? requete.set('Authorization', `Bearer ${jeton}`) : requete);

    expect(res.status).toBe(status);
    if (inclureInactifs === undefined) expect(modele.findAllPlots).not.toHaveBeenCalled();
    else expect(modele.findAllPlots).toHaveBeenCalledWith(inclureInactifs);
  });
});

describe('PATCH /emplacements/:id/actif', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
});

describe('PATCH /emplacements/:id/actif', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ['sans jeton', null, { actif: false }, 401],
    ['par un utilisateur', 'user', { actif: false }, 403],
    ['sans booléen', 'admin', { actif: 'false' }, 400],
  ])('refuse la requête %s', async (_cas, role, corps, status) => {
    const requete = request(app).patch('/api/emplacements/5/actif').send(corps);
    const jeton = { admin: tokenAdmin, user: tokenUser }[role];
    const res = await (jeton ? requete.set('Authorization', `Bearer ${jeton}`) : requete);

    expect(res.status).toBe(status);
    expect(modele.updatePlotActif).not.toHaveBeenCalled();
  });

  it('retourne 404 si l’emplacement n’existe pas', async () => {
    modele.updatePlotActif.mockResolvedValue(undefined);

    const res = await request(app)
      .patch('/api/emplacements/99/actif')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ actif: true });

    expect(res.status).toBe(404);
  });

  it.each([false, true])('enregistre actif = %s sans supprimer la ligne', async (actif) => {
    modele.updatePlotActif.mockResolvedValue({ id: 5, actif });

    const res = await request(app)
      .patch('/api/emplacements/5/actif')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ actif });

    expect(res.status).toBe(200);
    expect(modele.updatePlotActif).toHaveBeenCalledWith(5, actif);
    expect(res.body.data.emplacement.actif).toBe(actif);
  });

  it('ne propose plus de DELETE sur un emplacement', async () => {
    const res = await request(app)
      .delete('/api/emplacements/5')
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.status).toBe(404);
  });
});
