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

async function lister(req, res) {
  const { rows } = await pool.query(
    `SELECT id, prenom, nom, email, role, doit_changer_mdp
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

function methodeAttendue(id, action) {
  if (id === undefined) return 'GET';
  return action === undefined ? 'PUT' : 'POST';
}

export default async function handler(req, res) {
  if (routeSegments(req).join('/') === 'change-password') {
    return changePassword(req, res);
  }

  setCors(res, 'GET, PUT, POST');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const admin = requireAdmin(req);
    const [id, action, ...reste] = routeSegments(req);

    if (reste.length > 0 || (action !== undefined && action !== 'reset-password')) {
      throw new HttpError(404, 'Route introuvable');
    }
    if (req.method !== methodeAttendue(id, action)) {
      throw new HttpError(405, 'Méthode non autorisée');
    }

    if (id === undefined) return await lister(req, res);
    if (action === undefined) return await modifier(req, res, admin, id);
    return await reinitialiserMotDePasse(req, res, admin, id);
  } catch (err) {
    return sendError(res, err);
  }
}
