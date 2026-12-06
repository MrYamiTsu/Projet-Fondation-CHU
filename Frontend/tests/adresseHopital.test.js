import { describe, it, expect } from 'vitest'
import {
  PROVINCES,
  PROVINCE_PAR_DEFAUT,
  formaterAdresse,
  lienGoogleMaps,
  normaliserCodePostal,
  lireCoordonnee,
  adressePourEnvoi,
} from '../src/utils/adresseHopital.js'

describe('PROVINCES', () => {
  it('propose les 13 symboles de Postes Canada, une seule fois chacun', () => {
    expect(PROVINCES.map((p) => p.code).sort()).toEqual([
      'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT',
    ])
  })

  it('présélectionne le Québec', () => {
    expect(PROVINCES.find((p) => p.code === PROVINCE_PAR_DEFAUT).nom).toBe('Québec')
  })
})

describe('formaterAdresse', () => {
  it.each([
    [{ adresse: '2705 Boulevard Laurier', ville: 'Québec', province: 'QC', code_postal: 'G1V 4G2' }, '2705 Boulevard Laurier, Québec (QC) G1V 4G2'],
    [{ adresse: '2705 Boulevard Laurier', ville: 'Québec', province: 'QC', code_postal: null }, '2705 Boulevard Laurier, Québec (QC)'],
    [{ adresse: '2705 Boulevard Laurier, Québec', ville: null, province: null, code_postal: null }, '2705 Boulevard Laurier, Québec'],
    [{ adresse: '2705 Boulevard Laurier, Québec' }, '2705 Boulevard Laurier, Québec'],
    [{ adresse: ' 1 rue A ', ville: ' Lévis ', province: '', code_postal: '' }, '1 rue A, Lévis'],
    [{ adresse: null, ville: 'Québec', province: 'QC' }, 'Québec (QC)'],
    [{ adresse: null, ville: null, province: null, code_postal: null }, ''],
    [undefined, ''],
  ])('formate %o en « %s »', (hopital, attendu) => {
    expect(formaterAdresse(hopital)).toBe(attendu)
  })
})

describe('normaliserCodePostal', () => {
  it.each([
    ['g1v4g2', 'G1V 4G2'],
    [' g1v  4g2 ', 'G1V 4G2'],
    ['', ''],
    [null, ''],
    ['G1V', 'G1V'],
  ])('%s → %s', (saisi, attendu) => {
    expect(normaliserCodePostal(saisi)).toBe(attendu)
  })
})

describe('lireCoordonnee', () => {
  it.each([
    ['46,8123', 46.8123],
    [' -71.25 ', -71.25],
    ['0', 0],
    [46.8, 46.8],
    ['', null],
    ['  ', null],
    [null, null],
  ])('%s → %s', (saisi, attendu) => {
    expect(lireCoordonnee(saisi)).toBe(attendu)
  })

  it.each(['abc', '1e3', '46,8,1', '0x10', '46.'])('rend NaN pour %s', (saisi) => {
    expect(lireCoordonnee(saisi)).toBeNaN()
  })
})

describe('adressePourEnvoi', () => {
  it('nettoie les champs et envoie null pour un code postal vide', () => {
    expect(adressePourEnvoi({ adresse: ' 1 rue A ', ville: ' Québec ', province: 'QC', code_postal: '  ', nom: 'ignoré' })).toEqual({
      adresse: '1 rue A',
      ville: 'Québec',
      province: 'QC',
      code_postal: null,
    })
  })
})

describe('lienGoogleMaps', () => {
  const CARTE = 'https://www.google.com/maps/@?api=1&map_action=map'
  const RECHERCHE = 'https://www.google.com/maps/search/?api=1&query='

  it('cherche l’adresse complète, encodée pour l’URL', () => {
    expect(
      lienGoogleMaps({ adresse: '10 Rue de l’Espinay', ville: 'Québec', province: 'QC', code_postal: 'G1L 3L5' }),
    ).toBe(`${RECHERCHE}10%20Rue%20de%20l%E2%80%99Espinay%2C%20Qu%C3%A9bec%20(QC)%20G1L%203L5`)
  })

  it('encode les caractères qui casseraient l’URL', () => {
    expect(lienGoogleMaps({ adresse: '1 & 2 rue A#B?c=d', ville: 'Lévis' })).toBe(
      `${RECHERCHE}1%20%26%202%20rue%20A%23B%3Fc%3Dd%2C%20L%C3%A9vis`,
    )
  })

  it('cherche une adresse partielle, comme la ville seule', () => {
    expect(lienGoogleMaps({ adresse: ' ', ville: 'Rimouski', province: 'QC', code_postal: '' })).toBe(
      `${RECHERCHE}Rimouski%20(QC)`,
    )
  })

  it.each([
    ['des champs vides', { adresse: '', ville: '  ', province: '', code_postal: '' }],
    ['la province présélectionnée seule', { adresse: '', ville: '', province: 'QC', code_postal: '' }],
    ['aucun champ', undefined],
  ])('ouvre la carte sans recherche avec %s', (_cas, champs) => {
    expect(lienGoogleMaps(champs)).toBe(CARTE)
  })
})
