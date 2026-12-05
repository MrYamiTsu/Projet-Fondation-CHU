import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as modele from '../../src/models/hopital.mjs';
import {
  getHospitalById,
  getHospitalEmplacements,
  addHospital,
  modifyHospital,
} from '../../src/controllers/hospital.controller.mjs';

vi.mock('../../src/models/hopital.mjs', () => ({
  findHospitalById: vi.fn(),
  findAllHospitals: vi.fn(),
  findHospitalEmplacements: vi.fn(),
  createHospital: vi.fn(),
  updateHospital: vi.fn(),
}));

const createRes = () => {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('hospital.controller', () => {
  let res;
  let next;

  beforeEach(() => {
    vi.clearAllMocks();
    res = createRes();
    next = vi.fn();
  });

  describe('getHospitalById', () => {
    it('lit l’id dans le chemin de la route', async () => {
      modele.findHospitalById.mockResolvedValue({ id: 3, acronyme: 'CHUL', nom: 'CHUL' });

      await getHospitalById({ params: { id: '3' }, query: {} }, res, next);

      expect(modele.findHospitalById).toHaveBeenCalledWith(3);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].data.hopital.id).toBe(3);
    });
  });

  describe('getHospitalEmplacements', () => {
    it.each(['abc', '0', '-2', '1.5'])('refuse l’id invalide %s avec 400', async (id) => {
      await getHospitalEmplacements({ params: { id } }, res, next);

      expect(next.mock.calls[0][0].status).toBe(400);
      expect(modele.findHospitalById).not.toHaveBeenCalled();
    });

    it('retourne 404 si l’hôpital n’existe pas, sans chercher ses emplacements', async () => {
      modele.findHospitalById.mockResolvedValue(undefined);

      await getHospitalEmplacements({ params: { id: '9' } }, res, next);

      expect(next.mock.calls[0][0].status).toBe(404);
      expect(modele.findHospitalEmplacements).not.toHaveBeenCalled();
    });

    it('retourne l’hôpital, ses emplacements et leur nombre', async () => {
      modele.findHospitalById.mockResolvedValue({ id: 2, nom: 'HSFA' });
      modele.findHospitalEmplacements.mockResolvedValue([{ id: 10 }, { id: 11 }]);

      await getHospitalEmplacements({ params: { id: '2' } }, res, next);

      expect(modele.findHospitalEmplacements).toHaveBeenCalledWith(2);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json.mock.calls[0][0].data).toEqual({
        hopital: { id: 2, nom: 'HSFA' },
        emplacements: [{ id: 10 }, { id: 11 }],
        count: 2,
      });
    });
  });

  describe('addHospital', () => {
    it.each([
      ['un corps absent', undefined],
      ['un acronyme vide', { acronyme: '  ', nom: 'Hôpital' }],
      ['un nom absent', { acronyme: 'HX' }],
      ['un nom non textuel', { acronyme: 'HX', nom: 12 }],
      ['un acronyme trop long', { acronyme: 'A'.repeat(51), nom: 'Hôpital' }],
      ['un nom trop long', { acronyme: 'HX', nom: 'N'.repeat(256) }],
    ])('refuse %s avec 400 sans écrire en base', async (_cas, body) => {
      await addHospital({ body }, res, next);

      expect(next.mock.calls[0][0].status).toBe(400);
      expect(modele.createHospital).not.toHaveBeenCalled();
    });

    it('accepte les longueurs maximales exactes', async () => {
      modele.createHospital.mockResolvedValue({ id: 1 });

      await addHospital({ body: { acronyme: 'A'.repeat(50), nom: 'N'.repeat(255) } }, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('crée l’hôpital avec des valeurs nettoyées et retourne 201', async () => {
      modele.createHospital.mockResolvedValue({ id: 6, acronyme: 'HX', nom: 'Hôpital X' });

      await addHospital({ body: { acronyme: ' HX ', nom: ' Hôpital X ' } }, res, next);

      expect(modele.createHospital).toHaveBeenCalledWith('HX', 'Hôpital X');
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json.mock.calls[0][0].data.hopital).toEqual({ id: 6, acronyme: 'HX', nom: 'Hôpital X' });
    });

    it('transmet une erreur de base au gestionnaire d’erreurs', async () => {
      const panne = new Error('panne');
      modele.createHospital.mockRejectedValue(panne);

      await addHospital({ body: { acronyme: 'HX', nom: 'Hôpital X' } }, res, next);

      expect(next).toHaveBeenCalledWith(panne);
    });
  });

  describe('modifyHospital', () => {
    it('applique la même validation que la création', async () => {
      await modifyHospital({ params: { id: '1' }, body: { acronyme: 'A'.repeat(51), nom: 'X' } }, res, next);

      expect(next.mock.calls[0][0].status).toBe(400);
      expect(modele.updateHospital).not.toHaveBeenCalled();
    });

    it('retourne 404 si l’hôpital à modifier n’existe pas', async () => {
      modele.updateHospital.mockResolvedValue(undefined);

      await modifyHospital({ params: { id: '99' }, body: { acronyme: 'HX', nom: 'X' } }, res, next);

      expect(next.mock.calls[0][0].status).toBe(404);
    });
  });
});
