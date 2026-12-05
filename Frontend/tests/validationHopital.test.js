import { describe, it, expect } from 'vitest'
import { validerHopital } from '../src/utils/validationHopital.js'

describe('validerHopital', () => {
  it('accepte un acronyme et un nom remplis', () => {
    expect(validerHopital({ acronyme: 'CHUL', nom: 'Centre hospitalier' })).toEqual({})
  })

  it('signale chaque champ vide ou fait d’espaces', () => {
    const erreurs = validerHopital({ acronyme: '   ', nom: '' })

    expect(Object.keys(erreurs)).toEqual(['acronyme', 'nom'])
  })

  it('traite les valeurs absentes comme vides', () => {
    expect(Object.keys(validerHopital({}))).toEqual(['acronyme', 'nom'])
  })

  it('accepte les longueurs maximales et refuse un caractère de plus', () => {
    expect(validerHopital({ acronyme: 'A'.repeat(50), nom: 'N'.repeat(255) })).toEqual({})

    const erreurs = validerHopital({ acronyme: 'A'.repeat(51), nom: 'N'.repeat(256) })
    expect(Object.keys(erreurs)).toEqual(['acronyme', 'nom'])
  })

  it('ignore les espaces autour pour la longueur', () => {
    expect(validerHopital({ acronyme: ` ${'A'.repeat(50)} `, nom: 'Nom' })).toEqual({})
  })
})
