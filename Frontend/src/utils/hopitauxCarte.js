import { hospitals as HOPITAUX_DEMONSTRATION } from '../data/mockData.js'
import { formaterAdresse } from './adresseHopital.js'

export const ICONE_PAR_DEFAUT = 'fa-solid fa-hospital'
const ZOOM_HOPITAL = 15.5

function coordonnee(valeur) {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : null
}

function versHopitalCarte(hopital) {
  const code = hopital.acronyme.trim()

  return {
    id: hopital.id,
    code,
    name: hopital.nom || code,
    shortName: hopital.nom_court || '',
    specialty: hopital.specialite || '',
    city: hopital.quartier || '',
    icon: hopital.icone || ICONE_PAR_DEFAUT,
    image: hopital.image_url || '',
    zoom: ZOOM_HOPITAL,
    address: formaterAdresse(hopital),
    lat: coordonnee(hopital.latitude),
    lng: coordonnee(hopital.longitude),
  }
}

export function estPlacable(hopital) {
  return hopital.lat != null && hopital.lng != null
}

export function hopitauxPourCarte(hopitauxApi, apiIndisponible) {
  if (apiIndisponible) return HOPITAUX_DEMONSTRATION

  return (Array.isArray(hopitauxApi) ? hopitauxApi : [])
    .filter((h) => typeof h?.acronyme === 'string' && h.acronyme.trim() !== '' && h.actif !== false)
    .map(versHopitalCarte)
}
