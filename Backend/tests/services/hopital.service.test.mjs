import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as modele from '../../src/models/hopital.mjs';
import * as hopitalService from '../../src/services/hopital.service.mjs';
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

const ADRESSE = { adresse: '10 Rue de l’Espinay', ville: 'Québec', province: 'QC', code_postal: null };
const POSITION = { adresseTrouvee: '10, Rue de l’Espinay, Québec, Canada', latitude: 46.83, longitude: -71.24 };
const HOPITAL_ACTUEL = { id: 3, acronyme: 'HX', nom: 'X', ...ADRESSE, latitude: 46.8, longitude: -71.2 };
const VALIDE = { acronyme: 'HX', nom: 'X', ...ADRESSE };

const doublonAcronyme = () =>
  Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_acronyme_unique_lower' });

beforeEach(() => {
  vi.resetAllMocks();
  geocoderAdresse.mockResolvedValue(POSITION);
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
    ['un acronyme vide', { ...VALIDE, acronyme: '  ' }],
    ['un nom absent', { ...VALIDE, nom: undefined }],
    ['un nom non textuel', { ...VALIDE, nom: 12 }],
    ['un acronyme trop long', { ...VALIDE, acronyme: 'A'.repeat(51) }],
    ['un nom trop long', { ...VALIDE, nom: 'N'.repeat(256) }],
    ['une adresse absente', { ...VALIDE, adresse: undefined }],
    ['une adresse non textuelle', { ...VALIDE, adresse: 12 }],
    ['une ville vide', { ...VALIDE, ville: ' ' }],
    ['une province inconnue', { ...VALIDE, province: 'XX' }],
    ['un code postal mal formé', { ...VALIDE, code_postal: '12345' }],
    ['une latitude hors limites', { ...VALIDE, latitude: 91, longitude: 0 }],
    ['une seule coordonnée', { ...VALIDE, longitude: -71 }],
  ])('refuse %s avec 400 sans géocoder ni écrire en base', async (_cas, donnees) => {
    await expect(hopitalService.addHospital(donnees)).rejects.toMatchObject({ status: 400 });
    expect(geocoderAdresse).not.toHaveBeenCalled();
    expect(modele.createHospital).not.toHaveBeenCalled();
  });

  it('accepte les longueurs maximales exactes', async () => {
    modele.createHospital.mockResolvedValue({ id: 1 });

    await expect(
      hopitalService.addHospital({ ...VALIDE, acronyme: 'A'.repeat(50), nom: 'N'.repeat(255), adresse: 'A'.repeat(255) }),
    ).resolves.toEqual({ id: 1 });
  });

  it('géocode l’adresse structurée nettoyée puis crée l’hôpital avec ses coordonnées', async () => {
    modele.createHospital.mockResolvedValue({ id: 6, acronyme: 'HX', nom: 'Hôpital X' });

    await hopitalService.addHospital({
      acronyme: ' HX ',
      nom: ' Hôpital X ',
      adresse: ' 10 Rue de l’Espinay ',
      ville: ' Québec ',
      province: 'qc',
      code_postal: 'g1j0a4',
      latitude: '',
      longitude: '',
    });

    const adresse = { ...ADRESSE, code_postal: 'G1J 0A4' };
    expect(geocoderAdresse).toHaveBeenCalledWith(adresse);
    expect(modele.createHospital).toHaveBeenCalledWith({
      acronyme: 'HX',
      nom: 'Hôpital X',
      ...adresse,
      latitude: 46.83,
      longitude: -71.24,
    });
  });

  it('utilise les coordonnées saisies telles quelles, sans géocoder', async () => {
    modele.createHospital.mockResolvedValue({ id: 6 });

    await hopitalService.addHospital({ ...VALIDE, latitude: '46,8123', longitude: '-71,2345' });

    expect(geocoderAdresse).not.toHaveBeenCalled();
    expect(modele.createHospital).toHaveBeenCalledWith({ ...VALIDE, latitude: 46.8123, longitude: -71.2345 });
  });

  it('n’écrit rien si le géocodage échoue', async () => {
    const introuvable = Object.assign(new Error('Adresse introuvable'), { status: 400 });
    geocoderAdresse.mockRejectedValue(introuvable);

    await expect(hopitalService.addHospital(VALIDE)).rejects.toBe(introuvable);
    expect(modele.createHospital).not.toHaveBeenCalled();
  });

  it('convertit un acronyme déjà pris en 409', async () => {
    modele.createHospital.mockRejectedValue(doublonAcronyme());

    await expect(hopitalService.addHospital({ ...VALIDE, acronyme: ' chul ' })).rejects.toMatchObject({
      status: 409,
      message: "Un hôpital avec l'acronyme « chul » existe déjà",
    });
  });

  it('laisse passer une violation d’unicité sur une autre contrainte', async () => {
    const autre = Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_pkey' });
    modele.createHospital.mockRejectedValue(autre);

    await expect(hopitalService.addHospital(VALIDE)).rejects.toBe(autre);
  });

  it('laisse passer une autre erreur de base', async () => {
    const panne = new Error('panne');
    modele.createHospital.mockRejectedValue(panne);

    await expect(hopitalService.addHospital(VALIDE)).rejects.toBe(panne);
  });
});

