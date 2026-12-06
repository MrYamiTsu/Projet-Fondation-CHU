import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import pool from "../../src/db.mjs";
import {
  getAllReservations, createReservation, updateReservation,
  getReservationById, getReservationsByEmplacementId, getConfirmedReservations,
  getReservationsByStatus, confirmReservation, getReservationsByUserId,
  updateMyPendingReservation, cancelMyPendingReservation, cancelReservationById,
} from "../../src/models/reservation.mjs";

beforeEach(() => {
  vi.spyOn(pool, "query");
});

afterEach(() => {
  vi.restoreAllMocks();
});

const sql = () => pool.query.mock.calls[0][0];
const params = () => pool.query.mock.calls[0][1];

describe("lectures", () => {
  it("getAllReservations de l'utilisateur", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    expect(await getAllReservations()).toEqual([{ id: 1 }]);
    expect(sql()).toMatch(/LEFT JOIN utilisateur/);
  });

  it("getReservationById retourne une ligne", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 4 }] });
    expect(await getReservationById(4)).toEqual({ id: 4 });
    expect(params()).toEqual([4]);
  });

  it("getReservationById retourne undefined si introuvable", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect(await getReservationById(999)).toBeUndefined();
  });

  it("getReservationsByEmplacementId filtre par emplacement", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await getReservationsByEmplacementId(8);
    expect(params()).toEqual([8]);
  });

  it("getConfirmedReservations filtre sur confirmed", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await getConfirmedReservations();
    expect(sql()).toMatch(/statut = 'confirmed'/);
  });

  it("getReservationsByStatus passe le statut", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await getReservationsByStatus("pending");
    expect(params()).toEqual(["pending"]);
  });

  it("getReservationsByUserId filtre par utilisateur", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    expect(await getReservationsByUserId(3)).toEqual([{ id: 1 }]);
    expect(params()).toEqual([3]);
  });
});

describe("createReservation", () => {
  it("crée une réservation en pending", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, statut: "pending" }] });
    const r = await createReservation(2, 3, "2026-12-10", "2026-12-12");
    expect(r.statut).toBe("pending");
    expect(sql()).toMatch(/'pending'/);
    expect(params()).toEqual([2, 3, "2026-12-10", "2026-12-12"]);
  });
});

describe("updateReservation", () => {
  it("met l'id en dernier paramètre", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    await updateReservation(1, 2, "2026-12-10", "2026-12-12");
    expect(params()).toEqual([2, "2026-12-10", "2026-12-12", 1]);
  });
});

describe("confirmReservation", () => {
  it("confirme seulement une réservation pending", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, statut: "confirmed" }] });
    expect((await confirmReservation(1)).statut).toBe("confirmed");
    expect(sql()).toMatch(/AND statut = 'pending'/);
  });

  it("retourne undefined si pas pending", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect(await confirmReservation(1)).toBeUndefined();
  });
});

describe("actions de l'utilisateur", () => {
  it("updateMyPendingReservation vérifie le propriétaire", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    await updateMyPendingReservation(1, 3, "2026-12-10", "2026-12-12");
    expect(params()).toEqual(["2026-12-10", "2026-12-12", 1, 3]);
    expect(sql()).toMatch(/utilisateur_id = \$4/);
  });

  it("cancelMyPendingReservation retourne undefined si pas à lui", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect(await cancelMyPendingReservation(1, 99)).toBeUndefined();
    expect(params()).toEqual([1, 99]);
  });
});

describe("cancelReservationById", () => {
  it("annule une réservation", async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ id: 1, statut: "cancelled" }] });
    expect((await cancelReservationById(1)).statut).toBe("cancelled");
    expect(sql()).toMatch(/IN \('pending', 'confirmed'\)/);
  });

  it("retourne null (pas undefined) si rien n'est annulé", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    expect(await cancelReservationById(1)).toBeNull();
  });
});