import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as hopitalService from '../../src/services/hopital.service.mjs';
import {
  getHospitalById,
  getAllHospitals,
  getHospitalEmplacements,
  locateAddress,
  addHospital,
  modifyHospital,
} from '../../src/controllers/hospital.controller.mjs';

vi.mock('../../src/services/hopital.service.mjs', () => ({
  getHospitalById: vi.fn(),
  getAllHospitals: vi.fn(),
  getHospitalEmplacements: vi.fn(),
  locateAddress: vi.fn(),
  addHospital: vi.fn(),
  modifyHospital: vi.fn(),
}));

const createRes = () => {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

const requete = (extra) => ({ originalUrl: '/hopitaux', method: 'GET', params: {}, ...extra });

describe('hospital.controller', () => {
  let res;
  let next;

  beforeEach(() => {
    vi.clearAllMocks();
    res = createRes();
    next = vi.fn();
  });

  it('getHospitalById lit l’id du chemin et répond au format standard', async () => {
    hopitalService.getHospitalById.mockResolvedValue({ id: 3 });

    await getHospitalById(requete({ originalUrl: '/hopitaux/3', params: { id: '3' } }), res, next);

    expect(hopitalService.getHospitalById).toHaveBeenCalledWith('3');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0]).toEqual({
      success: true,
      statusCode: 200,
      message: 'Hôpital récupéré avec succès',
      timestamp: expect.any(String),
      path: '/hopitaux/3',
      method: 'GET',
      data: { hopital: { id: 3 } },
    });
  });

  it('getAllHospitals retourne la liste et son nombre', async () => {
    hopitalService.getAllHospitals.mockResolvedValue([{ id: 1 }, { id: 2 }]);

    await getAllHospitals(requete(), res, next);

    expect(res.json.mock.calls[0][0].data).toEqual({ hopitaux: [{ id: 1 }, { id: 2 }], count: 2 });
  });

  it('getHospitalEmplacements retourne l’hôpital, ses emplacements et leur nombre', async () => {
    hopitalService.getHospitalEmplacements.mockResolvedValue({
      hopital: { id: 2 },
      emplacements: [{ id: 10 }, { id: 11 }],
    });

    await getHospitalEmplacements(requete({ params: { id: '2' } }), res, next);

    expect(res.json.mock.calls[0][0].data).toEqual({
      hopital: { id: 2 },
      emplacements: [{ id: 10 }, { id: 11 }],
      count: 2,
    });
  });

  it('addHospital transmet le corps au service et répond 201', async () => {
    const body = { acronyme: 'HX', nom: 'Hôpital X' };
    hopitalService.addHospital.mockResolvedValue({ id: 6, ...body });

    await addHospital(requete({ method: 'POST', body }), res, next);

    expect(hopitalService.addHospital).toHaveBeenCalledWith(body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json.mock.calls[0][0]).toMatchObject({
      statusCode: 201,
      message: 'Hôpital créé avec succès',
      data: { hopital: { id: 6, ...body } },
    });
  });

  it('locateAddress transmet le corps au service et répond 200 avec la localisation', async () => {
    const localisation = { adresseTrouvee: '1, Rue A, Québec', latitude: 46.8, longitude: -71.2 };
    hopitalService.locateAddress.mockResolvedValue(localisation);

    await locateAddress(requete({ method: 'POST', body: { adresse: '1 rue A' } }), res, next);

    expect(hopitalService.locateAddress).toHaveBeenCalledWith({ adresse: '1 rue A' });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0]).toMatchObject({
      statusCode: 200,
      message: 'Adresse localisée avec succès',
      data: { localisation },
    });
  });

  it('modifyHospital transmet l’id et le corps puis répond 200', async () => {
    const body = { acronyme: 'HX', nom: 'X' };
    hopitalService.modifyHospital.mockResolvedValue({ id: 3, ...body });

    await modifyHospital(requete({ method: 'PUT', params: { id: '3' }, body }), res, next);

    expect(hopitalService.modifyHospital).toHaveBeenCalledWith('3', body);
    expect(res.json.mock.calls[0][0]).toMatchObject({
      statusCode: 200,
      message: 'Hôpital modifié avec succès',
      data: { hopital: { id: 3, ...body } },
    });
  });

  it.each([
    ['getHospitalById', getHospitalById],
    ['getAllHospitals', getAllHospitals],
    ['getHospitalEmplacements', getHospitalEmplacements],
    ['locateAddress', locateAddress],
    ['addHospital', addHospital],
    ['modifyHospital', modifyHospital],
  ])('%s transmet l’erreur du service au gestionnaire d’erreurs', async (nom, controleur) => {
    const erreur = Object.assign(new Error('refus'), { status: 409 });
    hopitalService[nom].mockRejectedValue(erreur);

    await controleur(requete(), res, next);

    expect(next).toHaveBeenCalledWith(erreur);
    expect(res.json).not.toHaveBeenCalled();
  });
});
