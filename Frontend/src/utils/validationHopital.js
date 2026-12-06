import { PROVINCES, lireCoordonnee, normaliserCodePostal } from './adresseHopital.js'

// Longueurs à garder synchronisées avec la table hopital et la validation côté serveur.
export const LONGUEUR_MAX_ACRONYME = 50
export const LONGUEUR_MAX_NOM = 255
export const LONGUEUR_MAX_ADRESSE = 255
export const LONGUEUR_MAX_VILLE = 100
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
