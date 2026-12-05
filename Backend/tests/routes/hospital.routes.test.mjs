import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import * as modele from '../../src/models/hopital.mjs';

vi.mock('../../src/models/hopital.mjs', () => ({
  findHospitalById: vi.fn(),
  findAllHospitals: vi.fn(),
  findHospitalEmplacements: vi.fn(),
  createHospital: vi.fn(),
  updateHospital: vi.fn(),
}));

const SECRET = 'secret-de-test';
const HOPITAL = { acronyme: 'HX', nom: 'Hôpital X' };
const DOUBLON_ACRONYME = Object.assign(new Error('duplicate key'), {
  code: '23505',
  constraint: 'hopital_acronyme_unique_lower',
});
let app;
let tokenAdmin;
let tokenUser;

beforeAll(async () => {
  process.env.JWT_SECRET = SECRET;
  tokenAdmin = jwt.sign({ id: 1, role: 'admin' }, SECRET);
  tokenUser = jwt.sign({ id: 2, role: 'user' }, SECRET);
  ({ default: app } = await import('../../src/app.mjs'));
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('POST /hopitaux', () => {
  it('retourne 401 sans jeton', async () => {
    const res = await request(app).post('/hopitaux').send(HOPITAL);

    expect(res.status).toBe(401);
    expect(modele.createHospital).not.toHaveBeenCalled();
  });

  it('retourne 401 avec un jeton invalide', async () => {
    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', 'Bearer faux-jeton')
      .send(HOPITAL);

    expect(res.status).toBe(401);
    expect(modele.createHospital).not.toHaveBeenCalled();
  });

  it('retourne 403 pour un utilisateur non administrateur', async () => {
    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', `Bearer ${tokenUser}`)
      .send(HOPITAL);

    expect(res.status).toBe(403);
    expect(modele.createHospital).not.toHaveBeenCalled();
  });

  it('retourne 201 quand un admin crée un hôpital sous /api/hopitaux', async () => {
    modele.createHospital.mockResolvedValue({ id: 7, ...HOPITAL });

    const res = await request(app)
      .post('/api/hopitaux')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send(HOPITAL);

    expect(res.status).toBe(201);
    expect(res.body.data.hopital.id).toBe(7);
  });

  it.each([
    ['un acronyme identique', 'CHUL'],
    ['un acronyme de casse différente', 'chul'],
  ])('retourne 409 avec un message clair pour %s', async (_cas, acronyme) => {
    modele.createHospital.mockRejectedValue(DOUBLON_ACRONYME);

    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ acronyme, nom: 'Hôpital' });

    expect(res.status).toBe(409);
    expect(res.body.erreur).toBe(`Un hôpital avec l'acronyme « ${acronyme} » existe déjà`);
  });
});

describe('PUT /hopitaux/:id', () => {
  it('retourne 401 sans jeton', async () => {
    const res = await request(app).put('/hopitaux/1').send(HOPITAL);

    expect(res.status).toBe(401);
    expect(modele.updateHospital).not.toHaveBeenCalled();
  });

  it('retourne 403 pour un utilisateur non administrateur', async () => {
    const res = await request(app)
      .put('/hopitaux/1')
      .set('Authorization', `Bearer ${tokenUser}`)
      .send(HOPITAL);

    expect(res.status).toBe(403);
    expect(modele.updateHospital).not.toHaveBeenCalled();
  });

  it.each(['CHUL', 'chul'])('retourne 409 si l’acronyme %s est déjà pris', async (acronyme) => {
    modele.updateHospital.mockRejectedValue(DOUBLON_ACRONYME);

    const res = await request(app)
      .put('/hopitaux/2')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ acronyme, nom: 'Hôpital' });

    expect(res.status).toBe(409);
    expect(res.body.erreur).toBe(`Un hôpital avec l'acronyme « ${acronyme} » existe déjà`);
  });
});

describe('GET /hopitaux/:id/emplacements', () => {
  it('reste public et retourne les emplacements de l’hôpital', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 1, ...HOPITAL });
    modele.findHospitalEmplacements.mockResolvedValue([{ id: 4 }]);

    const res = await request(app).get('/api/hopitaux/1/emplacements');

    expect(res.status).toBe(200);
    expect(res.body.data.emplacements).toEqual([{ id: 4 }]);
  });

  it('retourne 404 si l’hôpital n’existe pas', async () => {
    modele.findHospitalById.mockResolvedValue(undefined);

    const res = await request(app).get('/hopitaux/99/emplacements');

    expect(res.status).toBe(404);
  });
});

describe('GET /hopitaux/:id', () => {
  it('retourne l’hôpital demandé dans le chemin', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, ...HOPITAL });

    const res = await request(app).get('/hopitaux/3');

    expect(res.status).toBe(200);
    expect(modele.findHospitalById).toHaveBeenCalledWith(3);
  });
});
