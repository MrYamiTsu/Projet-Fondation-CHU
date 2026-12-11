import { describe, it, expect, vi, beforeEach } from 'vitest';

import pool from '../../src/db.mjs';
import {
  findHospitalById,
  findAllHospitals,
  findHospitalEmplacements,
  createHospital,
  updateHospital,
  updateHospitalActif,
} from '../../src/models/hopital.mjs';

vi.mock('../../src/db.mjs', () => ({
  default: { query: vi.fn() },
}));

const derniereRequete = () => pool.query.mock.calls.at(-1)[0].replace(/\s+/g, ' ').trim();

describe('hopital.model', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    pool.query.mockResolvedValue({ rows: [] });
  });

  it.each([false, true])('met actif = %s sur l’hôpital et ses emplacements en une seule requête', async (actif) => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 3, actif }] });

    expect(await updateHospitalActif(3, actif)).toEqual({ id: 3, actif });
    expect(pool.query).toHaveBeenCalledOnce();
    expect(pool.query.mock.calls[0][1]).toEqual([actif, 3]);
    expect(derniereRequete()).toMatch(/UPDATE emplacement SET actif = \$1 WHERE composante_id = \(SELECT id FROM hopital_modifie\)/);
  });

  it('retourne l’hôpital demandé par son id', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, nom: 'Hôpital Test' }] });

    expect(await findHospitalById(1)).toEqual({ id: 1, nom: 'Hôpital Test' });
    expect(pool.query.mock.calls[0][1]).toEqual([1]);
  });

  it('retourne undefined si l’hôpital n’existe pas', async () => {
    expect(await findHospitalById(999)).toBeUndefined();
  });

  it('retourne tous les hôpitaux triés par id', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }, { id: 2 }] });

    expect(await findAllHospitals()).toHaveLength(2);
    expect(derniereRequete()).toMatch(/ORDER BY id/);
    expect(pool.query.mock.calls[0][1]).toEqual([false]);
  });

  it('filtre les emplacements par hôpital avec les champs calculés', async () => {
    await findHospitalEmplacements(4);

    const sql = derniereRequete();
    expect(sql).toContain('fl.fl * ff.ff * e.superficie AS superficie_ajuste');
    expect(sql).toContain('calculs.poid_relatif');
    expect(sql).toContain('WHERE emplacement.composante_id = $1 AND ($2 OR emplacement.actif)');
    expect(pool.query.mock.calls[0][1]).toEqual([4, false]);
  });

  const HOPITAL = {
    acronyme: 'HX',
    nom: 'Hôpital X',
    adresse: '1 rue A',
    ville: 'Québec',
    province: 'QC',
    code_postal: 'G1V 4G2',
    latitude: 46.8,
    longitude: -71.2,
    icone: 'fa-solid fa-eye',
    nom_court: 'X',
    specialite: null,
    quartier: 'Montcalm',
  };
  const VALEURS = ['HX', 'Hôpital X', '1 rue A', 'Québec', 'QC', 'G1V 4G2', 46.8, -71.2, 'fa-solid fa-eye', 'X', null, 'Montcalm'];

  it('insère dans la table hopital avec des paramètres', async () => {
    await createHospital(HOPITAL);

    expect(derniereRequete()).toContain(
      'INSERT INTO hopital (acronyme, nom, adresse, ville, province, code_postal, latitude, longitude, icone, nom_court, specialite, quartier)',
    );
    expect(pool.query.mock.calls[0][1]).toEqual(VALEURS);
  });

  it('modifie la table hopital avec des paramètres', async () => {
    await updateHospital(3, HOPITAL);

    expect(derniereRequete()).toContain('UPDATE hopital');
    expect(derniereRequete()).toContain('ville = $4, province = $5, code_postal = $6');
    expect(derniereRequete()).toContain('icone = $9, nom_court = $10, specialite = $11, quartier = $12');
    expect(derniereRequete()).toContain('WHERE id = $13');
    expect(pool.query.mock.calls[0][1]).toEqual([...VALEURS, 3]);
  });
});
