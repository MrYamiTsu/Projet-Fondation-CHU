import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { geocoderAdresse } from '../../src/utils/geocodage.mjs';

const reponse = (status, corps) => ({ ok: status < 400, status, json: async () => corps });
const panne = () => Promise.reject(new TypeError('fetch failed'));

const CHUL = { adresse: '2705 Boulevard Laurier', ville: 'Québec', province: 'QC', code_postal: null };
const OTTAWA = { adresse: '1053 Carling Avenue', ville: 'Ottawa', province: 'ON', code_postal: null };

const CANDIDAT_ADRESSE = {
  address: '2705 boulevard Laurier, Québec G1V4G2',
  location: { x: -71.28234083583, y: 46.767883416196 },
  score: 84.09,
  attributes: { Loc_name: 'RQA_Adresse', ZIP: 'G1V4G2' },
};
const CANDIDAT_RUE = {
  address: 'Boulevard Laurier, Québec',
  location: { x: -71.247328704076, y: 46.788625209152 },
  score: 92.57,
  attributes: { Loc_name: 'RQA_Rue', ZIP: '' },
};
const ADRESSES_QUEBEC = (...candidats) => reponse(200, { spatialReference: { wkid: 4326 }, candidates: candidats });

const LAC = { key: 'locate', name: 'Lac au Bec, Lac-Édouard; Mauricie, Québec (Lac)', province: 'Québec', category: 'Lac', lat: 47.49, lng: -72.24 };
const RUE_AILLEURS = { key: 'locate', name: 'Boulevard Laurier, Laurier-Station, Québec', province: 'Québec', category: 'Rue', lat: 46.54, lng: -71.63, tag: ['INTERPOLATED_CENTROID'] };
const ADRESSE_LOCATE = { key: 'locate', name: '2705 Boulevard Laurier, Québec, Québec', province: 'Québec', category: 'Rue', lat: 46.7705153, lng: -71.2818002, tag: ['INTERPOLATED_POSITION'] };
const HOPITAL_OSM = { key: 'nominatim', name: 'The Ottawa Hospital - Civic Campus, 1053, avenue Carling', province: 'Ontario', category: 'Commodité', lat: 45.3924425, lng: -75.7218884, tag: ['amenity'] };
const INTERSECTION = { key: 'locate', name: 'Carling Avenue & Gwynne Avenue, Ville Of Ottawa, Ontario', province: 'Ontario', category: 'Intersection', lat: 45.39, lng: -75.71 };

