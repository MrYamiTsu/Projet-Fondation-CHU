import * as hopitalService from '../services/hopital.service.mjs';
import { envoyerSucces } from '../utils/reponse.mjs';

export async function getHospitalById(req, res, next) {
  try {
    const hopital = await hopitalService.getHospitalById(req.params.id, req.query?.tous === 'true');

    return envoyerSucces(req, res, 200, 'Hôpital récupéré avec succès', { hopital });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function getAllHospitals(req, res, next) {
  try {
    const hopitaux = await hopitalService.getAllHospitals(req.query?.tous === 'true');

    return envoyerSucces(req, res, 200, 'Hôpitaux récupérés avec succès', {
      hopitaux,
      count: hopitaux.length,
    });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function getHospitalEmplacements(req, res, next) {
  try {
    const { hopital, emplacements } = await hopitalService.getHospitalEmplacements(
      req.params.id,
      req.query?.tous === 'true',
    );

    return envoyerSucces(req, res, 200, 'Emplacements récupérés avec succès', {
      hopital,
      emplacements,
      count: emplacements.length,
    });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function addHospital(req, res, next) {
  try {
    const hopital = await hopitalService.addHospital(req.body);

    return envoyerSucces(req, res, 201, 'Hôpital créé avec succès', { hopital });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function modifyHospital(req, res, next) {
  try {
    const hopital = await hopitalService.modifyHospital(req.params.id, req.body);

    return envoyerSucces(req, res, 200, 'Hôpital modifié avec succès', { hopital });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function setHospitalActif(req, res, next) {
  try {
    const hopital = await hopitalService.setHospitalActif(req.params.id, req.body);
    const message = hopital.actif ? 'Hôpital réactivé avec succès' : 'Hôpital désactivé avec succès';

    return envoyerSucces(req, res, 200, message, { hopital });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function addHospitalImage(req, res, next) {
  try {
    const hopital = await hopitalService.addHospitalImage(req.params.id, req.file);

    return envoyerSucces(req, res, 200, "Image de l'hôpital enregistrée avec succès", { hopital });
  } catch (erreur) {
    return next(erreur);
  }
}

export async function deleteHospitalImage(req, res, next) {
  try {
    const hopital = await hopitalService.deleteHospitalImage(req.params.id);

    return envoyerSucces(req, res, 200, "Image de l'hôpital supprimée avec succès", { hopital });
  } catch (erreur) {
    return next(erreur);
  }
}
