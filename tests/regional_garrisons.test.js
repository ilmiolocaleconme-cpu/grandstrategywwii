// Sedi regionali 1936 (29/11/2026): regole esplicite dal CSV data/units/source/garrigioni_regionali_1936.csv.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { regionalGarrisons } from '../src/data/regionalGarrisons.js';

const csvText = readFileSync(new URL('../data/units/source/garrigioni_regionali_1936.csv', import.meta.url), 'utf8');
const provinces = ['P_JPN_TOKYO', 'P_JPN_OSAKA_PREFECTURE', 'P_JPN_AICHI_PREFECTURE', 'P_MAN_JILIN', 'P_USSR_MINSK'].map((id) => ({ id }));
const cities = [];
const div = (id, nation, name, extra = {}) => ({ id, nation, name, echelon: 'division', startYear: 1920, endYear: null, ...extra });

test('divisioni giapponesi senza stazione: a turno nelle tre città di Honshu, in ordine di id', () => {
  const units = [div('U1', 'JPN', '1st Division'), div('U2', 'JPN', '2nd Division'), div('U3', 'JPN', '3rd Division'), div('U4', 'JPN', '4th Division')];
  const g = regionalGarrisons({ units, cities, provinces, csvText });
  assert.deepEqual(g.map((x) => [x.unit, x.province]), [['U1', 'P_JPN_TOKYO'], ['U2', 'P_JPN_OSAKA_PREFECTURE'], ['U3', 'P_JPN_AICHI_PREFECTURE'], ['U4', 'P_JPN_TOKYO']]);
  assert.match(g[0].source, /Giappone – Honshu/);
});

test('Kwantung Army a Changchun, citata dal CSV come Armata del Kwantung', () => {
  const units = [{ id: 'K', nation: 'JPN', name: 'Kwantung Army', echelon: 'command', commandLevel: 'army', startYear: 1920, endYear: null }];
  const [g] = regionalGarrisons({ units, cities, provinces, csvText });
  assert.equal(g.province, 'P_MAN_JILIN');
  assert.equal(g.seat, 'Changchun');
});

test('unità non attive al 1/1/1936 non ricevono sede', () => {
  const units = [div('F', 'JPN', 'futura', { startYear: 1940 })];
  assert.deepEqual(regionalGarrisons({ units, cities, provinces, csvText }), []);
});

test('provincia che non esiste nel catalogo: errore, mai un\'unità persa in silenzio', () => {
  const units = [div('U1', 'JPN', '1st Division')];
  assert.throws(() => regionalGarrisons({ units, cities, provinces: [], csvText }), /non è nel catalogo/);
});
