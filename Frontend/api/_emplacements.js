import pool from './_db.js';
import { HttpError } from './_http.js';

const CALCULS = `
  WITH ajuste AS (
    SELECT e.id, fl.fl * ff.ff * e.superficie AS superficie_ajuste
    FROM emplacement e
    LEFT JOIN fl ON fl.id = e.fl_id
    LEFT JOIN ff ON ff.id = e.ff_id
  ),
  calculs AS (
    SELECT id,
           superficie_ajuste,
           superficie_ajuste / NULLIF(SUM(superficie_ajuste) OVER (), 0) AS poid_relatif
    FROM ajuste
  )
`;

export const SELECT_EMPLACEMENT = `
  ${CALCULS}
  SELECT emplacement.*, hopital.acronyme, calculs.superficie_ajuste, calculs.poid_relatif
  FROM emplacement
  JOIN calculs ON calculs.id = emplacement.id
  LEFT JOIN hopital ON emplacement.composante_id = hopital.id
`;

export const TOTAL_SUPERFICIE_AJUSTEE = `
  ${CALCULS}
  SELECT COALESCE(SUM(superficie_ajuste), 0) AS total FROM calculs
`;

export async function emplacementParId(id) {
  const { rows } = await pool.query(`${SELECT_EMPLACEMENT} WHERE emplacement.id = $1`, [id]);
  return rows[0] ?? null;
}

const CHAMPS_ID = ['composante_id', 'fl_id', 'ff_id'];
const CHAMPS_ENTIERS = ['valeur_toponymique', 'valeur_toponymique_ancien'];
const LONGUEURS_MAX = {
  no_local_pavillon: 100,
  categorie: 100,
  type_lieu: 100,
  lieu_specifique: 255,
  description: 255,
  commentaire: 255,
  statut: 50,
};

const estNombre = (valeur) =>
  (typeof valeur === 'number' || typeof valeur === 'string') &&
  String(valeur).trim() !== '' &&
  Number.isFinite(Number(valeur));
const estEntier = (valeur) => estNombre(valeur) && Number.isSafeInteger(Number(valeur));
const estFacultatif = (valeur, estValide) => valeur == null || estValide(valeur);

// Mêmes règles que validatePlot d'Express (Backend/src/middlewares/emplacement.middleware.mjs).
function verifierEmplacement(body) {
  if (!CHAMPS_ID.every((champ) => estEntier(body[champ]) && Number(body[champ]) > 0)) {
    throw new HttpError(400, 'composante_id, fl_id et ff_id doivent être des entiers positifs valides');
  }
  if (!estFacultatif(body.superficie, (valeur) => estNombre(valeur) && Number(valeur) >= 0)) {
    throw new HttpError(400, 'Les superficies doivent être des nombres positifs ou nuls');
  }
  if (!CHAMPS_ENTIERS.every((champ) => estFacultatif(body[champ], estEntier))) {
    throw new HttpError(400, 'Les champs numériques entiers doivent contenir des entiers valides');
  }
  for (const [champ, longueurMax] of Object.entries(LONGUEURS_MAX)) {
    const valeur = body[champ];
    if (valeur != null && (typeof valeur !== 'string' || valeur.length > longueurMax)) {
      throw new HttpError(400, `${champ} doit être un texte de ${longueurMax} caractères maximum`);
    }
  }
}

export function valeursEcrites(body = {}) {
  verifierEmplacement(body);
  return [
    body.composante_id,
    body.no_local_pavillon,
    body.categorie,
    body.type_lieu,
    body.lieu_specifique,
    body.description,
    body.superficie,
    body.fl_id,
    body.ff_id,
    body.valeur_toponymique,
    body.valeur_toponymique_ancien,
    body.commentaire,
    body.statut,
  ];
}
