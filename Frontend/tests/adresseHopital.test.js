import { describe, it, expect } from 'vitest'
import {
  PROVINCES,
  PROVINCE_PAR_DEFAUT,
  formaterAdresse,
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
