import { describe, it, expect, vi, beforeEach } from 'vitest';

import pool from '../../src/db.mjs';
import {
  updatePlotActif,
  createPlot,
  updatePlot,
  findPlotById,
  findAllPlots,
  findPlotByLieu,
} from '../../src/models/emplacement.mjs';

vi.mock('../../src/db.mjs', () => ({
  default: {
    query: vi.fn(),
    connect: vi.fn(),
  },
}));

describe('emplacement.model', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('lectures avec champs calculés', () => {
    const verifierCalcul = (sql) => {
      const propre = sql.replace(/\s+/g, ' ');
      expect(propre).toContain('fl.fl * ff.ff * e.superficie AS superficie_ajuste');
      expect(propre).toContain(
        'superficie_ajuste / NULLIF(SUM(superficie_ajuste) OVER (), 0) AS poid_relatif',
      );
      expect(propre).toContain(
        'emplacement.*, hopital.acronyme, calculs.superficie_ajuste, calculs.poid_relatif',
      );
    };

    it('findPlotById calcule le poids sur tous les emplacements, pas seulement celui demandé', async () => {
      pool.query.mockResolvedValue({ rows: [{ id: 5 }] });
      await findPlotById(5);
      const sql = pool.query.mock.calls[0][0].replace(/\s+/g, ' ');
      verifierCalcul(sql);
      expect(sql.indexOf('WHERE emplacement.id = $1')).toBeGreaterThan(sql.indexOf('OVER ()'));
    });
  });

  describe('écritures', () => {
    const donnees = {
      composante_id: 1,
      lieu_specifique: 'Hall',
      superficie: 250,
      fl_id: 6,
      ff_id: 8,
      superficie_ajuste: 1,
      poid_relatif: 99,
    };

    it('createPlot n’écrit pas les champs calculés et renvoie la ligne recalculée', async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [{ id: 42 }] })
        .mockResolvedValueOnce({ rows: [{ id: 42, superficie_ajuste: 875 }] });

      const resultat = await createPlot(donnees);

      const [insert, valeurs] = pool.query.mock.calls[0];
      expect(insert).not.toMatch(/superficie_ajuste|poid_relatif/);
      expect(valeurs).not.toContain(99);
      expect(pool.query.mock.calls[1][1]).toEqual([42]);
      expect(resultat).toEqual({ id: 42, superficie_ajuste: 875 });
    });

    it('updatePlot renvoie undefined si l’emplacement n’existe pas', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      await expect(updatePlot(99, donnees)).resolves.toBeUndefined();
      expect(pool.query).toHaveBeenCalledOnce();
    });
  });

  it.each([
    ['findAllPlots', () => findAllPlots(), /WHERE \$1 OR \(hopital\.actif IS NOT FALSE AND emplacement\.actif\)/],
    ['findPlotByLieu', () => findPlotByLieu('aile'), /ILIKE \$1 AND emplacement\.actif/],
  ])('%s exclut les emplacements inactifs du public', async (_nom, lire, filtre) => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    await lire();

    expect(pool.query.mock.calls[0][0]).toMatch(filtre);
  });

  describe('updatePlotActif', () => {
    it('met à jour actif sans supprimer la ligne', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ id: 5 }] }).mockResolvedValueOnce({ rows: [{ id: 5, actif: false }] });

      await expect(updatePlotActif(5, false)).resolves.toEqual({ id: 5, actif: false });
      expect(pool.query.mock.calls[0][0]).toMatch(/NOT \$1 OR EXISTS \(SELECT 1 FROM hopital WHERE id = emplacement\.composante_id AND actif\)/);
      expect(pool.query.mock.calls[0][1]).toEqual([false, 5]);
      expect(pool.query.mock.calls.some(([sql]) => /DELETE/i.test(sql))).toBe(false);
    });

    it('retourne undefined si l’emplacement n’existe pas', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });

      await expect(updatePlotActif(99, true)).resolves.toBeUndefined();
    });
  });
});
