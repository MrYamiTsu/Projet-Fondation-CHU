import * as Etage from '../models/etage.mjs';

export async function getEtageById(id) {
    return await Etage.findEtageById(id);
}

export async function getAllEtageByHospital(nom) {
    return await Etage.findAllEtageByHospital(nom);
}

export async function getAllEtageByHopitalId(hopitalId, inclureInactifs) {
    return await Etage.findAllEtageByHopitalId(hopitalId, inclureInactifs);
}

export async function createEtage(hopital_id, niveau, nom) {
    return await Etage.createEtage(hopital_id, niveau, nom);
}

export async function updateEtageActif(id, actif) {
    return await Etage.updateEtageActif(id, actif);
}

export async function addImageToEtage(etageId, imageUrl, imagePublicId) {
    return await Etage.AddImageToEtage(etageId, imageUrl, imagePublicId);
}

export async function deleteImageFromEtage(etageId) {
    return await Etage.DeleteImageFromEtage(etageId);
}