const appels = () => fetch.mock.calls.map(([url]) => new URL(url));
const parametres = (appel) => Object.fromEntries(appels()[appel].searchParams);

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('geocoderAdresse — Adresses Québec', () => {
  it('retourne l’adresse civique trouvée, son code postal normalisé et la source', async () => {
    fetch.mockResolvedValue(ADRESSES_QUEBEC(CANDIDAT_ADRESSE, CANDIDAT_RUE));

    await expect(geocoderAdresse(CHUL)).resolves.toEqual({
      adresseTrouvee: '2705 boulevard Laurier, Québec G1V4G2',
      latitude: 46.767883416196,
      longitude: -71.28234083583,
      codePostal: 'G1V 4G2',
      source: 'adresses-quebec',
    });
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('interroge le service en WGS 84 avec l’adresse et la ville seulement', async () => {
    fetch.mockResolvedValue(ADRESSES_QUEBEC(CANDIDAT_ADRESSE));

    await geocoderAdresse({ ...CHUL, code_postal: 'G1V 4G2' });

    const [appel] = appels();
    expect(appel.origin + appel.pathname).toBe(
      'https://servicescarto.mrnf.gouv.qc.ca/pes/rest/services/Territoire/Adresse_Geocodage/GeocodeServer/findAddressCandidates',
    );
    expect(parametres(0)).toEqual({
      SingleLine: '2705 Boulevard Laurier, Québec',
      outFields: 'Loc_name,ZIP',
      maxLocations: '5',
      outSR: '4326',
      f: 'json',
    });
    expect(fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('ignore une correspondance à la rue seule, même mieux notée, et passe à Geolocator', async () => {
    fetch
      .mockResolvedValueOnce(ADRESSES_QUEBEC(CANDIDAT_RUE))
      .mockResolvedValueOnce(reponse(200, [LAC, RUE_AILLEURS, ADRESSE_LOCATE]));

    await expect(geocoderAdresse(CHUL)).resolves.toMatchObject({ latitude: 46.7705153, source: 'rncan' });
    expect(appels()[1].origin).toBe('https://geolocator.api.geo.ca');
  });

  it.each([
    ['sous le seuil', 79.99, true],
    ['au seuil', 80, false],
  ])('score d’adresse civique %s → Geolocator consulté : %s', async (_cas, score, consulte) => {
    fetch
      .mockResolvedValueOnce(ADRESSES_QUEBEC({ ...CANDIDAT_ADRESSE, score }))
      .mockResolvedValueOnce(reponse(200, [ADRESSE_LOCATE]));

    await geocoderAdresse(CHUL);

    expect(fetch).toHaveBeenCalledTimes(consulte ? 2 : 1);
  });

  it.each([
    ['une panne réseau', () => panne()],
    ['une erreur HTTP', () => Promise.resolve(reponse(500, {}))],
    ['une erreur ArcGIS sans candidats', () => Promise.resolve(reponse(200, { error: { code: 500 } }))],
    ['des coordonnées hors limites', () => Promise.resolve(ADRESSES_QUEBEC({ ...CANDIDAT_ADRESSE, location: { x: 0, y: 500 } }))],
  ])('se replie sur Geolocator après %s', async (_cas, premiere) => {
    fetch.mockImplementationOnce(premiere).mockResolvedValueOnce(reponse(200, [ADRESSE_LOCATE]));

    await expect(geocoderAdresse(CHUL)).resolves.toMatchObject({ source: 'rncan' });
  });

  it('laisse le code postal vide quand le service n’en fournit pas un valide', async () => {
    fetch.mockResolvedValue(ADRESSES_QUEBEC({ ...CANDIDAT_ADRESSE, attributes: { Loc_name: 'RQA_Adresse', ZIP: '' } }));

    await expect(geocoderAdresse(CHUL)).resolves.toMatchObject({ codePostal: null });
  });
});

describe('geocoderAdresse — Geolocator', () => {
  it('va directement à Geolocator hors Québec, avec la province dans la recherche', async () => {
    fetch.mockResolvedValue(reponse(200, [HOPITAL_OSM, INTERSECTION]));

    await expect(geocoderAdresse(OTTAWA)).resolves.toEqual({
      adresseTrouvee: 'The Ottawa Hospital - Civic Campus, 1053, avenue Carling',
      latitude: 45.3924425,
      longitude: -75.7218884,
      codePostal: null,
      source: 'openstreetmap',
    });
    expect(fetch).toHaveBeenCalledOnce();
    expect(parametres(0)).toEqual({ q: '1053 Carling Avenue, Ottawa, ON', lang: 'fr', keys: 'nominatim,locate' });
  });

  it('écarte les résultats sans le numéro civique ou dans une autre province', async () => {
    const autreProvince = { ...HOPITAL_OSM, province: 'Québec' };
    const numeroDansUnMot = { ...INTERSECTION, name: 'Rue 10530, Ottawa, Ontario' };
    fetch.mockResolvedValue(reponse(200, [INTERSECTION, autreProvince, numeroDansUnMot]));

    await expect(geocoderAdresse(OTTAWA)).rejects.toMatchObject({ status: 400 });
  });

  it('ne consulte pas Geolocator pour une adresse sans numéro civique', async () => {
    await expect(geocoderAdresse({ ...OTTAWA, adresse: 'Avenue Carling' })).rejects.toMatchObject({
      status: 400,
      message: expect.stringMatching(/^Adresse introuvable.*latitude et la longitude/),
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('accepte une adresse sans ville ni province (base pas encore découpée)', async () => {
    fetch.mockResolvedValue(reponse(200, [ADRESSE_LOCATE]));

    await geocoderAdresse({ adresse: '2705 Boulevard Laurier, Québec', ville: null, province: null, code_postal: null });

    expect(parametres(0).q).toBe('2705 Boulevard Laurier, Québec');
  });
});

describe('geocoderAdresse — échecs', () => {
  it('répond 400 quand les deux services répondent sans résultat fiable', async () => {
    fetch.mockResolvedValueOnce(ADRESSES_QUEBEC(CANDIDAT_RUE)).mockResolvedValueOnce(reponse(200, [LAC]));

    await expect(geocoderAdresse(CHUL)).rejects.toMatchObject({ status: 400, expose: true });
  });

  it('répond 503 quand Adresses Québec est en panne et que Geolocator ne trouve rien', async () => {
    fetch.mockImplementationOnce(panne).mockResolvedValueOnce(reponse(200, []));

    await expect(geocoderAdresse(CHUL)).rejects.toMatchObject({
      status: 503,
      message: 'Le service de localisation ne répond pas. Réessayez dans quelques instants.',
    });
  });

  it('répond 503 quand les deux services sont en panne', async () => {
    fetch.mockImplementation(panne);

    await expect(geocoderAdresse(CHUL)).rejects.toMatchObject({ status: 503, expose: true });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['HTTP 429', reponse(429, {})],
    ['un objet au lieu d’une liste', reponse(200, { erreur: 'x' })],
    ['des coordonnées non numériques', reponse(200, [{ ...HOPITAL_OSM, lat: 'abc' }])],
  ])('répond 502 quand Geolocator renvoie %s', async (_cas, resultat) => {
    fetch.mockResolvedValue(resultat);

    await expect(geocoderAdresse(OTTAWA)).rejects.toMatchObject({ status: 502, expose: true });
  });

  it('répond 503 quand Geolocator dépasse le délai', async () => {
    fetch.mockRejectedValue(new DOMException('timeout', 'TimeoutError'));

    await expect(geocoderAdresse(OTTAWA)).rejects.toMatchObject({ status: 503 });
  });
});
