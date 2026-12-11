import * as plotService from '../services/emplacement.service.mjs';
import { envoyerSucces } from '../utils/reponse.mjs';

export async function getPlotByLieu(req, res, next) {
  try {
    const emplacements = await plotService.getPlotByLieu(req.query.lieu);

    return res.status(200).json(emplacements);
  } catch (erreur) {
    return next(erreur);
  }
}

export async function getPlotById(req, res, next) {
  try {
    const emplacement = await plotService.getPlotById(req.params.id, req.query?.tous === 'true');

    return res.status(200).json(emplacement);
  } catch (erreur) {
    return next(erreur);
  }
}

export async function getFacteurs(req, res, next) {
  try {
    const facteurs = await plotService.getFacteurs();

    return res.status(200).json(facteurs);
  } catch (erreur) {
    return next(erreur);
  }
}

export async function getAllPlots(req, res, next) {
  try {
    const emplacements = await plotService.getAllPlots(req.query?.tous === 'true');

    return res.status(200).json(emplacements);
  } catch (erreur) {
    return next(erreur);
  }
}

export async function addPlot(req, res, next) {
  try {
    const emplacement = await plotService.addPlot(req.body);

    return envoyerSucces(req, res, 201, 'Emplacement ajouté avec succès', { emplacement });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function modifyPlot(req, res, next) {
  try {
    const emplacement = await plotService.modifyPlot(req.params.id, req.body);

    return envoyerSucces(req, res, 200, 'Emplacement modifié avec succès', { emplacement });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function addImageToPlot(req, res, next) {
  try {
    const emplacement = await plotService.addImageToPlot(req.params.id, req.file);

    return envoyerSucces(req, res, 200, "Image de l'emplacement enregistrée avec succès", { emplacement });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function deleteImageFromPlot(req, res, next) {
  try {
    const emplacement = await plotService.deleteImageFromPlot(req.params.id);

    return envoyerSucces(req, res, 200, "Image de l'emplacement supprimée avec succès", { emplacement });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function setPlotActif(req, res, next) {
  try {
    const emplacement = await plotService.setPlotActif(req.params.id, req.body);
    const message = emplacement.actif ? 'Emplacement réactivé avec succès' : 'Emplacement désactivé avec succès';

    return envoyerSucces(req, res, 200, message, { emplacement });
  } catch (erreur) {
    return next(erreur);
  }
}
