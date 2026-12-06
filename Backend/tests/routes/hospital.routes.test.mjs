import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import * as modele from '../../src/models/hopital.mjs';
import * as cloudinary from '../../src/utils/cloudinary.mjs';

vi.mock('../../src/models/hopital.mjs', () => ({
  findHospitalById: vi.fn(),
  findAllHospitals: vi.fn(),
  findHospitalEmplacements: vi.fn(),
  createHospital: vi.fn(),
  updateHospital: vi.fn(),
  updateHospitalImage: vi.fn(),
}));

vi.mock('../../src/utils/cloudinary.mjs', async (importOriginal) => ({
  ...(await importOriginal()),
  uploadImage: vi.fn(),
  deleteImage: vi.fn(),
}));

const SECRET = 'secret-de-test';
const ADRESSE = { adresse: '1 rue A', ville: 'Québec', province: 'QC', code_postal: null };
const POSITION = { latitude: 46.8, longitude: -71.2 };
const HOPITAL = { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE, ...POSITION };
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

  it('retourne 409 avec un message clair pour un acronyme déjà pris', async () => {
    modele.createHospital.mockRejectedValue(DOUBLON_ACRONYME);

    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...HOPITAL, acronyme: 'CHUL' });

    expect(res.status).toBe(409);
    expect(res.body.erreur).toBe("Un hôpital avec l'acronyme « CHUL » existe déjà");
  });

  it('garde le message générique pour une erreur 500 non prévue', async () => {
    modele.createHospital.mockRejectedValue(new Error('détail SQL interne'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send(HOPITAL);

    expect(res.status).toBe(500);
    expect(res.body.erreur).toBe('Une erreur interne est survenue.');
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

  it('retourne 200 et enregistre les nouvelles coordonnées quand un admin modifie un hôpital', async () => {
    const nouvellePosition = { latitude: 46.81, longitude: -71.21 };
    modele.findHospitalById.mockResolvedValue({ id: 1, ...HOPITAL });
    modele.updateHospital.mockResolvedValue({ id: 1, ...HOPITAL, ...nouvellePosition });

    const res = await request(app)
      .put('/api/hopitaux/1')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...HOPITAL, ...nouvellePosition });

    expect(res.status).toBe(200);
    expect(modele.updateHospital).toHaveBeenCalledWith(1, expect.objectContaining(nouvellePosition));
    expect(res.body.data.hopital.latitude).toBe(46.81);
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
});

describe('GET /hopitaux/:id', () => {
  it('retourne l’hôpital demandé dans le chemin', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, ...HOPITAL });

    const res = await request(app).get('/hopitaux/3');

    expect(res.status).toBe(200);
    expect(modele.findHospitalById).toHaveBeenCalledWith(3);
  });
});

describe('PUT /hopitaux/:id/image', () => {
  const PNG = Buffer.from([1, 2, 3]);
  const envoyer = (token = tokenAdmin, id = '3') => {
    const requete = request(app).put(`/api/hopitaux/${id}/image`);
    return token ? requete.set('Authorization', `Bearer ${token}`) : requete;
  };
  const avecPng = (requete) => requete.attach('image', PNG, { filename: 'hx.png', contentType: 'image/png' });

  it.each([
    ['sans jeton', () => null, 401],
    ['pour un utilisateur non administrateur', () => tokenUser, 403],
  ])('refuse l’envoi %s', async (_cas, jeton, status) => {
    const res = await avecPng(envoyer(jeton()));

    expect(res.status).toBe(status);
    expect(cloudinary.uploadImage).not.toHaveBeenCalled();
  });

  it('enregistre la photo dans le dossier hopitaux et supprime l’ancienne', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, image_public_id: 'hopitaux/ancienne' });
    cloudinary.uploadImage.mockResolvedValue({ secure_url: 'https://img/nouvelle.png', public_id: 'hopitaux/nouvelle' });
    modele.updateHospitalImage.mockResolvedValue({ id: 3, image_url: 'https://img/nouvelle.png' });
    cloudinary.deleteImage.mockResolvedValue({ result: 'ok' });

    const res = await avecPng(envoyer());

    expect(res.status).toBe(200);
    expect(res.body.data.hopital).toEqual({ id: 3, image_url: 'https://img/nouvelle.png' });
    expect(cloudinary.uploadImage).toHaveBeenCalledWith(PNG, 'hopitaux');
    expect(modele.updateHospitalImage).toHaveBeenCalledWith(3, 'https://img/nouvelle.png', 'hopitaux/nouvelle');
    expect(cloudinary.deleteImage).toHaveBeenCalledWith('hopitaux/ancienne');
  });

  it('répond 404 pour un hôpital inexistant, sans envoyer l’image', async () => {
    modele.findHospitalById.mockResolvedValue(undefined);

    const res = await avecPng(envoyer());

    expect(res.status).toBe(404);
    expect(res.body.erreur).toBe('Hôpital introuvable');
    expect(cloudinary.uploadImage).not.toHaveBeenCalled();
  });
});

describe('DELETE /hopitaux/:id/image', () => {
  const retirer = (token = tokenAdmin) =>
    request(app).delete('/hopitaux/3/image').set('Authorization', `Bearer ${token}`);

  it('vide les colonnes image puis supprime la photo Cloudinary', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, image_public_id: 'hopitaux/photo' });
    modele.updateHospitalImage.mockResolvedValue({ id: 3, image_url: null });
    cloudinary.deleteImage.mockResolvedValue({ result: 'ok' });

    const res = await retirer();

    expect(res.status).toBe(200);
    expect(modele.updateHospitalImage).toHaveBeenCalledWith(3, null, null);
    expect(cloudinary.deleteImage).toHaveBeenCalledWith('hopitaux/photo');
  });

  it('retourne 403 pour un utilisateur non administrateur', async () => {
    const res = await retirer(tokenUser);

    expect(res.status).toBe(403);
    expect(modele.findHospitalById).not.toHaveBeenCalled();
  });

  it.each([
    ['un hôpital inexistant', undefined, 'Hôpital introuvable'],
    ['un hôpital sans photo', { id: 3, image_public_id: null }, "Cet hôpital n'a pas d'image"],
  ])('retourne 404 pour %s, sans appeler Cloudinary', async (_cas, hopital, message) => {
    modele.findHospitalById.mockResolvedValue(hopital);

    const res = await retirer();

    expect(res.status).toBe(404);
    expect(res.body.erreur).toBe(message);
    expect(modele.updateHospitalImage).not.toHaveBeenCalled();
    expect(cloudinary.deleteImage).not.toHaveBeenCalled();
  });
});
