import { describe, it, expect } from 'vitest'
import { validerHopital, validerAdresse, validerCoordonnees } from '../src/utils/validationHopital.js'

const ADRESSE = { adresse: '10 Rue de l’Espinay', ville: 'Québec', province: 'QC', code_postal: '' }
const VALIDE = { acronyme: 'CHUL', nom: 'Centre hospitalier', ...ADRESSE, latitude: '', longitude: '' }

describe('validerHopital', () => {
  it('accepte un formulaire rempli sans code postal ni coordonnées', () => {
    expect(validerHopital(VALIDE)).toEqual({})
  })

  it('signale chaque champ obligatoire vide ou fait d’espaces, dans l’ordre du formulaire', () => {
    const erreurs = validerHopital({ ...VALIDE, acronyme: '   ', nom: '', adresse: '  ', ville: ' ', province: '' })

    expect(Object.keys(erreurs)).toEqual(['acronyme', 'nom', 'adresse', 'ville', 'province'])
  })

  it('traite les valeurs absentes comme vides', () => {
    expect(Object.keys(validerHopital({}))).toEqual(['acronyme', 'nom', 'adresse', 'ville', 'province'])
  })

  it('accepte les longueurs maximales et refuse un caractère de plus', () => {
    const maximum = { ...VALIDE, acronyme: 'A'.repeat(50), nom: 'N'.repeat(255), adresse: 'D'.repeat(255), ville: 'V'.repeat(100) }
    expect(validerHopital(maximum)).toEqual({})

    const trop = { ...VALIDE, acronyme: 'A'.repeat(51), nom: 'N'.repeat(256), adresse: 'D'.repeat(256), ville: 'V'.repeat(101) }
    expect(Object.keys(validerHopital(trop))).toEqual(['acronyme', 'nom', 'adresse', 'ville'])
  })

  it('ignore les espaces autour pour la longueur', () => {
    expect(validerHopital({ ...VALIDE, acronyme: ` ${'A'.repeat(50)} `, adresse: ` ${'D'.repeat(255)} ` })).toEqual({})
  })

  it('signale aussi les coordonnées invalides', () => {
    expect(Object.keys(validerHopital({ ...VALIDE, latitude: '91', longitude: '0' }))).toEqual(['latitude'])
  })
})

describe('validerAdresse', () => {
  it.each(['g1v4g2', 'G1V 4G2', ' g1v 4g2 ', ''])('accepte le code postal « %s »', (codePostal) => {
    expect(validerAdresse({ ...ADRESSE, code_postal: codePostal })).toEqual({})
  })

  it.each(['G1V-4G2', '12345', 'G1V 4G', 'GGG GGG'])('refuse le code postal « %s »', (codePostal) => {
    expect(Object.keys(validerAdresse({ ...ADRESSE, code_postal: codePostal }))).toEqual(['code_postal'])
  })

  it.each(['XX', 'qc', '', undefined])('refuse la province « %s »', (province) => {
    expect(Object.keys(validerAdresse({ ...ADRESSE, province }))).toEqual(['province'])
  })
})

describe('validerCoordonnees', () => {
  it.each([
    ['', ''],
    ['46,8123', '-71,2345'],
    ['-90', '180'],
    ['0', '0'],
  ])('accepte latitude « %s » et longitude « %s »', (latitude, longitude) => {
    expect(validerCoordonnees({ latitude, longitude })).toEqual({})
  })

  it('signale le champ manquant quand une seule coordonnée est remplie', () => {
    expect(Object.keys(validerCoordonnees({ latitude: '46,8', longitude: ' ' }))).toEqual(['longitude'])
    expect(Object.keys(validerCoordonnees({ latitude: '', longitude: '-71' }))).toEqual(['latitude'])
  })

  it.each([
    ['90.0001', '0', ['latitude']],
    ['abc', '0', ['latitude']],
    ['0', '-180.5', ['longitude']],
    ['1e1', '1e1', ['latitude', 'longitude']],
  ])('refuse latitude « %s » et longitude « %s »', (latitude, longitude, champs) => {
    expect(Object.keys(validerCoordonnees({ latitude, longitude }))).toEqual(champs)
  })
})
