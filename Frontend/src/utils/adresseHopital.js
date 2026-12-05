// Codes de Postes Canada, à garder synchronisés avec api/_adresseHopital.js, Backend/src/utils/adresseHopital.mjs et la migration 003.
export const PROVINCES = [
  { code: 'AB', nom: 'Alberta' },
  { code: 'BC', nom: 'Colombie-Britannique' },
  { code: 'PE', nom: 'Île-du-Prince-Édouard' },
  { code: 'MB', nom: 'Manitoba' },
  { code: 'NB', nom: 'Nouveau-Brunswick' },
  { code: 'NS', nom: 'Nouvelle-Écosse' },
  { code: 'NU', nom: 'Nunavut' },
  { code: 'ON', nom: 'Ontario' },
  { code: 'QC', nom: 'Québec' },
  { code: 'SK', nom: 'Saskatchewan' },
  { code: 'NL', nom: 'Terre-Neuve-et-Labrador' },
  { code: 'NT', nom: 'Territoires du Nord-Ouest' },
  { code: 'YT', nom: 'Yukon' },
]

export const PROVINCE_PAR_DEFAUT = 'QC'

export function normaliserCodePostal(codePostal) {
  const compact = String(codePostal ?? '').replace(/\s+/g, '').toUpperCase()
  return compact.length === 6 ? `${compact.slice(0, 3)} ${compact.slice(3)}` : compact
}

function partie(valeur) {
  return String(valeur ?? '').trim()
}

export function formaterAdresse({ adresse, ville, province, code_postal: codePostal } = {}) {
  const codeProvince = partie(province)
  const localite = [partie(ville), codeProvince && `(${codeProvince})`, partie(codePostal)].filter(Boolean).join(' ')
  return [partie(adresse), localite].filter(Boolean).join(', ')
}

export function lireCoordonnee(valeur) {
  const texte = String(valeur ?? '').trim().replace(',', '.')
  if (texte === '') return null
  return /^[-+]?\d+(\.\d+)?$/.test(texte) ? Number(texte) : Number.NaN
}

export function adressePourEnvoi({ adresse, ville, province, code_postal: codePostal }) {
  return {
    adresse: partie(adresse),
    ville: partie(ville),
    province,
    code_postal: normaliserCodePostal(codePostal) || null,
  }
}
