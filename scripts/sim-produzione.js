// Simulazione della produzione (1936) con la stessa configurazione dell'economia di App.jsx:
// prezzi degli equipaggiamenti, miniere (mine_sites), allevamenti, scorte e riserva iniziale di armi.
// Obiettivo: verificare che le nazioni con impianti producano davvero (fucili, acciaio, carri) e fermare le partite a vuoto.
// Uso: node scripts/sim-produzione.js [giorni] [NAZ NAZ ...]   → tabella ogni 90 giorni. Solo lettura: non scrive file.
import { readFileSync, readdirSync } from 'node:fs';
import { loadIndustryCatalog } from '../src/data/industry.js';
import { mergeEquipmentCatalogs } from '../src/data/equipmentCatalog.js';
import { buildEquipmentRecipes, withEquipmentPrices } from '../src/data/equipmentProduction.js';
import { createEconomySystem } from '../src/game/economySystem.js';
import { newGame } from '../src/game/state.js';
import { advanceDay } from '../src/game/engine.js';
import { createRetoolSystem } from '../src/game/retoolSystem.js';
import { techsOf } from '../src/game/research.js';

const root = new URL('../', import.meta.url);
const text = (p) => readFileSync(new URL(`data/${p}`, root), 'utf8');
const json = (p) => JSON.parse(text(p));
const args = process.argv.slice(2);
const DAYS = Number(args.find((a) => /^\d+$/.test(a)) ?? 365);
const SHOW = args.filter((a) => /^[A-Z]{3,4}$/.test(a));
const POWERS = SHOW.length ? SHOW : ['DEU', 'ITA', 'FRA', 'GBR', 'USSR'];

const cat = loadIndustryCatalog({ factoriesCsv: text('industry/factories.csv'), structuresCsv: text('infrastructure/structures.csv'), categoriesCsv: text('industry/production_categories.csv'), extraFactoriesCsv: text('industry/factories_extra.csv'), extraStructuresCsv: text('infrastructure/structures_extra.csv') });
const edir = new URL('data/units/equipment/', root);
const eqCatalog = mergeEquipmentCatalogs(readdirSync(edir).filter((n) => /^catalog.*\.json$/.test(n)).sort().map((f) => JSON.parse(readFileSync(new URL(f, edir), 'utf8'))));
const equipmentTable = json('units/equipment/equipment_production.json');
const equipmentRecipes = buildEquipmentRecipes(eqCatalog, equipmentTable);
const recipes = [...json('industry/recipes.json').recipes, ...equipmentRecipes];
const technologies = json('research/technologies.json');
const catalog = { recipes: new Map(recipes.map((r) => [r.id, r])), factories: cat.byId, levels: json('industry/factory_levels.json'), technologies, experience: json('industry/production_experience.json') };
const political = json('political_1936.json');
const nationIds = json('nations.json').map((n) => n.id);
const economy = withEquipmentPrices(json('economy/economy.json'), equipmentRecipes, equipmentTable.priceFactor);
const smallArms = json('units/models/fucili_1930_1945.json');
const start = { nationIds, industry: json('industry/initial_industry.json'), stocks: json('industry/initial_stocks.json'), equipment: json('industry/initial_equipment.json'), cash: json('industry/initial_cash.json'), economy, population: json('population/population.json'), horses: json('agriculture/horse_breeding.json'), research: technologies.initialResearch ?? null };

const economySystem = createEconomySystem({
  catalog, economy, baseline: json('resources/extraction_baseline.json'), hydro: json('resources/hydro_plants.json'), political, cash: start.cash,
  sites: json('resources/mine_sites.json'), livestock: { fertilizer: json('agriculture/fertilizer_effect.json'), horses: json('agriculture/horse_breeding.json') },
  smallArms, nationIds,
});

// Come App.jsx: il riassetto delle linee (piani storici degli impianti) gira prima dell'economia. Senza, FRA e ITA restano a zero:
// le linee del piano (plannedRecipe) non si convertono mai. Le parti che dipendono dalle divisioni (IA di riconversione) restano fuori.
const retoolSystem = createRetoolSystem({ recipes: catalog.recipes, factories: catalog.factories, table: equipmentTable, techsOf, divisionsOf: () => [], sourcesOf: () => [], experience: catalog.experience ?? null });
const SYSTEMS = [retoolSystem, economySystem];

let s = newGame({ nation: 'DEU', political, ownersWithProvinces: nationIds, start }).state;
const facilitiesOf = (n) => (n.facilities ?? []);
const row = (st) => POWERS.map((id) => {
  const n = st.nations[id];
  const fac = facilitiesOf(n);
  const active = fac.filter((f) => f.active !== false).length;
  // i fucili sono nello stock «equipment.INW-<NAZ>-RIFLE»; il conteggio di src/rules/rifleQuality.js non li registra se la qualità è 0 (fucili a otturatore)
  const rifles = Object.entries(n.stocks ?? {}).reduce((t, [k, v]) => (new RegExp(`^equipment\\.INW-${id}-RIFLE`).test(k) ? t + v : t), 0);
  const steel = Math.round(n.stocks?.steel ?? 0);
  const g = (k) => Math.round(n.stocks?.[k] ?? 0);
  return { n: id, impianti: fac.length, attivi: active, acciaio: steel, alluminio: g('aluminium'), gomma_lav: g('processed_rubber'), componenti: g('components'), fucili_stock: Math.round(rifles), fucili_punti: Math.round(n.rifles?.points ?? 0), cassa: Math.round(n.balance ?? 0) };
});
for (let d = 0; d <= DAYS; d += 1) {
  if (d % 90 === 0 || d === DAYS) { console.log(`\n== ${s.date} (giorno ${d})`); console.table(row(s)); }
  if (d < DAYS) s = advanceDay(s, SYSTEMS);
}
