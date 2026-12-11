import crypto from 'node:crypto';
import pool from '../_db.js';
import {
  HttpError,
  setCors,
  sendSuccess,
  sendError,
  requireAdmin,
  parseId,
  routeSegments,
} from '../_http.js';
import { hacherMotDePasse } from '../_motDePasse.js';
import changePassword from './_changePassword.js';

const ALPHABET_MDP_TEMP = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const MESSAGE_EMAIL_UTILISE = 'Cette adresse email est déjà utilisée';
const ROLES = ['user', 'admin'];
const COLONNES_PUBLIQUES = 'id, nom, prenom, email, role, actif, doit_changer_mdp, updated_at';
// Même règle que CONSERVE_UN_ADMIN_ACTIF dans Backend/src/models/auth.mjs.
const CONSERVE_UN_ADMIN_ACTIF = `(
  role <> 'admin' OR NOT actif OR EXISTS (
    SELECT 1 FROM utilisateur WHERE role = 'admin' AND actif AND id <> $1
  )
)`;

function genererMotDePasseTemporaire() {
  const bytes = crypto.randomBytes(12);
  let brut = '';
  for (let i = 0; i < 12; i += 1) {
    brut += ALPHABET_MDP_TEMP[bytes[i] % ALPHABET_MDP_TEMP.length];
  }
  return `${brut.slice(0, 4)}-${brut.slice(4, 8)}-${brut.slice(8, 12)}`;
}

function idAutreUtilisateur(admin, idBrut, messageSoiMeme) {
  const id = parseId(idBrut, 'Identifiant utilisateur invalide');
  if (admin.id === id) {
    throw new HttpError(403, messageSoiMeme);
  }
  return id;
}

function exigerRole(role) {
  if (!ROLES.includes(role)) {
    throw new HttpError(400, 'Rôle invalide');
  }
}

function texteValide(valeur, longueurMax) {
  return typeof valeur === 'string' && valeur.trim() !== '' && valeur.trim().length <= longueurMax;
}

// Mêmes règles que validateRegister dans Backend/src/middlewares/auth.middleware.mjs.
function validerInvitation({ nom, prenom, email, role } = {}) {
  if (!texteValide(nom, 100) || !texteValide(prenom, 100)) {
    throw new HttpError(400, 'Nom ou prénom invalide');
  }
  if (!texteValide(email, 255) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new HttpError(400, 'Adresse email invalide');
  }
  exigerRole(role);
  return { nom: nom.trim(), prenom: prenom.trim(), email: email.trim().toLowerCase(), role };
}

async function exigerModification(rows, id) {
  if (rows[0]) return rows[0];
  const existe = await pool.query('SELECT 1 FROM utilisateur WHERE id = $1', [id]);
  if (existe.rows.length === 0) {
    throw new HttpError(404, 'Utilisateur introuvable');
  }
  throw new HttpError(409, 'Au moins un administrateur actif doit être conservé');
}

async function lister(req, res) {
  const { rows } = await pool.query(
    `SELECT id, prenom, nom, email, role, actif, doit_changer_mdp
       FROM utilisateur
      ORDER BY id ASC`,
  );
  return sendSuccess(req, res, 200, 'Utilisateurs récupérés avec succès', { users: rows });
}

async function modifier(req, res, admin, idBrut) {
  const id = idAutreUtilisateur(admin, idBrut, 'Utilisez « Mon profil » pour modifier votre propre compte');
  const { prenom, nom, email } = req.body ?? {};
  const [prenomPropre, nomPropre, emailPropre] = [prenom, nom, email].map((v) => v?.trim());

  if (!prenomPropre || !nomPropre || !emailPropre) {
    throw new HttpError(400, 'Prénom, nom et courriel sont obligatoires');
  }

  let utilisateur;
  try {
    const { rows } = await pool.query(
      `UPDATE utilisateur
          SET nom = $1, prenom = $2, email = $3, updated_at = NOW()
        WHERE id = $4
        RETURNING id, nom, prenom, email, role, actif, doit_changer_mdp, created_at, updated_at`,
      [nomPropre, prenomPropre, emailPropre, id],
    );
    utilisateur = rows[0];
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, MESSAGE_EMAIL_UTILISE);
    throw err;
  }

  if (!utilisateur) {
    throw new HttpError(404, 'Utilisateur introuvable');
  }
  return sendSuccess(req, res, 200, 'Utilisateur modifié avec succès', { utilisateur });
}

