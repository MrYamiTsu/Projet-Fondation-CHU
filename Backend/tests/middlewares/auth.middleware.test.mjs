import { describe, it, expect, vi } from 'vitest';

import {
  validateRegister,
  validateInvitation
} from '../../src/middlewares/auth.middleware.mjs';

const VALIDE = {
  nom: 'Dupont',
  prenom: 'Jean',
  email: 'jean@example.com',
  password: 'MotDePasse123!'
};

const valider = (body) => {
  const next = vi.fn();
  validateRegister({ body }, {}, next);
  return next;
};

describe('validateRegister', () => {
  it('accepte les informations valides', () => {
    const next = valider({ ...VALIDE });

    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });

  it.each([
    ['le nom est absent', { nom: undefined }],
    ['le prénom est vide', { prenom: '' }],
    ['le nom contient uniquement des espaces', { nom: '   ' }],
    ['le nom dépasse 100 caractères', { nom: 'A'.repeat(101) }],
    ['le prénom dépasse 100 caractères', { prenom: 'B'.repeat(101) }],
    ['le courriel est invalide', { email: 'email-invalide' }],
    ['le courriel est absent', { email: undefined }],
    ['le courriel dépasse 255 caractères', { email: 'a'.repeat(250) + '@test.com' }],
    ['le mot de passe est trop court', { password: '12345' }],
    ['le mot de passe est absent', { password: undefined }],
  ])('retourne 400 si %s', (_cas, changement) => {
    const next = valider({ ...VALIDE, ...changement });

    expect(next.mock.calls[0][0].status).toBe(400);
  });

  it('retourne 400 si le body est absent', () => {
    expect(valider(undefined).mock.calls[0][0].status).toBe(400);
  });
});

describe('validateInvitation', () => {
  const { password, ...INVITATION } = VALIDE;
  const validerInvitation = (body) => {
    const next = vi.fn();
    validateInvitation({ body }, {}, next);
    return next;
  };

  it('accepte une invitation sans mot de passe', () => {
    expect(validerInvitation({ ...INVITATION })).toHaveBeenCalledWith();
  });

  it.each([
    ['le prénom est vide', { prenom: ' ' }],
    ['le nom dépasse 100 caractères', { nom: 'A'.repeat(101) }],
    ['le courriel est invalide', { email: 'email-invalide' }],
  ])('retourne 400 si %s', (_cas, changement) => {
    expect(validerInvitation({ ...INVITATION, ...changement }).mock.calls[0][0].status).toBe(400);
  });
});
