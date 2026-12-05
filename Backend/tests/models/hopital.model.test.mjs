import { describe, it, expect, vi, beforeEach } from 'vitest';

import pool from '../../src/db.mjs';
import {
  findHospitalEmplacements,
  createHospital,
  updateHospital,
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

  it('filtre les emplacements par hôpital avec les champs calculés', async () => {
    await findHospitalEmplacements(4);

    const sql = derniereRequete();
    expect(sql).toContain('fl.fl * ff.ff * e.superficie AS superficie_ajuste');
    expect(sql).toContain('calculs.poid_relatif');
    expect(sql).toContain('WHERE emplacement.composante_id = $1');
    expect(pool.query.mock.calls[0][1]).toEqual([4]);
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
  };
  const VALEURS = ['HX', 'Hôpital X', '1 rue A', 'Québec', 'QC', 'G1V 4G2', 46.8, -71.2];

  it('insère dans la table hopital avec des paramètres', async () => {
    await createHospital(HOPITAL);

    expect(derniereRequete()).toContain(
      'INSERT INTO hopital (acronyme, nom, adresse, ville, province, code_postal, latitude, longitude)',
    );
    expect(pool.query.mock.calls[0][1]).toEqual(VALEURS);
  });

  it('modifie la table hopital avec des paramètres', async () => {
    await updateHospital(3, HOPITAL);

    expect(derniereRequete()).toContain('UPDATE hopital');
    expect(derniereRequete()).toContain('ville = $4, province = $5, code_postal = $6');
    expect(derniereRequete()).toContain('WHERE id = $9');
    expect(pool.query.mock.calls[0][1]).toEqual([...VALEURS, 3]);
  });
});
