import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addReservation,
  obtenirReservationsParEmplacement,
  obtenirReservationsConfirmees,
  approveReservation,
  getMyReservations,
  updateMyReservation,
  cancelMyReservation,
  cancelReservationAsAdmin,
} from "../../src/controllers/reservation.controller.mjs";
import {
  createReservation,
  getReservationsByEmplacementId,
  getReservationById,
  getReservationsByUserId,
  confirmReservation,
  updateMyPendingReservation,
  cancelMyPendingReservation,
  getConfirmedReservations,
  cancelReservationById,
  getValeurToponymiqueEmplacement,
} from "../../src/models/reservation.mjs";

vi.mock("../../src/models/reservation.mjs", () => ({
  getAllReservations: vi.fn(),
  createReservation: vi.fn(),
  getReservationById: vi.fn(),
  getReservationsByEmplacementId: vi.fn(),
  getReservationsByStatus: vi.fn(),
  getReservationsByUserId: vi.fn(),
  updateReservation: vi.fn(),
  confirmReservation: vi.fn(),
  updateMyPendingReservation: vi.fn(),
  cancelMyPendingReservation: vi.fn(),
  getConfirmedReservations: vi.fn(),
  cancelReservationById: vi.fn(),
  getValeurToponymiqueEmplacement: vi.fn(),
}));

