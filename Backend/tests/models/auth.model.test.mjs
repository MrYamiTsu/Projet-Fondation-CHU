
import { describe, it, expect, vi, beforeEach } from 'vitest';

import pool from '../../src/db.mjs';

import {
  findUserByEmail,
  findUserById,
  createUser,
  updateUserByAdmin,
  setTemporaryPassword,
  updatePassword,
  updateUserActif
} from '../../src/models/auth.mjs';

// Simuler la connexion PostgreSQL
vi.mock('../../src/db.mjs', () => ({
  default: {
    query: vi.fn()
  }
}));

describe('auth.model', () => {

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('findUserByEmail', () => {

    it('retourne un utilisateur si son email existe', async () => {
      const utilisateur = {
        id: 1,
        email: 'test@example.com',
        password_hash: 'hash123',
        role: 'user'
      };

      pool.query.mockResolvedValue({
        rows: [utilisateur]
      });

      const resultat = await findUserByEmail('test@example.com');

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        ['test@example.com']
      );

      expect(resultat).toEqual(utilisateur);
    });

    it("retourne undefined si l'utilisateur n'existe pas", async () => {
      pool.query.mockResolvedValue({
        rows: []
      });

      const resultat = await findUserByEmail('inconnu@example.com');

      expect(resultat).toBeUndefined();
    });
  });

  describe('createUser', () => {

    it('crée un utilisateur et retourne ses informations', async () => {
      const utilisateur = {
        id: 2,
        nom: 'Dupont',
        prenom: 'Jean',
        email: 'jean@example.com',
        role: 'user',
        actif: true
      };

      pool.query.mockResolvedValue({
        rows: [utilisateur]
      });

      const resultat = await createUser(
        'Dupont',
        'Jean',
        'jean@example.com',
        'motDePasseHache'
      );

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO utilisateur'),
        [
          'Dupont',
          'Jean',
          'jean@example.com',
          'motDePasseHache'
        ]
      );

      expect(resultat).toEqual(utilisateur);
      expect(resultat).not.toHaveProperty('password_hash');
    });
  });
});

describe('updateUserByAdmin', () => {
    const utilisateurModifie = {
      id: 2,
      nom: 'Tremblay',
      prenom: 'Marie',
      email: 'marie@example.com',
      role: 'user',
      actif: true
    };

    it('met à jour un utilisateur sans toucher au mot de passe', async () => {
      pool.query.mockResolvedValue({
        rows: [utilisateurModifie]
      });

      const resultat = await updateUserByAdmin(
        2,
        'Tremblay',
        'Marie',
        'marie@example.com'
      );

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE utilisateur'),
        [
          'Tremblay',
          'Marie',
          'marie@example.com',
          2
        ]
      );

      expect(resultat).toEqual(utilisateurModifie);
    });

    it("retourne undefined si l'utilisateur n'existe pas", async () => {
      pool.query.mockResolvedValue({
        rows: []
      });

      const resultat = await updateUserByAdmin(
        999,
        'Tremblay',
        'Marie',
        'marie@example.com'
      );

      expect(resultat).toBeUndefined();
    });
  });

describe('mot de passe temporaire (auth.model)', () => {
  it('enregistre un mot de passe temporaire et active doit_changer_mdp', async () => {
    const utilisateur = { id: 2, email: 'marie@example.com', doit_changer_mdp: true };
    pool.query.mockResolvedValue({ rows: [utilisateur] });

    const resultat = await setTemporaryPassword(2, 'hashTemp');

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('doit_changer_mdp = TRUE'),
      ['hashTemp', 2]
    );
    expect(resultat).toEqual(utilisateur);
  });

  it('met à jour le mot de passe et désactive doit_changer_mdp', async () => {
    const utilisateur = { id: 2, email: 'marie@example.com', doit_changer_mdp: false };
    pool.query.mockResolvedValue({ rows: [utilisateur] });

    const resultat = await updatePassword(2, 'hashFinal');

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('doit_changer_mdp = FALSE'),
      ['hashFinal', 2]
    );
    expect(resultat).toEqual(utilisateur);
  });

  it('trouve un utilisateur par identifiant', async () => {
    const utilisateur = { id: 2, email: 'marie@example.com', doit_changer_mdp: true };
    pool.query.mockResolvedValue({ rows: [utilisateur] });

    const resultat = await findUserById(2);

    expect(pool.query).toHaveBeenCalledWith(expect.stringContaining('WHERE id = $1'), [2]);
    expect(resultat).toEqual(utilisateur);
  });
});

describe('updateUserActif', () => {
  const requete = () => pool.query.mock.calls[0][0].replace(/\s+/g, ' ');

  it.each([false, true])('change actif = %s et les réservations en une seule requête', async (actif) => {
    pool.query.mockResolvedValue({ rows: [{ id: 5, actif }] });

    expect(await updateUserActif(5, actif)).toEqual({ id: 5, actif });
    expect(pool.query).toHaveBeenCalledOnce();
    expect(pool.query.mock.calls[0][1]).toEqual([5, actif]);
  });

  it('annule seulement les réservations pending et confirmed non terminées d’un compte désactivé', async () => {
    pool.query.mockResolvedValue({ rows: [] });

    await updateUserActif(5, false);

    expect(requete()).toMatch(
      /UPDATE reservation SET statut = 'cancelled' WHERE utilisateur_id = \(SELECT id FROM utilisateur_modifie WHERE NOT actif\) AND statut IN \('pending', 'confirmed'\) AND date_fin >= CURRENT_DATE/
    );
  });

  it('ne garde le dernier administrateur actif que pour une désactivation', async () => {
    pool.query.mockResolvedValue({ rows: [] });

    await updateUserActif(5, true);

    expect(requete()).toMatch(/WHERE id = \$1 AND \(\$2::boolean OR \( role <> 'admin' OR NOT actif OR EXISTS/);
  });
});

it.each([
  ['findUserByEmail', () => findUserByEmail('test@example.com')],
  ['createUser', () => createUser('Dupont', 'Jean', 'jean@example.com', 'hash')],
  ['updateUserByAdmin', () => updateUserByAdmin(2, 'Tremblay', 'Marie', 'marie@example.com')],
])('%s transmet l’erreur de PostgreSQL', async (_fonction, appeler) => {
  pool.query.mockRejectedValue(new Error('Erreur PostgreSQL'));

  await expect(appeler()).rejects.toThrow('Erreur PostgreSQL');
});
