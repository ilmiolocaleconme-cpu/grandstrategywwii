// Costruzione delle reti di partita a partire dai dati caricati (primo passo, 26/11/2026): funzioni pure, senza React né stato globale.
// Usate da App.jsx e dagli script headless, così la partita reale e la simulazione leggono le stesse reti.
// Stesso comportamento di prima: la rete di movimento usa l'adiacenza e i collegamenti delle città; il mare usa le zone e i porti reali.
import { buildMoveNet } from '../data/moveNet.js';
import { createGameSea } from './seaState.js';
import { createRiverIndex } from '../data/riverCrossings.js';

/** Rete di movimento: province caricate, adiacenza (data/adjacency.json), zone urbane e loro collegamenti. */
export function buildGameNet({ provinces, adjacency, cities, cityLinks }) {
  return buildMoveNet(provinces, adjacency, { cities, cityLinks });
}

/**
 * Rotte marittime: zone di mare, parametri, province e porti.
 * Ritorna { sea, motherOf }: motherOf è la provincia madre di ogni territorio (id di una zona urbana → provincia madre).
 */
export function buildGameSea({ seaFile, params, provinces, entityOf, ports }) {
  const props = provinces.features.map((f) => f.properties);
  const mother = new Map(props.map((p) => [p.id, p.parentProvince ?? p.id]));
  const motherOf = (id) => mother.get(id) ?? id;
  const sea = createGameSea({ seaFile, params, provinceIds: props.map((p) => p.id), motherOf, entityOf, ports });
  return { sea, motherOf };
}

/** Indice dei fiumi tra posti confinanti (data/military/river_crossings.json), per la battaglia. */
export function buildRiverIndex(riverCrossings) {
  return createRiverIndex(riverCrossings);
}