describe("Contrôleur des réservations", () => {
  let reponse;
  let next;

  const emplacementId = 3;
  const utilisateurId = 6;

  const reservationConfirmee = {
    id: 1,
    emplacement_id: emplacementId,
    statut: "confirmed",
    date_debut: "2026-11-10",
    date_fin: "2026-11-15",
  };

  const maReservationEnAttente = {
    id: 2,
    emplacement_id: emplacementId,
    utilisateur_id: utilisateurId,
    statut: "pending",
    date_debut: "2026-11-20",
    date_fin: "2026-11-25",
  };

  const erreurTransmise = () => next.mock.lastCall?.[0];
  const donneesReponse = () => reponse.json.mock.lastCall?.[0]?.data;

  beforeEach(() => {
    vi.resetAllMocks();
    reponse = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    next = vi.fn();
    getValeurToponymiqueEmplacement.mockResolvedValue({ valeur_toponymique: 36500 });
  });

  describe("addReservation", () => {
    const reserver = (body) =>
      addReservation({ user: { id: utilisateurId }, body: { emplacementId, ...body } }, reponse, next);

    it("crée la réservation avec le prix calculé par le serveur, sans tenir compte du prix envoyé", async () => {
      getReservationsByEmplacementId.mockResolvedValue([]);

      await reserver({ dateDebut: "2026-11-10", dateFin: "2026-11-15", prix: 1 });

      expect(getValeurToponymiqueEmplacement).toHaveBeenCalledWith(emplacementId);
      expect(createReservation).toHaveBeenCalledWith(emplacementId, utilisateurId, "2026-11-10", "2026-11-15", 36500);
      expect(reponse.status).toHaveBeenCalledWith(201);
    });

    it("enregistre un prix null si l’emplacement n’a pas de valeur toponymique", async () => {
      getReservationsByEmplacementId.mockResolvedValue([]);
      getValeurToponymiqueEmplacement.mockResolvedValue({ valeur_toponymique: null });

      await reserver({ dateDebut: "2026-11-10", dateFin: "2026-11-15" });

      expect(createReservation.mock.lastCall?.[4]).toBeNull();
      expect(reponse.status).toHaveBeenCalledWith(201);
    });

    it.each([
      ["d’un hôpital inactif", { hopital_actif: false, emplacement_actif: true }],
      ["inactif", { hopital_actif: true, emplacement_actif: false }],
    ])("refuse en 409 une réservation sur un emplacement %s", async (_cas, etat) => {
      getValeurToponymiqueEmplacement.mockResolvedValue({ valeur_toponymique: 36500, ...etat });

      await reserver({ dateDebut: "2026-11-10", dateFin: "2026-11-15" });

      expect(erreurTransmise()).toMatchObject({ status: 409 });
      expect(createReservation).not.toHaveBeenCalled();
    });

    it("transmet une erreur 404 sans créer de réservation si l’emplacement n’existe pas", async () => {
      getValeurToponymiqueEmplacement.mockResolvedValue(undefined);

      await reserver({ emplacementId: 999, dateDebut: "2026-11-10", dateFin: "2026-11-15" });

      expect(erreurTransmise()).toMatchObject({ status: 404, message: "Emplacement introuvable" });
      expect(createReservation).not.toHaveBeenCalled();
    });

    it("refuse (409) une période qui commence le dernier jour d’une réservation confirmée", async () => {
      getReservationsByEmplacementId.mockResolvedValue([reservationConfirmee]);

      await reserver({ dateDebut: "2026-11-15", dateFin: "2026-11-20" });

      expect(erreurTransmise()?.status).toBe(409);
      expect(createReservation).not.toHaveBeenCalled();
    });

    it.each(["2026-02-31", "2026-13-01", "2026-4-1"])("refuse (400) la date %s sans consulter la base", async (date) => {
      await reserver({ dateDebut: date, dateFin: "2026-11-15" });

      expect(erreurTransmise()?.status).toBe(400);
      expect(getValeurToponymiqueEmplacement).not.toHaveBeenCalled();
    });

    it("voit le conflit avec une réservation lue par pg en heure locale (hors UTC)", async () => {
      const tzInitial = process.env.TZ;
      process.env.TZ = "America/Toronto";
      try {
        getReservationsByEmplacementId.mockResolvedValue([
          { ...reservationConfirmee, date_debut: new Date(2026, 4, 1), date_fin: new Date(2026, 4, 10) },
        ]);

        await reserver({ dateDebut: "2026-04-20", dateFin: "2026-05-01" });

        expect(erreurTransmise()?.status).toBe(409);
      } finally {
        process.env.TZ = tzInitial;
      }
    });
  });

  it("obtenirReservationsParEmplacement retourne les réservations et leur nombre", async () => {
    getReservationsByEmplacementId.mockResolvedValue([reservationConfirmee]);

    await obtenirReservationsParEmplacement({ params: { emplacementId: String(emplacementId) } }, reponse, next);

    expect(reponse.status).toHaveBeenCalledWith(200);
    expect(donneesReponse()).toEqual({ reservations: [reservationConfirmee], count: 1 });
  });

  describe("approveReservation", () => {
    const approuver = () => approveReservation({ params: { id: "2" } }, reponse, next);

    it("refuse (409) une période qui chevauche une réservation confirmée", async () => {
      getReservationById.mockResolvedValue({
        id: 2,
        emplacement_id: emplacementId,
        statut: "pending",
        date_debut: "2026-11-12",
        date_fin: "2026-11-18",
      });
      getReservationsByEmplacementId.mockResolvedValue([reservationConfirmee]);

      await approuver();

      expect(erreurTransmise()?.status).toBe(409);
      expect(confirmReservation).not.toHaveBeenCalled();
    });

    it("confirme la réservation quand elle est seule sur la période", async () => {
      getReservationById.mockResolvedValue(maReservationEnAttente);
      getReservationsByEmplacementId.mockResolvedValue([maReservationEnAttente]);
      confirmReservation.mockResolvedValue({ ...maReservationEnAttente, statut: "confirmed" });

      await approuver();

      expect(confirmReservation).toHaveBeenCalledWith(2);
      expect(reponse.status).toHaveBeenCalledWith(200);
    });
  });

  it.each([
    ["confirmée", () => approveReservation({ params: { id: "2" } }, reponse, next), confirmReservation],
    [
      "modifiée",
      () =>
        updateMyReservation(
          { user: { id: utilisateurId }, params: { id: "2" }, body: { dateDebut: "2026-12-01", dateFin: "2026-12-05" } },
          reponse,
          next,
        ),
      updateMyPendingReservation,
    ],
  ])("une réservation en attente sur un élément désactivé ne peut pas être %s (409)", async (_cas, agir, ecriture) => {
    for (const etat of [{ hopital_actif: false }, { emplacement_actif: false }]) {
      getReservationById.mockResolvedValue(maReservationEnAttente);
      getReservationsByEmplacementId.mockResolvedValue([maReservationEnAttente]);
      getValeurToponymiqueEmplacement.mockResolvedValue({ valeur_toponymique: 36500, ...etat });

      await agir();

      expect(erreurTransmise()).toMatchObject({ status: 409 });
    }
    expect(ecriture).not.toHaveBeenCalled();
  });

  it("getMyReservations retourne les réservations de l’utilisateur connecté", async () => {
    getReservationsByUserId.mockResolvedValue([maReservationEnAttente]);

    await getMyReservations({ user: { id: utilisateurId } }, reponse, next);

    expect(getReservationsByUserId).toHaveBeenCalledWith(utilisateurId);
    expect(donneesReponse()).toEqual({ reservations: [maReservationEnAttente], count: 1 });
  });

  describe("updateMyReservation", () => {
    const modifier = (dateDebut, dateFin) =>
      updateMyReservation(
        { user: { id: utilisateurId }, params: { id: "2" }, body: { dateDebut, dateFin } },
        reponse,
        next,
      );

    it("enregistre les nouvelles dates et le prix recalculé, sans conflit avec elle-même", async () => {
      getReservationById.mockResolvedValue(maReservationEnAttente);
      getReservationsByEmplacementId.mockResolvedValue([maReservationEnAttente]);
      updateMyPendingReservation.mockResolvedValue(maReservationEnAttente);

      await modifier("2026-12-01", "2026-12-05");

      expect(updateMyPendingReservation).toHaveBeenCalledWith(2, utilisateurId, "2026-12-01", "2026-12-05", 36500);
      expect(reponse.status).toHaveBeenCalledWith(200);
    });

    it.each([
      ["les dates chevauchent une réservation confirmée", maReservationEnAttente, ["2026-11-12", "2026-11-18"], 409],
      ["la réservation n’est plus en attente", { ...maReservationEnAttente, statut: "confirmed" }, ["2026-12-01", "2026-12-05"], 409],
      ["la réservation appartient à un autre utilisateur", { ...maReservationEnAttente, utilisateur_id: 99 }, ["2026-12-01", "2026-12-05"], 404],
    ])("ne modifie rien quand %s", async (_cas, reservation, [debut, fin], statut) => {
      getReservationById.mockResolvedValue(reservation);
      getReservationsByEmplacementId.mockResolvedValue([reservationConfirmee, reservation]);

      await modifier(debut, fin);

      expect(erreurTransmise()?.status).toBe(statut);
      expect(updateMyPendingReservation).not.toHaveBeenCalled();
    });

    it("renvoie 400 sans consulter la base quand la date de fin précède la date de début", async () => {
      await modifier("2026-12-05", "2026-12-01");

      expect(erreurTransmise()?.status).toBe(400);
      expect(getReservationById).not.toHaveBeenCalled();
    });
  });

  describe("cancelMyReservation", () => {
    const annuler = (id) => cancelMyReservation({ user: { id: utilisateurId }, params: { id } }, reponse, next);

    it("annule la réservation de l’utilisateur connecté", async () => {
      cancelMyPendingReservation.mockResolvedValue({ ...maReservationEnAttente, statut: "cancelled" });

      await annuler("2");

      expect(cancelMyPendingReservation).toHaveBeenCalledWith(2, utilisateurId);
      expect(reponse.status).toHaveBeenCalledWith(200);
    });

    it("renvoie 409 quand la réservation n’est pas annulable", async () => {
      cancelMyPendingReservation.mockResolvedValue(null);

      await annuler("2");

      expect(erreurTransmise()?.status).toBe(409);
    });

    it("renvoie 400 sans tenter d’annulation quand l’identifiant est invalide", async () => {
      await annuler("abc");

      expect(erreurTransmise()?.status).toBe(400);
      expect(cancelMyPendingReservation).not.toHaveBeenCalled();
    });
  });

  it("obtenirReservationsConfirmees retourne les réservations confirmées", async () => {
    getConfirmedReservations.mockResolvedValue([reservationConfirmee]);

    await obtenirReservationsConfirmees({}, reponse, next);

    expect(reponse.status).toHaveBeenCalledWith(200);
    expect(donneesReponse()).toEqual({ reservations: [reservationConfirmee], count: 1 });
  });

  describe("cancelReservationAsAdmin", () => {
    const annuler = (id) => cancelReservationAsAdmin({ params: { id } }, reponse, next);

    it("annule la réservation demandée et la retourne", async () => {
      const annulee = { ...maReservationEnAttente, statut: "cancelled" };
      cancelReservationById.mockResolvedValue(annulee);

      await annuler("2");

      expect(cancelReservationById).toHaveBeenCalledWith(2);
      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(donneesReponse()).toEqual({ reservation: annulee });
    });

    it("renvoie 409 quand la réservation n’est pas annulable", async () => {
      cancelReservationById.mockResolvedValue(null);

      await annuler("2");

      expect(erreurTransmise()?.status).toBe(409);
    });

    it("renvoie 400 sans tenter d’annulation quand l’identifiant est invalide", async () => {
      await annuler("abc");

      expect(erreurTransmise()?.status).toBe(400);
      expect(cancelReservationById).not.toHaveBeenCalled();
    });

    it("transmet une erreur PostgreSQL à next", async () => {
      const erreur = new Error("Erreur de connexion DB");
      cancelReservationById.mockRejectedValue(erreur);

      await annuler("2");

      expect(next).toHaveBeenCalledWith(erreur);
      expect(reponse.json).not.toHaveBeenCalled();
    });
  });
});
