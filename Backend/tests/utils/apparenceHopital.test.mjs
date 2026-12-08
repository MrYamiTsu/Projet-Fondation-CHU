import { describe, it, expect } from 'vitest';
import { validerApparence } from '../../src/utils/apparenceHopital.mjs';

const VIDE = { icone: null, nom_court: null, specialite: null, quartier: null };

describe('validerApparence', () => {
  it('retourne les quatre champs nettoyés', () => {
    expect(
      validerApparence({ icone: ' fa-solid fa-eye ', nom_court: ' HSS ', specialite: ' Ophtalmologie ', quartier: ' Montcalm ' }),
    ).toEqual({ icone: 'fa-solid fa-eye', nom_court: 'HSS', specialite: 'Ophtalmologie', quartier: 'Montcalm' });
  });

  it.each([
    ['absents', {}],
    ['des données absentes', undefined],
    ['vides', { icone: '', nom_court: '  ', specialite: '', quartier: null }],
  ])('met à null des champs %s', (_cas, donnees) => {
    expect(validerApparence(donnees)).toEqual(VIDE);
  });

  it('accepte les longueurs maximales exactes', () => {
    expect(
      validerApparence({ nom_court: 'N'.repeat(100), specialite: 'S'.repeat(255), quartier: 'Q'.repeat(100) }),
    ).toMatchObject({ nom_court: 'N'.repeat(100), specialite: 'S'.repeat(255), quartier: 'Q'.repeat(100) });
  });

  it.each([
    ['un nom court', { nom_court: 'N'.repeat(101) }],
    ['une spécialité', { specialite: 'S'.repeat(256) }],
    ['un quartier', { quartier: 'Q'.repeat(101) }],
    ['une icône', { icone: `fa-${'a'.repeat(98)}` }],
  ])('refuse %s trop long avec 400', (_cas, donnees) => {
    expect(() => validerApparence(donnees)).toThrow(expect.objectContaining({ status: 400 }));
  });

  it('refuse un champ qui n’est pas un texte', () => {
    expect(() => validerApparence({ quartier: 12 })).toThrow(expect.objectContaining({ status: 400 }));
  });

  it.each(['fa-solid fa-eye', 'fa-hospital', 'fa-solid fa-child-reaching fa-2x'])('accepte l’icône %s', (icone) => {
    expect(validerApparence({ icone }).icone).toBe(icone);
  });

  it.each([
    'eye',
    'fa-solid  fa-eye',
    'fa-solid fa-eye"',
    'fa-solid" onmouseover="alert(1)',
    'fa-solid <script>',
    'FA-SOLID FA-EYE',
    'fa-solid fa-eye text-red-500',
  ])('refuse l’icône %s avec 400', (icone) => {
    expect(() => validerApparence({ icone })).toThrow(
      expect.objectContaining({ status: 400, message: "L'icône doit être un nom Font Awesome, par exemple fa-solid fa-eye" }),
    );
  });
});
