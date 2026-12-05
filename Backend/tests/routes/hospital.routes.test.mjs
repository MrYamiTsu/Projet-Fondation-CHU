import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import * as modele from '../../src/models/hopital.mjs';
import { geocoderAdresse } from '../../src/utils/geocodage.mjs';

vi.mock('../../src/models/hopital.mjs', () => ({
  findHospitalById: vi.fn(),
  findAllHospitals: vi.fn(),
  findHospitalEmplacements: vi.fn(),
  createHospital: vi.fn(),
  updateHospital: vi.fn(),
}));

vi.mock('../../src/utils/geocodage.mjs', () => ({
  geocoderAdresse: vi.fn(),
}));

const erreurGeocodage = (status, message) => Object.assign(new Error(message), { status, expose: true });

const SECRET = 'secret-de-test';
const ADRESSE = { adresse: '1 rue A', ville: 'Québec', province: 'QC', code_postal: null };
const HOPITAL = { acronyme: 'HX', nom: 'Hôpital X', ...ADRESSE };
const POSITION = { adresseTrouvee: '1, Rue A, Québec, Canada', latitude: 46.8, longitude: -71.2 };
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
  geocoderAdresse.mockResolvedValue(POSITION);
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
      .send({ acronyme, nom: 'Hôpital', ...ADRESSE });

    expect(res.status).toBe(409);
    expect(res.body.erreur).toBe(`Un hôpital avec l'acronyme « ${acronyme} » existe déjà`);
  });

  it('retourne 400 sans adresse', async () => {
    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ acronyme: 'HX', nom: 'Hôpital X' });

    expect(res.status).toBe(400);
    expect(res.body.erreur).toBe("L'adresse est obligatoire");
    expect(modele.createHospital).not.toHaveBeenCalled();
  });

  it('retourne 400 pour une province hors de la liste, sans géocoder', async () => {
    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...HOPITAL, province: 'XX' });

    expect(res.status).toBe(400);
    expect(res.body.erreur).toBe('Choisissez une province ou un territoire du Canada');
    expect(geocoderAdresse).not.toHaveBeenCalled();
  });

  it('enregistre les coordonnées saisies sans géocoder et normalise le code postal', async () => {
    modele.createHospital.mockImplementation(async (valeurs) => ({ id: 9, ...valeurs }));

    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...HOPITAL, code_postal: 'g1v4g2', latitude: '46,7725', longitude: '-71,2785' });

    expect(res.status).toBe(201);
    expect(res.body.data.hopital).toEqual({
      id: 9,
      ...HOPITAL,
      code_postal: 'G1V 4G2',
      latitude: 46.7725,
      longitude: -71.2785,
    });
    expect(geocoderAdresse).not.toHaveBeenCalled();
  });

  it('enregistre les coordonnées trouvées et les renvoie dans data.hopital', async () => {
    modele.createHospital.mockImplementation(async (valeurs) => ({ id: 8, ...valeurs }));

    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send(HOPITAL);

    expect(res.status).toBe(201);
    expect(res.body.data.hopital).toEqual({ id: 8, ...HOPITAL, latitude: 46.8, longitude: -71.2 });
  });

  it('retourne le message clair du géocodage indisponible au lieu d’une erreur interne', async () => {
    geocoderAdresse.mockRejectedValue(erreurGeocodage(503, 'Le service de localisation ne répond pas.'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app)
      .post('/hopitaux')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send(HOPITAL);

    expect(res.status).toBe(503);
    expect(res.body.erreur).toBe('Le service de localisation ne répond pas.');
    expect(modele.createHospital).not.toHaveBeenCalled();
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

describe('POST /hopitaux/geocodage', () => {
  it('retourne 401 sans jeton et 403 pour un non-administrateur, sans géocoder', async () => {
    const sansJeton = await request(app).post('/hopitaux/geocodage').send(ADRESSE);
    const utilisateur = await request(app)
      .post('/hopitaux/geocodage')
      .set('Authorization', `Bearer ${tokenUser}`)
      .send(ADRESSE);

    expect(sansJeton.status).toBe(401);
    expect(utilisateur.status).toBe(403);
    expect(geocoderAdresse).not.toHaveBeenCalled();
  });

  it('retourne la position trouvée sous /api/hopitaux/geocodage', async () => {
    const res = await request(app)
      .post('/api/hopitaux/geocodage')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send(ADRESSE);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ localisation: POSITION });
    expect(geocoderAdresse).toHaveBeenCalledWith(ADRESSE);
  });

  it('retourne 400 avec le message clair pour une adresse introuvable', async () => {
    geocoderAdresse.mockRejectedValue(erreurGeocodage(400, 'Adresse introuvable au Canada.'));

    const res = await request(app)
      .post('/hopitaux/geocodage')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...ADRESSE, adresse: 'Nulle part' });

    expect(res.status).toBe(400);
    expect(res.body.erreur).toBe('Adresse introuvable au Canada.');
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
    modele.findHospitalById.mockResolvedValue({ id: 2, ...HOPITAL });
    modele.updateHospital.mockRejectedValue(DOUBLON_ACRONYME);

    const res = await request(app)
      .put('/hopitaux/2')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ acronyme, nom: 'Hôpital' });

    expect(res.status).toBe(409);
    expect(res.body.erreur).toBe(`Un hôpital avec l'acronyme « ${acronyme} » existe déjà`);
  });
});

describe('PUT /hopitaux/:id coordonnées', () => {
  it('utilise les coordonnées saisies sans géocoder', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 2, ...HOPITAL, latitude: 46.8, longitude: -71.2 });
    modele.updateHospital.mockImplementation(async (id, valeurs) => ({ id, ...valeurs }));

    const res = await request(app)
      .put('/hopitaux/2')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...HOPITAL, adresse: '2 rue B', latitude: 46.81, longitude: -71.21 });

    expect(res.status).toBe(200);
    expect(res.body.data.hopital).toMatchObject({ adresse: '2 rue B', latitude: 46.81, longitude: -71.21 });
    expect(geocoderAdresse).not.toHaveBeenCalled();
  });

  it('retourne 400 avec une seule coordonnée', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 2, ...HOPITAL });

    const res = await request(app)
      .put('/hopitaux/2')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ ...HOPITAL, latitude: 46.81 });

    expect(res.status).toBe(400);
    expect(res.body.erreur).toBe('Indiquez la latitude et la longitude, ou laissez les deux vides');
    expect(modele.updateHospital).not.toHaveBeenCalled();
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
