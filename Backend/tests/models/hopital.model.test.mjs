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

  it('insère dans la table hopital avec des paramètres', async () => {
    await createHospital('HX', 'Hôpital X');

    expect(derniereRequete()).toContain('INSERT INTO hopital (acronyme, nom)');
    expect(pool.query.mock.calls[0][1]).toEqual(['HX', 'Hôpital X']);
  });

  it('modifie la table hopital avec des paramètres', async () => {
    await updateHospital(3, 'HX', 'Hôpital X');

    expect(derniereRequete()).toContain('UPDATE hopital');
    expect(pool.query.mock.calls[0][1]).toEqual(['HX', 'Hôpital X', 3]);
  });
});
