import { PROVINCES, lireCoordonnee, normaliserCodePostal } from './adresseHopital.js'

// Longueurs à garder synchronisées avec la table hopital et la validation côté serveur.
export const LONGUEUR_MAX_ACRONYME = 50
export const LONGUEUR_MAX_NOM = 255
export const LONGUEUR_MAX_ADRESSE = 255
export const LONGUEUR_MAX_VILLE = 100
export const LONGUEUR_MAX_ICONE = 100
export const LONGUEUR_MAX_NOM_COURT = 100
export const LONGUEUR_MAX_SPECIALITE = 255
export const LONGUEUR_MAX_QUARTIER = 100
// Format à garder synchronisé avec Backend/src/utils/apparenceHopital.mjs et api/_apparenceHopital.js.
export const FORMAT_ICONE = /^fa-[a-z0-9-]+( fa-[a-z0-9-]+)*$/
// Types et taille à garder synchronisés avec api/_cloudinary.js et le service Express.
export const TYPES_PHOTO = ['image/jpeg', 'image/png', 'image/webp']
export const TAILLE_MAX_PHOTO_MO = 4

const CODES_PROVINCES = new Set(PROVINCES.map((province) => province.code))
const FORMAT_CODE_POSTAL = /^[A-Z]\d[A-Z] \d[A-Z]\d$/

function erreurChamp(valeur, libelle, longueurMax) {
  const texte = String(valeur ?? '').trim()
  if (texte === '') return `${libelle} est obligatoire.`
  if (texte.length > longueurMax) return `${libelle} ne doit pas dépasser ${longueurMax} caractères.`
  return null
}

function erreurChampFacultatif(valeur, libelle, longueurMax) {
  const texte = String(valeur ?? '').trim()
  return texte.length > longueurMax ? `${libelle} ne doit pas dépasser ${longueurMax} caractères.` : null
}

function erreurIcone(icone) {
  const texte = String(icone ?? '').trim()
  if (texte !== '' && !FORMAT_ICONE.test(texte)) {
    return 'Entrez un nom d’icône Font Awesome, par exemple fa-solid fa-eye, ou laissez le champ vide.'
  }
  return erreurChampFacultatif(texte, 'L’icône', LONGUEUR_MAX_ICONE)
}

function erreurCodePostal(codePostal) {
  const normalise = normaliserCodePostal(codePostal)
  if (normalise === '' || FORMAT_CODE_POSTAL.test(normalise)) return null
  return 'Entrez un code postal au format A1A 1A1, ou laissez le champ vide.'
}

function erreurCoordonnee(valeur, limite, messages) {
  const nombre = lireCoordonnee(valeur)
  if (nombre === null) return messages.manquante
  return Math.abs(nombre) <= limite ? null : messages.invalide
}

function sansChampsValides(erreurs) {
  return Object.fromEntries(Object.entries(erreurs).filter(([, message]) => message))
}

export function validerAdresse({ adresse, ville, province, code_postal: codePostal }) {
  return sansChampsValides({
    adresse: erreurChamp(adresse, 'L’adresse', LONGUEUR_MAX_ADRESSE),
    ville: erreurChamp(ville, 'La ville', LONGUEUR_MAX_VILLE),
    province: CODES_PROVINCES.has(province) ? null : 'Choisissez une province ou un territoire.',
    code_postal: erreurCodePostal(codePostal),
  })
}

export function validerCoordonnees({ latitude, longitude }) {
  return sansChampsValides({
    latitude: erreurCoordonnee(latitude, 90, {
      manquante: 'La latitude est obligatoire.',
      invalide: 'Entrez une latitude entre -90 et 90, par exemple 46,8123.',
    }),
    longitude: erreurCoordonnee(longitude, 180, {
      manquante: 'La longitude est obligatoire.',
      invalide: 'Entrez une longitude entre -180 et 180, par exemple -71,2345.',
    }),
  })
}

export function validerHopital(formulaire) {
  return sansChampsValides({
    acronyme: erreurChamp(formulaire.acronyme, 'L’acronyme', LONGUEUR_MAX_ACRONYME),
    nom: erreurChamp(formulaire.nom, 'Le nom', LONGUEUR_MAX_NOM),
    ...validerAdresse(formulaire),
    ...validerCoordonnees(formulaire),
    icone: erreurIcone(formulaire.icone),
    nom_court: erreurChampFacultatif(formulaire.nom_court, 'Le nom court', LONGUEUR_MAX_NOM_COURT),
    specialite: erreurChampFacultatif(formulaire.specialite, 'La spécialité', LONGUEUR_MAX_SPECIALITE),
    quartier: erreurChampFacultatif(formulaire.quartier, 'Le quartier', LONGUEUR_MAX_QUARTIER),
  })
}

export function validerPhoto(fichier) {
  if (!fichier) return null
  if (!TYPES_PHOTO.includes(fichier.type)) return 'Choisissez une image au format JPEG, PNG ou WebP.'
  if (fichier.size > TAILLE_MAX_PHOTO_MO * 1024 * 1024) {
    return `Choisissez une image de ${TAILLE_MAX_PHOTO_MO} Mo au maximum.`
  }
  return null
}
