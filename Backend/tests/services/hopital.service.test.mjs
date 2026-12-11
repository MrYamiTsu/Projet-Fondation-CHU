import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as modele from '../../src/models/hopital.mjs';
import * as hopitalService from '../../src/services/hopital.service.mjs';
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

const ADRESSE = { adresse: '10 Rue de l’Espinay', ville: 'Québec', province: 'QC', code_postal: null };
const POSITION = { latitude: 46.83, longitude: -71.24 };
const HOPITAL_ACTUEL = { id: 3, acronyme: 'HX', nom: 'X', ...ADRESSE, latitude: 46.8, longitude: -71.2 };
const VALIDE = { acronyme: 'HX', nom: 'X', ...ADRESSE, ...POSITION };
const SANS_APPARENCE = { icone: null, nom_court: null, specialite: null, quartier: null };

const doublonAcronyme = () =>
  Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_acronyme_unique_lower' });

beforeEach(() => {
  vi.resetAllMocks();
});

describe('hopitalService.getHospitalById', () => {
  it.each([undefined, 'abc', '0', '1.5'])('refuse l’id invalide %s avec 400', async (id) => {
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

  it.each([
    [false, 'rejects'],
    [true, 'resolves'],
  ])('un hôpital désactivé avec inclureInactifs = %s', async (tous, issue) => {
    modele.findHospitalById.mockResolvedValue({ id: 9, actif: false });

    const resultat = expect(hopitalService.getHospitalById('9', tous))[issue];
    await (tous ? resultat.toMatchObject({ id: 9 }) : resultat.toMatchObject({ status: 404 }));
  });
});

describe('hopitalService.getHospitalEmplacements', () => {
  it('refuse un id invalide avec 400', async () => {
    await expect(hopitalService.getHospitalEmplacements('abc')).rejects.toMatchObject({ status: 400 });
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

    expect(modele.findHospitalEmplacements).toHaveBeenCalledWith(2, undefined);
    expect(resultat).toEqual({ hopital: { id: 2, nom: 'HSFA' }, emplacements: [{ id: 10 }] });
  });
});

describe('hopitalService.addHospital', () => {
  it.each([
    ['un corps absent', undefined],
    ['un acronyme vide', { ...VALIDE, acronyme: '  ' }],
    ['un nom non textuel', { ...VALIDE, nom: 12 }],
    ['un acronyme trop long', { ...VALIDE, acronyme: 'A'.repeat(51) }],
    ['un nom trop long', { ...VALIDE, nom: 'N'.repeat(256) }],
    ['une adresse absente', { ...VALIDE, adresse: undefined }],
    ['une latitude hors limites', { ...VALIDE, latitude: 91 }],
    ['une icône qui n’est pas une classe Font Awesome', { ...VALIDE, icone: 'fa-eye" onmouseover="x' }],
  ])('refuse %s avec 400 sans écrire en base', async (_cas, donnees) => {
    await expect(hopitalService.addHospital(donnees)).rejects.toMatchObject({ status: 400 });
    expect(modele.createHospital).not.toHaveBeenCalled();
  });

  it('accepte les longueurs maximales exactes', async () => {
    modele.createHospital.mockResolvedValue({ id: 1 });

    await expect(
      hopitalService.addHospital({ ...VALIDE, acronyme: 'A'.repeat(50), nom: 'N'.repeat(255), adresse: 'A'.repeat(255) }),
    ).resolves.toEqual({ id: 1 });
  });

  it('crée l’hôpital avec l’adresse nettoyée et les coordonnées saisies', async () => {
    modele.createHospital.mockResolvedValue({ id: 6, acronyme: 'HX', nom: 'Hôpital X' });

    await hopitalService.addHospital({
      acronyme: ' HX ',
      nom: ' Hôpital X ',
      adresse: ' 10 Rue de l’Espinay ',
      ville: ' Québec ',
      province: 'qc',
      code_postal: 'g1j0a4',
      latitude: '46,8123',
      longitude: '-71,2345',
    });

    expect(modele.createHospital).toHaveBeenCalledWith({
      acronyme: 'HX',
      nom: 'Hôpital X',
      ...ADRESSE,
      code_postal: 'G1J 0A4',
      latitude: 46.8123,
      longitude: -71.2345,
      ...SANS_APPARENCE,
    });
  });

  it('enregistre l’apparence nettoyée', async () => {
    modele.createHospital.mockResolvedValue({ id: 6 });

    await hopitalService.addHospital({ ...VALIDE, icone: ' fa-solid fa-eye ', nom_court: ' X ', specialite: '', quartier: 'Montcalm' });

    expect(modele.createHospital.mock.calls[0][0]).toMatchObject({
      icone: 'fa-solid fa-eye',
      nom_court: 'X',
      specialite: null,
      quartier: 'Montcalm',
    });
  });

  it('convertit un acronyme déjà pris en 409', async () => {
    modele.createHospital.mockRejectedValue(doublonAcronyme());

    await expect(hopitalService.addHospital({ ...VALIDE, acronyme: ' chul ' })).rejects.toMatchObject({
      status: 409,
      message: "Un hôpital avec l'acronyme « chul » existe déjà",
    });
  });

  it.each([
    ['une violation d’unicité sur une autre contrainte', Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'hopital_pkey' })],
    ['une autre erreur de base', new Error('panne')],
  ])('laisse passer %s', async (_cas, erreur) => {
    modele.createHospital.mockRejectedValue(erreur);

    await expect(hopitalService.addHospital(VALIDE)).rejects.toBe(erreur);
  });
});

