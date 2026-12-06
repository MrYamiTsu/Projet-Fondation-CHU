import { describe, it, expect } from 'vitest';
import { PROVINCES, validerAdresse, validerCoordonnees } from '../../src/utils/adresseHopital.mjs';

const ADRESSE = { adresse: '2705 Boulevard Laurier', ville: 'Québec', province: 'QC', code_postal: 'G1V 4G2' };

describe('PROVINCES', () => {
  it('contient exactement les 13 symboles de Postes Canada', () => {
    expect([...PROVINCES.keys()].sort()).toEqual([
      'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT',
    ]);
  });
});

describe('validerAdresse', () => {
  it('retourne les quatre champs nettoyés', () => {
    expect(
      validerAdresse({ adresse: ' 2705 Boulevard Laurier ', ville: ' Québec ', province: ' qc ', code_postal: 'G1V 4G2' }),
    ).toEqual(ADRESSE);
  });

  it.each([
    ['g1v4g2', 'G1V 4G2'],
    [' g1v   4g2 ', 'G1V 4G2'],
    ['G1V 4G2', 'G1V 4G2'],
  ])('normalise le code postal %s en %s', (saisi, attendu) => {
    expect(validerAdresse({ ...ADRESSE, code_postal: saisi }).code_postal).toBe(attendu);
  });

  it.each([undefined, null, '', '   '])('accepte un code postal absent (%s) et le stocke à null', (codePostal) => {
    expect(validerAdresse({ ...ADRESSE, code_postal: codePostal }).code_postal).toBeNull();
  });

  it.each(['G1V-4G2', '1V1 4G2', 'G1V 4G', 'G1V 4G2X', 'GGG GGG', 12345])(
    'refuse le code postal %s',
    (codePostal) => {
      expect(() => validerAdresse({ ...ADRESSE, code_postal: codePostal })).toThrow(
        expect.objectContaining({ status: 400, message: 'Le code postal doit avoir le format A1A 1A1' }),
      );
    },
  );

  it.each(['XX', 'Québec', '', undefined, 42])('refuse la province %s', (province) => {
    expect(() => validerAdresse({ ...ADRESSE, province })).toThrow(
      expect.objectContaining({ status: 400, message: 'Choisissez une province ou un territoire du Canada' }),
    );
  });

  it.each([
    ['adresse', '  ', "L'adresse est obligatoire"],
    ['adresse', 'A'.repeat(256), "L'adresse ne doit pas dépasser 255 caractères"],
    ['ville', undefined, 'La ville est obligatoire'],
    ['ville', 'V'.repeat(101), 'La ville ne doit pas dépasser 100 caractères'],
  ])('refuse le champ %s invalide', (champ, valeur, message) => {
    expect(() => validerAdresse({ ...ADRESSE, [champ]: valeur })).toThrow(
      expect.objectContaining({ status: 400, message }),
    );
  });

  it('accepte les longueurs maximales exactes', () => {
    expect(() => validerAdresse({ ...ADRESSE, adresse: 'A'.repeat(255), ville: 'V'.repeat(100) })).not.toThrow();
  });
});

describe('validerCoordonnees', () => {
  it.each([
    [{ latitude: 46.8, longitude: -71.2 }, { latitude: 46.8, longitude: -71.2 }],
    [{ latitude: '46,8123', longitude: ' -71,25 ' }, { latitude: 46.8123, longitude: -71.25 }],
    [{ latitude: '-90', longitude: '180' }, { latitude: -90, longitude: 180 }],
    [{ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0 }],
  ])('lit %o', (donnees, attendu) => {
    expect(validerCoordonnees(donnees)).toEqual(attendu);
  });

  it.each([
    [{}, 'La latitude est obligatoire'],
    [{ latitude: '', longitude: '  ' }, 'La latitude est obligatoire'],
    [{ latitude: null, longitude: -71.2 }, 'La latitude est obligatoire'],
    [{ latitude: 46.8 }, 'La longitude est obligatoire'],
    [{ latitude: '46.8', longitude: ' ' }, 'La longitude est obligatoire'],
  ])('exige la latitude et la longitude (%o)', (donnees, message) => {
    expect(() => validerCoordonnees(donnees)).toThrow(expect.objectContaining({ status: 400, message }));
  });

  it('exige les coordonnées sans corps', () => {
    expect(() => validerCoordonnees(undefined)).toThrow(
      expect.objectContaining({ status: 400, message: 'La latitude est obligatoire' }),
    );
  });

  it.each(['90.0001', '-91', 'abc', '1e1', '0x10', '46,8,1', '46.', true, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuse la latitude %s',
    (latitude) => {
      expect(() => validerCoordonnees({ latitude, longitude: 0 })).toThrow(
        expect.objectContaining({ status: 400, message: 'La latitude doit être un nombre entre -90 et 90' }),
      );
    },
  );

  it.each(['180.5', -181])('refuse la longitude %s', (longitude) => {
    expect(() => validerCoordonnees({ latitude: 0, longitude })).toThrow(
      expect.objectContaining({ status: 400, message: 'La longitude doit être un nombre entre -180 et 180' }),
    );
  });
});
