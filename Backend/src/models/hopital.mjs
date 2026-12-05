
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


export async function findAllHospitals() {
  const request = `
    SELECT *
    FROM hopital
    ORDER BY id
  `;

  const result = await pool.query(request);

  return result.rows;
}


export async function findHospitalEmplacements(id) {
  const request = `
    ${SELECT_EMPLACEMENT}
    WHERE emplacement.composante_id = $1
    ORDER BY emplacement.id
  `;

  const result = await pool.query(request, [id]);

  return result.rows;
}


export async function createHospital(acronyme, nom) {
  const request = `
    INSERT INTO hopital (acronyme, nom)
    VALUES ($1, $2)
    RETURNING *
  `;

  const result = await pool.query(request, [acronyme, nom]);

  return result.rows[0];
}


export async function updateHospital(id, acronyme, nom) {
  const request = `
    UPDATE hopital
    SET acronyme = $1,
        nom = $2
    WHERE id = $3
    RETURNING *
  `;

  const result = await pool.query(request, [acronyme, nom, id]);

  return result.rows[0];
}
