import pool from '../db.mjs';

export async function findUserByEmail(email) {
  const requete = `
    SELECT id, nom, prenom, email, password_hash, role, actif, doit_changer_mdp
    FROM utilisateur
    WHERE LOWER(email) = LOWER($1)
  `;

  const result = await pool.query(requete, [email]);

  return result.rows[0];
}

export async function findUserById(userId) {
  const requete = `
    SELECT id, nom, prenom, email, password_hash, role, actif, doit_changer_mdp
    FROM utilisateur
    WHERE id = $1
  `;

  const result = await pool.query(requete, [userId]);

  return result.rows[0];
}

export async function createUser(nom, prenom, email, passwordHash) {
  const requete = `
    INSERT INTO utilisateur (nom, prenom, email, password_hash)
    VALUES ($1, $2, $3, $4)
    RETURNING id, nom, prenom, email, role, actif, created_at, updated_at
  `;

  const result = await pool.query(requete, [
    nom,
    prenom,
    email,
    passwordHash,
  ]);

  return result.rows[0];
}

export async function updateProfile(userId, nom, prenom, email, passwordHash) {
  const requete = `
    UPDATE utilisateur
    SET nom = $1, prenom = $2, email = $3, password_hash = $4, doit_changer_mdp = FALSE, updated_at = NOW()
    WHERE id = $5
    RETURNING id, nom, prenom, email, role, actif, doit_changer_mdp, created_at, updated_at
  `;
  const result = await pool.query(requete, [nom, prenom, email, passwordHash, userId]);
  return result.rows[0];
}

export async function deleteUser(userId) {
  const requete = `
    DELETE FROM utilisateur
    WHERE id = $1
    RETURNING id, nom, prenom, email, role, actif, created_at, updated_at
  `;
  const result = await pool.query(requete, [userId]);
  return result.rows[0];
}


export async function getUsers() {
  const result = await pool.query(
    `SELECT id, prenom, nom, email, role, doit_changer_mdp
     FROM utilisateur
     ORDER BY id ASC`
  );
  return result.rows;
}

export async function updateUserByAdmin(userId, nom, prenom, email) {
  const requete = `
    UPDATE utilisateur
    SET nom = $1, prenom = $2, email = $3, updated_at = NOW()
    WHERE id = $4
    RETURNING id, nom, prenom, email, role, actif, doit_changer_mdp, created_at, updated_at
  `;
  const result = await pool.query(requete, [nom, prenom, email, userId]);
  return result.rows[0];
}

export async function setTemporaryPassword(userId, passwordHash) {
  const requete = `
    UPDATE utilisateur
    SET password_hash = $1, doit_changer_mdp = TRUE, updated_at = NOW()
    WHERE id = $2
    RETURNING id, nom, prenom, email, role, actif, doit_changer_mdp, updated_at
  `;
  const result = await pool.query(requete, [passwordHash, userId]);
  return result.rows[0];
}

export async function updatePassword(userId, passwordHash) {
  const requete = `
    UPDATE utilisateur
    SET password_hash = $1, doit_changer_mdp = FALSE, updated_at = NOW()
    WHERE id = $2
    RETURNING id, nom, prenom, email, role, actif, doit_changer_mdp, updated_at
  `;
  const result = await pool.query(requete, [passwordHash, userId]);
  return result.rows[0];
}