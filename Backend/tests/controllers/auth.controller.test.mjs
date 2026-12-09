import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import {
  createUser,
  deleteUser as deleteUserRepository,
  findUserByEmail,
  findUserById,
  updateProfile as updateProfileRepository,
  updateUserByAdmin as updateUserByAdminRepository,
  setTemporaryPassword as setTemporaryPasswordRepository,
  updatePassword as updatePasswordRepository,
  getUsers as getUsersService
} from '../../src/models/auth.mjs';

import * as AuthController from '../../src/controllers/auth.controller.mjs';

vi.mock('../../src/models/auth.mjs', () => ({
  findUserByEmail: vi.fn(),
  findUserById: vi.fn(),
  createUser: vi.fn(),
  updateProfile: vi.fn(),
  updateUserByAdmin: vi.fn(),
  setTemporaryPassword: vi.fn(),
  updatePassword: vi.fn(),
  deleteUser: vi.fn(),
  getUsers: vi.fn()
}));

vi.mock('bcrypt', () => ({
  default: { hash: vi.fn(), compare: vi.fn() }
}));

vi.mock('jsonwebtoken', () => ({
  default: { sign: vi.fn() }
}));

const identifiants = {
  email: 'jean.dupont@example.com',
  password: 'MotDePasse123!'
};
const formulaireInscription = { nom: 'Dupont', prenom: 'Jean', ...identifiants };
const motDePasseHache = 'hachage-de-test';
const secretJwt = 'secret-de-test';
const jetonSigne = 'jeton-de-test';

const profilPublic = { id: 1, email: identifiants.email, nom: 'Dupont', prenom: 'Jean', role: 'user', doit_changer_mdp: false };
const utilisateurCree = { ...profilPublic, actif: true };
const utilisateurEnBase = { ...profilPublic, password_hash: motDePasseHache };

