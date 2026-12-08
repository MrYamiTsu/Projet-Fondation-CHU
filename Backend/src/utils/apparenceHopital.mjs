// Règles à garder synchronisées avec Frontend/api/_apparenceHopital.js, Frontend/src/utils/validationHopital.js et la migration 006.
const LONGUEUR_MAX_ICONE = 100;
const LONGUEUR_MAX_NOM_COURT = 100;
const LONGUEUR_MAX_SPECIALITE = 255;
const LONGUEUR_MAX_QUARTIER = 100;
// L'icône finit dans un attribut class : seules des classes Font Awesome sont acceptées.
const FORMAT_ICONE = /^fa-[a-z0-9-]+( fa-[a-z0-9-]+)*$/;

function createError(message) {
  const erreur = new Error(message);
  erreur.status = 400;
  return erreur;
}

function texteFacultatif(valeur, libelle, longueurMax) {
  if (valeur == null) {
    return null;
  }
  if (typeof valeur !== 'string') {
    throw createError(`${libelle} doit être un texte`);
  }

  const texte = valeur.trim();

  if (texte.length > longueurMax) {
    throw createError(`${libelle} ne doit pas dépasser ${longueurMax} caractères`);
  }
  return texte === '' ? null : texte;
}

function validerIcone(icone) {
  const texte = texteFacultatif(icone, "L'icône", LONGUEUR_MAX_ICONE);

  if (texte !== null && !FORMAT_ICONE.test(texte)) {
    throw createError("L'icône doit être un nom Font Awesome, par exemple fa-solid fa-eye");
  }
  return texte;
}

export function validerApparence(donnees) {
  const { icone, nom_court: nomCourt, specialite, quartier } = donnees ?? {};

  return {
    icone: validerIcone(icone),
    nom_court: texteFacultatif(nomCourt, 'Le nom court', LONGUEUR_MAX_NOM_COURT),
    specialite: texteFacultatif(specialite, 'La spécialité', LONGUEUR_MAX_SPECIALITE),
    quartier: texteFacultatif(quartier, 'Le quartier', LONGUEUR_MAX_QUARTIER),
  };
}

export function garderApparenceAbsente(apparence, donnees, hopitalActuel) {
  return Object.fromEntries(
    Object.entries(apparence).map(([champ, valeur]) => [
      champ,
      donnees?.[champ] === undefined ? hopitalActuel[champ] ?? null : valeur,
    ]),
  );
}
