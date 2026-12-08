import { describe, it, expect } from 'vitest'
import { validerHopital, validerAdresse, validerCoordonnees, validerPhoto } from '../src/utils/validationHopital.js'

const ADRESSE = { adresse: '10 Rue de l’Espinay', ville: 'Québec', province: 'QC', code_postal: '' }
const VALIDE = { acronyme: 'CHUL', nom: 'Centre hospitalier', ...ADRESSE, latitude: '46,8123', longitude: '-71,2345' }

describe('validerHopital', () => {
  it('accepte un formulaire rempli sans code postal', () => {
    expect(validerHopital(VALIDE)).toEqual({})
  })

  it('signale chaque champ obligatoire vide ou fait d’espaces, dans l’ordre du formulaire', () => {
    const erreurs = validerHopital({
      acronyme: '   ',
      nom: '',
      adresse: '  ',
      ville: ' ',
      province: '',
      latitude: ' ',
      longitude: '',
    })

    expect(Object.keys(erreurs)).toEqual(['acronyme', 'nom', 'adresse', 'ville', 'province', 'latitude', 'longitude'])
  })

  it('traite les valeurs absentes comme vides', () => {
    expect(Object.keys(validerHopital({}))).toEqual(['acronyme', 'nom', 'adresse', 'ville', 'province', 'latitude', 'longitude'])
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
  it.each(['g1v4g2', ' g1v 4g2 ', ''])('accepte le code postal « %s »', (codePostal) => {
    expect(validerAdresse({ ...ADRESSE, code_postal: codePostal })).toEqual({})
  })

  it.each(['G1V 4G', 'GGG GGG'])('refuse le code postal « %s »', (codePostal) => {
    expect(Object.keys(validerAdresse({ ...ADRESSE, code_postal: codePostal }))).toEqual(['code_postal'])
  })

  it.each(['XX', 'qc', undefined])('refuse la province « %s »', (province) => {
    expect(Object.keys(validerAdresse({ ...ADRESSE, province }))).toEqual(['province'])
  })
})

describe('validerCoordonnees', () => {
  it.each([
    ['46,8123', '-71,2345'],
    ['-90', '180'],
    ['0', '0'],
  ])('accepte latitude « %s » et longitude « %s »', (latitude, longitude) => {
    expect(validerCoordonnees({ latitude, longitude })).toEqual({})
  })

  it.each([
    ['', '', ['latitude', 'longitude']],
    [undefined, null, ['latitude', 'longitude']],
    ['46,8', ' ', ['longitude']],
  ])('exige latitude « %s » et longitude « %s »', (latitude, longitude, champs) => {
    expect(Object.keys(validerCoordonnees({ latitude, longitude }))).toEqual(champs)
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

describe('validerHopital — apparence facultative', () => {
  it('accepte une apparence vide ou absente', () => {
    expect(validerHopital({ ...VALIDE, icone: '  ', nom_court: '', specialite: '', quartier: '' })).toEqual({})
  })

  it.each(['fa-solid fa-eye', ' fa-hospital ', 'fa-solid fa-child-reaching'])('accepte l’icône « %s »', (icone) => {
    expect(validerHopital({ ...VALIDE, icone })).toEqual({})
  })

  it.each(['eye', 'fa-solid  fa-eye', 'fa-solid" onclick="x', 'Fa-Solid fa-eye'])('refuse l’icône « %s »', (icone) => {
    expect(Object.keys(validerHopital({ ...VALIDE, icone }))).toEqual(['icone'])
  })

  it('refuse chaque champ d’apparence trop long', () => {
    const erreurs = validerHopital({
      ...VALIDE,
      icone: `fa-${'a'.repeat(98)}`,
      nom_court: 'N'.repeat(101),
      specialite: 'S'.repeat(256),
      quartier: 'Q'.repeat(101),
    })

    expect(Object.keys(erreurs)).toEqual(['icone', 'nom_court', 'specialite', 'quartier'])
  })
})

describe('validerPhoto', () => {
  const image = (type, taille) => ({ type, size: taille })
  const QUATRE_MO = 4 * 1024 * 1024

  it.each([
    ['aucune photo', null],
    ['un JPEG', image('image/jpeg', 10)],
    ['un PNG de 4 Mo pile', image('image/png', QUATRE_MO)],
  ])('accepte %s', (_cas, fichier) => {
    expect(validerPhoto(fichier)).toBeNull()
  })

  it.each([
    ['un GIF', image('image/gif', 10)],
    ['un fichier sans type', image('', 10)],
    ['un PNG de plus de 4 Mo', image('image/png', QUATRE_MO + 1)],
  ])('refuse %s', (_cas, fichier) => {
    expect(validerPhoto(fichier)).toBeTruthy()
  })
})