async function reinitialiserMotDePasse(req, res, admin, idBrut) {
  const id = idAutreUtilisateur(admin, idBrut, 'Utilisez « Mon profil » pour modifier votre propre mot de passe');
  const motDePasseTemporaire = genererMotDePasseTemporaire();

  const { rows } = await pool.query(
    `UPDATE utilisateur
        SET password_hash = $1, doit_changer_mdp = TRUE, updated_at = NOW()
      WHERE id = $2
      RETURNING id, nom, prenom, email, role, actif, doit_changer_mdp, updated_at`,
    [await hacherMotDePasse(motDePasseTemporaire), id],
  );

  if (!rows[0]) {
    throw new HttpError(404, 'Utilisateur introuvable');
  }
  return sendSuccess(req, res, 200, 'Mot de passe temporaire généré avec succès', {
    utilisateur: rows[0],
    motDePasseTemporaire,
  });
}

async function inviter(req, res) {
  const { nom, prenom, email, role } = validerInvitation(req.body ?? {});
  const motDePasseTemporaire = genererMotDePasseTemporaire();

  const existant = await pool.query('SELECT id FROM utilisateur WHERE LOWER(email) = LOWER($1)', [email]);
  if (existant.rows.length > 0) {
    throw new HttpError(409, MESSAGE_EMAIL_UTILISE);
  }

  let utilisateur;
  try {
    const { rows } = await pool.query(
      `INSERT INTO utilisateur (nom, prenom, email, password_hash, role, doit_changer_mdp)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING id, nom, prenom, email, role, actif, doit_changer_mdp, created_at, updated_at`,
      [nom, prenom, email, await hacherMotDePasse(motDePasseTemporaire), role],
    );
    utilisateur = rows[0];
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, MESSAGE_EMAIL_UTILISE);
    throw err;
  }

  return sendSuccess(req, res, 201, 'Utilisateur invité avec succès', { utilisateur, motDePasseTemporaire });
}

async function changerRole(req, res, admin, idBrut) {
  const id = idAutreUtilisateur(admin, idBrut, 'Vous ne pouvez pas modifier votre propre rôle');
  const { role } = req.body ?? {};
  exigerRole(role);

  const { rows } = await pool.query(
    `UPDATE utilisateur
        SET role = $2::varchar, updated_at = NOW()
      WHERE id = $1 AND ($2::varchar = 'admin' OR ${CONSERVE_UN_ADMIN_ACTIF})
      RETURNING ${COLONNES_PUBLIQUES}`,
    [id, role],
  );
  const utilisateur = await exigerModification(rows, id);
  return sendSuccess(req, res, 200, 'Rôle modifié avec succès', { utilisateur });
}

// Même requête que updateUserActif dans Backend/src/models/auth.mjs.
async function changerActif(req, res, admin, idBrut) {
  const id = idAutreUtilisateur(admin, idBrut, 'Vous ne pouvez pas désactiver votre propre compte');
  const actif = req.body?.actif;
  if (typeof actif !== 'boolean') {
    throw new HttpError(400, 'Le champ actif doit être vrai ou faux');
  }

  const { rows } = await pool.query(
    `WITH utilisateur_modifie AS (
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
     SELECT * FROM utilisateur_modifie`,
    [id, actif],
  );
  const utilisateur = await exigerModification(rows, id);
  const message = utilisateur.actif ? 'Compte réactivé avec succès' : 'Compte désactivé avec succès';
  return sendSuccess(req, res, 200, message, { utilisateur });
}

const ROUTES = {
  '': { GET: lister, POST: inviter },
  ':id': { PUT: modifier },
  ':id/actif': { PATCH: changerActif },
  ':id/role': { PATCH: changerRole },
  ':id/reset-password': { POST: reinitialiserMotDePasse },
};

function trouverAction(req) {
  const [id, action, ...reste] = routeSegments(req);
  const motif = id === undefined ? '' : [':id', action].filter(Boolean).join('/');
  const methodes = reste.length === 0 ? ROUTES[motif] : undefined;
  if (!methodes) {
    throw new HttpError(404, 'Route introuvable');
  }
  if (!methodes[req.method]) {
    throw new HttpError(405, 'Méthode non autorisée');
  }
  return { traiter: methodes[req.method], id };
}

export default async function handler(req, res) {
  if (routeSegments(req).join('/') === 'change-password') {
    return changePassword(req, res);
  }

  setCors(res, 'GET, POST, PUT, PATCH');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const admin = requireAdmin(req);
    const { traiter, id } = trouverAction(req);
    return await traiter(req, res, admin, id);
  } catch (err) {
    return sendError(res, err);
  }
}
