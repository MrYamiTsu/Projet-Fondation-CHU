import { describe, it, expect } from 'vitest'
import { avecStatutTermine } from '../src/utils/statutReservation.js'

const aujourdHui = '2026-12-09'

describe('avecStatutTermine', () => {
  it.each([
    ['confirmée finie hier', 'confirmed', '2026-12-08T05:00:00.000Z', 'completed'],
    ['confirmée qui finit aujourd’hui', 'confirmed', '2026-12-09T05:00:00.000Z', 'confirmed'],
    ['confirmée future', 'confirmed', '2027-01-01', 'confirmed'],
    ['en attente passée', 'pending', '2026-01-01', 'pending'],
    ['annulée passée', 'cancelled', '2026-01-01', 'cancelled'],
    ['confirmée sans date de fin', 'confirmed', null, 'confirmed'],
  ])('%s', (_, statut, date_fin, attendu) => {
    expect(avecStatutTermine({ statut, date_fin }, aujourdHui).statut).toBe(attendu)
  })
})