describe('auth.controller', () => {
  let requete;
  let reponse;
  let next;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('JWT_SECRET', secretJwt);
    reponse = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis()
    };
    next = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('register', () => {
    beforeEach(() => {
      requete = {
        body: { ...formulaireInscription },
        originalUrl: '/auth/register',
        method: 'POST'
      };
    });

    describe('quand l’inscription réussit', () => {
      beforeEach(async () => {
        findUserByEmail.mockResolvedValue(undefined);
        bcrypt.hash.mockResolvedValue(motDePasseHache);
        createUser.mockResolvedValue(utilisateurCree);

        await AuthController.register(requete, reponse, next);
      });

      it('envoie le statut HTTP 201', () => {
        expect(reponse.status).toHaveBeenCalledWith(201);
      });

      it('retourne l’utilisateur créé', () => {
        expect(reponse.json.mock.lastCall?.[0]?.data).toStrictEqual({ utilisateur: utilisateurCree });
      });

      it('hache le mot de passe avec un coût de 12', () => {
        expect(bcrypt.hash).toHaveBeenCalledWith(identifiants.password, 12);
      });

      it('crée le compte avec le mot de passe haché', () => {
        expect(createUser).toHaveBeenCalledWith(
          formulaireInscription.nom,
          formulaireInscription.prenom,
          identifiants.email,
          motDePasseHache
        );
      });
    });

    describe('quand le courriel est déjà utilisé', () => {
      beforeEach(async () => {
        findUserByEmail.mockResolvedValue(utilisateurEnBase);

        await AuthController.register(requete, reponse, next);
      });

      it('transmet une erreur 409 à next', () => {
        expect(next.mock.lastCall?.[0]?.status).toBe(409);
      });

      it('évite de créer un deuxième compte', () => {
        expect(createUser).not.toHaveBeenCalled();
      });
    });

    describe('quand PostgreSQL signale un doublon', () => {
      beforeEach(async () => {
        const erreurDoublon = new Error('Courriel déjà utilisé');
        erreurDoublon.code = '23505';

        findUserByEmail.mockResolvedValue(undefined);
        bcrypt.hash.mockResolvedValue(motDePasseHache);
        createUser.mockRejectedValue(erreurDoublon);

        await AuthController.register(requete, reponse, next);
      });

      it('transmet une erreur 409 à next', () => {
        expect(next.mock.lastCall?.[0]?.status).toBe(409);
      });
    });

    describe('quand la recherche du compte échoue', () => {
      const erreurConnexion = new Error('Base de données indisponible');

      beforeEach(async () => {
        findUserByEmail.mockRejectedValue(erreurConnexion);

        await AuthController.register(requete, reponse, next);
      });

      it('transmet l’erreur du modèle à next', () => {
        expect(next.mock.lastCall?.[0]).toBe(erreurConnexion);
      });
    });
  });

  describe('login', () => {
    beforeEach(() => {
      requete = {
        body: { ...identifiants },
        originalUrl: '/auth/login',
        method: 'POST'
      };
    });

    describe('quand les identifiants sont valides', () => {
      beforeEach(async () => {
        findUserByEmail.mockResolvedValue(utilisateurEnBase);
        bcrypt.compare.mockResolvedValue(true);
        jwt.sign.mockReturnValue(jetonSigne);

        await AuthController.login(requete, reponse, next);
      });

      it('envoie le statut HTTP 200', () => {
        expect(reponse.status).toHaveBeenCalledWith(200);
      });

      it('retourne uniquement les champs publics de l’utilisateur', () => {
        expect(reponse.json.mock.lastCall?.[0]?.data?.utilisateur).toStrictEqual(profilPublic);
      });

      it('retourne le jeton signé', () => {
        expect(reponse.json.mock.lastCall?.[0]?.data?.token).toBe(jetonSigne);
      });

      it('compare le mot de passe fourni au hachage enregistré', () => {
        expect(bcrypt.compare).toHaveBeenCalledWith(identifiants.password, motDePasseHache);
      });

      it('signe un jeton valable une heure avec l’identifiant et le rôle du compte', () => {
        expect(jwt.sign).toHaveBeenCalledWith(
          { id: utilisateurEnBase.id, role: utilisateurEnBase.role },
          secretJwt,
          { expiresIn: '1h' }
        );
      });
    });

    describe('quand le courriel est inconnu', () => {
      beforeEach(async () => {
        findUserByEmail.mockResolvedValue(undefined);

        await AuthController.login(requete, reponse, next);
      });

      it('transmet une erreur 401 à next', () => {
        expect(next.mock.lastCall?.[0]?.status).toBe(401);
      });

      it('évite la comparaison du mot de passe', () => {
        expect(bcrypt.compare).not.toHaveBeenCalled();
      });
    });

    describe('quand le mot de passe est incorrect', () => {
      beforeEach(async () => {
        findUserByEmail.mockResolvedValue(utilisateurEnBase);
        bcrypt.compare.mockResolvedValue(false);

        await AuthController.login(requete, reponse, next);
      });

      it('transmet une erreur 401 à next', () => {
        expect(next.mock.lastCall?.[0]?.status).toBe(401);
      });

      it('ne signe aucun jeton', () => {
        expect(jwt.sign).not.toHaveBeenCalled();
      });
    });

    describe('quand la recherche du compte échoue', () => {
      const erreurConnexion = new Error('Base de données indisponible');

      beforeEach(async () => {
        findUserByEmail.mockRejectedValue(erreurConnexion);

        await AuthController.login(requete, reponse, next);
      });

      it('transmet l’erreur du modèle à next', () => {
        expect(next.mock.lastCall?.[0]).toBe(erreurConnexion);
      });
    });

    describe('quand le secret JWT est absent', () => {
      beforeEach(async () => {
        findUserByEmail.mockResolvedValue(utilisateurEnBase);
        bcrypt.compare.mockResolvedValue(true);
        delete process.env.JWT_SECRET;

        await AuthController.login(requete, reponse, next);
      });

      it('transmet une erreur à next', () => {
        expect(next.mock.lastCall?.[0]).toBeInstanceOf(Error);
      });

      it('ne signe aucun jeton', () => {
        expect(jwt.sign).not.toHaveBeenCalled();
      });
    });
  });

  describe('updateProfile', () => {
    const donneesModification = {
      nom: 'Dupont',
      prenom: 'Jean',
      email: 'jean.dupont@example.com',
      password: 'NouveauMotDePasse456!'
    };
    const utilisateurModifie = {
      id: 1,
      nom: donneesModification.nom,
      prenom: donneesModification.prenom,
      email: donneesModification.email,
      role: 'user'
    };

    beforeEach(() => {
      requete = {
        user: { id: 1 },
        body: { ...donneesModification },
        originalUrl: '/auth/profile',
        method: 'PUT'
      };
    });

    describe('quand tous les paramètres sont valides, la modification réussit', () => {
      beforeEach(async () => {
        findUserByEmail.mockResolvedValue(undefined);
        bcrypt.hash.mockResolvedValue(motDePasseHache);
        updateProfileRepository.mockResolvedValue(utilisateurModifie);

        await AuthController.updateProfile(requete, reponse, next);
      });

      it('envoie le statut HTTP 200', () => {
        expect(reponse.status).toHaveBeenCalledWith(200);
      });

      it('indique le succès dans le corps de la réponse', () => {
        expect(reponse.json.mock.lastCall?.[0]?.success).toBe(true);
      });

      it('indique le code 200 dans le corps de la réponse', () => {
        expect(reponse.json.mock.lastCall?.[0]?.statusCode).toBe(200);
      });

      it('retourne l’utilisateur modifié', () => {
        expect(reponse.json.mock.lastCall?.[0]?.data).toStrictEqual({ utilisateur: utilisateurModifie });
      });

      it('termine la requête sans appeler next', () => {
        expect(next).not.toHaveBeenCalled();
      });

      it('recherche le compte avec le courriel fourni', () => {
        expect(findUserByEmail).toHaveBeenCalledWith(donneesModification.email);
      });

      it('hache le nouveau mot de passe avec un coût de 12', () => {
        expect(bcrypt.hash).toHaveBeenCalledWith(donneesModification.password, 12);
      });

      it('met à jour le compte de l’utilisateur connecté avec le mot de passe haché', () => {
        expect(updateProfileRepository).toHaveBeenCalledWith(
          1,
          donneesModification.nom,
          donneesModification.prenom,
          donneesModification.email,
          motDePasseHache
        );
      });
    });

    describe('quand les champs contiennent des espaces superflus', () => {
      beforeEach(async () => {
        requete.body = {
          nom: '  Dupont ',
          prenom: ' Jean  ',
          email: '  jean.dupont@example.com ',
          password: donneesModification.password
        };
        findUserByEmail.mockResolvedValue(undefined);
        bcrypt.hash.mockResolvedValue(motDePasseHache);
        updateProfileRepository.mockResolvedValue(utilisateurModifie);

        await AuthController.updateProfile(requete, reponse, next);
      });

      it('recherche le compte avec le courriel nettoyé', () => {
        expect(findUserByEmail).toHaveBeenCalledWith(donneesModification.email);
      });

      it('enregistre le nom, le prénom et le courriel nettoyés', () => {
        expect(updateProfileRepository).toHaveBeenCalledWith(
          1,
          donneesModification.nom,
          donneesModification.prenom,
          donneesModification.email,
          motDePasseHache
        );
      });
    });

    describe('quand le courriel appartient déjà à l’utilisateur connecté', () => {
      beforeEach(async () => {
        findUserByEmail.mockResolvedValue({ ...utilisateurEnBase, id: 1 });
        bcrypt.hash.mockResolvedValue(motDePasseHache);
        updateProfileRepository.mockResolvedValue(utilisateurModifie);

        await AuthController.updateProfile(requete, reponse, next);
      });

      it('envoie le statut HTTP 200', () => {
        expect(reponse.status).toHaveBeenCalledWith(200);
      });

      it('termine la requête sans appeler next', () => {
        expect(next).not.toHaveBeenCalled();
      });
    });

    describe('quand le courriel est déjà utilisé par un autre utilisateur', () => {
      beforeEach(async () => {
        findUserByEmail.mockResolvedValue({ ...utilisateurEnBase, id: 2 });

        await AuthController.updateProfile(requete, reponse, next);
      });

      it('transmet une erreur 409 à next', () => {
        expect(next.mock.lastCall?.[0]?.status).toBe(409);
      });

      it('évite de modifier le compte', () => {
        expect(updateProfileRepository).not.toHaveBeenCalled();
      });

      it('évite de hacher le mot de passe', () => {
        expect(bcrypt.hash).not.toHaveBeenCalled();
      });

      it('laisse le middleware d’erreur envoyer la réponse', () => {
        expect(reponse.json).not.toHaveBeenCalled();
      });
    });

    describe.each([
      ['absent', undefined],
      ['vide', '']
    ])('quand un paramètre est %s', (_etat, valeur) => {
      describe.each(['nom', 'prenom', 'password'])('le champ %s', (champ) => {
        beforeEach(async () => {
          requete.body[champ] = valeur;
          findUserByEmail.mockResolvedValue(undefined);

          await AuthController.updateProfile(requete, reponse, next);
        });

        it('transmet une erreur 400 à next', () => {
          expect(next.mock.lastCall?.[0]?.status).toBe(400);
        });

        it('évite de hacher le mot de passe', () => {
          expect(bcrypt.hash).not.toHaveBeenCalled();
        });

        it('évite de modifier le compte', () => {
          expect(updateProfileRepository).not.toHaveBeenCalled();
        });

        it('laisse le middleware d’erreur envoyer la réponse', () => {
          expect(reponse.json).not.toHaveBeenCalled();
        });
      });
    });

    describe('quand le courriel est invalide', () => {
      describe('parce qu’il est absent', () => {
        beforeEach(async () => {
          delete requete.body.email;

          await AuthController.updateProfile(requete, reponse, next);
        });

        it('transmet une erreur à next', () => {
          expect(next.mock.lastCall?.[0]).toBeInstanceOf(Error);
        });

        it('évite de modifier le compte', () => {
          expect(updateProfileRepository).not.toHaveBeenCalled();
        });
      });

      // Le service ne valide pas le format du courriel (probablement fait dans un middleware de validation).
      it.todo('rejette un courriel mal formé avec une erreur 400');
    });

    describe('quand le mot de passe est invalide', () => {
      // Le service ne vérifie que la présence du mot de passe (testée plus haut), pas sa complexité ni sa longueur.
      it.todo('rejette un mot de passe qui ne respecte pas les règles avec une erreur 400');
    });

    describe('quand la base de données échoue', () => {
      const erreurConnexion = new Error('Base de données indisponible');

      describe('pendant la recherche du courriel', () => {
        beforeEach(async () => {
          findUserByEmail.mockRejectedValue(erreurConnexion);

          await AuthController.updateProfile(requete, reponse, next);
        });

        it('transmet l’erreur du modèle à next', () => {
          expect(next.mock.lastCall?.[0]).toBe(erreurConnexion);
        });

        it('laisse le middleware d’erreur envoyer la réponse', () => {
          expect(reponse.json).not.toHaveBeenCalled();
        });
      });

      describe('pendant la mise à jour du compte', () => {
        beforeEach(async () => {
          findUserByEmail.mockResolvedValue(undefined);
          bcrypt.hash.mockResolvedValue(motDePasseHache);
          updateProfileRepository.mockRejectedValue(erreurConnexion);

          await AuthController.updateProfile(requete, reponse, next);
        });

        it('transmet l’erreur du modèle à next', () => {
          expect(next.mock.lastCall?.[0]).toBe(erreurConnexion);
        });

        it('laisse le middleware d’erreur envoyer la réponse', () => {
          expect(reponse.json).not.toHaveBeenCalled();
        });
      });
    });
  });

  describe('deleteUser', () => {
    const utilisateurSupprime = { ...profilPublic, nom: 'Dupont', prenom: 'Jean' };

    beforeEach(() => {
      requete = {
        user: { id: 1 },
        originalUrl: '/auth/profile',
        method: 'DELETE'
      };
    });

    describe('quand le compte existe, la suppression réussit', () => {
      beforeEach(async () => {
        deleteUserRepository.mockResolvedValue(utilisateurSupprime);

        await AuthController.deleteUser(requete, reponse, next);
      });

      it('envoie le statut HTTP 200', () => {
        expect(reponse.status).toHaveBeenCalledWith(200);
      });

      it('indique le succès dans le corps de la réponse', () => {
        expect(reponse.json.mock.lastCall?.[0]?.success).toBe(true);
      });

      it('indique le code 200 dans le corps de la réponse', () => {
        expect(reponse.json.mock.lastCall?.[0]?.statusCode).toBe(200);
      });

      it('retourne l’utilisateur supprimé', () => {
        expect(reponse.json.mock.lastCall?.[0]?.data).toStrictEqual({ utilisateur: utilisateurSupprime });
      });

      it('termine la requête sans appeler next', () => {
        expect(next).not.toHaveBeenCalled();
      });

      it('supprime le compte de l’utilisateur connecté', () => {
        expect(deleteUserRepository).toHaveBeenCalledWith(1);
      });
    });

    describe.each([
      ['une chaîne de caractères', '1'],
      ['zéro', 0],
      ['un nombre négatif', -5],
      ['un nombre décimal', 1.5],
      ['une valeur absente', undefined]
    ])('quand l’identifiant est %s', (_description, idInvalide) => {
      beforeEach(async () => {
        requete.user.id = idInvalide;

        await AuthController.deleteUser(requete, reponse, next);
      });

      it('transmet une erreur 400 à next', () => {
        expect(next.mock.lastCall?.[0]?.status).toBe(400);
      });

      it('évite de supprimer un compte', () => {
        expect(deleteUserRepository).not.toHaveBeenCalled();
      });

      it('laisse le middleware d’erreur envoyer la réponse', () => {
        expect(reponse.json).not.toHaveBeenCalled();
      });
    });

    describe('quand la base de données échoue', () => {
      const erreurConnexion = new Error('Base de données indisponible');

      beforeEach(async () => {
        deleteUserRepository.mockRejectedValue(erreurConnexion);

        await AuthController.deleteUser(requete, reponse, next);
      });

      it('transmet l’erreur du modèle à next', () => {
        expect(next.mock.lastCall?.[0]).toBe(erreurConnexion);
      });

      it('laisse le middleware d’erreur envoyer la réponse', () => {
        expect(reponse.json).not.toHaveBeenCalled();
      });
    });
  });

  describe('getUsers', () => {
    const listeUtilisateurs = [
      { id: 1, prenom: 'Jean', nom: 'Dupont', email: 'jean.dupont@example.com', role: 'admin' },
      { id: 2, prenom: 'Marie', nom: 'Tremblay', email: 'marie.tremblay@example.com', role: 'user' }
    ];

    beforeEach(() => {
      requete = {
        originalUrl: '/auth/users',
        method: 'GET'
      };
    });

    describe('quand la récupération réussit', () => {
      beforeEach(async () => {
        getUsersService.mockResolvedValue(listeUtilisateurs);

        await AuthController.getUsers(requete, reponse, next);
      });

      it('envoie le statut HTTP 200', () => {
        expect(reponse.status).toHaveBeenCalledWith(200);
      });

      it('indique le succès dans le corps de la réponse', () => {
        expect(reponse.json.mock.lastCall?.[0]?.success).toBe(true);
      });

      it('indique le code 200 dans le corps de la réponse', () => {
        expect(reponse.json.mock.lastCall?.[0]?.statusCode).toBe(200);
      });

      it('retourne la liste des utilisateurs', () => {
        expect(reponse.json.mock.lastCall?.[0]?.data).toStrictEqual({ users: listeUtilisateurs });
      });

      it('termine la requête sans appeler next', () => {
        expect(next).not.toHaveBeenCalled();
      });

      it('appelle le service de récupération des utilisateurs', () => {
        expect(getUsersService).toHaveBeenCalledOnce();
      });
    });

    describe('quand aucun utilisateur n’existe', () => {
      beforeEach(async () => {
        getUsersService.mockResolvedValue([]);

        await AuthController.getUsers(requete, reponse, next);
      });

      it('envoie le statut HTTP 200', () => {
        expect(reponse.status).toHaveBeenCalledWith(200);
      });

      it('retourne un tableau vide', () => {
        expect(reponse.json.mock.lastCall?.[0]?.data).toStrictEqual({ users: [] });
      });

      it('termine la requête sans appeler next', () => {
        expect(next).not.toHaveBeenCalled();
      });
    });

    describe('quand le service échoue', () => {
      const erreurConnexion = new Error('Base de données indisponible');

      beforeEach(async () => {
        getUsersService.mockRejectedValue(erreurConnexion);

        await AuthController.getUsers(requete, reponse, next);
      });

      it('transmet l’erreur du service à next', () => {
        expect(next.mock.lastCall?.[0]).toBe(erreurConnexion);
      });

      it('laisse le middleware d’erreur envoyer la réponse', () => {
        expect(reponse.json).not.toHaveBeenCalled();
      });
    });
  });

  describe('resetUserPassword', () => {
    it('génère un mot de passe temporaire et active doit_changer_mdp', async () => {
      const utilisateurMaj = { ...profilPublic, doit_changer_mdp: true };
      bcrypt.hash.mockResolvedValue('hash-temporaire');
      setTemporaryPasswordRepository.mockResolvedValue(utilisateurMaj);

      requete = {
        params: { id: '1' },
        originalUrl: '/api/auth/users/1/reset-password',
        method: 'POST',
      };

      await AuthController.resetUserPassword(requete, reponse, next);

      expect(reponse.status).toHaveBeenCalledWith(200);
      const data = reponse.json.mock.lastCall?.[0]?.data;
      expect(data.utilisateur).toStrictEqual(utilisateurMaj);
      expect(data.motDePasseTemporaire).toMatch(/^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/);
      expect(bcrypt.hash).toHaveBeenCalledWith(data.motDePasseTemporaire, 12);
      expect(setTemporaryPasswordRepository).toHaveBeenCalledWith(1, 'hash-temporaire');
      expect(next).not.toHaveBeenCalled();
    });

    it('renvoie 404 si l’utilisateur est introuvable', async () => {
      bcrypt.hash.mockResolvedValue('hash-temporaire');
      setTemporaryPasswordRepository.mockResolvedValue(undefined);

      requete = {
        params: { id: '999' },
        originalUrl: '/api/auth/users/999/reset-password',
        method: 'POST',
      };

      await AuthController.resetUserPassword(requete, reponse, next);

      expect(next.mock.lastCall?.[0]?.status).toBe(404);
    });
  });

  describe('changePassword', () => {
    it('met à jour le mot de passe et lève doit_changer_mdp', async () => {
      findUserById.mockResolvedValue({ ...utilisateurEnBase, doit_changer_mdp: true });
      bcrypt.compare.mockResolvedValue(false);
      bcrypt.hash.mockResolvedValue('nouveau-hash');
      updatePasswordRepository.mockResolvedValue({ ...profilPublic, doit_changer_mdp: false });

      requete = {
        user: { id: 1 },
        body: { newPassword: 'NouveauMotDePasse123!', confirmPassword: 'NouveauMotDePasse123!' },
        originalUrl: '/api/auth/change-password',
        method: 'POST',
      };

      await AuthController.changePassword(requete, reponse, next);

      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(updatePasswordRepository).toHaveBeenCalledWith(1, 'nouveau-hash');
      expect(reponse.json.mock.lastCall?.[0]?.data?.utilisateur?.doit_changer_mdp).toBe(false);
      expect(next).not.toHaveBeenCalled();
    });

    it('refuse si le nouveau mot de passe est identique au mot de passe temporaire', async () => {
      findUserById.mockResolvedValue({ ...utilisateurEnBase, doit_changer_mdp: true });
      bcrypt.compare.mockResolvedValue(true);

      requete = {
        user: { id: 1 },
        body: { newPassword: 'TempPassword123', confirmPassword: 'TempPassword123' },
        originalUrl: '/api/auth/change-password',
        method: 'POST',
      };

      await AuthController.changePassword(requete, reponse, next);

      expect(next.mock.lastCall?.[0]?.status).toBe(400);
      expect(updatePasswordRepository).not.toHaveBeenCalled();
    });

    it('refuse un mot de passe trop court', async () => {
      requete = {
        user: { id: 1 },
        body: { newPassword: 'court', confirmPassword: 'court' },
        originalUrl: '/api/auth/change-password',
        method: 'POST',
      };

      await AuthController.changePassword(requete, reponse, next);

      expect(next.mock.lastCall?.[0]?.status).toBe(400);
      expect(findUserById).not.toHaveBeenCalled();
    });

    it('vérifie le mot de passe actuel lors d’un changement volontaire depuis le profil', async () => {
      findUserById.mockResolvedValue({ ...utilisateurEnBase, doit_changer_mdp: false });
      bcrypt.compare.mockResolvedValueOnce(false);

      requete = {
        user: { id: 1 },
        body: {
          currentPassword: 'MauvaisMotDePasse',
          newPassword: 'NouveauMotDePasse123!',
          confirmPassword: 'NouveauMotDePasse123!',
        },
        originalUrl: '/api/auth/change-password',
        method: 'POST',
      };

      await AuthController.changePassword(requete, reponse, next);

      expect(next.mock.lastCall?.[0]?.status).toBe(401);
      expect(updatePasswordRepository).not.toHaveBeenCalled();
    });

    it('autorise le changement volontaire quand le mot de passe actuel est valide', async () => {
      findUserById.mockResolvedValue({ ...utilisateurEnBase, doit_changer_mdp: false });
      bcrypt.compare.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      bcrypt.hash.mockResolvedValue('nouveau-hash-profil');
      updatePasswordRepository.mockResolvedValue({ ...profilPublic, doit_changer_mdp: false });

      requete = {
        user: { id: 1 },
        body: {
          currentPassword: 'AncienMotDePasse123!',
          newPassword: 'NouveauMotDePasse123!',
          confirmPassword: 'NouveauMotDePasse123!',
        },
        originalUrl: '/api/auth/change-password',
        method: 'POST',
      };

      await AuthController.changePassword(requete, reponse, next);

      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(updatePasswordRepository).toHaveBeenCalledWith(1, 'nouveau-hash-profil');
      expect(next).not.toHaveBeenCalled();
    });
  });
});