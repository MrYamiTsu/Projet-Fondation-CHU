import * as Emplacement from '../models/emplacement.mjs';

export async function getPlotByLieu(lieu) {
    return await Emplacement.findPlotByLieu(lieu);
}

export async function getPlotByDescription(mot) {
    return await Emplacement.findPlotByDescription(mot);
}

export async function getPlotById(id) {
    return await Emplacement.findPlotById(id);
}

export async function getAllPlots(inclureInactifs) {
    return await Emplacement.findAllPlots(inclureInactifs);
}

export async function getPlotByComposanteAndLieu(composanteId, lieu, ignoredId = null) {
    return await Emplacement.findPlotByComposanteAndLieu(composanteId, lieu, ignoredId);
}

export async function createPlot(emplacement) {
    return await Emplacement.createPlot(emplacement);
}

export async function updatePlot(id, emplacement) {
    return await Emplacement.updatePlot(id, emplacement);
}

export async function updatePlotActif(id, actif) {
    return await Emplacement.updatePlotActif(id, actif);
}

export async function getFacteurs() {
    return await Emplacement.findFacteurs();
}

export async function addImageToPlot(id, imageUrl, imagePublicId) {
    return await Emplacement.addImageToPlot(id, imageUrl, imagePublicId);
}

export async function deleteImageFromPlot(id) {
    return await Emplacement.deleteImageFromPlot(id);
}
