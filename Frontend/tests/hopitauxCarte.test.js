import { describe, it, expect } from 'vitest'
import { hopitauxPourCarte, estPlacable } from '../src/utils/hopitauxCarte.js'
import { echapperHtml } from '../src/utils/echapperHtml.js'

const CHUL_BD = {
  id: 1,
  acronyme: 'CHUL',
  nom: "CHU de Québec – CHUL",
  adresse: '2705 Boulevard Laurier, Québec',
  latitude: 46.7725,
  longitude: -71.2785,
}

describe('hopitauxPourCarte', () => {
  it('se replie sur les hôpitaux connus, tous placés, quand l’API est indisponible', () => {
    const resultat = hopitauxPourCarte([], true)

    expect(resultat.map((h) => h.code)).toEqual(['CHUL', 'HDQ', 'NCH', 'HSFA', 'HSS'])
    expect(resultat.every(estPlacable)).toBe(true)
  })

  it.each([
    ['une liste vide', []],
    ['une valeur absente', undefined],
    ['des hôpitaux sans acronyme', [{ id: 1, acronyme: null }, { id: 2, acronyme: '  ' }]],
  ])('n’invente aucun hôpital quand l’API répond avec %s', (_cas, hopitauxApi) => {
    expect(hopitauxPourCarte(hopitauxApi, false)).toEqual([])
  })

  it('ne place aucun marqueur quand aucun hôpital de la base n’a de coordonnées', () => {
    const resultat = hopitauxPourCarte([{ ...CHUL_BD, latitude: null, longitude: null }], false)

    expect(resultat.map((h) => h.code)).toEqual(['CHUL'])
    expect(resultat.some(estPlacable)).toBe(false)
  })

  it('se replie sur des hôpitaux identifiés par leur id de production, pour les plans de démonstration', () => {
    expect(hopitauxPourCarte([], true).map((h) => [h.code, h.id])).toEqual([
      ['CHUL', 1], ['HDQ', 6], ['NCH', 2], ['HSFA', 3], ['HSS', 4],
    ])
  })

  it('lit l’apparence enregistrée en base, quel que soit l’acronyme', () => {
    const [chul] = hopitauxPourCarte([{
      ...CHUL_BD,
      acronyme: 'CHU-L',
      latitude: 46.7,
      longitude: -71.3,
      icone: 'fa-solid fa-child-reaching',
      nom_court: 'CHUL',
      specialite: 'Pédiatrie & Mère-Enfant',
      quartier: 'Sainte-Foy',
    }], false)

    expect(chul).toMatchObject({
      id: 1,
      code: 'CHU-L',
      icon: 'fa-solid fa-child-reaching',
      name: 'CHU de Québec – CHUL',
      shortName: 'CHUL',
      specialty: 'Pédiatrie & Mère-Enfant',
      city: 'Sainte-Foy',
      image: '',
      address: '2705 Boulevard Laurier, Québec',
      lat: 46.7,
      lng: -71.3,
      zoom: 15.5,
    })
  })

  it('donne des valeurs par défaut sobres à un nouvel hôpital', () => {
    const [nouveau] = hopitauxPourCarte([
      { id: 9, acronyme: 'HEJ', nom: 'Hôpital de l’Enfant-Jésus', adresse: '1401 18e Rue, Québec', latitude: 46.83, longitude: -71.22 },
    ], false)

    expect(nouveau).toEqual({
      id: 9,
      code: 'HEJ',
      name: 'Hôpital de l’Enfant-Jésus',
      shortName: '',
      specialty: '',
      city: '',
      icon: 'fa-solid fa-hospital',
      image: '',
      zoom: 15.5,
      address: '1401 18e Rue, Québec',
      lat: 46.83,
      lng: -71.22,
    })
  })

  it('garde un hôpital sans coordonnées dans la liste, sans le rendre plaçable', () => {
    const resultat = hopitauxPourCarte([CHUL_BD, { id: 9, acronyme: 'HX', nom: 'X', adresse: null, latitude: null, longitude: null }], false)

    expect(resultat.map((h) => h.code)).toEqual(['CHUL', 'HX'])
    expect(resultat.map(estPlacable)).toEqual([true, false])
    expect(resultat[1].address).toBe('')
  })

  it.each([
    ['un hôpital connu', CHUL_BD],
    ['un nouvel hôpital', { id: 9, acronyme: 'HEJ', nom: 'HEJ', latitude: 46.83, longitude: -71.22 }],
  ])('affiche la photo enregistrée en base pour %s', (_cas, hopital) => {
    const [carte] = hopitauxPourCarte([{ ...hopital, image_url: 'https://res.cloudinary.com/demo/hopitaux/x.jpg' }], false)

    expect(carte.image).toBe('https://res.cloudinary.com/demo/hopitaux/x.jpg')
  })

  it('n’affiche aucune image pour un hôpital connu sans photo enregistrée', () => {
    const [chul] = hopitauxPourCarte([{ ...CHUL_BD, image_url: null }], false)

    expect(chul.image).toBe('')
  })

  it('garde la latitude 0 comme une coordonnée valide', () => {
    const [hopital] = hopitauxPourCarte([{ acronyme: 'HX', nom: 'X', latitude: 0, longitude: 0 }], false)

    expect(estPlacable(hopital)).toBe(true)
  })
})

describe('echapperHtml', () => {
  it('neutralise les caractères HTML d’un texte saisi par un administrateur', () => {
    expect(echapperHtml(`<img src=x onerror="alert('x')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;',
    )
  })

  it('traite une valeur absente comme un texte vide', () => {
    expect(echapperHtml(null)).toBe('')
  })
})
