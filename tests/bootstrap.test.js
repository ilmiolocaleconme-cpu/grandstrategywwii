// Reti di partita (src/game/bootstrap.js): la rete di movimento e il mare si costruiscono dai dati reali; la provincia madre
// di una zona urbana è la sua provincia madre (parentProvince), non il suo id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadProvinces } from '../scripts/load-provinces.js';
import { buildGameNet, buildGameSea, buildRiverIndex } from '../src/game/bootstrap.js';
import { entityOfProvinceId } from '../src/data/provinceOwner.js';
import { playableNations } from '../src/game/state.js';

const json = (p) => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url), 'utf8'));

test('bootstrap: rete di movimento e mare dai dati reali', async () => {
  const provinces = await loadProvinces();
  const net = buildGameNet({ provinces, adjacency: json('adjacency.json'), cities: json('citta_grandi.json').features, cityLinks: json('city_links.json') });
  assert.ok(net, 'la rete di movimento deve esistere');
  const entityIds = json('political_1936.json').map((e) => e.id);
  const { sea, motherOf } = buildGameSea({
    seaFile: json('sea_zones.json'), params: json('sea_routes_params.json'), provinces,
    entityOf: (id) => entityOfProvinceId(id, entityIds),
    ports: { levels: json('ports/port_levels.json'), coastal: json('ports/coastal_cities.json').cities, base: json('ports/ports_1936.json') },
  });
  assert.ok(sea, 'il mare deve esistere');
  assert.equal(typeof motherOf, 'function');
  const urban = provinces.features.map((f) => f.properties).find((p) => p.parentProvince && p.parentProvince !== p.id);
  if (urban) assert.equal(motherOf(urban.id), urban.parentProvince);
  assert.equal(motherOf('NON_ESISTE'), 'NON_ESISTE', 'id sconosciuto: resta com\'è');
});

test('bootstrap: indice dei fiumi costruito', () => {
  const idx = buildRiverIndex(json('military/river_crossings.json'));
  assert.ok(idx && typeof idx === 'object');
});
