import * as Auth from '../models/auth.mjs';

export async function findUserByEmail(email) {
    return await Auth.findUserByEmail(email);
}

export async function findUserById(userId) {
    return await Auth.findUserById(userId);
}

export async function createUser(nom, prenom, email, passwordHash) {
    return await Auth.createUser(nom, prenom, email, passwordHash);
}

export async function createInvitedUser(nom, prenom, email, passwordHash, role) {
    return await Auth.createInvitedUser(nom, prenom, email, passwordHash, role);
}

export async function updateRole(userId, role) {
    return await Auth.updateRole(userId, role);
}

export async function updateUserActif(userId, actif) {
    return await Auth.updateUserActif(userId, actif);
}

export async function updateProfile(userId, nom, prenom, email, passwordHash) {
    return await Auth.updateProfile(userId, nom, prenom, email, passwordHash);
}

export async function deleteUser(userId) {
    return await Auth.deleteUser(userId);
}

export async function getUsers(){
    return await Auth.getUsers();
}

export async function updateUserByAdmin(userId, nom, prenom, email) {
    return await Auth.updateUserByAdmin(userId, nom, prenom, email);
}

export async function setTemporaryPassword(userId, passwordHash) {
    return await Auth.setTemporaryPassword(userId, passwordHash);
}

export async function updatePassword(userId, passwordHash) {
    return await Auth.updatePassword(userId, passwordHash);
}
