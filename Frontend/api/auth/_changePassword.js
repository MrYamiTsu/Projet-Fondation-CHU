import bcrypt from 'bcrypt';
import pool from '../_db.js';
import { HttpError, setCors, sendSuccess, sendError, authenticate, signerJeton } from '../_http.js';
import { hacherMotDePasse } from '../_motDePasse.js';

function validerNouveauMotDePasse({ newPassword, confirmPassword }) {
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new HttpError(400, 'Le nouveau mot de passe doit contenir au moins 8 caractères.');
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw new HttpError(400, 'Les mots de passe ne correspondent pas.');
  }
}

async function utilisateurParId(id) {
  const { rows } = await pool.query(
    'SELECT id, password_hash, doit_changer_mdp FROM utilisateur WHERE id = $1',
    [id],
  );
  if (!rows[0]) {
    throw new HttpError(404, 'Utilisateur introuvable');
  }
  return rows[0];
}

async function verifierMotDePasseActuel(utilisateur, currentPassword) {
  if (utilisateur.doit_changer_mdp) return;

  if (typeof currentPassword !== 'string' || currentPassword === '') {
    throw new HttpError(400, 'Le mot de passe actuel est requis.');
  }
  if (!(await bcrypt.compare(currentPassword, utilisateur.password_hash))) {
    throw new HttpError(401, 'Le mot de passe actuel est incorrect.');
  }
}

async function refuserMemeMotDePasse(utilisateur, newPassword) {
  if (await bcrypt.compare(newPassword, utilisateur.password_hash)) {
    throw new HttpError(
      400,
      utilisateur.doit_changer_mdp
        ? 'Le nouveau mot de passe doit être différent du mot de passe temporaire.'
        : 'Le nouveau mot de passe doit être différent de votre mot de passe actuel.',
    );
  }
}

async function changerMotDePasse(userId, corps) {
  validerNouveauMotDePasse(corps);
  const utilisateur = await utilisateurParId(userId);
  await verifierMotDePasseActuel(utilisateur, corps.currentPassword);
  await refuserMemeMotDePasse(utilisateur, corps.newPassword);

  const { rows } = await pool.query(
    `UPDATE utilisateur
        SET password_hash = $1, doit_changer_mdp = FALSE, updated_at = NOW()
      WHERE id = $2
      RETURNING id, nom, prenom, email, role, doit_changer_mdp`,
    [await hacherMotDePasse(corps.newPassword), userId],
  );
  return { ...rows[0], doit_changer_mdp: Boolean(rows[0].doit_changer_mdp) };
}

export default async function handler(req, res) {
  setCors(res, 'POST');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    if (req.method !== 'POST') {
      throw new HttpError(405, 'Méthode non autorisée');
    }
    const { id } = authenticate(req, { accepterMdpTemporaire: true });
    const utilisateur = await changerMotDePasse(id, req.body ?? {});
    return sendSuccess(req, res, 200, 'Mot de passe mis à jour avec succès', {
      utilisateur,
      token: signerJeton(utilisateur),
    });
  } catch (err) {
    return sendError(res, err);
  }
}
