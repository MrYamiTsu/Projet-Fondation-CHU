import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import {
  createUser,
  deleteUser as deleteUserRepository,
  findUserByEmail,
  findUserById,
  updateProfile as updateProfileRepository,
  setTemporaryPassword as setTemporaryPasswordRepository,
  updatePassword as updatePasswordRepository,
  getUsers as getUsersService,
  createInvitedUser,
  updateRole,
  updateUserActif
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
  getUsers: vi.fn(),
  createInvitedUser: vi.fn(),
  updateRole: vi.fn(),
  updateUserActif: vi.fn()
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
const erreurConnexion = new Error('Base de données indisponible');

const profilPublic = { id: 1, email: identifiants.email, nom: 'Dupont', prenom: 'Jean', role: 'user', doit_changer_mdp: false };
const utilisateurCree = { ...profilPublic, actif: true };
const utilisateurEnBase = { ...profilPublic, actif: true, password_hash: motDePasseHache };
const FORMAT_MDP_TEMPORAIRE = /^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/;

describe('auth.controller', () => {
  let reponse;
  let next;

  const appeler = (action, requete) => AuthController[action](requete, reponse, next);
  const erreurTransmise = () => next.mock.lastCall?.[0];
  const donneesReponse = () => reponse.json.mock.lastCall?.[0]?.data;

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
    const inscrire = () => appeler('register', { body: { ...formulaireInscription } });

    it('crée le compte avec le mot de passe haché (coût 12) et renvoie 201', async () => {
      findUserByEmail.mockResolvedValue(undefined);
      bcrypt.hash.mockResolvedValue(motDePasseHache);
      createUser.mockResolvedValue(utilisateurCree);

      await inscrire();

      expect(bcrypt.hash).toHaveBeenCalledWith(identifiants.password, 12);
      expect(createUser).toHaveBeenCalledWith('Dupont', 'Jean', identifiants.email, motDePasseHache);
      expect(reponse.status).toHaveBeenCalledWith(201);
      expect(donneesReponse()).toStrictEqual({ utilisateur: utilisateurCree });
    });

    it('renvoie 409 sans créer de compte quand le courriel est déjà utilisé', async () => {
      findUserByEmail.mockResolvedValue(utilisateurEnBase);

      await inscrire();

      expect(erreurTransmise()?.status).toBe(409);
      expect(createUser).not.toHaveBeenCalled();
    });

    it('renvoie 409 quand PostgreSQL signale un doublon', async () => {
      const erreurDoublon = Object.assign(new Error('Courriel déjà utilisé'), { code: '23505' });
      findUserByEmail.mockResolvedValue(undefined);
      bcrypt.hash.mockResolvedValue(motDePasseHache);
      createUser.mockRejectedValue(erreurDoublon);

      await inscrire();

      expect(erreurTransmise()?.status).toBe(409);
    });

    it('transmet l’erreur du modèle à next', async () => {
      findUserByEmail.mockRejectedValue(erreurConnexion);

      await inscrire();

      expect(erreurTransmise()).toBe(erreurConnexion);
    });
  });

  describe('login', () => {
    const connecter = () => appeler('login', { body: { ...identifiants } });

    it('signe un jeton d’une heure et ne renvoie que les champs publics', async () => {
      findUserByEmail.mockResolvedValue(utilisateurEnBase);
      bcrypt.compare.mockResolvedValue(true);
      jwt.sign.mockReturnValue(jetonSigne);

      await connecter();

      expect(bcrypt.compare).toHaveBeenCalledWith(identifiants.password, motDePasseHache);
      expect(jwt.sign).toHaveBeenCalledWith({ id: 1, role: 'user', doit_changer_mdp: false }, secretJwt, { expiresIn: '1h' });
      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(donneesReponse()).toStrictEqual({ utilisateur: profilPublic, token: jetonSigne });
    });

    it('renvoie 401 sans comparer de mot de passe quand le courriel est inconnu', async () => {
      findUserByEmail.mockResolvedValue(undefined);

      await connecter();

      expect(erreurTransmise()?.status).toBe(401);
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    it('renvoie 401 sans signer de jeton quand le mot de passe est incorrect', async () => {
      findUserByEmail.mockResolvedValue(utilisateurEnBase);
      bcrypt.compare.mockResolvedValue(false);

      await connecter();

      expect(erreurTransmise()?.status).toBe(401);
      expect(jwt.sign).not.toHaveBeenCalled();
    });

    it('renvoie 401 sans signer de jeton quand le compte est désactivé', async () => {
      findUserByEmail.mockResolvedValue({ ...utilisateurEnBase, actif: false });
      bcrypt.compare.mockResolvedValue(true);

      await connecter();

      expect(erreurTransmise()?.status).toBe(401);
      expect(erreurTransmise()?.message).toBe('Identifiants invalides');
      expect(jwt.sign).not.toHaveBeenCalled();
    });

    it('transmet l’erreur du modèle à next', async () => {
      findUserByEmail.mockRejectedValue(erreurConnexion);

      await connecter();

      expect(erreurTransmise()).toBe(erreurConnexion);
    });

    it('refuse de signer un jeton quand le secret JWT est absent', async () => {
      findUserByEmail.mockResolvedValue(utilisateurEnBase);
      bcrypt.compare.mockResolvedValue(true);
      delete process.env.JWT_SECRET;

      await connecter();

      expect(erreurTransmise()).toBeInstanceOf(Error);
      expect(jwt.sign).not.toHaveBeenCalled();
    });
  });

  describe('updateProfile', () => {
    const donneesModification = {
      nom: 'Dupont',
      prenom: 'Jean',
      email: 'jean.dupont@example.com',
      password: 'NouveauMotDePasse456!'
    };
    const utilisateurModifie = { id: 1, nom: 'Dupont', prenom: 'Jean', email: donneesModification.email, role: 'user' };
    const modifier = (body = {}) =>
      appeler('updateProfile', { user: { id: 1 }, body: { ...donneesModification, ...body } });
    const preparerSucces = () => {
      findUserByEmail.mockResolvedValue(undefined);
      bcrypt.hash.mockResolvedValue(motDePasseHache);
      updateProfileRepository.mockResolvedValue(utilisateurModifie);
    };

    it('met à jour le compte connecté avec le mot de passe haché', async () => {
      preparerSucces();

      await modifier();

      expect(bcrypt.hash).toHaveBeenCalledWith(donneesModification.password, 12);
      expect(updateProfileRepository).toHaveBeenCalledWith(1, 'Dupont', 'Jean', donneesModification.email, motDePasseHache);
      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(reponse.json.mock.lastCall?.[0]).toMatchObject({ success: true, statusCode: 200, data: { utilisateur: utilisateurModifie } });
      expect(next).not.toHaveBeenCalled();
    });

    it('retire les espaces superflus avant la recherche et l’enregistrement', async () => {
      preparerSucces();

      await modifier({ nom: '  Dupont ', prenom: ' Jean  ', email: '  jean.dupont@example.com ' });

      expect(findUserByEmail).toHaveBeenCalledWith(donneesModification.email);
      expect(updateProfileRepository).toHaveBeenCalledWith(1, 'Dupont', 'Jean', donneesModification.email, motDePasseHache);
    });

    it('accepte le courriel qui appartient déjà à l’utilisateur connecté', async () => {
      preparerSucces();
      findUserByEmail.mockResolvedValue({ ...utilisateurEnBase, id: 1 });

      await modifier();

      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(next).not.toHaveBeenCalled();
    });

    it('renvoie 409 sans rien modifier quand le courriel appartient à un autre utilisateur', async () => {
      findUserByEmail.mockResolvedValue({ ...utilisateurEnBase, id: 2 });

      await modifier();

      expect(erreurTransmise()?.status).toBe(409);
      expect(bcrypt.hash).not.toHaveBeenCalled();
      expect(updateProfileRepository).not.toHaveBeenCalled();
    });

    it.each([
      ['nom', undefined], ['prenom', undefined], ['password', undefined],
      ['nom', ''], ['prenom', ''], ['password', '']
    ])('renvoie 400 sans rien modifier quand %s vaut %o', async (champ, valeur) => {
      findUserByEmail.mockResolvedValue(undefined);

      await modifier({ [champ]: valeur });

      expect(erreurTransmise()?.status).toBe(400);
      expect(bcrypt.hash).not.toHaveBeenCalled();
      expect(updateProfileRepository).not.toHaveBeenCalled();
      expect(reponse.json).not.toHaveBeenCalled();
    });

    it('refuse un courriel absent', async () => {
      await modifier({ email: undefined });

      expect(erreurTransmise()).toBeInstanceOf(Error);
      expect(updateProfileRepository).not.toHaveBeenCalled();
    });

    // Le service ne valide pas le format du courriel (probablement fait dans un middleware de validation).
    it.todo('rejette un courriel mal formé avec une erreur 400');

    // Le service ne vérifie que la présence du mot de passe, pas sa complexité ni sa longueur.
    it.todo('rejette un mot de passe qui ne respecte pas les règles avec une erreur 400');

    it.each([
      ['la recherche du courriel', () => findUserByEmail.mockRejectedValue(erreurConnexion)],
      ['la mise à jour du compte', () => { preparerSucces(); updateProfileRepository.mockRejectedValue(erreurConnexion); }]
    ])('transmet l’erreur du modèle à next pendant %s', async (_etape, preparer) => {
      preparer();

      await modifier();

      expect(erreurTransmise()).toBe(erreurConnexion);
      expect(reponse.json).not.toHaveBeenCalled();
    });
  });

  describe('deleteUser', () => {
    const supprimer = (id) => appeler('deleteUser', { user: { id } });

    it('supprime le compte de l’utilisateur connecté', async () => {
      deleteUserRepository.mockResolvedValue(profilPublic);

      await supprimer(1);

      expect(deleteUserRepository).toHaveBeenCalledWith(1);
      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(donneesReponse()).toStrictEqual({ utilisateur: profilPublic });
    });

    it.each([
      ['une chaîne de caractères', '1'],
      ['zéro', 0],
      ['un nombre négatif', -5],
      ['un nombre décimal', 1.5],
      ['une valeur absente', undefined]
    ])('renvoie 400 sans rien supprimer quand l’identifiant est %s', async (_description, idInvalide) => {
      await supprimer(idInvalide);

      expect(erreurTransmise()?.status).toBe(400);
      expect(deleteUserRepository).not.toHaveBeenCalled();
      expect(reponse.json).not.toHaveBeenCalled();
    });

    it('transmet l’erreur du modèle à next', async () => {
      deleteUserRepository.mockRejectedValue(erreurConnexion);

      await supprimer(1);

      expect(erreurTransmise()).toBe(erreurConnexion);
    });
  });

  describe('getUsers', () => {
    it('retourne la liste des utilisateurs', async () => {
      const listeUtilisateurs = [{ id: 1, prenom: 'Jean', nom: 'Dupont', email: identifiants.email, role: 'admin' }];
      getUsersService.mockResolvedValue(listeUtilisateurs);

      await appeler('getUsers', {});

      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(donneesReponse()).toStrictEqual({ users: listeUtilisateurs });
    });

    it('transmet l’erreur du service à next', async () => {
      getUsersService.mockRejectedValue(erreurConnexion);

      await appeler('getUsers', {});

      expect(erreurTransmise()).toBe(erreurConnexion);
    });
  });

  describe('resetUserPassword', () => {
    it('génère un mot de passe temporaire et active doit_changer_mdp', async () => {
      const utilisateurMaj = { ...profilPublic, doit_changer_mdp: true };
      bcrypt.hash.mockResolvedValue('hash-temporaire');
      setTemporaryPasswordRepository.mockResolvedValue(utilisateurMaj);

      await appeler('resetUserPassword', { params: { id: '1' } });

      expect(reponse.status).toHaveBeenCalledWith(200);
      const data = donneesReponse();
      expect(data.utilisateur).toStrictEqual(utilisateurMaj);
      expect(data.motDePasseTemporaire).toMatch(/^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/);
      expect(bcrypt.hash).toHaveBeenCalledWith(data.motDePasseTemporaire, 12);
      expect(setTemporaryPasswordRepository).toHaveBeenCalledWith(1, 'hash-temporaire');
    });

    it('renvoie 404 si l’utilisateur est introuvable', async () => {
      bcrypt.hash.mockResolvedValue('hash-temporaire');
      setTemporaryPasswordRepository.mockResolvedValue(undefined);

      await appeler('resetUserPassword', { params: { id: '999' } });

      expect(erreurTransmise()?.status).toBe(404);
    });
  });

  describe('changePassword', () => {
    const changer = (body) => appeler('changePassword', { user: { id: 1 }, body });
    const nouveau = { newPassword: 'NouveauMotDePasse123!', confirmPassword: 'NouveauMotDePasse123!' };

    it('met à jour le mot de passe et lève doit_changer_mdp', async () => {
      findUserById.mockResolvedValue({ ...utilisateurEnBase, doit_changer_mdp: true });
      bcrypt.compare.mockResolvedValue(false);
      bcrypt.hash.mockResolvedValue('nouveau-hash');
      updatePasswordRepository.mockResolvedValue({ ...profilPublic, doit_changer_mdp: false });
      jwt.sign.mockReturnValue(jetonSigne);

      await changer(nouveau);

      expect(updatePasswordRepository).toHaveBeenCalledWith(1, 'nouveau-hash');
      expect(donneesReponse()?.utilisateur?.doit_changer_mdp).toBe(false);
      expect(jwt.sign.mock.lastCall?.[0]).toMatchObject({ id: 1, doit_changer_mdp: false });
      expect(donneesReponse()?.token).toBe(jetonSigne);
    });

    it('refuse si le nouveau mot de passe est identique au mot de passe temporaire', async () => {
      findUserById.mockResolvedValue({ ...utilisateurEnBase, doit_changer_mdp: true });
      bcrypt.compare.mockResolvedValue(true);

      await changer({ newPassword: 'TempPassword123', confirmPassword: 'TempPassword123' });

      expect(erreurTransmise()?.status).toBe(400);
      expect(updatePasswordRepository).not.toHaveBeenCalled();
    });

    it('refuse un mot de passe trop court', async () => {
      await changer({ newPassword: 'court', confirmPassword: 'court' });

      expect(erreurTransmise()?.status).toBe(400);
      expect(findUserById).not.toHaveBeenCalled();
    });

    it('renvoie 401 lors d’un changement volontaire avec un mauvais mot de passe actuel', async () => {
      findUserById.mockResolvedValue({ ...utilisateurEnBase, doit_changer_mdp: false });
      bcrypt.compare.mockResolvedValueOnce(false);

      await changer({ currentPassword: 'MauvaisMotDePasse', ...nouveau });

      expect(erreurTransmise()?.status).toBe(401);
      expect(updatePasswordRepository).not.toHaveBeenCalled();
    });

    it('autorise le changement volontaire quand le mot de passe actuel est valide', async () => {
      findUserById.mockResolvedValue({ ...utilisateurEnBase, doit_changer_mdp: false });
      bcrypt.compare.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      bcrypt.hash.mockResolvedValue('nouveau-hash-profil');
      updatePasswordRepository.mockResolvedValue({ ...profilPublic, doit_changer_mdp: false });

      await changer({ currentPassword: 'AncienMotDePasse123!', ...nouveau });

      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(updatePasswordRepository).toHaveBeenCalledWith(1, 'nouveau-hash-profil');
    });
  });

  describe('inviteUser', () => {
    const invitation = { nom: ' Dupont ', prenom: 'Jean ', email: ' Jean.Dupont@Example.com', role: 'admin' };
    const inviter = (body = invitation) => appeler('inviteUser', { body: { ...body }, user: { id: 1, role: 'admin' } });

    it('crée le compte avec le hachage du mot de passe temporaire renvoyé et renvoie 201', async () => {
      const utilisateurInvite = { ...profilPublic, role: 'admin', actif: true, doit_changer_mdp: true };
      findUserByEmail.mockResolvedValue(undefined);
      bcrypt.hash.mockResolvedValue('hash-temporaire');
      createInvitedUser.mockResolvedValue(utilisateurInvite);

      await inviter();

      expect(reponse.status).toHaveBeenCalledWith(201);
      const { utilisateur, motDePasseTemporaire } = donneesReponse();
      expect(utilisateur).toStrictEqual(utilisateurInvite);
      expect(motDePasseTemporaire).toMatch(FORMAT_MDP_TEMPORAIRE);
      expect(bcrypt.hash).toHaveBeenCalledWith(motDePasseTemporaire, 12);
      expect(createInvitedUser).toHaveBeenCalledWith('Dupont', 'Jean', 'jean.dupont@example.com', 'hash-temporaire', 'admin');
    });

    it.each([
      ['courriel déjà en base', () => findUserByEmail.mockResolvedValue(utilisateurEnBase)],
      ['doublon signalé par PostgreSQL', () => {
        findUserByEmail.mockResolvedValue(undefined);
        createInvitedUser.mockRejectedValue(Object.assign(new Error('dup'), { code: '23505' }));
      }],
    ])('renvoie 409 : %s', async (_cas, preparer) => {
      bcrypt.hash.mockResolvedValue('hash-temporaire');
      preparer();

      await inviter();

      expect(erreurTransmise()?.status).toBe(409);
    });

    it.each([['absent', undefined], ['inconnu', 'superadmin']])('renvoie 400 sans écrire quand le rôle est %s', async (_cas, role) => {
      await inviter({ ...invitation, role });

      expect(erreurTransmise()?.status).toBe(400);
      expect(createInvitedUser).not.toHaveBeenCalled();
    });
  });

  describe('changeUserRole', () => {
    const changerRole = (id, role) => appeler('changeUserRole', { params: { id }, body: { role }, user: { id: 1, role: 'admin' } });

    it('enregistre le nouveau rôle', async () => {
      updateRole.mockResolvedValue({ ...profilPublic, id: 5, role: 'admin' });

      await changerRole('5', 'admin');

      expect(updateRole).toHaveBeenCalledWith(5, 'admin');
      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(donneesReponse().utilisateur.role).toBe('admin');
    });

    it.each([
      ['un identifiant invalide', 'abc', 'user', 400],
      ['un rôle inconnu', '5', 'root', 400],
      ['son propre compte', '1', 'user', 403],
    ])('refuse %s sans écrire', async (_cas, id, role, statut) => {
      await changerRole(id, role);

      expect(erreurTransmise()?.status).toBe(statut);
      expect(updateRole).not.toHaveBeenCalled();
    });

    it.each([
      ['l’utilisateur est introuvable', undefined, 404],
      ['il retirerait le dernier administrateur actif', { id: 5 }, 409],
    ])('renvoie une erreur quand %s', async (_cas, existant, statut) => {
      updateRole.mockResolvedValue(undefined);
      findUserById.mockResolvedValue(existant);

      await changerRole('5', 'user');

      expect(erreurTransmise()?.status).toBe(statut);
    });
  });

  describe('setUserActif', () => {
    const changerActif = (id, body) => appeler('setUserActif', { params: { id }, body, user: { id: 1, role: 'admin' } });

    it.each([false, true])('enregistre actif = %s sans supprimer le compte', async (actif) => {
      updateUserActif.mockResolvedValue({ ...profilPublic, id: 5, actif });

      await changerActif('5', { actif });

      expect(updateUserActif).toHaveBeenCalledWith(5, actif);
      expect(deleteUserRepository).not.toHaveBeenCalled();
      expect(reponse.status).toHaveBeenCalledWith(200);
      expect(donneesReponse().utilisateur.actif).toBe(actif);
    });

    it.each([
      ['son propre compte', '1', { actif: false }, 403],
      ['un actif qui n’est pas un booléen', '5', { actif: 'false' }, 400],
      ['un corps absent', '5', undefined, 400],
    ])('refuse %s sans écrire', async (_cas, id, body, statut) => {
      await changerActif(id, body);

      expect(erreurTransmise()?.status).toBe(statut);
      expect(updateUserActif).not.toHaveBeenCalled();
    });

    it.each([
      ['l’utilisateur est introuvable', undefined, 404],
      ['il retirerait le dernier administrateur actif', { id: 5 }, 409],
    ])('renvoie une erreur quand %s', async (_cas, existant, statut) => {
      updateUserActif.mockResolvedValue(undefined);
      findUserById.mockResolvedValue(existant);

      await changerActif('5', { actif: false });

      expect(erreurTransmise()?.status).toBe(statut);
    });
  });
});
