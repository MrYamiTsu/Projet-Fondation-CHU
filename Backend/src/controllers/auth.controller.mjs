import * as authService from '../services/auth.service.mjs';
import { envoyerSucces } from '../utils/reponse.mjs';

function erreurHttp(message, status) {
  const erreur = new Error(message);
  erreur.status = status;
  return erreur;
}

function idAutreUtilisateur(req, messageSoiMeme) {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw erreurHttp('Identifiant utilisateur invalide', 400);
  }
  if (req.user?.id === userId) {
    throw erreurHttp(messageSoiMeme, 403);
  }
  return userId;
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const { utilisateur, token } = await authService.login(email, password);

    return envoyerSucces(req, res, 200, 'Connexion réussie', { utilisateur, token });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function register(req, res, next) {
  try {
    const { nom, prenom, email, password } = req.body;

    const utilisateur = await authService.register({ nom, prenom, email, password });

    return envoyerSucces(req, res, 201, 'Compte créé avec succès', { utilisateur });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const userId = req.user.id;
    const { nom, prenom, email, password } = req.body;
    const utilisateur = await authService.updateProfile(userId, { nom, prenom, email, password });
    return envoyerSucces(req, res, 200, 'Profil mis à jour avec succès', { utilisateur });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const userId = req.user.id;
    const utilisateur = await authService.deleteUser(userId);
    return envoyerSucces(req, res, 200, 'Compte supprimé avec succès', { utilisateur });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function getUsers(req, res, next) {
  try {
    const users = await authService.getUsers();
    return envoyerSucces(req, res, 200, 'Utilisateurs récupérés avec succès', { users });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function updateUserByAdmin(req, res, next) {
  try {
    const userId = idAutreUtilisateur(req, 'Utilisez « Mon profil » pour modifier votre propre compte');
    const updatedUser = await authService.updateUserByAdmin(userId, req.body);
    return envoyerSucces(req, res, 200, 'Utilisateur modifié avec succès', { utilisateur: updatedUser });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function resetUserPassword(req, res, next) {
  try {
    const userId = idAutreUtilisateur(req, 'Utilisez « Mon profil » pour modifier votre propre mot de passe');
    const { utilisateur, motDePasseTemporaire } = await authService.resetUserPasswordByAdmin(userId);
    return envoyerSucces(req, res, 200, 'Mot de passe temporaire généré avec succès', {
      utilisateur,
      motDePasseTemporaire,
    });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function inviteUser(req, res, next) {
  try {
    const { nom, prenom, email, role } = req.body;
    const { utilisateur, motDePasseTemporaire } = await authService.inviteUser({ nom, prenom, email, role });
    return envoyerSucces(req, res, 201, 'Utilisateur invité avec succès', { utilisateur, motDePasseTemporaire });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function changeUserRole(req, res, next) {
  try {
    const userId = idAutreUtilisateur(req, 'Vous ne pouvez pas modifier votre propre rôle');
    const utilisateur = await authService.changeUserRole(userId, req.body?.role);
    return envoyerSucces(req, res, 200, 'Rôle modifié avec succès', { utilisateur });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function setUserActif(req, res, next) {
  try {
    const userId = idAutreUtilisateur(req, 'Vous ne pouvez pas désactiver votre propre compte');
    const utilisateur = await authService.setUserActif(userId, req.body?.actif);
    const message = utilisateur.actif ? 'Compte réactivé avec succès' : 'Compte désactivé avec succès';
    return envoyerSucces(req, res, 200, message, { utilisateur });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function changePassword(req, res, next) {
  try {
    const userId = req.user.id;
    const { utilisateur, token } = await authService.changeOwnPassword(userId, req.body ?? {});
    return envoyerSucces(req, res, 200, 'Mot de passe mis à jour avec succès', { utilisateur, token });
  } catch (erreur) {
    return next(erreur);
  }
}