import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as modele from '../../src/models/hopital.mjs';
import * as hopitalService from '../../src/services/hopital.service.mjs';

vi.mock('../../src/models/hopital.mjs', () => ({
  findHospitalById: vi.fn(),
  findAllHospitals: vi.fn(),
  findHospitalEmplacements: vi.fn(),
  createHospital: vi.fn(),
  updateHospital: vi.fn(),
}));

const doublonAcronyme = () =>
  Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_acronyme_unique_lower' });

beforeEach(() => {
  vi.resetAllMocks();
});

describe('hopitalService.getHospitalById', () => {
  it.each([undefined, '', ' ', 'abc', '0', '-2', '1.5'])('refuse l’id invalide %s avec 400', async (id) => {
    await expect(hopitalService.getHospitalById(id)).rejects.toMatchObject({
      status: 400,
      message: 'Veuillez fournir un id valide',
    });
    expect(modele.findHospitalById).not.toHaveBeenCalled();
  });

  it('retourne 404 si l’hôpital n’existe pas', async () => {
    modele.findHospitalById.mockResolvedValue(undefined);

    await expect(hopitalService.getHospitalById('9')).rejects.toMatchObject({
      status: 404,
      message: 'Aucun hôpital trouvé avec cet id',
    });
  });
});

describe('hopitalService.getHospitalEmplacements', () => {
  it.each(['abc', '0', '-2', '1.5'])('refuse l’id invalide %s avec 400', async (id) => {
    await expect(hopitalService.getHospitalEmplacements(id)).rejects.toMatchObject({ status: 400 });
    expect(modele.findHospitalById).not.toHaveBeenCalled();
  });

  it('retourne 404 sans chercher les emplacements d’un hôpital inexistant', async () => {
    modele.findHospitalById.mockResolvedValue(undefined);

    await expect(hopitalService.getHospitalEmplacements('9')).rejects.toMatchObject({
      status: 404,
      message: 'Hôpital introuvable',
    });
    expect(modele.findHospitalEmplacements).not.toHaveBeenCalled();
  });

  it('retourne l’hôpital et ses emplacements', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 2, nom: 'HSFA' });
    modele.findHospitalEmplacements.mockResolvedValue([{ id: 10 }]);

    const resultat = await hopitalService.getHospitalEmplacements('2');

    expect(modele.findHospitalEmplacements).toHaveBeenCalledWith(2);
    expect(resultat).toEqual({ hopital: { id: 2, nom: 'HSFA' }, emplacements: [{ id: 10 }] });
  });
});

describe('hopitalService.addHospital', () => {
  it.each([
    ['un corps absent', undefined],
    ['un acronyme vide', { acronyme: '  ', nom: 'Hôpital' }],
    ['un nom absent', { acronyme: 'HX' }],
    ['un nom non textuel', { acronyme: 'HX', nom: 12 }],
    ['un acronyme trop long', { acronyme: 'A'.repeat(51), nom: 'Hôpital' }],
    ['un nom trop long', { acronyme: 'HX', nom: 'N'.repeat(256) }],
  ])('refuse %s avec 400 sans écrire en base', async (_cas, donnees) => {
    await expect(hopitalService.addHospital(donnees)).rejects.toMatchObject({ status: 400 });
    expect(modele.createHospital).not.toHaveBeenCalled();
  });

  it('accepte les longueurs maximales exactes', async () => {
    modele.createHospital.mockResolvedValue({ id: 1 });

    await expect(
      hopitalService.addHospital({ acronyme: 'A'.repeat(50), nom: 'N'.repeat(255) }),
    ).resolves.toEqual({ id: 1 });
  });

  it('crée l’hôpital avec des valeurs nettoyées', async () => {
    modele.createHospital.mockResolvedValue({ id: 6, acronyme: 'HX', nom: 'Hôpital X' });

    await hopitalService.addHospital({ acronyme: ' HX ', nom: ' Hôpital X ' });

    expect(modele.createHospital).toHaveBeenCalledWith('HX', 'Hôpital X');
  });

  it('convertit un acronyme déjà pris en 409', async () => {
    modele.createHospital.mockRejectedValue(doublonAcronyme());

    await expect(hopitalService.addHospital({ acronyme: ' chul ', nom: 'CHUL' })).rejects.toMatchObject({
      status: 409,
      message: "Un hôpital avec l'acronyme « chul » existe déjà",
    });
  });

  it('laisse passer une violation d’unicité sur une autre contrainte', async () => {
    const autre = Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_pkey' });
    modele.createHospital.mockRejectedValue(autre);

    await expect(hopitalService.addHospital({ acronyme: 'HX', nom: 'X' })).rejects.toBe(autre);
  });

  it('laisse passer une autre erreur de base', async () => {
    const panne = new Error('panne');
    modele.createHospital.mockRejectedValue(panne);

    await expect(hopitalService.addHospital({ acronyme: 'HX', nom: 'X' })).rejects.toBe(panne);
  });
});

describe('hopitalService.modifyHospital', () => {
  it('refuse un id invalide avant de valider les données', async () => {
    await expect(hopitalService.modifyHospital('abc', {})).rejects.toMatchObject({
      status: 400,
      message: "Identifiant d'hôpital invalide",
    });
    expect(modele.updateHospital).not.toHaveBeenCalled();
  });

  it('applique la même validation que la création', async () => {
    await expect(
      hopitalService.modifyHospital('1', { acronyme: 'A'.repeat(51), nom: 'X' }),
    ).rejects.toMatchObject({ status: 400 });
    expect(modele.updateHospital).not.toHaveBeenCalled();
  });

  it('retourne 404 si l’hôpital à modifier n’existe pas', async () => {
    modele.updateHospital.mockResolvedValue(undefined);

    await expect(hopitalService.modifyHospital('99', { acronyme: 'HX', nom: 'X' })).rejects.toMatchObject({
      status: 404,
      message: 'Hôpital introuvable',
    });
  });

  it('modifie l’hôpital avec des valeurs nettoyées', async () => {
    modele.updateHospital.mockResolvedValue({ id: 3, acronyme: 'HX', nom: 'X' });

    await expect(hopitalService.modifyHospital('3', { acronyme: ' HX ', nom: ' X ' })).resolves.toEqual({
      id: 3,
      acronyme: 'HX',
      nom: 'X',
    });
    expect(modele.updateHospital).toHaveBeenCalledWith(3, 'HX', 'X');
  });

  it('convertit un acronyme déjà pris par un autre hôpital en 409', async () => {
    modele.updateHospital.mockRejectedValue(doublonAcronyme());

    await expect(hopitalService.modifyHospital('3', { acronyme: 'CHUL', nom: 'X' })).rejects.toMatchObject({
      status: 409,
    });
  });
});
