import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import pool from "../../src/db.mjs";
import {
  findEtageById, findAllEtageByHospital, findAllEtageByHopitalId, createEtage, updateEtageActif,
  AddImageToEtage, DeleteImageFromEtage,
} from "../../src/models/etage.mjs";

beforeEach(() => {
  vi.spyOn(pool, "query");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("findEtageById", () => {
  it("retourne null si l'étage n'existe pas", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect(await findEtageById(99)).toBeNull();
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  it("retourne l'étage avec ses pins", async () => {
    const etageValide = { id: 1, niveau: 2 };
    const pinsValides = [{ id: 10, etage_id: 1 }];
    pool.query
      .mockResolvedValueOnce({ rows: [etageValide] })
      .mockResolvedValueOnce({ rows: pinsValides });

    expect(await findEtageById(1)).toEqual({ ...etageValide, pins: pinsValides });
    expect(pool.query.mock.calls[1][1]).toEqual([1]);
  });
});

describe("findAllEtageByHospital", () => {
  it("entoure le nom de % pour le ILIKE", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await findAllEtageByHospital("CHUL");
    expect(pool.query.mock.calls[0][1]).toEqual(["%CHUL%"]);
  });

  it("ne cherche pas les pins s'il n'y a aucun étage", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect(await findAllEtageByHospital("x")).toEqual([]);
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  it("regroupe les pins par étage", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1 }, { id: 2 }, { id: 3 }] })
      .mockResolvedValueOnce({ rows: [
        { id: 10, etage_id: 1 }, { id: 11, etage_id: 2 }, { id: 12, etage_id: 1 },
      ] });

    const result = await findAllEtageByHospital("CHUL");

    expect(pool.query.mock.calls[1][1]).toEqual([[1, 2, 3]]);
    expect(result[0].pins.map((p) => p.id)).toEqual([10, 12]);
    expect(result[1].pins.map((p) => p.id)).toEqual([11]);
    expect(result[2].pins).toEqual([]);
  });
});

describe("findAllEtageByHopitalId", () => {
  it("filtre par id d'hôpital avec un paramètre et ajoute les pins", async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1 }, { id: 2 }] })
      .mockResolvedValueOnce({ rows: [{ id: 10, etage_id: 2 }] });

    const result = await findAllEtageByHopitalId(4);

    expect(pool.query.mock.calls[0][1]).toEqual([4, false]);
    expect(result.map((e) => e.pins.length)).toEqual([0, 1]);
  });
});

describe("filtre des étages inactifs", () => {
  it.each([
    ["par nom", () => findAllEtageByHospital("CHUL"), /AND etage\.actif AND hopital\.actif/],
    ["par hôpital", () => findAllEtageByHopitalId(4), /AND \(\$2 OR \(etage\.actif AND hopital\.actif\)\)/],
  ])("exclut les inactifs de la liste %s et joint l'hôpital", async (_cas, appel, filtre) => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await appel();
    expect(pool.query.mock.calls[0][0]).toMatch(filtre);
    expect(pool.query.mock.calls[0][0]).toMatch(/hopital\.adresse[\s\S]*JOIN hopital/);
  });

  it.each([false, true])("findAllEtageByHopitalId transmet inclureInactifs = %s", async (tous) => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await findAllEtageByHopitalId(4, tous);
    expect(pool.query.mock.calls[0][1]).toEqual([4, tous]);
  });
});

describe("updateEtageActif", () => {
  it("met à jour actif sans DELETE", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 5, actif: false }] });
    expect(await updateEtageActif(5, false)).toEqual({ id: 5, actif: false });
    expect(pool.query.mock.calls[0][0]).toMatch(/UPDATE etage\s+SET actif = \$1/);
    expect(pool.query.mock.calls[0][0]).not.toMatch(/DELETE/i);
    expect(pool.query.mock.calls[0][1]).toEqual([false, 5]);
  });
});

describe("createEtage", () => {
  it("insère et retourne l'étage", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 5 }] });
    expect(await createEtage(1, 3, "Étage 3")).toEqual({ id: 5 });
    expect(pool.query.mock.calls[0][1]).toEqual([1, 3, "Étage 3"]);
  });
});

describe("images", () => {
  it("AddImageToEtage passe les paramètres dans le bon ordre", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    await AddImageToEtage(1, "url", "public-id");
    expect(pool.query.mock.calls[0][1]).toEqual(["url", "public-id", 1]);
  });

  it("DeleteImageFromEtage met l'image à NULL", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, image_url: null }] });
    expect((await DeleteImageFromEtage(1)).image_url).toBeNull();
    expect(pool.query.mock.calls[0][0]).toMatch(/image_url = NULL/);
  });
});