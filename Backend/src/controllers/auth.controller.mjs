import * as authService from '../services/auth.service.mjs';
import { envoyerSucces } from '../utils/reponse.mjs';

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
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      const err = new Error('Identifiant utilisateur invalide');
      err.status = 400;
      return next(err);
    }

    if (req.user?.id === userId) {
      const err = new Error('Utilisez « Mon profil » pour modifier votre propre compte');
      err.status = 403;
      return next(err);
    }

    const updatedUser = await authService.updateUserByAdmin(userId, req.body);
    return envoyerSucces(req, res, 200, 'Utilisateur modifié avec succès', { utilisateur: updatedUser });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function resetUserPassword(req, res, next) {
  try {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      const err = new Error('Identifiant utilisateur invalide');
      err.status = 400;
      return next(err);
    }

    if (req.user?.id === userId) {
      const err = new Error('Utilisez « Mon profil » pour modifier votre propre mot de passe');
      err.status = 403;
      return next(err);
    }

    const { utilisateur, motDePasseTemporaire } = await authService.resetUserPasswordByAdmin(userId);
    return envoyerSucces(req, res, 200, 'Mot de passe temporaire généré avec succès', {
      utilisateur,
      motDePasseTemporaire,
    });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function changePassword(req, res, next) {
  try {
    const userId = req.user.id;
    const { utilisateur } = await authService.changeOwnPassword(userId, req.body ?? {});
    return envoyerSucces(req, res, 200, 'Mot de passe mis à jour avec succès', { utilisateur });
  } catch (erreur) {
    return next(erreur);
  }
}