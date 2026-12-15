import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import * as modele from '../../src/models/auth.mjs';

vi.mock('../../src/models/auth.mjs', () => ({
  findUserByEmail: vi.fn(),
  findUserById: vi.fn(),
  createInvitedUser: vi.fn(),
  updateRole: vi.fn(),
  updateUserActif: vi.fn(),
}));

const SECRET = 'secret-de-test';
let app;
let tokenAdmin;
let tokenUser;

beforeAll(async () => {
  process.env.JWT_SECRET = SECRET;
  tokenAdmin = jwt.sign({ id: 1, role: 'admin' }, SECRET);
  tokenUser = jwt.sign({ id: 2, role: 'user' }, SECRET);
  ({ default: app } = await import('../../src/app.mjs'));
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('mot de passe temporaire imposé côté serveur', () => {
  const tokenTemporaire = () => jwt.sign({ id: 1, role: 'admin', doit_changer_mdp: true }, SECRET);

  it('refuse les autres routes protégées (403)', async () => {
    const res = await request(app).get('/auth/users').set('Authorization', `Bearer ${tokenTemporaire()}`);
    expect(res.status).toBe(403);
  });

  it('laisse passer le changement de mot de passe', async () => {
    const res = await request(app)
      .post('/auth/change-password')
      .set('Authorization', `Bearer ${tokenTemporaire()}`)
      .send({ newPassword: 'court' });
    expect(res.status).toBe(400);
  });
});

describe('gestion des utilisateurs réservée aux administrateurs', () => {
  it.each([
    ['post', '/auth/users'],
    ['patch', '/auth/users/5/role'],
    ['patch', '/auth/users/5/actif'],
  ])('%s %s refuse sans jeton (401) et un non-admin (403)', async (methode, chemin) => {
    const corps = { role: 'user', actif: true };
    expect((await request(app)[methode](chemin).send(corps)).status).toBe(401);
    expect((await request(app)[methode](chemin).set('Authorization', `Bearer ${tokenUser}`).send(corps)).status).toBe(403);
    expect(modele.createInvitedUser).not.toHaveBeenCalled();
    expect(modele.updateRole).not.toHaveBeenCalled();
    expect(modele.updateUserActif).not.toHaveBeenCalled();
  });

  it('PATCH /auth/users/:id/actif réactive un compte (200) et renvoie 404 s’il est introuvable', async () => {
    const reactiver = () => request(app)
      .patch('/auth/users/5/actif')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ actif: true });
    modele.updateUserActif.mockResolvedValueOnce({ id: 5, actif: true });

    const res = await reactiver();

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Compte réactivé avec succès');
    expect(modele.updateUserActif).toHaveBeenCalledWith(5, true);

    modele.updateUserActif.mockResolvedValueOnce(undefined);
    modele.findUserById.mockResolvedValueOnce(undefined);
    expect((await reactiver()).status).toBe(404);
  });

  it('DELETE /auth/users/:id n’existe plus (404)', async () => {
    const res = await request(app).delete('/auth/users/5').set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.status).toBe(404);
  });

  it('POST /auth/users valide le corps avant d’écrire (400)', async () => {
    const res = await request(app)
      .post('/auth/users')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ prenom: 'Jean', nom: 'Dupont', email: 'invalide', role: 'user' });

    expect(res.status).toBe(400);
    expect(modele.createInvitedUser).not.toHaveBeenCalled();
  });
});