describe('hopitalService.modifyHospital', () => {
  const MODIFICATION = { acronyme: 'HX', nom: 'X', ...POSITION };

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

  it.each([
    ['un acronyme trop long (même validation que la création)', { acronyme: 'A'.repeat(51) }, {}],
    ['une latitude absente, même si l’hôpital a déjà une position', { latitude: undefined }, { message: 'La latitude est obligatoire' }],
    ['une adresse vidée', { adresse: '' }, { message: "L'adresse est obligatoire" }],
    ['une icône invalide', { icone: '<script>' }, {}],
  ])('refuse %s avec 400 sans rien modifier', async (_cas, changement, attendu) => {
    await expect(
      hopitalService.modifyHospital('3', { ...MODIFICATION, ...changement }),
    ).rejects.toMatchObject({ status: 400, ...attendu });
    expect(modele.updateHospital).not.toHaveBeenCalled();
  });

  it('retourne 404 si l’hôpital à modifier n’existe pas', async () => {
    modele.findHospitalById.mockResolvedValue(undefined);

    await expect(
      hopitalService.modifyHospital('99', { ...VALIDE, adresse: 'Ailleurs' }),
    ).rejects.toMatchObject({ status: 404, message: 'Hôpital introuvable' });
    expect(modele.updateHospital).not.toHaveBeenCalled();
  });

  it('garde l’adresse actuelle quand aucune partie de l’adresse n’est fournie', async () => {
    await expect(
      hopitalService.modifyHospital('3', { acronyme: ' HX ', nom: ' X ', latitude: '46,9', longitude: '-71,3' }),
    ).resolves.toEqual({ id: 3 });
    expect(modele.updateHospital).toHaveBeenCalledWith(3, { ...VALIDE, latitude: 46.9, longitude: -71.3, ...SANS_APPARENCE });
  });

  it.each([
    ['la rue', { adresse: '2705 Boulevard Laurier' }],
    ['le code postal', { code_postal: 'G1J 0A4' }],
  ])('change %s en gardant les autres parties actuelles', async (_cas, changement) => {
    await hopitalService.modifyHospital('3', { ...MODIFICATION, ...changement });

    expect(modele.updateHospital).toHaveBeenCalledWith(3, { ...VALIDE, ...changement, ...SANS_APPARENCE });
  });

  it('accepte une ligne sans colonnes ville, province ni code postal (base pas encore migrée)', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, acronyme: 'HX', nom: 'X', adresse: '1 rue A, Québec', latitude: 46.8, longitude: -71.2 });

    await hopitalService.modifyHospital('3', MODIFICATION);

    expect(modele.updateHospital.mock.calls[0][1]).toMatchObject({
      adresse: '1 rue A, Québec',
      ville: null,
      province: null,
      ...POSITION,
    });
  });

  const APPARENCE = { icone: 'fa-solid fa-eye', nom_court: 'X', specialite: 'Ophtalmologie', quartier: 'Montcalm' };

  it('conserve l’apparence actuelle quand elle n’est pas envoyée', async () => {
    modele.findHospitalById.mockResolvedValue({ ...HOPITAL_ACTUEL, ...APPARENCE });

    await hopitalService.modifyHospital('3', MODIFICATION);

    expect(modele.updateHospital.mock.calls[0][1]).toMatchObject(APPARENCE);
  });

  it('efface les champs d’apparence envoyés vides ou à null, et garde les autres', async () => {
    modele.findHospitalById.mockResolvedValue({ ...HOPITAL_ACTUEL, ...APPARENCE });

    await hopitalService.modifyHospital('3', { ...MODIFICATION, icone: '', nom_court: null, quartier: 'Limoilou' });

    expect(modele.updateHospital.mock.calls[0][1]).toMatchObject({
      icone: null,
      nom_court: null,
      specialite: 'Ophtalmologie',
      quartier: 'Limoilou',
    });
  });

  it('convertit un acronyme déjà pris en 409', async () => {
    modele.updateHospital.mockRejectedValue(doublonAcronyme());

    await expect(hopitalService.modifyHospital('3', { ...MODIFICATION, acronyme: 'CHUL' })).rejects.toMatchObject({
      status: 409,
      message: "Un hôpital avec l'acronyme « CHUL » existe déjà",
    });
  });
});

