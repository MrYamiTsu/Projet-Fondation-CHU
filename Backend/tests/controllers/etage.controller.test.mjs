import { describe, it, expect, vi, beforeEach } from "vitest";
import * as controller from "../../src/controllers/etage.controller.mjs";

const repo = vi.hoisted(() => ({
  getEtageById: vi.fn(),
  getAllEtageByHospital: vi.fn(),
  getAllEtageByHopitalId: vi.fn(),
  createEtage: vi.fn(),
  updateEtageActif: vi.fn(),
}));

vi.mock("../../src/repository/etage.repository.mjs", () => repo);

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

describe("controller.getEtageById", () => {
  it.each([
    ["une lettre", "abc"],
    ["zéro", "0"],
    ["négatif", "-5"],
    ["décimal", "1.5"],
    ["vide", ""],
    ["des espaces", "   "],
  ])("L'id est %s, donc elle retourne 400", async (_nom, id) => {
    await controller.getEtageById({ params: { id } }, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Veuillez fournir un id entier positif valide",
    });

    expect(repo.getEtageById).not.toHaveBeenCalled();
  });

  it("L'id est valide, donc elle retourne l'étage comme prévue", async () => {
    repo.getEtageById.mockResolvedValue({ id: 5 });

    await controller.getEtageById({ params: { id: "5" } }, res);

    expect(repo.getEtageById).toHaveBeenCalledWith(5);

    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ id: 5 });
  });

  it("L'id est valide mais inexistant, donc elle retourne 404", async () => {
    repo.getEtageById.mockResolvedValue(null);

    await controller.getEtageById({ params: { id: "99" } }, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Étage non trouvé" });
  });
});

describe("controller.getAllEtageByHospital", () => {
  it.each([
    ["absent", undefined],
    ["vide", ""],
    ["des espaces", "   "],
    ["un nombre", 123],
    ["un tableau (?nom=a&nom=b)", ["a", "b"]],
  ])("Le nom est %s, donc retourne 400", async (_nom, nom) => {
    await controller.getAllEtageByHospital({ query: { nom } }, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Veuillez fournir un nom d'hôpital valide",
    });
    expect(repo.getAllEtageByHospital).not.toHaveBeenCalled();
  });

  it("Retourne la liste des étages pour un nom d'hôpital valide", async () => {
    const etages = [{ id: 1 }, { id: 2 }];
    repo.getAllEtageByHospital.mockResolvedValue(etages);

    await controller.getAllEtageByHospital({ query: { nom: "CHUL" } }, res);

    expect(repo.getAllEtageByHospital).toHaveBeenCalledWith("CHUL");
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(etages);
  });


  it.each([
    ["une lettre", "abc"],
    ["zéro", "0"],
    ["négatif", "-2"],
    ["décimal", "1.5"],
    ["vide", ""],
    ["au-delà d'un integer PostgreSQL", "3000000000"],
    ["un tableau (?hopital_id=1&hopital_id=2)", ["1", "2"]],
  ])("L'id d'hôpital est %s, donc retourne 400", async (_cas, hopitalId) => {
    await controller.getAllEtageByHospital({ query: { hopital_id: hopitalId } }, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Veuillez fournir un id d'hôpital entier positif valide",
    });
    expect(repo.getAllEtageByHopitalId).not.toHaveBeenCalled();
  });

  it("Cherche par id d'hôpital quand hopital_id est fourni, même avec un nom", async () => {
    repo.getAllEtageByHopitalId.mockResolvedValue([{ id: 1 }]);

    await controller.getAllEtageByHospital({ query: { hopital_id: "4", nom: "CHUL" } }, res);

    expect(repo.getAllEtageByHopitalId).toHaveBeenCalledWith(4, false);
    expect(repo.getAllEtageByHospital).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith([{ id: 1 }]);
  });
});

