import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import pool from "../../src/db.mjs";
import { deletePinsByEtage, createPin, deletePin } from "../../src/models/pin.mjs";

beforeEach(() => {
  vi.spyOn(pool, "query");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("deletePinsByEtage", () => {
  it("retourne le nombre de pins supprimés", async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 3 });
    expect(await deletePinsByEtage(1)).toBe(3);
    expect(pool.query.mock.calls[0][1]).toEqual([1]);
  });
});

describe("createPin", () => {
  it("fait un upsert sur emplacement_id", async () => {
    const pin = { id: 1, hopital_id: 1, etage_id: 2, emplacement_id: 3, x: 0.4, y: 0.6 };
    pool.query.mockResolvedValueOnce({ rows: [pin] });

    expect(await createPin(1, 2, 3, 0.4, 0.6)).toEqual(pin);
    expect(pool.query.mock.calls[0][0]).toMatch(/ON CONFLICT \(emplacement_id\)/);
    expect(pool.query.mock.calls[0][1]).toEqual([1, 2, 3, 0.4, 0.6]);
  });
});

describe("deletePin", () => {
  it("retourne le pin supprimé", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 7 }] });
    expect(await deletePin(7)).toEqual({ id: 7 });
  });

  it("retourne undefined si le pin n'existe pas", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect(await deletePin(999)).toBeUndefined();
  });
});