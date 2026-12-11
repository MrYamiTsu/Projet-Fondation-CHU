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
  deletePlot: vi.fn(),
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
  });

  it.each([
    ['sans jeton', () => null, 401],
    ['pour un utilisateur non administrateur', () => tokenUser, 403],
  ])('refuse la suppression %s', async (_cas, jeton, status) => {
    const requete = request(app).delete('/emplacements/5');
    const res = await (jeton() ? requete.set('Authorization', `Bearer ${jeton()}`) : requete);

    expect(res.status).toBe(status);
    expect(modele.deletePlot).not.toHaveBeenCalled();
  });

  it('retourne 204 sans contenu quand un admin supprime un emplacement', async () => {
    modele.deletePlot.mockResolvedValue({ supprime: true, reservationsActives: false });

    const res = await request(app)
      .delete('/emplacements/5')
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect(modele.deletePlot).toHaveBeenCalledWith(5);
  });

  it('est aussi disponible sous /api/emplacements/:id', async () => {
    modele.deletePlot.mockResolvedValue({ supprime: true, reservationsActives: false });

    const res = await request(app)
      .delete('/api/emplacements/5')
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.status).toBe(204);
  });
});