describe("controller.createEtage", () => {
  const etageValide = { hopital_id: 3, niveau: 2, nom: "Deuxième" };

  it.each([
    ["un texte", "3"],
    ["zéro", 0],
    ["négatif", -1],
    ["décimal", 1.5],
    ["NaN", NaN],
    ["null", null],
    ["absent", undefined],
  ])(
    "L'identifiant de l'hôpital est %s, donc retourne 400",
    async (_nom, hopital_id) => {
      await controller.createEtage({ body: { ...etageValide, hopital_id } }, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Veuillez fournir un id d'hôpital entier positif valide",
      });
      expect(repo.createEtage).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["absent", undefined],
    ["null", null],
    ["un nombre", 42],
    ["vide", ""],
    ["des espaces", "   "],
  ])("Le nom est %s, donc retourne 400", async (_nom, nom) => {
    await controller.createEtage({ body: { ...etageValide, nom } }, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Veuillez fournir un nom d'étage valide",
    });
    expect(repo.createEtage).not.toHaveBeenCalled();
  });

  it.each([
    ["un texte", "2"],
    ["décimal", 1.5],
    ["NaN", NaN],
    ["null", null],
    ["absent", undefined],
  ])("Le niveau est %s, donc retourne 400", async (_nom, niveau) => {
    await controller.createEtage({ body: { ...etageValide, niveau } }, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Veuillez fournir un niveau d'étage entier valide",
    });
    expect(repo.createEtage).not.toHaveBeenCalled();
  });

  it("Tout est valide, donc retourne 201", async () => {
    const etageCree = { id: 1, ...etageValide };
    repo.createEtage.mockResolvedValue(etageCree);

    await controller.createEtage({ body: etageValide }, res);

    expect(repo.createEtage).toHaveBeenCalledWith(3, 2, "Deuxième");
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(etageCree);
  });

  it.each([
    ["0 (rez-de-chaussée)", 0],
    ["négatif (sous-sol)", -2],
  ])("Le niveau est %s, donc retourne 201", async (_nom, niveau) => {
    repo.createEtage.mockResolvedValue({ id: 1 });

    await controller.createEtage({ body: { ...etageValide, niveau } }, res);

    expect(repo.createEtage).toHaveBeenCalledWith(3, niveau, "Deuxième");
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

describe("controller.setEtageActif", () => {
  it.each([
    ["un id invalide", "abc", false, "Veuillez fournir un id entier positif valide"],
    ["actif absent", "5", undefined, "Le champ actif doit être vrai ou faux"],
    ["actif en texte", "5", "false", "Le champ actif doit être vrai ou faux"],
  ])("%s retourne 400", async (_nom, id, actif, message) => {
    await controller.setEtageActif({ params: { id }, body: { actif } }, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message });
    expect(repo.updateEtageActif).not.toHaveBeenCalled();
  });

  it.each([false, true])("enregistre actif = %s", async (actif) => {
    repo.updateEtageActif.mockResolvedValue({ id: 5, actif });

    await controller.setEtageActif({ params: { id: "5" }, body: { actif } }, res);

    expect(repo.updateEtageActif).toHaveBeenCalledWith(5, actif);
    expect(res.json).toHaveBeenCalledWith({ id: 5, actif });
  });

  it("L'étage n'existe pas, donc retourne 404", async () => {
    repo.updateEtageActif.mockResolvedValue(undefined);

    await controller.setEtageActif({ params: { id: "99" }, body: { actif: false } }, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });
});

it.each([
  ["getEtageById", { params: { id: "5" } }],
  ["getAllEtageByHospital", { query: { nom: "CHUL" } }],
  ["createEtage", { body: { hopital_id: 3, niveau: 2, nom: "Deuxième" } }],
  ["setEtageActif", { params: { id: "5" }, body: { actif: false } }, "updateEtageActif"],
])("%s renvoie 500 si le repository échoue", async (action, req, methodeRepo = action) => {
  repo[methodeRepo].mockRejectedValue(new Error("DB down"));

  await controller[action](req, res);

  expect(res.status).toHaveBeenCalledWith(500);
  expect(res.json).toHaveBeenCalledWith({ message: "DB down" });
});