describe('hopitalService.addHospitalImage', () => {
  const fichier = (extra) => ({ buffer: Buffer.from([1]), mimetype: 'image/webp', size: 1, ...extra });

  it.each([
    ['un id invalide', '0', fichier()],
    ['aucun fichier', '3', undefined],
    ['un type non accepté', '3', fichier({ mimetype: 'application/pdf' })],
    ['une image de plus de 4 Mo', '3', fichier({ size: 4 * 1024 * 1024 + 1 })],
  ])('refuse %s avec 400 avant de chercher l’hôpital', async (_cas, id, image) => {
    await expect(hopitalService.addHospitalImage(id, image)).rejects.toMatchObject({ status: 400 });
    expect(modele.findHospitalById).not.toHaveBeenCalled();
  });

  it('accepte une image de 4 Mo pile', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, image_public_id: null });
    cloudinary.uploadImage.mockResolvedValue({ secure_url: 'u', public_id: 'p' });
    modele.updateHospitalImage.mockResolvedValue({ id: 3 });

    await expect(hopitalService.addHospitalImage('3', fichier({ size: 4 * 1024 * 1024 }))).resolves.toEqual({ id: 3 });
    expect(cloudinary.deleteImage).not.toHaveBeenCalled();
  });

  it('garde la photo enregistrée même si l’ancienne ne peut pas être supprimée', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, image_public_id: 'hopitaux/ancienne' });
    cloudinary.uploadImage.mockResolvedValue({ secure_url: 'u', public_id: 'hopitaux/nouvelle' });
    modele.updateHospitalImage.mockResolvedValue({ id: 3, image_url: 'u' });
    cloudinary.deleteImage.mockRejectedValue(new Error('Cloudinary indisponible'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(hopitalService.addHospitalImage('3', fichier())).resolves.toEqual({ id: 3, image_url: 'u' });
  });

  it('renvoie l’erreur de la base après avoir supprimé l’image orpheline', async () => {
    const panne = new Error('BD indisponible');
    modele.findHospitalById.mockResolvedValue({ id: 3, image_public_id: null });
    cloudinary.uploadImage.mockResolvedValue({ secure_url: 'u', public_id: 'hopitaux/orpheline' });
    modele.updateHospitalImage.mockRejectedValue(panne);
    cloudinary.deleteImage.mockRejectedValue(new Error('Cloudinary indisponible'));
    const journal = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(hopitalService.addHospitalImage('3', fichier())).rejects.toBe(panne);
    expect(cloudinary.deleteImage).toHaveBeenCalledWith('hopitaux/orpheline');
    expect(journal).toHaveBeenCalledOnce();
  });
});

describe('hopitalService.deleteHospitalImage', () => {
  it('retire la photo en base même si Cloudinary échoue', async () => {
    modele.findHospitalById.mockResolvedValue({ id: 3, image_public_id: 'hopitaux/photo' });
    modele.updateHospitalImage.mockResolvedValue({ id: 3, image_url: null });
    cloudinary.deleteImage.mockRejectedValue(new Error('Cloudinary indisponible'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(hopitalService.deleteHospitalImage('3')).resolves.toEqual({ id: 3, image_url: null });
    expect(modele.updateHospitalImage).toHaveBeenCalledWith(3, null, null);
  });

  it('refuse un id invalide avec 400', async () => {
    await expect(hopitalService.deleteHospitalImage('abc')).rejects.toMatchObject({ status: 400 });
    expect(modele.findHospitalById).not.toHaveBeenCalled();
  });
});
