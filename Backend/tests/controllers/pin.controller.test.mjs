import { describe, it, expect, vi, beforeEach } from "vitest";
import * as controller from "../../src/controllers/pin.controller.mjs";

const service = vi.hoisted(() => ({
  createPin: vi.fn(),
  deletePin: vi.fn(),
}));

vi.mock("../../src/services/pin.service.mjs", () => service);

function creerRes() {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

let res;

beforeEach(() => {
  vi.resetAllMocks();
  res = creerRes();
});

describe("controller.createPin", () => {
  const body = { etage_id: 3, emplacement_id: 2, x: 0.1, y: 0.2 };

  it("Le service réussit, donc retourne 201", async () => {
    const pinCree = { id: 1, ...body };
    service.createPin.mockResolvedValue(pinCree);

    await controller.createPin({ body }, res);

    expect(service.createPin).toHaveBeenCalledWith(3, 2, 0.1, 0.2);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(pinCree);
  });
});

describe("controller.deletePin", () => {
  it("Le pin existe, donc retourne le pin supprimé", async () => {
    service.deletePin.mockResolvedValue({ id: 5 });

    await controller.deletePin({ params: { id: "5" } }, res);

    expect(service.deletePin).toHaveBeenCalledWith("5");
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ id: 5 });
  });

  it("Le pin n'existe pas, donc retourne 404", async () => {
    service.deletePin.mockResolvedValue(undefined);

    await controller.deletePin({ params: { id: "99" } }, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Pin non trouvé" });
  });

});

describe.each([
  ["createPin", { body: { etage_id: 3, emplacement_id: 2, x: 0.1, y: 0.2 } }],
  ["deletePin", { params: { id: "5" } }],
])("controller.%s — erreur du service", (action, req) => {
  it("utilise le status de l'erreur", async () => {
    service[action].mockRejectedValue(Object.assign(new Error("Données invalides"), { status: 400 }));

    await controller[action](req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Données invalides" });
  });

  it("retourne 500 quand l'erreur n'a pas de status", async () => {
    service[action].mockRejectedValue(new Error("DB down"));

    await controller[action](req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
