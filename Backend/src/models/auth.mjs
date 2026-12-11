import pool from '../db.mjs';

const CONSERVE_UN_ADMIN_ACTIF = `(
  role <> 'admin' OR NOT actif OR EXISTS (
    SELECT 1 FROM utilisateur WHERE role = 'admin' AND actif AND id <> $1
  )
)`;
const COLONNES_PUBLIQUES = 'id, nom, prenom, email, role, actif, doit_changer_mdp, updated_at';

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

export async function createInvitedUser(nom, prenom, email, passwordHash, role) {
  const requete = `
    INSERT INTO utilisateur (nom, prenom, email, password_hash, role, doit_changer_mdp)
    VALUES ($1, $2, $3, $4, $5, TRUE)
    RETURNING id, nom, prenom, email, role, actif, doit_changer_mdp, created_at, updated_at
  `;
  const result = await pool.query(requete, [nom, prenom, email, passwordHash, role]);
  return result.rows[0];
}

export async function updateRole(userId, role) {
  const requete = `
    UPDATE utilisateur
    SET role = $2::varchar, updated_at = NOW()
    WHERE id = $1 AND ($2::varchar = 'admin' OR ${CONSERVE_UN_ADMIN_ACTIF})
    RETURNING ${COLONNES_PUBLIQUES}
  `;
  const result = await pool.query(requete, [userId, role]);
  return result.rows[0];
}

export async function updateUserActif(userId, actif) {
  const requete = `
    WITH utilisateur_modifie AS (
      UPDATE utilisateur
      SET actif = $2::boolean, updated_at = NOW()
      WHERE id = $1 AND ($2::boolean OR ${CONSERVE_UN_ADMIN_ACTIF})
      RETURNING ${COLONNES_PUBLIQUES}
    ), reservations_annulees AS (
      UPDATE reservation
      SET statut = 'cancelled'
      WHERE utilisateur_id = (SELECT id FROM utilisateur_modifie WHERE NOT actif)
        AND statut IN ('pending', 'confirmed')
        AND date_fin >= CURRENT_DATE
    )
    SELECT * FROM utilisateur_modifie
  `;
  const result = await pool.query(requete, [userId, actif]);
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
    `SELECT id, prenom, nom, email, role, actif, doit_changer_mdp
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