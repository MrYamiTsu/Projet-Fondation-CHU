import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import * as AuthRepository from '../repository/auth.repository.mjs';

const BCRYPT_ROUNDS = 12;
const TOKEN_EXPIRATION = '1h';
const MESSAGE_EMAIL_UTILISE = 'Cette adresse email est déjà utilisée';
const ALPHABET_MDP_TEMP = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function genererMotDePasseTemporaire() {
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i += 1) {
    raw += ALPHABET_MDP_TEMP[bytes[i] % ALPHABET_MDP_TEMP.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function creerErreur(message, status) {
  const erreur = new Error(message);
  erreur.status = status;
  return erreur;
}

function genererToken(utilisateur) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET non configuré');
  }

  return jwt.sign(
    { id: utilisateur.id, role: utilisateur.role },
    process.env.JWT_SECRET,
    { expiresIn: TOKEN_EXPIRATION }
  );
}

export async function login(email, password) {
  const utilisateur = await AuthRepository.findUserByEmail(email);

  if (!utilisateur) {
    throw creerErreur('Identifiants invalides', 401);
  }

  const motDePasseValide = await bcrypt.compare(password, utilisateur.password_hash);

  if (!motDePasseValide) {
    throw creerErreur('Identifiants invalides', 401);
  }

  return {
    utilisateur: {
      id: utilisateur.id,
      email: utilisateur.email,
      nom: utilisateur.nom,
      prenom: utilisateur.prenom,
      role: utilisateur.role,
      doit_changer_mdp: Boolean(utilisateur.doit_changer_mdp)
    },
    token: genererToken(utilisateur)
  };
}

export async function register({ nom, prenom, email, password }) {
  const emailNettoye = email.trim();

  const utilisateurExistant = await AuthRepository.findUserByEmail(emailNettoye);

  if (utilisateurExistant) {
    throw creerErreur(MESSAGE_EMAIL_UTILISE, 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    return await AuthRepository.createUser(
      nom.trim(),
      prenom.trim(),
      emailNettoye.toLowerCase(),
      passwordHash
    );
  } catch (erreur) {
    if (erreur.code === '23505') {
      throw creerErreur(MESSAGE_EMAIL_UTILISE, 409);
    }
    throw erreur;
  }
}

export async function updateProfile(userId, { nom, prenom, email, password }) {
  const utilisateurExistant = await AuthRepository.findUserByEmail(email.trim());

  if (utilisateurExistant && utilisateurExistant.id !== userId) {
    throw creerErreur(MESSAGE_EMAIL_UTILISE, 409);
  }

  if (!nom || !prenom || !email || !password) {
    throw creerErreur('Tous les champs sont requis', 400);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  return await AuthRepository.updateProfile(userId, nom.trim(), prenom.trim(), email.trim(), passwordHash);
}

export async function deleteUser(userId) {

  if (typeof userId !== 'number' || !Number.isInteger(userId) || userId <= 0) {
    throw creerErreur('Veuillez fournir un id d\'utilisateur entier positif valide', 400);
  }

  return await AuthRepository.deleteUser(userId);
}


export async function getUsers() {
  return await AuthRepository.getUsers();
}

export async function updateUserByAdmin(userId, { prenom, nom, email }) {
  const cleanPrenom = prenom?.trim();
  const cleanNom = nom?.trim();
  const cleanEmail = email?.trim();

  if (!cleanPrenom || !cleanNom || !cleanEmail) {
    throw creerErreur('Prénom, nom et courriel sont obligatoires', 400);
  }

  try {
    const updatedUser = await AuthRepository.updateUserByAdmin(userId, cleanNom, cleanPrenom, cleanEmail);
    if (!updatedUser) {
      throw creerErreur('Utilisateur introuvable', 404);
    }
    return updatedUser;
  } catch (erreur) {
    if (erreur.code === '23505') {
      throw creerErreur(MESSAGE_EMAIL_UTILISE, 409);
    }
    throw erreur;
  }
}

export async function resetUserPasswordByAdmin(userId) {
  const motDePasseTemporaire = genererMotDePasseTemporaire();
  const passwordHash = await bcrypt.hash(motDePasseTemporaire, BCRYPT_ROUNDS);
  const utilisateur = await AuthRepository.setTemporaryPassword(userId, passwordHash);

  if (!utilisateur) {
    throw creerErreur('Utilisateur introuvable', 404);
  }

  return {
    utilisateur,
    motDePasseTemporaire,
  };
}

export async function changeOwnPassword(userId, { currentPassword, newPassword, confirmPassword }) {
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw creerErreur('Le nouveau mot de passe doit contenir au moins 8 caractères.', 400);
  }

  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw creerErreur('Les mots de passe ne correspondent pas.', 400);
  }

  const utilisateur = await AuthRepository.findUserById(userId);
  if (!utilisateur) {
    throw creerErreur('Utilisateur introuvable', 404);
  }

  if (!utilisateur.doit_changer_mdp) {
    if (typeof currentPassword !== 'string' || currentPassword === '') {
      throw creerErreur('Le mot de passe actuel est requis.', 400);
    }
    const motDePasseActuelValide = await bcrypt.compare(currentPassword, utilisateur.password_hash);
    if (!motDePasseActuelValide) {
      throw creerErreur('Le mot de passe actuel est incorrect.', 401);
    }
  }

  const memeMotDePasse = await bcrypt.compare(newPassword, utilisateur.password_hash);
  if (memeMotDePasse) {
    throw creerErreur(
      utilisateur.doit_changer_mdp
        ? 'Le nouveau mot de passe doit être différent du mot de passe temporaire.'
        : 'Le nouveau mot de passe doit être différent de votre mot de passe actuel.',
      400
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  const updatedUser = await AuthRepository.updatePassword(userId, passwordHash);

  return {
    utilisateur: {
      id: updatedUser.id,
      email: updatedUser.email,
      nom: updatedUser.nom,
      prenom: updatedUser.prenom,
      role: updatedUser.role,
      doit_changer_mdp: Boolean(updatedUser.doit_changer_mdp),
    },
  };
}