describe('hopitalService.modifyHospital', () => {
  beforeEach(() => {
    modele.findHospitalById.mockResolvedValue(HOPITAL_ACTUEL);
    modele.updateHospital.mockResolvedValue({ id: 3 });
  });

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

  it('retourne 404 si l’hôpital à modifier n’existe pas, sans géocoder', async () => {
    modele.findHospitalById.mockResolvedValue(undefined);

    await expect(
      hopitalService.modifyHospital('99', { ...VALIDE, adresse: 'Ailleurs' }),
    ).rejects.toMatchObject({ status: 404, message: 'Hôpital introuvable' });
    expect(geocoderAdresse).not.toHaveBeenCalled();
    expect(modele.updateHospital).not.toHaveBeenCalled();
  });

  it('garde l’adresse et les coordonnées actuelles quand aucune partie de l’adresse n’est fournie', async () => {
    await expect(hopitalService.modifyHospital('3', { acronyme: ' HX ', nom: ' X ' })).resolves.toEqual({ id: 3 });
    expect(geocoderAdresse).not.toHaveBeenCalled();
    expect(modele.updateHospital).toHaveBeenCalledWith(3, { ...VALIDE, latitude: 46.8, longitude: -71.2 });
  });

  it('ne regéocode pas une adresse inchangée, même saisie autrement', async () => {
    await hopitalService.modifyHospital('3', {
      ...VALIDE,
      nom: 'Nouveau nom',
      adresse: ` ${ADRESSE.adresse} `,
      province: 'qc',
      code_postal: '',
    });

    expect(geocoderAdresse).not.toHaveBeenCalled();
    expect(modele.updateHospital.mock.calls[0][1]).toMatchObject({ latitude: 46.8, longitude: -71.2 });
  });

  it.each([
    ['la rue', { adresse: '2705 Boulevard Laurier' }],
    ['la ville', { ville: 'Lévis' }],
    ['la province', { province: 'ON' }],
    ['le code postal', { code_postal: 'G1J 0A4' }],
  ])('regéocode quand %s change, en gardant les autres parties actuelles', async (_cas, changement) => {
    await hopitalService.modifyHospital('3', { acronyme: 'HX', nom: 'X', ...changement });

    const attendue = { ...ADRESSE, ...changement };
    expect(geocoderAdresse).toHaveBeenCalledWith(attendue);
    expect(modele.updateHospital).toHaveBeenCalledWith(3, { acronyme: 'HX', nom: 'X', ...attendue, latitude: 46.83, longitude: -71.24 });
  });

  it('utilise les coordonnées saisies sans géocoder, même si l’adresse change', async () => {
    await hopitalService.modifyHospital('3', { ...VALIDE, ville: 'Lévis', latitude: 46.7, longitude: '-71,1' });

    expect(geocoderAdresse).not.toHaveBeenCalled();
    expect(modele.updateHospital.mock.calls[0][1]).toMatchObject({ ville: 'Lévis', latitude: 46.7, longitude: -71.1 });
  });

  it('remplace les coordonnées par celles saisies quand l’adresse ne change pas', async () => {
    await hopitalService.modifyHospital('3', { acronyme: 'HX', nom: 'X', latitude: '46.9', longitude: '-71.3' });

    expect(geocoderAdresse).not.toHaveBeenCalled();
    expect(modele.updateHospital).toHaveBeenCalledWith(3, { ...VALIDE, latitude: 46.9, longitude: -71.3 });
  });

  it.each([
    ['sans adresse envoyée', {}],
    ['avec la même adresse', ADRESSE],
  ])('géocode l’adresse existante d’un hôpital encore sans coordonnées (%s)', async (_cas, adresse) => {
    modele.findHospitalById.mockResolvedValue({ ...HOPITAL_ACTUEL, latitude: null, longitude: null });

    await hopitalService.modifyHospital('3', { acronyme: 'HX', nom: 'X', ...adresse });

    expect(geocoderAdresse).toHaveBeenCalledWith(ADRESSE);
    expect(modele.updateHospital.mock.calls[0][1]).toMatchObject({ ...ADRESSE, latitude: 46.83, longitude: -71.24 });
  });

  it('ne géocode rien pour un hôpital sans adresse ni coordonnées quand aucune adresse n’est envoyée', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, acronyme: 'HX', nom: 'X', adresse: null, latitude: null, longitude: null });

    await hopitalService.modifyHospital('3', { acronyme: 'HX', nom: 'X' });

    expect(geocoderAdresse).not.toHaveBeenCalled();
    expect(modele.updateHospital.mock.calls[0][1]).toMatchObject({
      adresse: null,
      ville: null,
      province: null,
      code_postal: null,
      latitude: null,
      longitude: null,
    });
  });

  it('accepte une ligne sans colonnes ville, province ni code postal (base pas encore migrée)', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, acronyme: 'HX', nom: 'X', adresse: '1 rue A, Québec', latitude: 46.8, longitude: -71.2 });

    await hopitalService.modifyHospital('3', { acronyme: 'HX', nom: 'X' });

    expect(geocoderAdresse).not.toHaveBeenCalled();
    expect(modele.updateHospital.mock.calls[0][1]).toMatchObject({ adresse: '1 rue A, Québec', ville: null, province: null });
  });

  it.each([
    ['une adresse vide', { adresse: '' }, "L'adresse est obligatoire"],
    ['une ville vidée', { ville: '' }, 'La ville est obligatoire'],
    ['une province inconnue', { province: 'XX' }, 'Choisissez une province ou un territoire du Canada'],
  ])('refuse %s en modification', async (_cas, changement, message) => {
    await expect(
      hopitalService.modifyHospital('3', { acronyme: 'HX', nom: 'X', ...changement }),
    ).rejects.toMatchObject({ status: 400, message });
    expect(modele.updateHospital).not.toHaveBeenCalled();
  });

  it('convertit un acronyme déjà pris par un autre hôpital en 409', async () => {
    modele.updateHospital.mockRejectedValue(doublonAcronyme());

    await expect(hopitalService.modifyHospital('3', { acronyme: 'CHUL', nom: 'X' })).rejects.toMatchObject({
      status: 409,
    });
  });
});

describe('hopitalService.locateAddress', () => {
  it.each([
    ['une adresse absente', {}],
    ['une ville absente', { adresse: '1 rue A', province: 'QC' }],
  ])('refuse %s sans appeler le géocodeur', async (_cas, donnees) => {
    await expect(hopitalService.locateAddress(donnees)).rejects.toMatchObject({ status: 400 });
    expect(geocoderAdresse).not.toHaveBeenCalled();
  });

  it('géocode l’adresse structurée nettoyée et retourne la position trouvée', async () => {
    await expect(
      hopitalService.locateAddress({ ...ADRESSE, adresse: ` ${ADRESSE.adresse} `, code_postal: ' ' }),
    ).resolves.toEqual(POSITION);
    expect(geocoderAdresse).toHaveBeenCalledWith(ADRESSE);
  });
});
