// Longueurs à garder synchronisées avec la table hopital et la validation côté serveur.
export const LONGUEUR_MAX_ACRONYME = 50
export const LONGUEUR_MAX_NOM = 255

function erreurChamp(valeur, libelle, longueurMax) {
  const texte = String(valeur ?? '').trim()
  if (texte === '') return `${libelle} est obligatoire.`
  if (texte.length > longueurMax) return `${libelle} ne doit pas dépasser ${longueurMax} caractères.`
  return null
}

export function validerHopital({ acronyme, nom }) {
  const erreurs = {}
  const erreurAcronyme = erreurChamp(acronyme, 'L’acronyme', LONGUEUR_MAX_ACRONYME)
  const erreurNom = erreurChamp(nom, 'Le nom', LONGUEUR_MAX_NOM)

  if (erreurAcronyme) erreurs.acronyme = erreurAcronyme
  if (erreurNom) erreurs.nom = erreurNom
  return erreurs
}
