import pool from '../_db.js';
import { requireAdmin, sendError, parseId, inclureInactifs, HttpError } from '../_http.js';
import { emplacementParId, valeursEcrites } from '../_emplacements.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  let id;
  try {
    if (req.method !== 'GET') {
      requireAdmin(req);
    }
    id = parseId(req.query?.id, "Identifiant d'emplacement invalide");
  } catch (err) {
    return sendError(res, err);
  }

  if (req.method === 'GET') {
    try {
      const tous = inclureInactifs(req);
      const emplacement = await emplacementParId(id);
      if (!emplacement || (emplacement.actif === false && !tous)) {
        return res.status(404).json({ erreur: 'Emplacement introuvable' });
      }
      return res.status(200).json(emplacement);
    } catch (err) {
      return sendError(res, err);
    }
  }

  if (req.method === 'PUT') {
    try {
      const requete = `
        UPDATE emplacement
        SET
          composante_id = $1,
          no_local_pavillon = $2,
          categorie = $3,
          type_lieu = $4,
          lieu_specifique = $5,
          description = $6,
          superficie = $7,
          fl_id = $8,
          ff_id = $9,
          valeur_toponymique = $10,
          valeur_toponymique_ancien = $11,
          commentaire = $12,
          statut = $13
        WHERE id = $14
        RETURNING id
      `;

      const result = await pool.query(requete, [...valeursEcrites(req.body ?? {}), id]);

      if (!result.rows[0]) {
        return res.status(404).json({ erreur: 'Emplacement introuvable' });
      }
      const emplacement = await emplacementParId(id);
      return res.status(200).json({ ...emplacement, success: true, message: 'Emplacement modifié avec succès', data: { emplacement } });
    } catch (err) {
      return sendError(res, err);
    }
  }

  if (req.method === 'PATCH') {
    try {
      if (req.query?.route !== 'actif') {
        throw new HttpError(404, 'Route introuvable');
      }
      const actif = req.body?.actif;
      if (typeof actif !== 'boolean') {
        throw new HttpError(400, 'Le champ actif doit être vrai ou faux');
      }
      const result = await pool.query(
        `UPDATE emplacement SET actif = $1
          WHERE id = $2 AND (NOT $1 OR EXISTS (SELECT 1 FROM hopital WHERE id = emplacement.composante_id AND actif))
          RETURNING id`,
        [actif, id],
      );
      if (!result.rows[0]) {
        if (await emplacementParId(id)) {
          throw new HttpError(409, "Cet hôpital est désactivé. Réactivez d'abord l'hôpital.");
        }
        throw new HttpError(404, 'Emplacement introuvable');
      }
      const emplacement = await emplacementParId(id);
      const message = actif ? 'Emplacement réactivé avec succès' : 'Emplacement désactivé avec succès';
      return res.status(200).json({ success: true, message, data: { emplacement } });
    } catch (err) {
      return sendError(res, err);
    }
  }

  return res.status(405).json({ erreur: 'Méthode non autorisée' });
}
