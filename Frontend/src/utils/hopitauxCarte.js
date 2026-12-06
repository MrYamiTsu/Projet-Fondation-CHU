import { hospitals as HOPITAUX_CONNUS } from '../data/mockData.js'
import { formaterAdresse } from './adresseHopital.js'

const APPARENCE_PAR_DEFAUT = {
  shortName: '',
  specialty: '',
  city: '',
  icon: 'fa-solid fa-hospital',
  image: '',
  zoom: 15.5,
}

function coordonnee(valeur) {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : null
}

function versHopitalCarte(hopital) {
  const code = hopital.acronyme.trim()
  const connu = HOPITAUX_CONNUS.find((h) => h.code.toUpperCase() === code.toUpperCase())

  return {
    ...APPARENCE_PAR_DEFAUT,
    ...connu,
    code,
    name: hopital.nom || connu?.name || code,
    address: formaterAdresse(hopital),
    lat: coordonnee(hopital.latitude),
    lng: coordonnee(hopital.longitude),
    image: hopital.image_url || APPARENCE_PAR_DEFAUT.image,
  }
}

export function estPlacable(hopital) {
  return hopital.lat != null && hopital.lng != null
}

export function hopitauxPourCarte(hopitauxApi, apiIndisponible) {
  if (apiIndisponible) return HOPITAUX_CONNUS

  return (Array.isArray(hopitauxApi) ? hopitauxApi : [])
    .filter((h) => typeof h?.acronyme === 'string' && h.acronyme.trim() !== '')
    .map(versHopitalCarte)
}
