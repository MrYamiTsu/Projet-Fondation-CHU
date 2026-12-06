import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import pool from "../../src/db.mjs";
import { findHospitalById, findAllHospitals } from "../../src/models/hopital.mjs";

beforeEach(() => {
  vi.spyOn(pool, "query");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("findHospitalById", () => {
  it("retourne un tableau de lignes", async () => {
    const rows = [{ id: 1, nom: "Hôpital Test" }];
    pool.query.mockResolvedValueOnce({ rows });
    expect(await findHospitalById(1)).toEqual(rows);
    expect(pool.query.mock.calls[0][1]).toEqual([1]);
  });

  it("retourne [] si l'hôpital n'existe pas", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect(await findHospitalById(999)).toEqual([]);
  });
});

describe("findAllHospitals", () => {
  it("retourne tous les hôpitaux triés par id", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }, { id: 2 }] });
    expect(await findAllHospitals()).toHaveLength(2);
    expect(pool.query.mock.calls[0][0]).toMatch(/ORDER BY id/);
  });
});