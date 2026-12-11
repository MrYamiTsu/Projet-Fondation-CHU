
import pool from '../db.mjs';
import { SELECT_EMPLACEMENT } from './emplacement.mjs';

export async function findHospitalById(id) {
  const request = `
    SELECT *
    FROM hopital
    WHERE id = $1
  `;

  const result = await pool.query(request, [id]);

  return result.rows[0];
}


export async function findAllHospitals(inclureInactifs = false) {
  const request = `
    SELECT *
    FROM hopital
    WHERE $1 OR actif
    ORDER BY id
  `;

  const result = await pool.query(request, [inclureInactifs]);

  return result.rows;
}


export async function findHospitalEmplacements(id, inclureInactifs = false) {
  const request = `
    ${SELECT_EMPLACEMENT}
    WHERE emplacement.composante_id = $1 AND ($2 OR emplacement.actif)
    ORDER BY emplacement.id
  `;

  const result = await pool.query(request, [id, inclureInactifs]);

  return result.rows;
}


export async function createHospital({
  acronyme, nom, adresse, ville, province, code_postal, latitude, longitude, icone, nom_court, specialite, quartier,
}) {
  const request = `
    INSERT INTO hopital (acronyme, nom, adresse, ville, province, code_postal, latitude, longitude, icone, nom_court, specialite, quartier)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    RETURNING *
  `;

  const result = await pool.query(request, [
    acronyme, nom, adresse, ville, province, code_postal, latitude, longitude, icone, nom_court, specialite, quartier,
  ]);

  return result.rows[0];
}


export async function updateHospital(id, {
  acronyme, nom, adresse, ville, province, code_postal, latitude, longitude, icone, nom_court, specialite, quartier,
}) {
  const request = `
    UPDATE hopital
    SET acronyme = $1,
        nom = $2,
        adresse = $3,
        ville = $4,
        province = $5,
        code_postal = $6,
        latitude = $7,
        longitude = $8,
        icone = $9,
        nom_court = $10,
        specialite = $11,
        quartier = $12
    WHERE id = $13
    RETURNING *
  `;

  const result = await pool.query(request, [
    acronyme, nom, adresse, ville, province, code_postal, latitude, longitude, icone, nom_court, specialite, quartier, id,
  ]);

  return result.rows[0];
}


export async function updateHospitalActif(id, actif) {
  const request = `
    WITH hopital_modifie AS (
      UPDATE hopital
      SET actif = $1
      WHERE id = $2
      RETURNING *
    ), emplacements AS (
      UPDATE emplacement
      SET actif = $1
      WHERE composante_id = (SELECT id FROM hopital_modifie)
    )
    SELECT * FROM hopital_modifie
  `;

  const result = await pool.query(request, [actif, id]);

  return result.rows[0];
}


export async function updateHospitalImage(id, imageUrl, imagePublicId) {
  const request = `
    UPDATE hopital
    SET image_url = $1,
        image_public_id = $2
    WHERE id = $3
    RETURNING *
  `;

  const result = await pool.query(request, [imageUrl, imagePublicId, id]);

  return result.rows[0];
}
