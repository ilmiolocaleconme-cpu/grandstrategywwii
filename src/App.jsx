import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { unitOf, unitsView, unitsList } from './rules/unitRegistry.js';
import resources from '../data/resources.json';
import political from '../data/political_1936.json';
import nations from '../data/nations.json';
import crossings from '../data/crossings.json';
import { validateCatalog } from './data/validate.js';
import { loadProvinces, unwatchProvinces } from './data/loadProvinces.js';
import { initPwa } from './pwa.js';
import { withRetry } from './data/retry.js';
import MapView from './map/MapView.jsx';
import MapCanvas from './map/MapCanvas.jsx';
import { markCapitals, markCapitalsInCollection, withCities } from './map/citta.js';
import ProvincePanel from './map/ProvincePanel.jsx';
import { provinceLinkStats } from './rules/provinceView.js';
import { SeaPanel, useSeaIndex } from './map/SeaLayer.jsx';
import { buildMapModel, ownerColor, controllerOf } from './map/geo.js';
import { withTerrain } from './data/terrain.js';
import { buildCanvasModel } from './map/canvasModel.js';
import initialIndustry from '../data/industry/initial_industry.json';
import initialStocks from '../data/industry/initial_stocks.json';
import initialEquipment from '../data/industry/initial_equipment.json'; // riserva iniziale di armi (22/11/2026)
import initialCash from '../data/industry/initial_cash.json';
import economyFile from '../data/economy/economy.json';
import populationData from '../data/population/population.json';
import fertilizerData from '../data/agriculture/fertilizer_effect.json';
import horseBreeding from '../data/agriculture/horse_breeding.json';
import hospitalCare from '../data/medical/hospital_care.json';
import { newGame, playableNations, initEconomy } from './game/state.js';
import { advanceDay } from './game/engine.js';
import { initForcesState, nationManpowerPool, createForcesActivationSystem } from './game/forcesState.js';
import { completeTemplates } from './rules/forces.js'; // armi del template successivo per i template senza numeri (Francia 1936)
import { createMobilizationSystem } from './game/mobilizationState.js';
import { vehicleMarchSpeed, designCategory, sumComposition } from './data/modules.js';
const MODULE_DOCS = [modulesDeuFile, modulesUssrFile, modulesUsaFile, modulesGbrFile, modulesItaFile, modulesFraFile, modulesJpnFile, modulesMinorsFile]; // battaglioni per nazione (Germania; URSS dal 19/11/2026; USA dal 21/11/2026; Regno Unito e Italia dal 24/11/2026; Francia, Giappone e base comune delle nazioni minori dal 25/11/2026)
const templateLabel = (id) => { const t = FORCES_CTX.templates.find((x) => x.id === id); const f = t?.formation?.value; return f ? `modello ${String(f).split(':')[0].split(' (')[0]}${t.appliesTo?.activeFrom ? ` ${t.appliesTo.activeFrom.slice(0, 4)}` : ''}` : id; }; // nome leggibile del template storico
const ALL_MODULES = MODULE_DOCS.flatMap((d) => d.modules);
const MODULE_PRESETS = MODULE_DOCS.flatMap((d) => [...(d.presets ?? []).map((p) => ({ ...p, nation: p.id.split('-')[1] })), ...(d.compositions ?? []).map((c) => ({ id: c.templateId, nation: c.templateId.split('-')[1], name: c.name ?? `${c.formation.split(':')[0].split(' (')[0]} (${c.activeFrom.slice(0, 4)})`, category: c.category, modules: c.modules }))]) // 20/11/2026: nome nella lingua della nazione e categoria dichiarata dei template storici
  .map((p) => { const t = sumComposition(ALL_MODULES, p.modules); return { ...p, category: p.category ?? designCategory(p.modules, ALL_MODULES), men: t.men, horses: t.horses }; });
import eventsFile from '../data/events/events.json';
import { createEventsSystem } from './game/eventsState.js';
import { createTradeSystem, openTradeContract, cancelTradeContract } from './game/tradeState.js';
import { TradePanel } from './ui/TradePanel.jsx';
import { tradeGoods, tradeRows, previewTrade, describeTradeFailure } from './ui/tradeView.js';
import { createGameSea } from './game/seaState.js';
import seaRoutesParams from '../data/sea_routes_params.json';
import unitsFile from '../data/units/units.json';
import deploymentFile from '../data/units/deployment_1936.json';
import entrenchFile from '../data/units/entrenchment.json';
import { validateEntrenchConfig } from './rules/entrench.js';
import { divisionsUnder } from './rules/orbat.js';
import { validParents, validChildren } from './ui/commandView.js';
import { distanceTo, commandDistances, commandThreads } from './rules/commandLinks.js';
import { canonUnitKeys, groupAt, withSubordinates } from './rules/unitGroups.js';
import { provinceSum } from './rules/provinceSum.js';
import { LEVY_STEPS, levyOf, levyYield } from './rules/puppetLevy.js';
import { SLOT_CAPACITY } from './rules/slots.js';
import { unitsByProvince } from './data/deployment.js';
import officersFile from '../data/officers/officers.json';
import { commandersSystem } from './game/commandersState.js';
import { bankIndex, buildMoveNet } from './data/moveNet.js';
import { orderMove, cancelOrders, createMovementSystem, currentDeployment, initialPositions } from './game/movementState.js';
import ArmyPanel from './ui/ArmyPanel.jsx';
import TheaterPanel from './ui/TheaterPanel.jsx';
import DivisionEditor from './ui/DivisionEditor.jsx'; // editor a moduli (18/11/2026)
import { createDesign, deleteDesign, reorganizeDivision, reorganizePreview, designsOf, designTemplates, divisionsUsing, designTotals } from './game/designsState.js';
import { divisionRows, reorgNeeds, CATEGORY_LABEL as DESIGN_CATEGORY_LABEL } from './ui/designView.js';
import modulesDeuFile from '../data/units/modules/modules_deu.json';
import modulesUssrFile from '../data/units/modules/modules_ussr.json';
import modulesUsaFile from '../data/units/modules/modules_usa.json';
import modulesGbrFile from '../data/units/modules/modules_gbr.json';
import modulesItaFile from '../data/units/modules/modules_ita.json';
import modulesFraFile from '../data/units/modules/modules_fra.json';
import modulesJpnFile from '../data/units/modules/modules_jpn.json';
import modulesMinorsFile from '../data/units/modules/modules_minors.json'; // nazioni minori, generato (scripts/build-minor-nations.js)
import editorRulesFile from '../data/units/modules/editor_rules.json';
import raiseRulesFile from '../data/units/modules/raise_rules.json'; // formazione di divisioni nuove (19/11/2026)
import { raiseDivision, raisePreview } from './game/raiseState.js';
import CommandPanel from './ui/CommandPanel.jsx';
import UnitRadial from './ui/UnitRadial.jsx';
import { chainAction, sheetTarget } from './ui/unitActions.js';
import UnitSheet from './ui/UnitSheet.jsx';
import { unitInfo } from './rules/unitInfo.js';
import { playerAttach, playerDetach } from './game/orbatState.js';
import { createOrbatState, orbatLevel } from './rules/orbat.js';
import { commandsByProvince, mergeCommandsIntoProvinceUnits } from './rules/hqPosition.js';
import { isActiveAt } from './data/units.js';
import { theaterMarks, describeAssignment } from './ui/theaterView.js';
import { createAiWarSystem } from './game/aiWarSystem.js';
import { createTheaterSystem, theaterAlerts, playerForceAttack, playerAssign, playerCancelAssignment, provinceController, isFighter, moveIntent, playerToggleEntrench, entrenchOf } from './game/theaterState.js';
import { enemiesOf, atWar } from './rules/war.js';
import { activeAssignments } from './rules/theater.js';
import { positionOf, marchSpeed, DEFAULT_MARCH } from './rules/movement.js';
import depotsFile from '../data/units/depots.json';
import { createModernizationSystem } from './game/modernizationSystem.js';
import { createReinforcementSystem, setDivisionReinforcement, setDivisionPriority, depotRoute } from './game/reinforcementSystem.js';
import { buildEquivalence } from './data/equipmentEquivalence.js';
import combatEquipmentCfg from '../data/units/combat_equipment.json';
import terrainCombatFile from '../data/units/terrain_combat.json';
import battleV2File from '../data/units/battle_v2.json';
import crewQualityFile from '../data/units/crew_quality.json'; // qualità degli equipaggi per nazione e periodo (23/11/2026)
import { crewQualityBonus } from './rules/crewQuality.js';
import ammoConsumptionFile from '../data/military/ammo_consumption.json';
import fuelConsumptionFile from '../data/military/fuel_consumption.json';
import { validateBattleV2, rawFirepower, casualtyDrain, fleetYearOf } from './rules/battleV2.js';
import { ownerFromPlaceId, groupUnlocked, recipeLockReasons, recipeUnlocked } from './data/equipmentProduction.js';
import { createCasualtySystem } from './game/casualtyState.js';
import { DIVISION_AMMO_CATEGORY } from './rules/militaryReserve.js';
import { dailyAmmo } from './data/ammo.js';
import { chainOf } from './rules/orbat.js';
import { validateTerrainCombat } from './rules/terrainCombat.js';
import { createRiverIndex } from './data/riverCrossings.js';
import { buildCategoryOf, buildWeaponOf, equipmentFill } from './rules/equipmentFill.js';
import conditionConfigFile from '../data/units/condition_config.json';
import servicesFile from '../data/units/services.json'; // servizi dei reparti: Waffen-SS, Guardie… (20/11/2026)
import barracksFile from '../data/military/barracks.json'; // caserme: Germania e URSS (20/11/2026)
import { barracksEnabled } from './data/barracks.js';
import { barracksRows, barracksOrigins, pickBarracks, barracksBuildOption, barracksOf } from './game/barracksState.js';
import { buildingsByProvince } from './rules/mapBuildings.js';
import { applyFacilitySites, createFacilityCaptureSystem } from './rules/facilityPlacement.js';
import facilitySitesFile from '../data/industry/initial_facility_sites.json';
import facilityPlacementFile from '../data/industry/facility_placement.json';
import { alliesOf } from './rules/diplomacy.js';
import { withServiceExperience, servicePriority } from './data/services.js';
import { createPromotionSystem, serviceOfUnit } from './game/honorsState.js'; // promozioni (Guardie sovietiche, 20/11/2026)
import commandTemplates from '../data/units/command_templates.json';
import { startFormation, completeFormations, availableManpower } from './rules/commandFormation.js';
import { commandSummary } from './rules/commandSummary.js';
import { nodeStats } from './rules/commandStatus.js';
import { Popover, PopItem, PopSection } from './ui/TopMenu.jsx';
import { createConditionSystem, playerSetPolicy } from './game/conditionState.js';
import { createCommandDistanceSystem, orderCommandMove, commandPosition } from './game/commandDistanceState.js';
import readiness from '../data/units/readiness.json';
import { createEconomySystem } from './game/economySystem.js';
import { createConstruction } from './game/construction.js';
import mineSites from '../data/resources/mine_sites.json';
import { loadIndustryCatalog } from './data/industry.js';
import recipesFile from '../data/industry/recipes.json';
import equipmentProductionTable from '../data/units/equipment/equipment_production.json';
import equipmentUpgradeMap from '../data/units/equipment/upgrade_map.json';
import equipmentReplacements from '../data/units/equipment/replacements.json';
import productionExperienceFile from '../data/industry/production_experience.json';
import mobilizationLaws from '../data/units/mobilization_laws.json';
import { mergeEquipmentCatalogs, buildPredecessors } from './data/equipmentCatalog.js';
import { buildEquipmentRecipes, withEquipmentPrices } from './data/equipmentProduction.js';
import factoryLevelsFile from '../data/industry/factory_levels.json';
import technologiesFile from '../data/research/technologies.json';
import { techBattleBonus, battleBonusOf, techIndex } from './data/technologies.js';
import smallArmsFile from '../data/units/models/fucili_1930_1945.json';
import { modelsUnlockedBy, producibleModels } from './data/smallArmsModels.js';
import { rifleTechBonus } from './rules/rifleQuality.js';
import securityFile from '../data/security/security.json';
import diplomacyConfig from '../data/diplomacy/diplomacy.json';
import diplomacyStart from '../data/diplomacy/relations_1936.json';
import presenceFile from '../data/military/province_presence.json';
import garrisonEstimateFile from '../data/military/garrison_estimate_1936.json';
import { presenceFromEstimate } from './data/garrison.js';
import infraConfig from '../data/infrastructure/infrastructure.json';
import portLevelsFile from '../data/ports/port_levels.json';
import portsBaseFile from '../data/ports/ports_1936.json';
import coastalCitiesFile from '../data/ports/coastal_cities.json';
import { provincePortRows, portSummary } from './ui/portView.js';
import { portPins, shipyardPins } from './map/portIcons.js';
import shipyardsFile from '../data/naval/shipyards_1936.json';
import slipwayLevelsFile from '../data/naval/slipway_levels.json';
import { historicYardsByCity } from './game/shipyardsState.js';
import { provinceSlipwayRows } from './ui/shipyardView.js';
import linkEdgesFile from '../data/infrastructure/link_edges.json';
import extractionBaseline from '../data/resources/extraction_baseline.json';
import hydroPlants from '../data/resources/hydro_plants.json';
import factoriesCsv from '../data/industry/factories.csv?raw';
import structuresCsv from '../data/infrastructure/structures.csv?raw';
import categoriesCsv from '../data/industry/production_categories.csv?raw';
import extraFactoriesCsv from '../data/industry/factories_extra.csv?raw';
import extraStructuresCsv from '../data/infrastructure/structures_extra.csv?raw';
import { browserStorage, createSaveStore } from './game/save.js';
import GameBar, { GameStats } from './ui/GameBar.jsx';
import { UNIT_SIZES } from './map/unitIcons.js';
import Dock from './ui/Dock.jsx';
import { ProvinceBuild, EconomyPanel } from './ui/BuildPanel.jsx';
import { ResearchPanel, SecurityPanel } from './ui/SecurityPanel.jsx';
import { securitySummary, sabotageRows, describeOrderFailure } from './ui/securityView.js';
import { createResearch, techsOf } from './game/research.js';
import historicalTechFile from '../data/research/historical_tech_dates.json';
import { createHistoricalTechSystem } from './game/historicalTech.js';
import { createRetoolSystem, equipmentNeeds } from './game/retoolSystem.js'; // riconversione degli impianti: piani storici e IA (20/11/2026)
import doctrinesFile from '../data/ai/doctrines.json';
import { doctrinesOf, doctrineFactor } from './data/doctrines.js';
import { techScore, techUnlockGain } from './rules/aiResearch.js';
import { modelScore, classIdsWithModels, productSlots } from './rules/aiProduction.js'; // IA passo 2: modelli per valore/t × dottrina (23/11/2026)
import { setFacilityRecipe } from './game/facilityRecipe.js';
import { facilityRecipeRows } from './ui/recipeView.js';
import { createInfraIndex, infraNet, applyLinkLevels } from './data/infrastructure.js';
import { idsChecksum } from './data/adjacency.js';
import { entityOfProvinceId } from './data/provinceOwner.js';
import { provinceLinkRows, infraSummary } from './ui/infraView.js';
import { createSecurity } from './game/security.js';
import { createAiSecurity } from './game/aiSecurity.js';
import { createAiTrade } from './game/aiTrade.js';
import { createDiplomacyGame } from './game/diplomacyState.js';
import { createAiDiplomacy } from './game/aiDiplomacy.js';
import { DiplomacyPanel } from './ui/DiplomacyPanel.jsx';
import { notableRows, pairView, describeDiplomacyFailure } from './ui/diplomacyView.js';
import { provinceBuildOptions, economySummary, describeBuildFailure, upgradeOptions } from './ui/buildOptions.js';
import { RESOURCE_META } from './data/provinceResources.js';
import { initialClock, msPerDay, pressBack, pressForward, pressPause } from './game/speed.js';
import NewGame, { describeSaveError } from './ui/NewGame.jsx';
import LoadingScreen from './ui/LoadingScreen.jsx';
import { PRELOAD_GIVE_UP_MS, layerNeedsCover, preloadComplete, preloadProgress } from './ui/preload.js';
import { LegendList } from './map/MapView.jsx';
import TransportLegend from './map/TransportLegend.jsx';
import FullscreenButton from './ui/FullscreenButton.jsx';
import flagsFile from '../data/flags.json';
import { nationBounds } from './map/focus.js';
import { fullscreenSupport } from './ui/fullscreen.js';

// La mappa Canvas 2D è quella predefinita; la mappa SVG resta come ripiego con ?map=svg
const USE_CANVAS = typeof window === 'undefined' || new URLSearchParams(window.location.search).get('map') !== 'svg';
const MapScreen = USE_CANVAS ? MapCanvas : MapView;

// Fiumi e laghi (~600 kB) non stanno nel pacchetto iniziale: si scaricano dopo la comparsa della
// mappa, in blocchi separati che il service worker mette nella cache del dispositivo (offline).
function useWaterData(start) {
  const [water, setWater] = useState({ status: 'loading', rivers: null, riversGeo: null, lakes: null });
  useEffect(() => {
    if (!start) return undefined;
    let alive = true;
    Promise.all([withRetry(() => import('../data/rivers.json')), withRetry(() => import('../data/rivers_geo.json')), withRetry(() => import('../data/lakes.json'))])
      .then(([r, g, l]) => alive && setWater({ status: 'ready', rivers: r.default, riversGeo: g.default, lakes: l.default }))
      .catch(() => alive && setWater({ status: 'error', rivers: null, riversGeo: null, lakes: null }));
    return () => { alive = false; };
  }, [start]);
  return water;
}

// Grafo dei collegamenti (~1,3 MB: strade, ferrovie e ponti come tratti della linea): caricato dopo la mappa e messo in cache dal
// service worker.
function useLinks(start) {
  const [file, setFile] = useState(null);
  useEffect(() => {
    if (!start || file) return undefined;
    let alive = true;
    withRetry(() => import('../data/links.json')).then((m) => alive && setFile(m.default)).catch(() => {});
    return () => { alive = false; };
  }, [start, file]);
  return file;
}

// Zone marittime (~95 kB): come fiumi e laghi, caricate dopo la mappa e messe in cache dal service worker.
function useSeaData(start) {
  const [sea, setSea] = useState({ status: 'loading', file: null });
  useEffect(() => {
    if (!start) return undefined;
    let alive = true;
    withRetry(() => import('../data/sea_zones.json'))
      .then((m) => alive && setSea({ status: 'ready', file: m.default }))
      .catch(() => alive && setSea({ status: 'error', file: null }));
    return () => { alive = false; };
  }, [start]);
  return sea;
}

// Posizione dei nomi (~190 kB, data/labels.json): caricata con le altre dopo la mappa e messa in cache dal service worker.
function useLabelData(start) {
  const [labels, setLabels] = useState(null);
  useEffect(() => {
    if (!start) return undefined;
    let alive = true;
    withRetry(() => import('../data/labels.json')).then((m) => alive && setLabels(m.default)).catch(() => {});
    return () => { alive = false; };
  }, [start]);
  return labels;
}

// Terra di base (data/land_base.json, ~350 kB): precaricata all'apertura con gli altri dati della mappa, così la mappa si disegna una volta sola
function useLandBase(enabled) {
  const [land, setLand] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    withRetry(() => import('../data/land_base.json')).then((m) => alive && setLand(m.default)).catch(() => {});
    return () => { alive = false; };
  }, [enabled]);
  return land;
}

// Risorse per provincia (data/resources/province_resources.json, piccolo): si scaricano solo aprendo il livello Risorse
function useProvinceResources(enabled) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!enabled || data) return undefined;
    let alive = true;
    withRetry(() => import('../data/resources/province_resources.json')).then((m) => alive && setData(m.default.byProvince)).catch(() => {});
    return () => { alive = false; };
  }, [enabled, data]);
  return data;
}

// Dati per provincia (popolazione, agricoltura, presenza militare) e centrali idroelettriche: file piccoli, si scaricano solo
// quando si apre il pannello di una provincia; nel precache per l'offline. Un file che non arriva = «n/d» nel pannello.
function useProvinceData(enabled) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!enabled || data) return undefined;
    let alive = true;
    Promise.all([
      withRetry(() => import('../data/population/province_population.json')),
      withRetry(() => import('../data/agriculture/province_agriculture.json')),
      withRetry(() => import('../data/military/province_presence.json')),
      withRetry(() => import('../data/resources/hydro_plants.json')),
    ]).then(([pop, agr, mil, hyd]) => alive && setData({ population: pop.default, agriculture: agr.default, military: mil.default, hydro: hyd.default })).catch(() => {});
    return () => { alive = false; };
  }, [enabled, data]);
  return data;
}

// Terreno (data/terrain.json, ~200 kB): blocco a parte, dopo la prima schermata; nel precache per l'offline
function useTerrain(enabled) {
  const [terrain, setTerrain] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    withRetry(() => import('../data/terrain.json')).then((m) => alive && setTerrain(m.default)).catch(() => {});
    return () => { alive = false; };
  }, [enabled]);
  return terrain;
}

// Città a parte (data/citta_grandi.json): si caricano dopo le province, come l'acqua, per non rallentare la prima schermata
function useCities(enabled) {
  const [cities, setCities] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    withRetry(() => import('../data/citta_grandi.json')).then((m) => alive && setCities(m.default.features)).catch(() => {});
    return () => { alive = false; };
  }, [enabled]);
  return cities;
}

// Province: un file per nazione (data/provinces/), tutti caricati all'avvio in parallelo e uniti
// in memoria. La mappa parte solo a caricamento completo: una mappa a metà falserebbe i bordi nazionali.
function useProvinces() {
  const [state, setState] = useState({ status: 'loading', provinces: null, error: null });
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  useEffect(() => {
    let alive = true;
    const onProgress = (done, total) => { if (alive) setProgress({ done, total }); };
    loadProvinces(onProgress).then(
      (provinces) => alive && setState({ status: 'ready', provinces, error: null }),
      (error) => alive && setState({ status: 'error', provinces: null, error }),
    );
    return () => { alive = false; unwatchProvinces(onProgress); };
  }, []);
  return { ...state, progress };
}

// Dati iniziali dell'economia (pochi kB, nel bundle: funzionano offline). Stato economico per nazione: vedi game/economyState.js
// Ricette degli equipaggiamenti (Fase 4): una per voce di OGNI catalogo data/units/equipment/catalog*.json, generate dalla tabella per categoria (nessun elenco per nazione qui)
const EQUIPMENT_CATALOG = mergeEquipmentCatalogs(Object.values(import.meta.glob('../data/units/equipment/catalog*.json', { eager: true, import: 'default' })));
const WEAPON_OF = buildWeaponOf(EQUIPMENT_CATALOG); // voce di divisione → arma con calibro e ruolo (battaglia v2)
const CATEGORY_OF = buildCategoryOf(EQUIPMENT_CATALOG); // voce di divisione → categoria d'arma (dotazione in battaglia)
const fillOf = (state, unitId, nation) => equipmentFill(state.forces?.divisions?.[unitId]?.items, (k) => CATEGORY_OF(nation, k), combatEquipmentCfg);
const EQUIPMENT_SOURCES = buildEquivalence({ catalog: EQUIPMENT_CATALOG, upgradeMap: equipmentUpgradeMap, generic: { TANK: 'tanks' }, categoryOf: CATEGORY_OF }); // pezzi prodotti → voci dei template delle divisioni
const EQUIPMENT_PREDECESSORS = buildPredecessors(EQUIPMENT_CATALOG, equipmentReplacements); // modelli precedenti che coprono il posto del nuovo (data/units/equipment/replacements.json, 21/11/2026)
// esperienza delle fabbriche (21/11/2026): due modelli sono «della stessa catena» se uno precede l'altro (replacements.json) o se si riforniscono a vicenda
// (stesso gruppo di equivalenza, es. i Panzer della voce TNK-DEU-TANK): la riconversione tiene la metà dei giorni d'esperienza
// voci di classe con modelli (sameAs): l'IA non le produce (21/11/2026)
const EQUIPMENT_CLASSES_WITH_MODELS = classIdsWithModels(EQUIPMENT_CATALOG, battleV2File); // 23/11/2026: T-26, T-34 e KV sovietici sono anche modelli veri
const EQUIPMENT_RELATED = (nation, a, b) => Boolean(a && b) && (EQUIPMENT_PREDECESSORS(nation, `equipment.${b}`).includes(`equipment.${a}`)
  || EQUIPMENT_PREDECESSORS(nation, `equipment.${a}`).includes(`equipment.${b}`) || EQUIPMENT_SOURCES(nation, `equipment.${b}`).includes(`equipment.${a}`));
const EQUIPMENT_RECIPES = buildEquipmentRecipes(EQUIPMENT_CATALOG, equipmentProductionTable);
const EQUIPMENT_RECIPE_BY_EQ = new Map(EQUIPMENT_RECIPES.map((r) => [r.equipmentId, r])); // arma → ricetta (modernizzazione: armi nuove producibili)
const EQUIPMENT_NAMES = new Map(EQUIPMENT_CATALOG.entries.map((e) => [e.equipment_id, e.name_it ?? e.designation ?? e.equipment_id]));
// Prezzi dei pezzi (opzione D): priceFactor × costo dei materiali; ogni equipaggiamento diventa commerciabile
const economyData = withEquipmentPrices(economyFile, EQUIPMENT_RECIPES, equipmentProductionTable.priceFactor);
const START_ECONOMY = { nationIds: nations.map((n) => n.id), industry: initialIndustry, stocks: initialStocks, equipment: initialEquipment, cash: initialCash, economy: economyData, population: populationData, horses: horseBreeding, research: technologiesFile.initialResearch ?? null };

// Ciclo economico giornaliero (estrazione → produzione → entrata): game/economySystem.js. Dati nel bundle, funziona offline.
const GAME_CATALOG = { experience: productionExperienceFile, recipeName: (id) => EQUIPMENT_NAMES.get(String(id).replace(/^REC-/, "")) ?? null, levels: factoryLevelsFile, technologies: technologiesFile, recipes: new Map([...recipesFile.recipes, ...EQUIPMENT_RECIPES].map((r) => [r.id, r])), factories: loadIndustryCatalog({ factoriesCsv, structuresCsv, categoriesCsv, extraFactoriesCsv, extraStructuresCsv }).byId };
// Strade e ferrovie in partita (data/infrastructure.js): collegamenti tra province madri, livello di partenza e massimo; i miglioramenti sono ordini di costruzione 'infra'.
const GAME_PORTS = { levels: portLevelsFile, coastal: coastalCitiesFile.cities, base: portsBaseFile };
// scali dei cantieri navali (25/11/2026): un cantiere costruito in una sponda o in una parte di città conta per la sua provincia madre
const GAME_YARDS = { levels: slipwayLevelsFile, coastal: coastalCitiesFile.cities, historic: historicYardsByCity(shipyardsFile), motherOf: (id) => GAME_BUILD_MOTHER(id) };
const GAME_INFRA = { config: infraConfig, index: createInfraIndex(linkEdgesFile) };
const ENTITY_IDS = political.map((e) => e.id);
const entityOfProvince = (id) => entityOfProvinceId(id, ENTITY_IDS);
const gameNet = (state) => (MOVE_NET.net ? infraNet(MOVE_NET.net, GAME_INFRA.index, infraConfig, state) : null); // rete con la velocità delle strade del momento
// Costruzioni (game/construction.js): `GAME_BUILD.start(stato, nazione, ordine)` ordina; UI: ui/BuildPanel.jsx
// Ospedali (data/medical/hospital_care.json): il personale esce dal pool reclutabile; la regola delle retrovie (rules/hospitals.js isRear) non è applicata finché non esiste lo stato di guerra.
// battaglia v2 (16/11/2026): morti, dispersi, prigionieri e feriti ancora in ospedale escono dal pool reclutabile (state.casualties)
const hospitalManpower = (state, nationId) => nationManpowerPool(state, nationId, { units: unitsList(state, unitsFile.units), /* con le divisioni formate in partita (19/11/2026) */ population: state.nations[nationId].population, baseShare: populationData.recruitment.baseShare }).available - casualtyDrain(state.casualties, nationId);
function GAME_BUILD_MOTHER(id) { const n = MOVE_NET.net; if (!n) return id; return n.isCity(id) ? (n.parentOf(id) ?? id) : (n.provinceOf(id) ?? id); }
export const GAME_BUILD = createConstruction({ isCity: (id) => MOVE_NET.net?.isCity(id) === true, isSplit: (id) => (MOVE_NET.net ? MOVE_NET.net.canon(id) !== id : false), catalog: GAME_CATALOG, economy: economyData, sites: mineSites, hydro: hydroPlants, political, workersShare: populationData.workersShare.value, infra: GAME_INFRA, hospitals: { params: hospitalCare, manpowerAvailable: hospitalManpower }, ports: GAME_PORTS, shipyards: GAME_YARDS,
  // caserme (20/11/2026): nella provincia madre (una sponda o una città cliccata portano alla loro provincia madre)
  barracks: { params: barracksFile, motherOf: (id) => GAME_BUILD_MOTHER(id), provinceName: (id) => MOVE_NET.net?.name(id) ?? id } });
// Ricerca (game/research.js), sicurezza e sabotaggio (game/security.js) e IA (game/aiSecurity.js). I nemici dell'IA vengono dalla diplomazia (guerra o rapporto <= soglia), giocatore compreso.
const GAME_RESEARCH = createResearch({ technologies: technologiesFile, economy: economyData });
const TECH_INDEX = techIndex(technologiesFile);
const GAME_SECURITY = createSecurity({ security: securityFile, economy: economyData, political, presence: presenceFromEstimate(garrisonEstimateFile) });
// Diplomazia minima (30/10/2026): parametri DESIGN_DEFAULT, situazione 1936 hypothesis. Rapporti, alleanze, accessi, costi di guerra, consenso al commercio.
const GAME_DIPLOMACY = createDiplomacyGame({ config: diplomacyConfig, start: diplomacyStart, political });
const GAME_AI_DIPLOMACY = createAiDiplomacy({ diplomacy: GAME_DIPLOMACY }); // IA diplomatica: alleanze e rapporti (accessi, commercio e guerra: mancanti)
// IA passo 3 (23/11/2026): ricerca per punteggio (src/rules/aiResearch.js); le date storiche restano il minimo garantito
const aiDivisionsOf = (s, nation) => { const ids = new Set(unitsList(s, unitsFile.units).filter((u) => u.nation === nation).map((u) => u.id)); return Object.entries(s.forces?.divisions ?? {}).filter(([id]) => ids.has(id)).map(([, d]) => d); };
function aiResearchScorer(s, id, involved) {
  const n = s.nations?.[id];
  if (!n) return null;
  const researched = techsOf(n);
  const active = doctrinesOf(doctrinesFile, id, n);
  const divs = aiDivisionsOf(s, id);
  const sourcesOf = (item) => EQUIPMENT_SOURCES(id, item);
  const slots = productSlots(divs, sourcesOf);
  const need = equipmentNeeds({ divisions: divs, stocks: n.stocks, sourcesOf });
  const mine = unitsList(s, unitsFile.units).filter((u) => u.nation === id && u.category !== 'command');
  const rivals = GAME_DIPLOMACY.hostilesOf(s, id).filter((t) => s.nations[t]);
  const unlocked = (r, res, date) => recipeUnlocked(equipmentProductionTable, r, res, date, null) && !EQUIPMENT_CLASSES_WITH_MODELS.has(r.equipmentId);
  const scoreOf = (r) => modelScore(WEAPON_OF(id, `equipment.${r.equipmentId}`), r.massTonnes, battleV2File, active);
  const gains = new Map();
  const unlockGain = (t) => { if (!gains.has(t)) gains.set(t, techUnlockGain(t, { recipes: GAME_CATALOG.recipes.values(), unlocked, researched, date: s.date, slots, need, scoreOf })); return gains.get(t); };
  return (tech) => techScore(tech, {
    involved, unlockGain, doctrine: (b) => doctrineFactor(active, { branch: b }),
    rivalsHave: (t) => rivals.some((r) => techsOf(s.nations[r]).has(t)),
    categoryShare: (cats) => (mine.length ? mine.filter((u) => cats.includes(u.category)).length / mine.length : 0),
    successorsOf: (t) => technologiesFile.technologies.filter((x) => x.prerequisites.includes(t) && !researched.has(x.id)),
  });
}
const GAME_AI = createAiSecurity({ research: GAME_RESEARCH, security: GAME_SECURITY, hostilesOf: GAME_DIPLOMACY.hostilesOf, researchScorer: aiResearchScorer });
// IA del commercio (13/11/2026): compra ciò che sta per finire (game/aiTrade.js); percorsi e diplomazia come per il giocatore
const GAME_AI_TRADE = createAiTrade({ ctxOf: (s) => ({ economy: economyData, resources, net: gameNet(s), sea: GAME_SEA.sea ? GAME_SEA.sea.at(s) : null, consent: GAME_DIPLOMACY.tradeConsent }) });
// Forze (game/forcesState.js): istanze di divisione create alla partita nuova e al caricamento di un salvataggio che ancora non le ha. Germania e Regno Unito (fanteria) hanno template (29/10/2026); la fanteria britannica parte come quadro al 30%.
// Tutti i template di divisione e di brigata (20/11/2026, schema unico e scalabile: una nazione nuova non richiede di toccare questo file)
const conditionConfig = withServiceExperience(conditionConfigFile, servicesFile, unitsFile.units); // esperienza iniziale per servizio
const ALL_TEMPLATES = [...Object.values(import.meta.glob('../data/units/templates/divisione_*.json', { eager: true, import: 'default' })), ...Object.values(import.meta.glob('../data/units/templates/brigata_*.json', { eager: true, import: 'default' }))]
  .filter((t) => t?.appliesTo).sort((a, b) => (a.id < b.id ? -1 : 1));
const FORCES_CTX = { units: unitsFile.units, templates: completeTemplates(ALL_TEMPLATES), ratio: readiness.initialFillRatio.value, upgradeMap: equipmentUpgradeMap };
const withForces = (state) => GAME_DIPLOMACY.init(initForcesState(state, FORCES_CTX).state); // anche la diplomazia: stato iniziale 1936 se manca
// Rete di movimento (province + adiacenza): si carica a partita aperta; finché manca, nessun ordine può esistere, quindi il sistema non fa nulla.
const MOVE_NET = { net: null };
const GAME_SEA = { sea: null, motherOf: null }; // rotte marittime con i porti reali (game/seaState.js): si crea quando arrivano le zone di mare e le province
const INITIAL_POSITIONS = initialPositions(deploymentFile);
const UNITS_BY_ID = new Map(unitsFile.units.map((u) => [u.id, u]));
const OFFICERS_BY_ID = new Map(officersFile.officers.map((o) => [o.id, o]));
const ENTRENCH_ERRORS = validateEntrenchConfig(entrenchFile);
if (ENTRENCH_ERRORS.length) console.error('Trinceramento: configurazione non valida, uso i valori predefiniti.', ENTRENCH_ERRORS);
// bonus in battaglia per categoria: dottrina dei fucili (tecnologie) + tecnologie con `battle_bonus` (radio, ottiche, infrarossi dei corazzati, 18/11/2026)
// 21/11/2026 (fucili nello schema unico, scelte 1A-2A-3B dell'utente): niente più qualità media nazionale; il fucile semiautomatico vale per pezzo in battaglia
// (battle_v2.json → byRole). Resta il bonus di dottrina delle tecnologie dei fucili (techBonus).
const rifleTotalBonus = (state, nation, category) => rifleTechBonus(smallArmsFile, category, techsOf(state.nations?.[nation])) + techBattleBonus(technologiesFile, category, techsOf(state.nations?.[nation]));
const onEquipmentLost = (state) => state; // 21/11/2026: la qualità media nazionale dei fucili non esiste più (le perdite stanno nelle voci delle divisioni)
// proiettili perforanti (TECH-AMMO-AP, 13/11/2026): massimo dalla tecnologia, copertura del tungsteno dall'economia (nation.apCoverage, assente = 0: niente munizioni prodotte con tungsteno)
const AP_TECH = (technologiesFile.technologies ?? []).find((t) => t.id === 'TECH-AMMO-AP');
const AP_MAX = AP_TECH?.unlocks?.find((x) => x.kind === 'ap_rounds')?.vsArmorMax ?? 0;
const apRounds = (state, nation) => { const n = state.nations?.[nation]; return n && AP_MAX > 0 && techsOf(n).has('TECH-AMMO-AP') ? { max: AP_MAX, coverage: n.apCoverage ?? 0 } : null; };
// Terreno e fiumi in battaglia (16/11/2026): numeri in data/units/terrain_combat.json (ipotesi di bilanciamento); il terreno (data/terrain.json) e i fiumi tra
// posti confinanti (data/military/river_crossings.json) si caricano insieme alla rete di movimento. Finché mancano, la battaglia vale come prima (tutto ×1).
const GAME_GROUND = { terrain: null, rivers: null };
const TERRAIN_COMBAT_ERRORS = validateTerrainCombat(terrainCombatFile);
// Battaglia v2 (16/11/2026, data/units/battle_v2.json: ipotesi di bilanciamento): potenza di fuoco dalle armi, coesione, fronte, rifornimenti, perdite divise.
// Con un file non valido la battaglia resta quella di prima.
const BATTLE_V2_ERRORS = validateBattleV2(battleV2File);
const FUEL_OF_CATEGORY = { motorized: 'infantry_motorized', mechanized: 'infantry_motorized', armored: 'armor' };
const fuelTonnes = (id) => fuelConsumptionFile.categories.find((c) => c.id === id)?.operational ?? 0;
const BATTLE_V2_CTX = BATTLE_V2_ERRORS.length ? {} : {
  battleCfg: battleV2File,
  rawFirepower: (state, u) => { const d = state.forces?.divisions?.[u.id]; return rawFirepower(d?.items, (k) => WEAPON_OF(u.nation, k), battleV2File, d?.items?.['manpower.war']?.effective ?? 0, { year: fleetYearOf(state, d), resolve: (id) => WEAPON_OF(u.nation, `equipment.${id}`) }); }, // 21/11/2026 (decisione dell'utente): i carri non registrati come modello sono quelli d'inizio partita (fleetMix dell'anno d'inizio), non dell'anno di formazione o del cambio di template; i carri migliorano solo con la produzione e la modernizzazione (pezzi registrati in `models`)
  conditionCfg: conditionConfig, // morale ed esperienza: letti da state.conditions e mossi dalla battaglia
  hasCommander: (state, id) => chainOf(state.orbat ?? createOrbatState(), id).some((c) => Boolean(state.commanders?.assignments?.[c])),
  ammoNeed: (u, phase) => dailyAmmo(ammoConsumptionFile, DIVISION_AMMO_CATEGORY[u.category], phase) ?? 0,
  fuelNeed: (u) => fuelTonnes(FUEL_OF_CATEGORY[u.category]),
};
// Chi controlla un posto (17/11/2026): per le ricette legate a una provincia (carri cechi: Boemia). Con la rete del movimento vale la regola delle
// sponde (provinceController); prima che la rete sia caricata, il controllo scritto nello stato e poi il proprietario del 1936.
const placeControllerOf = (state, p) => (MOVE_NET.net ? provinceController(state, MOVE_NET.net, p) : state.provinces?.[p]?.controller ?? controllerOf(ownerFromPlaceId(p), state.control));
const controlFn = (state) => (p) => placeControllerOf(state, p);
// Velocità di marcia secondo i veicoli effettivi (18/11/2026): una divisione motorizzata senza autocarri marcia a piedi (20 km/g), con tutti
// gli autocarri previsti alla velocità della sua categoria; divisioni senza veicoli nel template: velocità della categoria, come prima.
// genio (19/11/2026): le divisioni dei modelli storici hanno il loro Pionier-Bataillon; quelle dei modelli del giocatore solo se lo comprendono
const ENGINEER_MODULES = new Set(ALL_MODULES.filter((m) => m.type === 'engineer').map((m) => m.id));
// formazione di divisioni (19/11/2026): province dove formarle = deposito della nazione e province delle sue divisioni nel 1936, se ancora sue
const homeProvinces = (state, nation, nameOf) => {
  // caserme (20/11/2026): per le nazioni con caserme si sceglie la caserma; le occupate o perse restano in elenco ma non si possono scegliere
  if (barracksEnabled(barracksFile, nation)) return barracksRows(state, barracksFile, nation, placeControllerOf).map((b) => ({ id: b.provinceId, disabled: b.free === 0,
    name: `${b.name} · ${nameOf(b.provinceId)} · ${b.levelName}${!b.controlled ? ' · persa' : b.free === 0 ? ` · occupata fino al ${b.busy[0].until.split('-').reverse().join('/')}` : ''}` })).sort((a, b) => (a.disabled - b.disabled) || ((b.id === depotsFile.nations?.[nation]?.province) - (a.id === depotsFile.nations?.[nation]?.province)) || a.name.localeCompare(b.name, 'it')); // prima la caserma della capitale
  const ids = []; const dep = depotsFile.nations?.[nation]?.province; if (dep) ids.push(dep);
  for (const w of Object.values(raiseRulesFile.variants ?? {})) if (w.nation === nation && !ids.includes(w.depot)) ids.push(w.depot); // deposito delle divisioni indiane (24/11/2026)
  for (const u of unitsFile.units) if (u.nation === nation) { const p = INITIAL_POSITIONS.get(u.id); if (p && !ids.includes(p)) ids.push(p); }
  const mine = ids.filter((p) => placeControllerOf(state, p) === nation);
  return mine.map((id, i) => ({ id, name: `${nameOf(id)}${i === 0 && id === dep ? ' (deposito)' : ''}` })).sort((a, b) => (a.id === dep ? -1 : b.id === dep ? 1 : a.name.localeCompare(b.name, 'it')));
};
const raisePool = (state, nation) => availableManpower(state, nation, hospitalManpower(state, nation));
const raiseCtx = (state, nation) => ({ modules: ALL_MODULES, rules: raiseRulesFile, pool: raisePool(state, nation), units: unitsList(state, unitsFile.units), conditionCfg: conditionConfig, barracks: { params: barracksFile, controllerOf: placeControllerOf } });
// più divisioni in una volta (caserme): la prima nella caserma scelta, le altre nella prima caserma libera
const raiseProvinceFor = (state, nation, province) => (barracksEnabled(barracksFile, nation) ? (pickBarracks(barracksRows(state, barracksFile, nation, placeControllerOf), province, { anywhere: true })?.provinceId ?? province) : province);
const trainingList = (state, nation) => Object.entries(state.forces?.divisions ?? {}).filter(([, d]) => d.training && state.date < d.training.until).map(([id, d]) => {
  const u = unitOf(state, id, UNITS_BY_ID); if (!u || u.nation !== nation) return null;
  // dotazione: media delle quote di ogni arma (un pezzo d'artiglieria pesa come un tipo, non come un fucile)
  const r = Object.entries(d.items).filter(([k, it]) => k.startsWith('equipment.') && it.planned > 0).map(([, it]) => Math.min(1, it.effective / it.planned));
  return { id, name: u.name, category: u.category, until: d.training.until, fill: r.length ? Math.round((r.reduce((x, y) => x + y, 0) / r.length) * 100) : 100 };
}).filter(Boolean).sort((a, b) => (a.until < b.until ? -1 : 1));
const divisionHasEngineers = (state, u) => { const d = state.designs?.byId?.[state.forces?.divisions?.[u.id]?.templateId]; return d ? d.modules.some(([id]) => ENGINEER_MODULES.has(id)) : true; };
// riorganizzazione sui modelli dell'editor: voci rimaste fuori tornano in magazzino solo se sono equipaggiamenti del catalogo o cavalli
const designCtx = (state, id) => ({ modules: ALL_MODULES, unit: unitOf(state, id, UNITS_BY_ID), upgradeMap: equipmentUpgradeMap, isStockItem: (p) => p === 'horses' || (p.startsWith('equipment.') && EQUIPMENT_NAMES.has(p.slice('equipment.'.length))) });
const marchSpeedOfUnit = (state, u) => vehicleMarchSpeed(state.forces?.divisions?.[u.id]?.items, DEFAULT_MARCH, marchSpeed(u.category));
const THEATER_CTX = { ...BATTLE_V2_CTX, marchSpeedOf: marchSpeedOfUnit, terrainCfg: TERRAIN_COMBAT_ERRORS.length ? undefined : terrainCombatFile, terrainOf: (mother) => GAME_GROUND.terrain?.province?.[mother] ?? null, riverBetween: (a, b) => GAME_GROUND.rivers?.between(a, b) ?? null, hasEngineers: divisionHasEngineers, apRounds, equipmentFactor: (state, u) => fillOf(state, u.id, u.nation).factor, onEquipmentLost, rifleBonus: (state, u) => rifleTotalBonus(state, u.nation, u.category), crewFactor: (state, u) => 1 + crewQualityBonus(crewQualityFile, u.nation, state.date, u.category) /* qualità degli equipaggi (23/11/2026): fattore, anche negativo */, getNet: gameNet, unitsById: UNITS_BY_ID, deploymentDoc: deploymentFile, initial: INITIAL_POSITIONS, entrenchCfg: ENTRENCH_ERRORS.length ? undefined : { maxBonus: entrenchFile.maxBonus, rampDays: entrenchFile.rampDays, curve: entrenchFile.curve } };
const GAME_SYSTEMS = [
  createEventsSystem({ events: eventsFile }), // eventi storici (18/11/2026): prima dell'attivazione, così una riorganizzazione cambia subito il template
  createForcesActivationSystem({ ...FORCES_CTX, poolOf: (s, n) => availableManpower(s, n, hospitalManpower(s, n)) }), // «stesse regole» (19/11/2026): le divisioni formate dopo l'inizio prendono dal bacino e dal magazzino; // dal 1/9/1939 (Francia) e 1/6/1940 (Italia) le divisioni di fanteria ricevono la dotazione del loro template
  (state) => createMobilizationSystem({ units: unitsList(state, unitsFile.units), laws: mobilizationLaws, movement: { net: (st) => (MOVE_NET.net ? gameNet(st) : null), deploymentDoc: deploymentFile } })(state), // 04/11/2026: la mobilitazione francese scatta con la guerra Germania-Polonia; i quadri ricevono rinforzi (unità del giocatore incluse); guarnigione Maginot
  (state) => commandersSystem({ units: unitsList(state, unitsFile.units), officers: officersFile.officers })(state), // comandi creati dal giocatore inclusi
  createConditionSystem(conditionConfig),
  (state) => (MOVE_NET.net ? createMovementSystem(gameNet(state))(state) : state),
  (state) => completeFormations(state, { date: state.date, catalog: UNITS_BY_ID }), // comandi creati dal giocatore: completano alla data prevista
  (state) => createCommandDistanceSystem({ net: gameNet(state), orbat: state.orbat ?? createOrbatState(), unitsById: unitsView(state, UNITS_BY_ID), initial: INITIAL_POSITIONS, cfg: conditionConfig })(state), // distanza dal comando: prontezza persa e recuperata (src/rules/commandDistance.js)
  createAiWarSystem(THEATER_CTX), // IA di guerra: difesa e attacco delle nazioni non tue (solo se in guerra)
  createTheaterSystem(THEATER_CTX), // guerra, incarichi di teatro, battaglie e conquista
  createFacilityCaptureSystem({ controllerOf: placeControllerOf, damage: facilityPlacementFile.captureDamage, isEnemy: (s, a, b) => atWar(s.war, a, b) }), // impianti conquistati: passano al nemico danneggiati (21/11/2026)
  createCasualtySystem({ params: hospitalCare }),
  createPromotionSystem({ doc: servicesFile, unitsOf: (state) => unitsList(state, unitsFile.units), conditionCfg: conditionConfig }), // Guardie: 3 vittorie dal 18/9/1941 (20/11/2026) // feriti di battaglia negli ospedali: guariti al pool, morti ai caduti (battaglia v2)
  GAME_DIPLOMACY.diplomacyDay, GAME_AI_DIPLOMACY.aiDiplomacyDay, // rapporti (guerra, commercio) e contratti vietati: prima del commercio
  GAME_BUILD.constructionDay,
  createEconomySystem({ controllerOf: placeControllerOf, nationIds: START_ECONOMY.nationIds, catalog: GAME_CATALOG, economy: economyData, baseline: extractionBaseline, hydro: hydroPlants, political, cash: initialCash, sites: mineSites, livestock: { fertilizer: fertilizerData, horses: horseBreeding } }),
  // Modernizzazione dei battaglioni (21/11/2026, logica delle dotazioni fase 2): versione più recente con data, tecnologia e armi nuove producibili;
  // prima dei rinforzi, che portano i pezzi nuovi dal magazzino e riportano i vecchi
  createModernizationSystem({ units: unitsFile.units, templates: FORCES_CTX.templates, modules: ALL_MODULES, predecessorsOf: EQUIPMENT_PREDECESSORS,
    researchedOf: (s, nation) => techsOf(s.nations?.[nation]), producible: (s, nation, id) => { const r = EQUIPMENT_RECIPE_BY_EQ.get(id); const t = techsOf(s.nations?.[nation]); return Boolean(r) && groupUnlocked(equipmentProductionTable, r.group, t) && recipeLockReasons(r, { date: s.date, researched: t }).length === 0; } }),
  // Rinforzi automatici (03/11/2026): dal pool e dalle scorte alle divisioni con rinforzo attivo; partenza dal deposito (capitale), solo via terra su province proprie. Senza rete caricata non fa nulla.
  (state) => (MOVE_NET.net ? createReinforcementSystem({ units: unitsList(state, unitsFile.units), sourcesOf: EQUIPMENT_SOURCES, fallbackOf: EQUIPMENT_PREDECESSORS, priorityOf: (nation) => servicePriority(servicesFile, unitsList(state, unitsFile.units), nation, state), poolOf: (s, n) => availableManpower(s, n, hospitalManpower(s, n)), routeOf: (s, nation, unitId) => depotRoute({ net: gameNet(s), depots: depotsFile, positionOf: (u) => positionOf(s.movement, INITIAL_POSITIONS, u), canEnter: (n) => (m) => provinceController(s, gameNet(s), m) === n, originsOf: (n) => barracksOrigins(s, barracksFile, n, placeControllerOf), sea: GAME_SEA.sea ? { context: GAME_SEA.sea.at(s), motherOf: GAME_SEA.motherOf } : null }, nation, unitId) })(state) : state),
  createTradeSystem({ resources, getNet: gameNet, getSea: (state) => (GAME_SEA.sea ? GAME_SEA.sea.at(state) : null) }), // commercio v1: contratti via terra e via mare con i porti reali (consegne e partenze); nessuna interfaccia ancora
  GAME_RESEARCH.researchDay,
  createRetoolSystem({ recipes: GAME_CATALOG.recipes, factories: GAME_CATALOG.factories, table: equipmentProductionTable, techsOf, controllerOf: controlFn, sourcesOf: EQUIPMENT_SOURCES, experience: productionExperienceFile, relatedOf: EQUIPMENT_RELATED, classIds: EQUIPMENT_CLASSES_WITH_MODELS,
    scoreOf: (nation, n, r) => modelScore(WEAPON_OF(nation, `equipment.${r.equipmentId}`), r.massTonnes, battleV2File, doctrinesOf(doctrinesFile, nation, n)), // IA passo 2 (23/11/2026)
    divisionsOf: (s, nation) => { const ids = new Set(unitsList(s, unitsFile.units).filter((u) => u.nation === nation).map((u) => u.id)); return Object.entries(s.forces?.divisions ?? {}).filter(([id]) => ids.has(id)).map(([, d]) => d); } }), // linee riservate ai modelli futuri; IA: riconversione mensile (20/11/2026)
  createHistoricalTechSystem(historicalTechFile), // nazioni dell'IA: tecnologie alle date storiche (19/11/2026); il giocatore le ricerca
  GAME_SECURITY.securityDay,
  GAME_AI.aiDay,
  GAME_AI_TRADE.aiTradeDay,
];

const RESOURCE_NAMES = new Map(resources.map((r) => [r.id, r.name])); // nomi italiani anche dei prodotti (acciaio, gomma lavorata, ...)
const BUILD_CTX = { controllerOf: controlFn, equipmentTable: equipmentProductionTable, build: GAME_BUILD, catalog: GAME_CATALOG, sites: mineSites, economy: economyData, hospitals: hospitalCare, barracks: { enabled: (n) => barracksEnabled(barracksFile, n), option: (st, n, p) => barracksBuildOption(st, barracksFile, n, p, GAME_BUILD_MOTHER) }, resourceLabel: (id) => RESOURCE_META[id]?.label ?? RESOURCE_NAMES.get(id) ?? id };

const NATIONS_WITH_UNITS = new Set(unitsFile.units.map((u) => u.nation)); // nazioni con unità nel catalogo: i possibili avversari
// nomi: prima l'elenco delle nazioni (comprende chi nasce dopo il 1/1/1936, es. il Mengjiang), poi i territori del 1936
const NATION_NAMES = { ...Object.fromEntries(nations.map((n) => [n.id, n.name])), ...Object.fromEntries(political.map((e) => [e.id, e.name])) };
// chi controlla ogni territorio nel 1936 (colonie, protettorati, mandati): decide il colore politico
const NATION_CONTROL = Object.fromEntries(political.map((e) => [e.id, e.controller ?? e.id]));

// Tre schermate: partita (nuova/continua), mappa strategica (province del 1936) e stato dei dati.
// La partita oggi fa solo scorrere il tempo (src/game/engine.js): le altre meccaniche non sono ancora implementate.
export default function App() {
  const [tab, setTab] = useState('game');
  const [game, setGame] = useState(null);
  const [clock, setClock] = useState(initialClock); // { running, speed }: tre pulsanti (indietro, pausa, avanti), vedi src/game/speed.js
  const { running, speed } = clock;
  const setRunning = (fn) => setClock((c) => ({ ...c, running: typeof fn === 'function' ? fn(c.running) : fn }));
  const [notice, setNotice] = useState(null);
  const store = useMemo(() => { const st = browserStorage(); return st ? createSaveStore(st) : null; }, []);
  const [saves, setSaves] = useState({ auto: null, manual: null });
  const refreshSaves = useCallback(() => setSaves({ auto: store?.info('auto') ?? null, manual: store?.info('manual') ?? null }), [store]);
  useEffect(() => { refreshSaves(); }, [refreshSaves]);
  const gameRef = useRef(null);
  gameRef.current = game;
  const { provinces, status: provincesStatus, error: provincesError, progress: provincesProgress } = useProvinces();
  // SVG: fiumi e laghi si caricano subito (come prima). Canvas (prototipo): dopo la comparsa delle province, per non rallentare la prima schermata
  // Sulla schermata di scelta della nazione non si carica e non si costruisce nulla della mappa (modello di ~770 mila vertici,
  // fiumi, mari, collegamenti): il telefono resta libero per la ruota. Il lavoro parte quando c'è una partita o si apre la mappa.
  const mapWanted = game !== null || tab === 'map';
  const [mapReady, setMapReady] = useState(true); // false da quando parte una partita fino a mappa disegnata: copertura con la bandiera
  const [coverGiveUp, setCoverGiveUp] = useState(false);
  const [readyKey, setReadyKey] = useState(0); // cresce a ogni richiesta di copertura (avvio partita, cambio livello): la mappa ricomincia a controllare se è pronta
  // Precaricamento (deciso in chat 27/10/2026): all'apertura si scaricano i dati di TUTTE le mappe, così a partita iniziata il cambio livello
  // non rimostra la bandiera. Si scarica e si legge soltanto: il modello pesante della mappa si costruisce dopo la scelta della nazione.
  const { rivers, riversGeo, lakes, status: waterStatus } = useWaterData(true);
  const { file: seaFile, status: seaStatus } = useSeaData(true);
  const linksRaw = useLinks(USE_CANVAS);
  const [showTransport, setShowTransport] = useState(false);
  // dimensione dei segnalini: preferenza di questo browser (salvata se il browser lo consente, altrimenti vale per la sessione)
  const [unitSize, setUnitSize] = useState(() => { try { const v = globalThis.localStorage?.getItem('gsww.unitSize'); return UNIT_SIZES.some((o) => o.id === v) ? v : 'medium'; } catch { return 'medium'; } });
  const changeUnitSize = (id) => { setUnitSize(id); try { globalThis.localStorage?.setItem('gsww.unitSize', id); } catch { /* memoria bloccata: resta per questa sessione */ } };
  const [showYards, setShowYards] = useState(false); // cantieri navali sulla mappa: opzione propria, accendibile anche senza i porti
  const [showBuildings, setShowBuildings] = useState(true); // edifici e lavori in corso sulla mappa (21/11/2026): accesi all'avvio
  const [showPorts, setShowPorts] = useState(false); // porti e cantieri sulla mappa: opzione indipendente dal livello, come le strade
  // collegamenti con i gradini della PARTITA (livello di partenza o migliorato): la mappa e le regole usano lo stesso dato. Se le province non corrispondono al grafo non si applica nulla.
  const links = useMemo(() => {
    if (!linksRaw || !provinces) return linksRaw;
    const ids = provinces.features.map((f) => f.properties.id);
    if (idsChecksum(ids) !== linksRaw.checksum) return linksRaw;
    const mother = new Map(provinces.features.map((f) => [f.properties.id, f.properties.parentProvince ?? f.properties.id]));
    return applyLinkLevels(linksRaw, { provinceIds: ids, motherOf: (id) => mother.get(id), index: GAME_INFRA.index, state: game });
  }, [linksRaw, provinces, game?.infrastructure]); // eslint-disable-line react-hooks/exhaustive-deps
  const transport = showTransport ? links : null;
  const labelData = useLabelData(true);
  const land = useLandBase(USE_CANVAS);
  const [layer, setLayer] = useState('political');
  const [toolsHost, setToolsHost] = useState(null); // contenitore in barra dove la mappa mette livelli e zoom (una sola barra in alto)
  const citiesRaw = useCities(USE_CANVAS);
  // le città sono province a parte: entrano nello stesso modello e sono cliccabili come le altre
  const cities = useMemo(() => (citiesRaw ? markCapitals(citiesRaw, nations) : null), [citiesRaw]);
  // terreno e risorse arrivano già all'apertura: il modello della mappa si costruisce una volta sola, dopo la scelta della nazione
  const terrain = useTerrain(USE_CANVAS);
  const provinceResources = useProvinceResources(true);
  const preloadItems = useMemo(() => (USE_CANVAS ? [
    { label: 'Fiumi e laghi', done: waterStatus !== 'loading' },
    { label: 'Mari e rotte', done: seaStatus !== 'loading' },
    { label: 'Città', done: citiesRaw !== null },
    { label: 'Nomi', done: labelData !== null },
    { label: 'Terra di base', done: land !== null },
    { label: 'Terreno', done: terrain !== null },
    { label: 'Risorse', done: provinceResources !== null },
    { label: 'Collegamenti', done: links !== null },
  ] : []), [waterStatus, seaStatus, citiesRaw, labelData, land, terrain, provinceResources, links]);
  const [preloadGaveUp, setPreloadGaveUp] = useState(false);
  useEffect(() => {
    if (provincesStatus !== 'ready' || preloadGaveUp) return undefined;
    const id = setTimeout(() => setPreloadGaveUp(true), PRELOAD_GIVE_UP_MS); // un file che non arriva non deve bloccare l'apertura
    return () => clearTimeout(id);
  }, [provincesStatus, preloadGaveUp]);
  const appReady = preloadComplete({ provincesReady: provincesStatus === 'ready', items: preloadItems, gaveUp: preloadGaveUp });
  const openProgress = preloadProgress(provincesProgress, preloadItems);
  const provincesWithCities = useMemo(() => withTerrain(withCities(provinces && markCapitalsInCollection(provinces, nations), cities), terrain), [provinces, cities, terrain]);
  const seaById = useSeaIndex(seaFile);
  const [showSeas, setShowSeas] = useState(true);
  const [seaId, setSeaId] = useState(null);
  const [provinceId, setProvinceId] = useState(null);
  const [showRivers, setShowRivers] = useState(true);
  // Il pannello dei dati è nascosto: toccando una provincia, città o zona di mare compare solo il pulsante «i»;
  // il pannello si apre toccandolo. Se è già aperto, toccare un'altra voce ne aggiorna il contenuto; toccare il vuoto lo chiude.
  const [infoOpen, setInfoOpen] = useState(false);
  const provinceData = useProvinceData(game !== null || infoOpen); // scaricati all'avvio della partita (o alla prima apertura del pannello), non a ogni selezione
  const linkStats = useMemo(() => (infoOpen && links && provinces ? provinceLinkStats(links, provinces.features.map((f) => f.properties)) : null), [infoOpen, links, provinces]);
  const [armySel, setArmySel] = useState(null); // { province, nation } del segnalino toccato
  const [armyChecked, setArmyChecked] = useState(() => new Set());
  const [armyNotice, setArmyNotice] = useState(null);
  const [moveNet, setMoveNet] = useState(null);
  const [moveMode, setMoveMode] = useState(false); // true dopo «Muovi» nel menu radiale: il prossimo tocco su una provincia è la destinazione
  const [infoSheet, setInfoSheet] = useState(false); // scheda completa: true = unità del segnalino; { unitId, attach } = una unità, con «Inquadra in…» aperto se attach
  const [command, setCommand] = useState(null); // { selected, notice } quando il pannello Comando (catena di comando) è aperto
  const [editor, setEditor] = useState(null); // { notice, resume } quando la schermata Divisioni (editor a moduli) è aperta: la partita è in pausa
  const openEditor = () => { setOrderTo(null); setCommand(null); setTheater(null); setArmySel(null); setEditor({ notice: null, resume: clock.running }); setRunning(false); };
  const closeEditor = () => { const resume = editor?.resume; setEditor(null); if (resume) setRunning(true); };
  const [theater, setTheater] = useState(null); // { draft: null | { kind, provinces: [], units: [] }, notice } quando il pannello Teatro è aperto
  const [orderTo, setOrderTo] = useState(null); // { ids, back, note }: ordine di marcia dallo Stato maggiore in attesa della destinazione sulla mappa
  // Marcia (o attacco, se la destinazione è nemica) di un insieme di unità verso la provincia o città toccata, ognuna dalla propria posizione.
  // Ritorna { msg, done }: done è falso solo se l'attacco non è partito (l'ordine resta in attesa).
  const sendUnits = (unitIds, id) => {
    const item = mapItems.find((i) => i.id === id);
    const to = moveNet.has(id) ? id : (item ? (item.props.parentProvince ?? item.props.id) : id); // una città è una destinazione a sé
    const intent = moveIntent(game, moveNet, to);
    if (intent.kind === 'attack') { // «Muovi» verso una provincia nemica è un attacco: le unità che possono combattere partono con un incarico
      const ids = unitIds.filter((uid) => { const u = unitOf(game, uid, UNITS_BY_ID); return u && isFighter(game, u); });
      try {
        // i teatri lavorano per provincia madre (fase 1 delle sponde): l'attacco è alla provincia, verso la sua sponda principale
        const a = playerAssign(game, { kind: 'attack', provinces: [moveNet.provinceOf?.(to) ?? to], units: ids, ctx: theaterCtx });
        setGame(a.state);
        return { done: true, msg: `Attacco a ${moveNet.name(to)} (${a.id}): ${ids.length} ${ids.length === 1 ? 'unità si muove' : 'unità si muovono'}; parte quando le forze bastano (vedi «Teatro»).` };
      } catch (e) { return { done: false, msg: e.message }; }
    }
    const movers = unitIds.map((uid) => unitOf(game, uid, UNITS_BY_ID)).filter(Boolean).map((u) => ({ id: u.id, category: u.category, speed: marchSpeedOfUnit(game, u) }));
    const r = orderMove(game, { units: movers, to, nation: game.player, deploymentDoc: deploymentFile, net: infraNet(moveNet, GAME_INFRA.index, infraConfig, game) });
    if (r.moved.length) setGame(r.state);
    const slowest = r.moved.reduce((m, x) => Math.max(m, x.days), 0);
    const why = { no_route: 'nessun percorso su territorio tuo', same_province: 'già lì', unknown_position: 'posizione sconosciuta' };
    return { done: true, msg: `${r.moved.length ? `${r.moved.length} unità in marcia verso ${moveNet.name(to)} (fino a ${slowest} giorni). ` : ''}${r.failed.length ? `${r.failed.length} non partite: ${[...new Set(r.failed.map((f) => why[f.reason] ?? f.reason))].join(', ')}.` : ''}` };
  };
  // destinazione di un ordine: con un segnalino proprio aperto e unità spuntate, il tocco su una provincia è un ordine di marcia
  const selectProvince = (id) => {
    if (id != null && hqMove && game && moveNet) { // destinazione di un ordine di marcia per un comando
      const hq = unitOf(game, hqMove, UNITS_BY_ID);
      const item = mapItems.find((i) => i.id === id);
      const to = moveNet.has(id) ? id : (item ? (item.props.parentProvince ?? item.props.id) : id);
      setHqMove(null);
      if (!hq || hq.nation !== game.player) { setArmyNotice('Puoi muovere solo i comandi della tua nazione.'); return; }
      const start = commandPosition({ state: game, initial: INITIAL_POSITIONS, orbat: game.orbat ?? createOrbatState(), unitsById: unitsView(game, UNITS_BY_ID), id: hqMove });
      const r = orderCommandMove(game, { unitId: hqMove, to, nation: game.player, net: infraNet(moveNet, GAME_INFRA.index, infraConfig, game), initial: INITIAL_POSITIONS, startProvince: start });
      if (r.ok) { setGame(r.state); setArmyNotice(`${hq.name} in marcia verso ${moveNet.name(to)} (${r.days} giorni).`); } else setArmyNotice(`Il comando non può muoversi lì (${r.reason}).`);
      return;
    }
    if (id != null && theater?.draft && moveNet) {
      const item = mapItems.find((i) => i.id === id);
      const mother = item ? (item.props.parentProvince ?? item.props.id) : id;
      setTheater((t) => { const ps = t.draft.provinces; return { ...t, notice: null, draft: { ...t.draft, provinces: ps.includes(mother) ? ps.filter((x) => x !== mother) : [...ps, mother] } }; });
      return;
    }
    if (id != null && orderTo && game && moveNet) { // destinazione di un ordine dato dallo Stato maggiore alle divisioni spuntate
      const r = sendUnits(orderTo.ids, id);
      if (r.done) { const back = orderTo.back; setOrderTo(null); setCommand({ selected: back, notice: r.msg }); } else setOrderTo((o) => ({ ...o, note: r.msg }));
      return;
    }
    if (id != null && armySel && moveMode && game && armySel.nation === game.player && armyChecked.size > 0 && moveNet) {
      const r = sendUnits([...armyChecked], id);
      if (r.done) setMoveMode(false);
      setArmyNotice(r.msg);
      return;
    }
    setProvinceId(id); setSeaId(null); if (id == null) setInfoOpen(false);
  };
  // tocco su un porto del livello Porti: si apre la scheda della città portuale (se è sulla mappa), altrimenti quella della provincia
  const selectPort = ({ province, cittaId }) => selectProvince(mapItems.some((i) => i.id === cittaId) ? cittaId : province);
  useEffect(() => { if (!armySel) { setMoveMode(false); setInfoSheet(false); } }, [armySel]);
  const selectUnits = (g) => { if (theater?.draft) return; setOrderTo(null); setCommand(null); setMoveMode(false); setInfoSheet(false); setArmySel(g); setArmyChecked(new Set()); setArmyNotice(null); setProvinceId(null); setSeaId(null); setInfoOpen(false); };
  const toggleArmy = (uid) => setArmyChecked((s) => { const n = new Set(s); if (n.has(uid)) n.delete(uid); else n.add(uid); return n; });
  const selectSea = (id) => { setSeaId(id); setProvinceId(null); if (id == null) setInfoOpen(false); };
  const [pwa, setPwa] = useState({ offlineReady: false, updateAvailable: false, error: null });
  const [applyUpdate, setApplyUpdate] = useState(null);

  const mapItems = useMemo(() => (provincesWithCities && mapWanted ? (USE_CANVAS ? buildCanvasModel(provincesWithCities) : buildMapModel(provinces)).items : []), [provincesWithCities, provinces, mapWanted]);
  // nome leggibile di una provincia (anche madre) per code e liste; se manca, l'id
  // nomi di province, sponde e zone di città (una marcia verso una città mostrava l'id grezzo, es. P_DEU_COLONIA_CITTA_P1)
  const provinceName = useMemo(() => { const m = new Map(); for (const f of [...(provinces?.features ?? []), ...(cities ?? [])]) { const pr = f.properties; if (pr?.name) { m.set(f.id ?? pr.id, pr.name); if (pr.parentProvince && !m.has(pr.parentProvince)) m.set(pr.parentProvince, String(pr.name).replace(/ \(sponda [^)]+\)$/, '')); } } return (id) => m.get(id) ?? id; }, [provinces, cities]);
  const selectedItem = mapItems.find((i) => i.id === provinceId) ?? null;
  // ordini di costruzione del giocatore: le regole sono in GAME_BUILD, qui si applica solo il risultato e si riferisce l'esito
  const placeOrder = (order) => {
    const r = GAME_BUILD.start(game, game.player, order);
    if (!r.ok) return { ok: false, text: describeBuildFailure(r, techName) };
    setGame(r.state);
    return { ok: true, text: 'Ordine avviato: costi pagati, il cantiere è in corso.' };
  };
  // produzione di equipaggiamenti: la regola è setFacilityRecipe (pura, lancia un Error col motivo); qui si applica il risultato
  const changeRecipe = (facilityId, recipeId) => {
    try {
      setGame(setFacilityRecipe(game, game.player, facilityId, recipeId, { catalog: GAME_CATALOG, table: equipmentProductionTable, researched: techsOf(game.nations[game.player]), controllerOf: controlFn(game), experience: productionExperienceFile, relatedOf: EQUIPMENT_RELATED }));
      return { ok: true, text: 'Ricetta cambiata: la produzione riparte da zero.' };
    } catch (e) { return { ok: false, text: e.message }; }
  };
  // ricerca e sicurezza: le regole sono in GAME_RESEARCH e GAME_SECURITY, qui si applica solo il risultato e si riferisce l'esito
  const techName = useMemo(() => { const m = new Map(technologiesFile.technologies.map((t) => [t.id, t.name_it])); return (id) => m.get(id) ?? id; }, []);
  const secCtx = useMemo(() => ({
    security: GAME_SECURITY, cfg: securityFile, techName,
    nationName: (id) => NATION_NAMES[id] ?? id,
    facilityName: (type) => GAME_CATALOG.factories.get(type)?.name_it ?? type,
    placeName: (id) => (String(id).startsWith('P_') ? provinceName(id) : NATION_NAMES[id] ?? id),
  }), [techName, provinceName]);
  const applyOrder = (r, okText) => {
    if (!r.ok) return { ok: false, text: describeOrderFailure(r, { techName }) };
    setGame(r.state);
    return { ok: true, text: okText };
  };
  const researchRows = useMemo(() => (game ? GAME_RESEARCH.listFor(game, game.player) : null), [game]);
  const securityView = useMemo(() => (game ? securitySummary(game, game.player, { ...secCtx, state: game }) : null), [game, secCtx]);
  // commercio: il giocatore è una delle due parti; il percorso usa la rete di movimento e le rotte marittime con i porti reali (se già caricate)
  const tradeGoodList = useMemo(() => tradeGoods(economyData, resources), []);
  const tradeCtx = () => ({ economy: economyData, resources, net: gameNet(game), sea: GAME_SEA.sea ? GAME_SEA.sea.at(game) : null, consent: GAME_DIPLOMACY.tradeConsent });
  // porti scelti: «myPort» è del giocatore, «partnerPort» della controparte; chi vende parte da fromPort, chi compra arriva a toPort
  const orderOf = (o) => {
    const sell = o.direction === 'sell';
    return { seller: sell ? game.player : o.partner, buyer: sell ? o.partner : game.player, fromPort: (sell ? o.myPort : o.partnerPort) || null, toPort: (sell ? o.partnerPort : o.myPort) || null };
  };
  const portChoices = useCallback((nationId) => {
    const ctx = GAME_SEA.sea && game ? GAME_SEA.sea.at(game) : null;
    if (!ctx || !nationId) return [];
    const seen = new Map();
    for (const p of ctx.allPortsOf(nationId)) if (!seen.has(p.province)) seen.set(p.province, { province: p.province, label: provinceName(p.province) });
    return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label, 'it'));
  }, [game, seaFile, provinceName]); // eslint-disable-line react-hooks/exhaustive-deps
  const myPortList = useMemo(() => portChoices(game?.player), [portChoices]); // eslint-disable-line react-hooks/exhaustive-deps
  const previewTradeOrder = useCallback((o) => previewTrade(game, { ...orderOf(o), good: o.good, perDay: o.perDay, days: o.days, mode: o.mode }, tradeCtx()), [game, moveNet, seaFile]); // eslint-disable-line react-hooks/exhaustive-deps
  const openTrade = (o) => {
    const r = openTradeContract(game, { ...orderOf(o), good: o.good, perDay: o.perDay, days: o.days, mode: o.mode }, tradeCtx());
    if (!r.ok) return { ok: false, text: describeTradeFailure(r.reason) };
    setGame(r.state);
    return { ok: true, text: `Contratto ${r.contract.id} aperto: parte domani.` };
  };
  const cancelTrade = (id) => { const r = cancelTradeContract(game, id); if (!r.ok) return { ok: false, text: describeTradeFailure(r.reason) }; setGame(r.state); return { ok: true, text: `Contratto ${id} annullato.` }; };
  const tradePartners = useMemo(() => (game ? Object.keys(game.nations).filter((id) => id !== game.player).map((id) => ({ id, name: NATION_NAMES[id] ?? id })).sort((a, b) => a.name.localeCompare(b.name, 'it')) : []), [game?.player]); // eslint-disable-line react-hooks/exhaustive-deps
  const tradeList = useMemo(() => (game ? tradeRows(game, game.player, { nationName: (id) => NATION_NAMES[id] ?? id, goods: tradeGoodList }) : []), [game?.trade, game?.day, game?.player]); // eslint-disable-line react-hooks/exhaustive-deps
  // diplomazia: azioni del giocatore verso una nazione (rapporti, alleanze, accesso, guerra e pace)
  const dipAct = (fn, okText) => (target) => {
    const r = fn(game, game.player, target);
    if (!r.ok) return { ok: false, text: describeDiplomacyFailure(r.reason, r) };
    setGame(r.state);
    return { ok: true, text: typeof okText === 'function' ? okText(r, NATION_NAMES[target] ?? target) : okText };
  };
  // risorse prese ai fantocci (12/11/2026): solo chi li controlla vede la quota; resa = estrazione di base del fantoccio × quota
  const puppetLevyView = (target) => {
    if (!game || GAME_DIPLOMACY.overlordOf(target) !== game.player) return null;
    const share = levyOf(game, target);
    const base = extractionBaseline.byTerritory[target] ?? {};
    return { share, steps: LEVY_STEPS, perDay: (s) => levyYield({ [target]: base }, target, s), relationPerDay: (diplomacyConfig.puppet?.relationPerDayAtFull ?? 0) * share };
  };
  const setPuppetLevy = (target, share) => {
    const r = GAME_DIPLOMACY.setPuppetLevy(game, game.player, target, share);
    if (!r.ok) return { ok: false, text: 'Quota non valida: solo chi controlla il fantoccio può sceglierla.' };
    setGame(r.state);
    return { ok: true, text: share > 0 ? `Prendi il ${Math.round(share * 100)}% delle risorse di ${NATION_NAMES[target] ?? target}.` : `Non prendi più risorse da ${NATION_NAMES[target] ?? target}.` };
  };
  const dipActions = {
    improve: dipAct(GAME_DIPLOMACY.improveRelations, (r, n) => `Rapporti con ${n} migliorati.`),
    alliance: dipAct(GAME_DIPLOMACY.proposeAlliance, (r, n) => `${n} accetta l'alleanza (nemico comune: ${NATION_NAMES[r.enemy] ?? r.enemy}).`),
    breakAlliance: dipAct(GAME_DIPLOMACY.breakAlliance, (r, n) => `Alleanza con ${n} rotta.`),
    access: dipAct(GAME_DIPLOMACY.requestAccess, (r, n) => `${n} concede il passaggio alle tue truppe.`),
    revoke: (target) => { const r = GAME_DIPLOMACY.revokeAccessTo(game, game.player, target); if (!r.ok) return { ok: false, text: describeDiplomacyFailure(r.reason) }; setGame(r.state); return { ok: true, text: 'Accesso ritirato.' }; },
    war: dipAct(GAME_DIPLOMACY.declareWar, (r, n) => `Guerra dichiarata a ${n}.`),
    peace: dipAct(GAME_DIPLOMACY.makePeace, (r, n) => `Pace con ${n}.`),
  };
  const answerProposal = (fn, okText) => (id) => { const r = fn(game, game.player, id); if (r.state) setGame(r.state); return r.ok ? { ok: true, text: okText } : { ok: false, text: describeDiplomacyFailure(r.reason, r) }; };
  const acceptProposal = answerProposal(GAME_DIPLOMACY.acceptProposal, 'Alleanza conclusa.');
  const rejectProposal = answerProposal(GAME_DIPLOMACY.rejectProposal, 'Proposta rifiutata.');
  const dipProposals = (game?.diplomacy?.proposals ?? []).filter((x) => x.to === game?.player).map((x) => ({ ...x, fromName: NATION_NAMES[x.from] ?? x.from, enemyName: NATION_NAMES[x.enemy] ?? x.enemy }));
  const nationNameOf = (id) => NATION_NAMES[id] ?? id;
  const dipRows = useMemo(() => (game?.diplomacy ? notableRows(game, game.player, diplomacyConfig, nationNameOf) : []), [game?.diplomacy, game?.war, game?.player]); // eslint-disable-line react-hooks/exhaustive-deps
  const startResearch = (techId) => applyOrder(GAME_RESEARCH.start(game, game.player, techId), 'Ricerca avviata: costo pagato.');
  const trainAgent = (role) => applyOrder(GAME_SECURITY.train(game, game.player, role), 'Addestramento avviato: costo pagato.');
  const trainPolice = (place) => applyOrder(GAME_SECURITY.trainMilitaryPolice(game, game.player, place), 'Reparto di polizia militare in addestramento.');
  const deploySpy = (targetId) => applyOrder(GAME_SECURITY.deploySpy(game, game.player, targetId), 'Spia schierata.');
  const launchSabotage = (targetId, facilityId) => applyOrder(GAME_SECURITY.sabotage(game, game.player, { targetNation: targetId, facilityId }), 'Sabotaggio in preparazione: l\'esito arriva a fine operazione.');
  const buildOptions = useMemo(() => {
    // si costruisce nel POSTO toccato: zona urbana, sponda di una provincia divisa da un fiume, oppure provincia (12/11/2026)
    const id = selectedItem?.props?.id;
    return game && id ? provinceBuildOptions(game, game.player, id, BUILD_CTX) : null;
  }, [game, selectedItem]);
  // provincia intera (somma delle sponde) per il pulsante «Provincia» del pannello della sponda
  const provinceTotal = useMemo(() => {
    const id = selectedItem?.props?.id;
    if (!game || !id || !moveNet?.isBank?.(id)) return null;
    const mother = moveNet.provinceOf(id);
    return provinceSum(game, game.player, mother, moveNet.banksOf(mother), { slots: SLOT_CAPACITY.province, sites: mineSites, catalog: GAME_CATALOG, slotsPerFactory: economyData.construction.slotsPerFactory, nameOf: provinceName });
  }, [game, selectedItem, moveNet, provinceName]);
  const provinceUpgrades = useMemo(() => {
    const id = selectedItem?.props?.parentProvince ?? selectedItem?.props?.id;
    return game && id ? upgradeOptions(game, game.player, { ...BUILD_CTX, provinceId: id }) : null;
  }, [game, selectedItem]);
  const provinceLinks = useMemo(() => {
    const id = selectedItem?.props?.parentProvince ?? selectedItem?.props?.id;
    return game && id ? provinceLinkRows(game, id, { infra: GAME_INFRA, build: GAME_BUILD, provinceName, nationId: game.player }) : null;
  }, [game, selectedItem, provinceName]);
  const provincePorts = useMemo(() => {
    const id = selectedItem?.props?.parentProvince ?? selectedItem?.props?.id;
    return game && id ? provincePortRows(game, id, { ports: GAME_PORTS, build: GAME_BUILD, nationId: game.player, techName }) : null;
  }, [game, selectedItem, techName]);
  const provinceYards = useMemo(() => {
    const id = selectedItem?.props?.parentProvince ?? selectedItem?.props?.id;
    return game && id ? provinceSlipwayRows(game, id, { yards: GAME_YARDS, build: GAME_BUILD, nationId: game.player }) : null;
  }, [game, selectedItem]);
  const harbours = useMemo(() => (game ? portSummary(game, game.player, { ports: GAME_PORTS, entityOf: entityOfProvince }) : null), [game]);
  const buildingList = useMemo(() => (game && showBuildings ? buildingsByProvince(game, { player: game.player, visible: new Set([game.player, ...alliesOf(game.diplomacy, game.player)]), controllerOf: placeControllerOf, hydro: hydroPlants, barracksDoc: barracksFile, barracksOf }) : null), [game?.nations, game?.barracks, game?.date, game?.player, game?.diplomacy, game?.provinces, showBuildings]); // eslint-disable-line react-hooks/exhaustive-deps
  const portPinList = useMemo(() => portPins(GAME_PORTS, game), [game?.ports]); // eslint-disable-line react-hooks/exhaustive-deps -- livello Porti: i porti con livello ≥ 1 per provincia (senza partita: quelli del 1936)
  const portYardList = useMemo(() => shipyardPins(GAME_PORTS, game, shipyardsFile), [game?.nations, game?.ports]); // eslint-disable-line react-hooks/exhaustive-deps -- cantieri storici 1936 (bozza) e costruiti, accanto al porto
  const network = useMemo(() => (game ? infraSummary(game, game.player, { infra: GAME_INFRA, entityOf: entityOfProvince }) : null), [game]);
  const facilityRows = useMemo(() => (game ? facilityRecipeRows(game, game.player, { catalog: GAME_CATALOG, table: equipmentProductionTable, researched: techsOf(game.nations[game.player]), nameOf: (id) => EQUIPMENT_NAMES.get(id) ?? id, techName, placeName: provinceName, controllerOf: controlFn(game), experience: productionExperienceFile, relatedOf: EQUIPMENT_RELATED }) : []), [game, techName, provinceName]);
  const nationUpgrades = useMemo(() => (game ? upgradeOptions(game, game.player, BUILD_CTX) : null), [game]);
  const focus = useMemo(() => (game && provinces ? nationBounds(provinces.features, game.player) : null), [game?.player, provinces]); // eslint-disable-line react-hooks/exhaustive-deps
  const estimatedHqs = useMemo(() => {
    if (!game) return new Map();
    return commandsByProvince({
      commands: unitsList(game, unitsFile.units), orbat: game.orbat ?? createOrbatState(), unitsById: unitsView(game, UNITS_BY_ID),
      positionOf: (id) => positionOf(game.movement, INITIAL_POSITIONS, id),
      isActive: (u) => isActiveAt(u, game.date ?? '1936-01-01'),
    });
  }, [game?.movement, game?.orbat, game?.date]); // eslint-disable-line react-hooks/exhaustive-deps
  // Posizioni e distanze per le forze di un comando (elenchi «agli ordini» e «Aggiungi unità…»): calcolate una volta per stato, non a ogni riga.
  const forceCtx = useMemo(() => {
    if (!game) return null;
    const orbat = game.orbat ?? createOrbatState();
    const um = unitsView(game, UNITS_BY_ID);
    const net = gameNet(game);
    const posOf = (id) => positionOf(game.movement, INITIAL_POSITIONS, id);
    const cache = new Map();
    const cmdPosOf = (id) => { if (!cache.has(id)) cache.set(id, commandPosition({ state: game, initial: INITIAL_POSITIONS, orbat, unitsById: um, id })); return cache.get(id); };
    return { orbat, posOf, cmdPosOf, posAny: (id) => (um.get(id)?.category === 'command' ? cmdPosOf(id) : posOf(id)), km: net ? (a, b) => net.km(a, b) : () => null };
  }, [game?.movement, game?.orbat, game?.date, game?.player]); // eslint-disable-line react-hooks/exhaustive-deps
  // Luce sulla mappa per le divisioni fuori portata dal comando e fili divisione → corpo → armata → teatro.
  // Solo la nostra nazione: la posizione dei comandi nemici non è un'informazione del giocatore. Le posizioni dei comandi senza posto reale sono stimate.
  const commandLinks = useMemo(() => {
    if (!game) return null;
    const orbat = game.orbat ?? createOrbatState();
    if (Object.keys(orbat.links).length === 0) return null;
    const net = gameNet(game);
    if (!net) return null;
    const um = unitsView(game, UNITS_BY_ID);
    const posOf = (id) => positionOf(game.movement, INITIAL_POSITIONS, id);
    const cache = new Map();
    const cmdPosOf = (id) => { if (!cache.has(id)) cache.set(id, commandPosition({ state: game, initial: INITIAL_POSITIONS, orbat, unitsById: um, id })); return cache.get(id); };
    const far = commandDistances({ orbat, unitsById: um, posOf, cmdPosOf, km: (a, b) => net.km(a, b), nation: game.player }).filter((d) => d.far);
    return { farIds: new Set(far.map((d) => d.id)), orbat, um, posOf, cmdPosOf }; // la luce è sempre accesa finché la divisione è fuori portata; i fili si calcolano dopo, per la selezione
  }, [game?.movement, game?.orbat, game?.date, game?.player]); // eslint-disable-line react-hooks/exhaustive-deps
  const dislocUnits = useMemo(() => unitsByProvince(unitsFile.units, currentDeployment(deploymentFile, game), game?.date ?? '1936-01-01'), [game?.date, game?.movement]); // eslint-disable-line react-hooks/exhaustive-deps
  // comandi stimati o mossi: sulla mappa come gli altri segnalini (stessi gruppi per nazione e provincia)
  // Sponde (11/11/2026): ogni segnalino è un POSTO (sponda, provincia non divisa o zona di città) e il tocco porta quel posto.
  // Una posizione scritta per provincia madre divisa (salvataggi di prima) vale la sponda principale: placeOf la riporta lì.
  const placeOf = useMemo(() => { const b = provinces ? bankIndex(provinces.features) : null; return (id) => (b && id ? b.canon(id) : id); }, [provinces]);
  const provinceUnits = useMemo(() => canonUnitKeys(mergeCommandsIntoProvinceUnits(dislocUnits, estimatedHqs, UNITS_BY_ID), placeOf), [dislocUnits, estimatedHqs, placeOf]);
  const armyGroup = armySel ? groupAt(provinceUnits, null, armySel.province, armySel.nation) : null;
  // Comandi di corpo e armata senza posizione reale: posizione stimata dalle divisioni sottostanti (src/rules/hqPosition.js). Solo consultazione.
  const [hqId, setHqId] = useState(null);
  const [hqMove, setHqMove] = useState(null);
  // formazione di un comando creato dal giocatore (decisioni 06/11/2026): uomini dal pool, tempi del template
  // inquadramento di un comando creato dal giocatore sotto un'armata della sua nazione (ORBAT, stesse regole di sempre)
  const attachCommand = (unitId, parentId) => {
    if (!game) return;
    try { const r = playerAttach(game, { unitId, parentId, units: unitsList(game, unitsFile.units) }); setGame(r.state); setArmyNotice(`${unitOf(game, unitId, UNITS_BY_ID)?.name ?? unitId} inquadrato sotto ${unitOf(game, parentId, UNITS_BY_ID)?.name ?? parentId}.`); } catch (e) { setArmyNotice(e.message); }
  };
  const detachCommand = (unitId) => {
    if (!game) return;
    try { const r = playerDetach(game, unitId, { units: unitsList(game, unitsFile.units) }); setGame(r.state); setArmyNotice(`${unitOf(game, unitId, UNITS_BY_ID)?.name ?? unitId} non ha più un comando superiore.`); } catch (e) { setArmyNotice(e.message); }
  };
  // comandi validi per inquadrare un'unità, per livello, ciascuno con la distanza stimata dalla divisione (km) — nell'elenco «Inquadra in…» della scheda
  const parentOptions = (unitId) => {
    if (!game) return [];
    const orbat = game.orbat ?? createOrbatState();
    const um = unitsView(game, UNITS_BY_ID);
    const net = gameNet(game);
    const cmdPosOf = (cid) => commandPosition({ state: game, initial: INITIAL_POSITIONS, orbat, unitsById: um, id: cid });
    const groups = validParents(orbat, unitId, unitsList(game, unitsFile.units), game.player, game.date ?? '1936-01-01');
    const kms = distanceTo({ unitPos: positionOf(game.movement, INITIAL_POSITIONS, unitId), candidates: groups.flatMap((g) => g.items), cmdPosOf, km: net ? (a, b) => net.km(a, b) : () => null });
    return groups.map((g) => ({ ...g, items: g.items.map((p) => ({ ...p, km: kms.get(p.id) ?? null })) }));
  };
  // divisioni agli ordini di un comando, con provincia e distanza (km) dal comando
  const subordinatesOf = (id) => {
    if (!game || !forceCtx) return [];
    const ids = divisionsUnder(forceCtx.orbat, id, UNITS_BY_ID);
    const kms = distanceTo({ unitPos: forceCtx.cmdPosOf(id), candidates: ids.map((d) => ({ id: d })), cmdPosOf: forceCtx.posOf, km: forceCtx.km });
    return ids.map((d) => ({ id: d, name: unitOf(game, d, UNITS_BY_ID).name, province: provinceName(forceCtx.posOf(d)), km: kms.get(d) ?? null }));
  };
  // unità libere che si possono aggiungere a un comando, per livello, ciascuna con la distanza dal comando (km): «Aggiungi unità…»
  const childOptions = (hqId) => {
    if (!game || !forceCtx) return [];
    const groups = validChildren(forceCtx.orbat, hqId, unitsList(game, unitsFile.units), game.player, game.date ?? '1936-01-01');
    const kms = distanceTo({ unitPos: forceCtx.cmdPosOf(hqId), candidates: groups.flatMap((g) => g.items), cmdPosOf: forceCtx.posAny, km: forceCtx.km });
    return groups.map((g) => ({ ...g, items: g.items.map((u) => ({ ...u, km: kms.get(u.id) ?? null })) }));
  };
  const attachChild = (hqId, childId) => attachCommand(childId, hqId);
  // Stato maggiore: divisioni di un nodo (una divisione conta se stessa), dati del nodo e ordini alle divisioni spuntate
  const divisionsOf = (id) => {
    const u = game ? unitOf(game, id, UNITS_BY_ID) : null;
    if (!u) return [];
    return orbatLevel(u) === 'division' ? [id] : divisionsUnder(game.orbat ?? createOrbatState(), id, unitsView(game, UNITS_BY_ID));
  };
  const statsOf = (id) => nodeStats({ divisionIds: divisionsOf(id), forces: game.forces, conditions: game.conditions, conditionConfig, nation: game.player });
  const fightersAmong = (ids) => ids.filter((d) => { const u = unitOf(game, d, UNITS_BY_ID); return u && isFighter(game, u); });
  const formCommand = (level, parentId = null) => {
    if (!game) return;
    const r = startFormation(game, { nation: game.player, level, parentId, date: game.date, template: commandTemplates, pool: hospitalManpower(game, game.player), catalog: UNITS_BY_ID, province: armySel?.province ?? null });
    if (r.ok) { setGame(r.state); setArmyNotice(`Formazione avviata: il comando sarà pronto il ${r.formation.end}.`); return; }
    const why = { uomini: `servono ${r.need} uomini dal pool, disponibili ${r.have}`, livello: 'livello non valido', superiore: 'superiore non adatto' }[r.reason] ?? r.reason;
    setArmyNotice(`Impossibile formare il comando: ${why}.`);
  }; // comando in attesa della destinazione (tocco sulla mappa)

  // Teatro: incarichi (attacco/difesa) con province scelte sulla mappa, guerra e registro delle battaglie
  const theaterCtx = { getNet: gameNet, unitsById: unitsView(game, UNITS_BY_ID) };
  // Menu radiale sul segnalino: agisce sulle unità spuntate, o su tutte quelle del segnalino se nessuna è spuntata
  const radialIds = armyGroup ? (armyChecked.size ? [...armyChecked] : armyGroup.units.map((u) => u.id)) : [];
  const radialOwn = Boolean(game && armySel && armySel.nation === game.player);
  const radialChain = chainAction({ ids: radialIds, own: radialOwn });
  const sheet = sheetTarget(infoSheet, radialIds);
  // Gli ordini (marcia, incarico, trincea) valgono anche per le divisioni agli ordini di un comando scelto, ognuna dalla propria posizione. Scheda e fili restano sulle unità scelte.
  const orderIds = game && radialOwn ? withSubordinates({ orbat: game.orbat ?? createOrbatState(), ids: radialIds, unitsById: unitsView(game, UNITS_BY_ID) }) : radialIds;
  // Fili di comando solo per ciò che il giocatore ha scelto (decisione del 07/11/2026): scheda di un comando, segnalino toccato (unità spuntate o tutte quelle del segnalino) o unità scelta nel pannello Comando.
  const focusIds = hqId ? [hqId] : armySel ? radialIds : command?.selected ? [command.selected] : [];
  const focusKey = focusIds.join('|');
  const mapLinks = useMemo(() => {
    if (!commandLinks) return null;
    const { farIds, orbat, um, posOf, cmdPosOf } = commandLinks;
    // i fili si agganciano al segnalino del posto (sponda o provincia); una madre divisa vale la sponda principale
    return { farIds, threads: commandThreads({ orbat, unitsById: um, posOf: (id) => placeOf(posOf(id)), cmdPosOf: (id) => placeOf(cmdPosOf(id)), nation: game.player, focusIds }) };
  }, [commandLinks, focusKey, placeOf]); // eslint-disable-line react-hooks/exhaustive-deps
  const radialFighters = game ? orderIds.filter((id) => { const u = unitOf(game, id, UNITS_BY_ID); return u && isFighter(game, u); }) : [];
  const radialDigging = Boolean(game) && radialFighters.length > 0 && radialFighters.every((id) => entrenchOf(game, id, THEATER_CTX.entrenchCfg).digging);
  const radialMove = () => {
    if (moveMode) { setMoveMode(false); setArmyNotice('Ordine di marcia annullato.'); return; }
    setArmyChecked(new Set(orderIds)); setMoveMode(true); setArmyNotice('Tocca sulla mappa la destinazione: territorio tuo = marcia, territorio nemico (in guerra) = attacco.');
  };
  const radialDig = () => {
    try { setGame(playerToggleEntrench(game, { unitIds: radialFighters, on: !radialDigging, ctx: THEATER_CTX })); setArmyNotice(radialDigging ? 'Le unità smettono di trincerarsi.' : 'Le unità si trincerano: il bonus cresce ogni giorno fermo.'); } catch (e) { setArmyNotice(e.message); }
  };
  const startAssign = () => {
    if (!game || !armyGroup) return;
    const ids = orderIds.filter((uid) => { const u = unitOf(game, uid, UNITS_BY_ID); return u && u.nation === game.player && isFighter(game, u); });
    setTheater({ draft: { kind: 'attack', provinces: [], units: ids }, notice: ids.length ? null : 'Nessuna di queste unità può combattere (serve una divisione con dotazione).' });
    setArmySel(null);
  };
  const confirmAssign = () => {
    try {
      const d = theater.draft;
      const r = playerAssign(game, { kind: d.kind, provinces: d.provinces, units: d.units, ctx: theaterCtx });
      setGame(r.state);
      setTheater({ draft: null, notice: `Incarico ${r.id} dato: le unità si mettono in marcia.` });
    } catch (e) { setTheater((t) => ({ ...t, notice: e.message })); }
  };
  const theaterCards = useMemo(() => (theater && game && moveNet && game.theaters
    ? activeAssignments(game.theaters).filter((a) => a.nation === game.player).map((a) => describeAssignment(a, {
      net: moveNet, positionOf: (u) => positionOf(game.movement, INITIAL_POSITIONS, u), controllerOf: (p) => provinceController(game, moveNet, p),
      unitName: (u) => unitOf(game, u, UNITS_BY_ID)?.name ?? u, effectiveOf: (u) => game.forces?.divisions?.[u]?.items?.['manpower.war']?.effective ?? null,
    })) : []), [theater, game, moveNet]);
  const alerts = useMemo(() => (game && moveNet && game.theaters ? theaterAlerts(game, THEATER_CTX, game.player) : []), [game, moveNet]);
  // riepilogo in alto dello stato maggiore: solo dati che il motore produce (cassa, uomini liberi, prontezza, morale, avvisi)
  const commandSummaryData = useMemo(() => (game ? commandSummary(game, { nation: game.player, unitsById: unitsView(game, UNITS_BY_ID), conditionConfig, availableMen: availableManpower(game, game.player, hospitalManpower(game, game.player)), alerts: alerts.length }) : null), [game, alerts]);
  const theaterMarkSet = useMemo(() => (game && moveNet ? theaterMarks({ state: game, pick: theater?.draft?.provinces ?? [], colorOf: (n) => ownerColor(n), alerts }) : null), [game?.provinces, game?.theaters, game?.player, theater?.draft?.provinces, moveNet, alerts]); // eslint-disable-line react-hooks/exhaustive-deps
  // rete di movimento: si carica (e si costruisce) quando c'è una partita; l'adiacenza è un file a parte, non nel pacchetto principale
  // le zone urbane entrano nella rete con i loro collegamenti (data/city_links.json): si aspettano le zone caricate
  useEffect(() => {
    if (!game || moveNet || !provinces || !citiesRaw) return undefined;
    let alive = true;
    Promise.all([import('../data/adjacency.json'), import('../data/city_links.json')]).then(([adj, links]) => {
      if (!alive) return;
      try { const net = buildMoveNet(provinces, adj.default, { cities: citiesRaw, cityLinks: links.default }); MOVE_NET.net = net; setMoveNet(net); } catch (e) { setArmyNotice(`Movimento non disponibile: ${e.message}`); }
    }).catch(() => { if (alive) setArmyNotice('Movimento non disponibile: file di adiacenza non caricato.'); });
    return () => { alive = false; };
  }, [!!game, !!provinces, !!citiesRaw, moveNet]); // eslint-disable-line react-hooks/exhaustive-deps
  // terreno e fiumi per la battaglia: blocchi a parte (nel precache), caricati a partita aperta; un errore lascia la battaglia senza terreno
  useEffect(() => {
    if (!game || (GAME_GROUND.terrain && GAME_GROUND.rivers)) return undefined;
    let alive = true;
    withRetry(() => import('../data/terrain.json')).then((m) => { if (alive) GAME_GROUND.terrain = m.default; }).catch(() => {});
    withRetry(() => import('../data/military/river_crossings.json')).then((m) => { if (alive) GAME_GROUND.rivers = createRiverIndex(m.default); }).catch(() => {});
    return () => { alive = false; };
  }, [!!game]); // eslint-disable-line react-hooks/exhaustive-deps
  // rotte marittime: servono le zone di mare e le province (stesso ordine di data/sea_zones.json); i porti vengono da data/ports e da state.ports
  useEffect(() => {
    if (!game || GAME_SEA.sea || !seaFile || !provinces) return;
    try {
      const props = provinces.features.map((f) => f.properties);
      const mother = new Map(props.map((p) => [p.id, p.parentProvince ?? p.id]));
      GAME_SEA.motherOf = (id) => mother.get(id) ?? id;
      GAME_SEA.sea = createGameSea({ seaFile, params: seaRoutesParams, provinceIds: props.map((p) => p.id), motherOf: (id) => mother.get(id) ?? id, entityOf: entityOfProvince, ports: GAME_PORTS });
    } catch (e) { setArmyNotice(`Rotte marittime non disponibili: ${e.message}`); }
  }, [!!game, !!seaFile, !!provinces]); // eslint-disable-line react-hooks/exhaustive-deps
  const layerReady = (layer !== 'terrain' || terrain !== null) && (layer !== 'resources' || provinceResources !== null); // dati del livello scelto arrivati
  const dataReady = waterStatus !== 'loading' && seaStatus !== 'loading' && citiesRaw !== null && labelData !== null && land !== null && layerReady;
  // cambio di livello (Politico / Terreno / Risorse): la mappa si ridisegna e va mostrata solo a disegno finito, come all'avvio
  const changeLayer = (next) => {
    if (next === layer) return;
    setLayer(next);
    // i dati di tutti i livelli sono caricati prima della partita (precaricamento all'apertura): il cambio livello non mostra nessuna copertura.
    // La bandiera resta solo come ripiego se i dati del livello non sono arrivati (file lento o mancante).
    if (!game || !layerNeedsCover(next, { terrain, resources: provinceResources })) return;
    setMapReady(false); setCoverGiveUp(false); setReadyKey((k) => k + 1);
  };
  useEffect(() => {
    if (mapReady) return undefined;
    const id = setTimeout(() => setCoverGiveUp(true), 45000); // un file che non arriva non deve tenere la bandiera per sempre
    return () => clearTimeout(id);
  }, [mapReady]);
  const control = game ? game.control : NATION_CONTROL;
  const choosable = useMemo(
    () => (provinces ? playableNations(political, provinces.features.map((f) => f.properties.owner)) : []),
    [provinces],
  );

  const saveTo = useCallback((slot, label) => {
    const g = gameRef.current;
    if (!g || !store) return false;
    const r = store.write(slot, g, { savedAt: new Date().toISOString(), label });
    refreshSaves();
    if (!r.ok) setNotice({ kind: 'error', text: `Salvataggio non riuscito (${r.reason}). La partita continua ma non è salvata.` });
    return r.ok;
  }, [store, refreshSaves]);

  const startGame = (nation) => {
    if (!provinces) return;
    const r = newGame({ nation, political, ownersWithProvinces: provinces.features.map((f) => f.properties.owner), start: START_ECONOMY });
    if (!r.ok) { setNotice({ kind: 'error', text: `Partita non creata: ${r.reason}` }); return; }
    setGame(withForces(applyFacilitySites(r.state, facilitySitesFile))); setClock(initialClock()); setNotice(null); setTab('map'); setMapReady(false); setCoverGiveUp(false);
  };
  const loadGame = (slot) => {
    const r = store?.read(slot);
    if (!r || !r.ok) { setNotice({ kind: 'error', text: r ? describeSaveError(r) : 'Salvataggi non disponibili in questo browser.' }); return; }
    setGame(withForces(applyFacilitySites(initEconomy(r.state, { political, start: START_ECONOMY }), facilitySitesFile))); setClock(initialClock()); setNotice(null); setTab('map'); setMapReady(false); setCoverGiveUp(false);
  };
  const saveManual = () => { if (saveTo('manual', 'manuale')) setNotice({ kind: 'info', text: 'Partita salvata.' }); };
  const exitGame = () => { saveTo('auto', 'automatico'); setRunning(false); setGame(null); setTab('game'); };
  const pressClock = (press) => { const next = press(clock); if (clock.running && !next.running) saveTo('auto', 'automatico'); setClock(next); };

  // un tick al giorno; si ferma da solo se l'app va in secondo piano (telefono)
  useEffect(() => {
    if (!running) return undefined;
    const ms = msPerDay(speed);
    const id = setInterval(() => setGame((g) => (g ? advanceDay(g, GAME_SYSTEMS) : g)), ms);
    return () => clearInterval(id);
  }, [running, speed]);
  useEffect(() => {
    const onHide = () => { if (document.hidden) { setRunning((was) => { if (was) saveTo('auto', 'automatico'); return false; }); } };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [saveTo]);
  // salvataggio automatico ogni 30 giorni di gioco
  useEffect(() => { if (game && game.day > 0 && game.day % 30 === 0) saveTo('auto', 'automatico'); }, [game, saveTo]);

  const validation = useMemo(
    () => (rivers ? validateCatalog({ nations, resources, rivers, crossings }) : null),
    [rivers],
  );

  useEffect(() => {
    let update = null;
    update = initPwa({
      onOfflineReady: () => setPwa((s) => ({ ...s, offlineReady: true })),
      // senza una partita in corso l'aggiornamento si applica subito (niente rischio di perdere nulla); con una partita resta il pulsante
      onUpdateAvailable: () => { if (gameRef.current === null && update) update(); else setPwa((s) => ({ ...s, updateAvailable: true })); },
      onError: (error) => setPwa((s) => ({ ...s, error })),
    });
    setApplyUpdate(() => update);
  }, []);

  // Riepilogo economico della nazione del giocatore: una sola fonte per il pannello Economia e per gli indicatori sotto la barra
  const economyView = useMemo(() => (game ? economySummary(game, game.player, { build: GAME_BUILD, catalog: GAME_CATALOG, workersShare: populationData.workersShare.value, resourceLabel: BUILD_CTX.resourceLabel, provinceName, infra: infraConfig, hospitalKinds: hospitalCare.kinds, portLevels: portLevelsFile, slipwayLevels: slipwayLevelsFile, equipmentName: (id) => EQUIPMENT_NAMES.get(id) ?? null }) : null), [game, provinceName]);
  // Una sola barra: livelli e zoom (portale della mappa), data e tempo (solo sulla mappa con una partita) e Partita.
  // Mappa, legenda e stato non hanno più un pulsante: da Partita si torna alla mappa e si aprono Info e Stato.
  const tabs = (
    <>
      <nav className="tabs" aria-label="Schermate">
        <strong className="brand">Grand Strategy WWII</strong>
        <div className="nav-tools-host" ref={setToolsHost} />
        {game && tab === 'map' ? (
          <GameBar game={game} playerName={NATION_NAMES[game.player]} running={running} speed={speed}
            onBack={() => pressClock(pressBack)} onPause={() => pressClock(pressPause)} onForward={() => pressClock(pressForward)} onStep={() => setGame((g) => advanceDay(g, GAME_SYSTEMS))} />
        ) : null}
        {game && tab === 'map' ? (
          <Popover label="Menu" align="right" active={Boolean(command || theater || editor)} badge={alerts.filter((al) => al.level === 'short').length ? `⚠${alerts.filter((al) => al.level === 'short').length}` : null} title="Comando, Teatro, Partita">
            {(close) => (
              <PopSection title="Menu">
                <PopItem checked={Boolean(command)} onClick={() => { setOrderTo(null); setCommand((c) => (c ? null : { selected: null, notice: null })); setTheater(null); setEditor(null); setArmySel(null); setInfoOpen(false); close(); }}>Comando</PopItem>
                <PopItem checked={Boolean(theater)} onClick={() => { setOrderTo(null); setTheater((t) => (t ? null : { draft: null, notice: null })); setCommand(null); setEditor(null); setInfoOpen(false); close(); }}>Teatro{alerts.filter((al) => al.level === 'short').length ? ` ⚠${alerts.filter((al) => al.level === 'short').length}` : ''}</PopItem>
                <PopItem checked={Boolean(editor)} onClick={() => { if (editor) closeEditor(); else { openEditor(); setInfoOpen(false); } close(); }}>Divisioni</PopItem>
                <PopItem onClick={() => { setTab('game'); close(); }}>Partita</PopItem>
              </PopSection>
            )}
          </Popover>
        ) : <button type="button" className={tab === 'game' ? 'on' : ''} aria-pressed={tab === 'game'} onClick={() => setTab('game')}>Partita</button>}
        <FullscreenButton />
      </nav>
      {game && tab === 'map' ? <GameStats stats={commandSummaryData} econ={economyView}onAlerts={() => { setOrderTo(null); setTheater((t) => t ?? { draft: null, notice: null }); setCommand(null); setEditor(null); }} /> : null}
      {game && tab === 'map' && notice?.kind === 'error' ? <p className="gb-note warn" role="status">{notice.text}</p> : null}
      <p className="rotate-hint" role="note">Il gioco è pensato in orizzontale: ruota il telefono.</p>
    </>
  );

  const statusSection = (
    <section aria-labelledby="status-title" className="info-section">
      <h2 id="status-title">Stato</h2>
      <ul className="status">
        <li>
          Dati: {!validation ? (waterStatus === 'error' ? 'fiumi e laghi non caricati' : 'caricamento di fiumi e laghi…') : validation.ok ? 'validi' : `${validation.errors.length} errori`} ({nations.length} nazioni,{' '}
          {resources.length} risorse, {rivers?.length ?? '…'} fiumi, {lakes?.features.length ?? '…'} laghi, {crossings.length} attraversamenti, {provinces?.features.length ?? '…'} province)
        </li>
        <li>Offline: {pwa.offlineReady ? 'pronto' : 'non ancora confermato'}</li>
        <li>Schermo intero: {{ installed: 'attivo (app installata)', api: 'disponibile col pulsante ⛶ nella barra', none: 'non disponibile in questo browser; su iPhone: Condividi → Aggiungi alla schermata Home' }[fullscreenSupport(window)]}</li>
        {provincesStatus === 'error' && <li className="warn">Province non caricate: {provincesError?.message}</li>}
        {pwa.error && <li className="warn">Errore del service worker</li>}
      </ul>
      {pwa.updateAvailable && applyUpdate && (
        <p className="notice">
          Aggiornamento disponibile.{' '}
          <button type="button" onClick={applyUpdate}>Aggiorna ora</button>
        </p>
      )}
    </section>
  );

  // Legenda (nazioni o terreno, secondo il livello attivo; strade, ferrovie e ponti se il livello è acceso)
  const infoSection = (
    <section aria-labelledby="info-title" className="info-section">
      <h2 id="info-title">Info: legenda</h2>
      <LegendList layer={layer} nationNames={NATION_NAMES} nationControl={control} items={mapItems} />
      {showTransport ? <TransportLegend /> : <p className="muted">Strade, ferrovie e ponti: accendi il livello ≈ per vederne la legenda.</p>}
    </section>
  );

  if (tab === 'game') {
    return (
      <div className="shell">
        {tabs}
        {!appReady ? (
          <LoadingScreen done={openProgress.done} total={openProgress.total} error={provincesStatus === 'error' ? (provincesError ?? new Error('errore sconosciuto')) : null} />
        ) : game ? (
          <main className="app">
            <header><h1>Partita in corso</h1><p className="muted">{NATION_NAMES[game.player]} · {game.date}. Il tempo si governa con i pulsanti nella barra in alto, sulla mappa.</p></header>
            {notice ? <p className={notice.kind === 'error' ? 'warn' : 'muted'} role="status">{notice.text}</p> : null}
            <button type="button" className="nation-btn" onClick={() => { setNotice(null); setTab('map'); }}>Torna alla mappa</button>{' '}
            <button type="button" className="nation-btn" onClick={saveManual} disabled={store === null}>Salva</button>{' '}
            <button type="button" className="nation-btn" onClick={exitGame}>Esci dalla partita</button>
            <EconomyPanel summary={economyView}upgrades={nationUpgrades} onOrder={placeOrder} network={network} harbours={harbours} facilityRows={facilityRows} onRecipe={changeRecipe} />
            <DiplomacyPanel levy={puppetLevyView} onLevy={setPuppetLevy} partners={tradePartners} rows={dipRows} detail={(id) => pairView(game, game.player, id, diplomacyConfig, nationNameOf)} cfg={diplomacyConfig} actions={dipActions} proposals={dipProposals} onAccept={acceptProposal} onReject={rejectProposal} />
            <TradePanel goods={tradeGoodList} partners={tradePartners} rows={tradeList} myPorts={myPortList} portChoices={portChoices} portLabel={provinceName} onPreview={previewTradeOrder} onOpen={openTrade} onCancel={cancelTrade} />
            <ResearchPanel rows={researchRows} onStart={startResearch} branches={technologiesFile.branches} active={game.nations?.[game.player]?.research?.active ?? null} unlocksFor={(id) => [...modelsUnlockedBy(smallArmsFile, id, game.player).map((m) => m.designation), ...Object.entries(equipmentProductionTable.overrides ?? {}).filter(([eq, o]) => [o.requiresTech ?? []].flat().includes(id) && eq.split('-')[1] === game.player).map(([eq]) => EQUIPMENT_NAMES.get(eq) ?? eq)]} rifles={producibleModels(smallArmsFile, game.player, Number(String(game.date).slice(0, 4)), techsOf(game.nations?.[game.player])).map((m) => m.designation)} rifleInfo={{ bonus: rifleTotalBonus(game, game.player, 'infantry') }} techBonusOf={(id) => (smallArmsFile.rifleQuality.techBonus?.[id] ?? 0) + (battleBonusOf(TECH_INDEX.get(id))?.value ?? 0)} />
            <SecurityPanel summary={securityView} onTrain={trainAgent} onPolice={trainPolice} onDeploy={deploySpy} onSabotage={launchSabotage} rowsFor={(t) => sabotageRows(game, game.player, t, secCtx)} />
            {infoSection}
            {statusSection}
          </main>
        ) : (
          <>
            <NewGame nations={choosable} nationNames={NATION_NAMES} saves={saves} canSave={store !== null} notice={notice} onStart={startGame} onLoad={loadGame} />
            <main className="app">{statusSection}</main>
          </>
        )}
      </div>
    );
  }

  // tab === 'map'
  return (
    <div className="shell">
      {tabs}
      {!appReady ? (
        <LoadingScreen done={openProgress.done} total={openProgress.total} error={provincesStatus === 'error' ? (provincesError ?? new Error('errore sconosciuto')) : null} />
      ) : (
      <div className="map-layout">
        {USE_CANVAS && !mapReady && !coverGiveUp && game ? (
          <div className="map-cover">
            <LoadingScreen nation={{
              name: NATION_NAMES[game.player] ?? game.player,
              flag: flagsFile.flags[game.player],
              steps: [
                ...(layer === 'political' ? [] : [{ label: layer === 'terrain' ? 'Terreno' : 'Risorse', done: layerReady }]),
                { label: 'Fiumi e laghi', done: waterStatus !== 'loading' },
                { label: 'Mari e rotte', done: seaStatus !== 'loading' },
                { label: 'Città', done: citiesRaw !== null },
                { label: 'Nomi sulla mappa', done: labelData !== null },
                { label: 'Terra di base', done: land !== null },
                { label: 'Disegno della mappa', done: mapReady },
              ],
            }} />
          </div>
        ) : null}
        <MapScreen land={land} radial={armyGroup ? <UnitRadial n={orderIds.length} canAct={radialOwn && moveNet !== null} moving={moveMode} digging={radialDigging} canDig={radialFighters.length > 0} chain={radialChain} onInfo={() => setInfoSheet(true)} onAttach={() => { if (radialChain.enabled) setInfoSheet({ unitId: radialChain.unitId, attach: true }); }} onMove={radialMove} onEntrench={radialDig} /> : null} selectedUnits={armySel} focus={focus} dataReady={dataReady} readyKey={readyKey} onReady={() => setMapReady(true)} provinces={provincesWithCities} rivers={rivers} riversGeo={riversGeo} lakes={lakes} nationNames={NATION_NAMES} nationControl={control} selectedId={provinceId} onSelect={selectProvince} layer={layer} onLayerChange={changeLayer} showRivers={showRivers} onToggleRivers={() => setShowRivers((v) => !v)} seas={seaFile} showSeas={showSeas} onToggleSeas={() => setShowSeas((v) => !v)} selectedSeaId={seaId} onSelectSea={selectSea} labelData={labelData} transport={transport} showTransport={showTransport} onToggleTransport={() => setShowTransport((v) => !v)} toolsHost={toolsHost} provinceResources={provinceResources} provinceUnits={provinceUnits} commandLinks={mapLinks} onSelectUnits={selectUnits} marks={theaterMarkSet} showPorts={showPorts} onTogglePorts={() => setShowPorts((v) => !v)} provincePorts={showPorts ? portPinList : null} showYards={showYards} onToggleYards={() => setShowYards((v) => !v)} showBuildings={showBuildings} onToggleBuildings={() => setShowBuildings((v) => !v)} provinceBuildings={buildingList} unitSize={unitSize} onUnitSize={changeUnitSize} portYards={showYards ? portYardList : null} onSelectPort={selectPort} relief={layer === 'terrain' ? terrain?.rilievi ?? null : null} />
        {orderTo && !command ? (
          <div className="order-bar" role="status">
            <span>{orderTo.note ?? `Tocca sulla mappa la destinazione per ${orderTo.ids.length} ${orderTo.ids.length === 1 ? 'divisione' : 'divisioni'}: territorio tuo = marcia, nemico (in guerra) = attacco.`}</span>
            <button type="button" onClick={() => { const back = orderTo.back; setOrderTo(null); setCommand({ selected: back, notice: 'Ordine annullato.' }); }}>Annulla</button>
          </div>
        ) : null}
        {command && game ? (
          <Dock label="Stato maggiore"><CommandPanel summary={commandSummaryData} parentOptions={parentOptions} orbat={game.orbat ?? createOrbatState()} units={unitsList(game, unitsFile.units)} nation={game.player} date={game.date} nationName={NATION_NAMES[game.player]} selectedId={command.selected} notice={command.notice}
            onSelect={(id) => setCommand((c) => ({ ...c, selected: id, notice: null }))}
            onAttach={(unitId, parentId) => { try { const r = playerAttach(game, { unitId, parentId, units: unitsList(game, unitsFile.units) }); setGame(r.state); setCommand((c) => ({ ...c, notice: `${unitOf(game, unitId, UNITS_BY_ID).name} è ora agli ordini di ${unitOf(game, parentId, UNITS_BY_ID).name}.` })); return true; } catch (e) { setCommand((c) => ({ ...c, notice: e.message })); return false; } }}
            onDetach={(unitId) => { try { const r = playerDetach(game, unitId, { units: unitsList(game, unitsFile.units) }); setGame(r.state); setCommand((c) => ({ ...c, notice: `${unitOf(game, unitId, UNITS_BY_ID).name} non ha più un comando superiore.` })); } catch (e) { setCommand((c) => ({ ...c, notice: e.message })); } }}
            childOptions={childOptions} subsOf={subordinatesOf} statsOf={statsOf} divisionsOf={divisionsOf} farIds={commandLinks?.farIds} fightersOf={fightersAmong}
            onMarch={moveNet ? (ids) => { setOrderTo({ ids, back: command.selected, note: null }); setCommand(null); setArmySel(null); setMoveMode(false); } : undefined}
            onAssign={(ids) => { setTheater({ draft: { kind: 'attack', provinces: [], units: fightersAmong(ids) }, notice: null }); setCommand(null); setArmySel(null); }}
            onEntrench={(ids, on) => { try { const list = on ? fightersAmong(ids) : ids; setGame(playerToggleEntrench(game, { unitIds: list, on, ctx: THEATER_CTX })); setCommand((c) => ({ ...c, notice: on ? `${list.length} ${list.length === 1 ? 'divisione si trincera' : 'divisioni si trincerano'}.` : 'Le divisioni smettono di trincerarsi.' })); } catch (e) { setCommand((c) => ({ ...c, notice: e.message })); } }}
            onClose={() => setCommand(null)} /></Dock>
        ) : null}
        {editor && game ? (
          <DivisionEditor modules={ALL_MODULES.filter((m) => m.nation === game.player)} rules={editorRulesFile} nation={game.player} date={game.date} researched={techsOf(game.nations?.[game.player])} techName={techName}
            designs={designsOf(game, game.player).map((d) => { const t = designTotals(d.modules, ALL_MODULES); return { ...d, men: t.men, battalions: d.modules.reduce((x, [, n]) => x + n, 0), used: divisionsUsing(game, d.id).length }; })}
            presets={MODULE_PRESETS.filter((p) => p.nation === game.player)} divisions={divisionRows(game, game.player, unitsList(game, unitsFile.units), designsOf(game, game.player), templateLabel)}
            needsOf={(ids, designId) => reorgNeeds(game, game.player, ids, (id) => reorganizePreview(game, id, designId, designCtx(game, id)), (k) => EQUIPMENT_NAMES.get(k) ?? k)}
            notice={editor.notice} onClose={closeEditor} nationName={NATION_NAMES[game.player] ?? game.player}
            firepowerOf={(equipment, men) => rawFirepower(Object.fromEntries(Object.entries(equipment).map(([k, v]) => [`equipment.${k}`, { planned: v, effective: v }])), (k) => WEAPON_OF(game.player, k), battleV2File, men, { year: Number(game.date.slice(0, 4)), resolve: (id) => WEAPON_OF(game.player, `equipment.${id}`) })}
            onCreate={(name, list) => { try { const r = createDesign(game, { nation: game.player, name, modules: list }, { modules: ALL_MODULES, rules: editorRulesFile, researched: techsOf(game.nations?.[game.player]) }); setGame(r.state); setEditor((x) => ({ ...x, notice: `Modello «${name.trim()}» salvato.` })); return r.id; } catch (e) { setEditor((x) => ({ ...x, notice: e.message })); return false; } }}
            onDelete={(id) => { try { setGame((g) => deleteDesign(g, id)); setEditor((x) => ({ ...x, notice: 'Modello eliminato.' })); } catch (e) { setEditor((x) => ({ ...x, notice: e.message })); } }}
            raise={{ provinces: homeProvinces(game, game.player, provinceName), previewOf: (designId, province) => raisePreview(game, { nation: game.player, designId, province: province || null }, raiseCtx(game, game.player)), training: trainingList(game, game.player), nameOf: (k) => EQUIPMENT_NAMES.get(k) ?? k }}
            onRaise={(designId, province, count) => {
              let s = game; const names = []; let err = null;
              for (let i = 0; i < count; i++) { try { const r = raiseDivision(s, { nation: game.player, designId, province: raiseProvinceFor(s, game.player, province) }, raiseCtx(s, game.player)); s = r.state; names.push(r.name); } catch (e) { err = e.message; break; } }
              if (names.length) setGame(s);
              setEditor((x) => ({ ...x, notice: `${names.length ? `In formazione: ${names.join(', ')}.` : ''}${err ? ` ${names.length ? 'Le altre no: ' : 'Non formata: '}${err}` : ''}`.trim() }));
            }}
            onReorg={(ids, designId) => {
              let s = game; const done = []; const fail = [];
              for (const id of ids) { try { s = reorganizeDivision(s, id, designId, designCtx(s, id)).state; done.push(id); } catch (e) { fail.push(`${unitOf(game, id, UNITS_BY_ID)?.name ?? id}: ${e.message}`); } }
              setGame(s);
              setEditor((x) => ({ ...x, notice: `${done.length} ${done.length === 1 ? 'divisione riorganizzata' : 'divisioni riorganizzate'}: i pezzi mancanti arrivano con i rinforzi.${fail.length ? ` Non riuscite: ${fail.join('; ')}` : ''}` }));
              return done.length > 0;
            }} />
        ) : null}
        {theater && game ? (
          <Dock label="Teatro"><TheaterPanel alerts={alerts} onForce={(id, f) => { try { setGame((g) => playerForceAttack(g, id, f)); } catch (e) { setTheater((t) => ({ ...t, notice: e.message })); } }} draft={theater.draft} unitCount={theater.draft?.units.length ?? 0} cards={theaterCards} enemies={enemiesOf(game.war, game.player).map((n) => NATION_NAMES[n] ?? n)}
            candidates={[...NATIONS_WITH_UNITS].filter((n) => n !== game.player && !enemiesOf(game.war, game.player).includes(n)).map((n) => ({ id: n, name: NATION_NAMES[n] ?? n })).sort((a, b) => a.name.localeCompare(b.name, 'it'))}
            log={(game.combat?.log ?? []).slice(-8).reverse()} nameOf={(p) => moveNet?.name(p) ?? p} notice={theater.notice}
            onKind={(kind) => setTheater((t) => ({ ...t, notice: null, draft: { ...t.draft, kind, provinces: [] } }))}
            onRemove={(p) => setTheater((t) => ({ ...t, draft: { ...t.draft, provinces: t.draft.provinces.filter((x) => x !== p) } }))}
            onConfirm={confirmAssign} onCancelDraft={() => setTheater({ draft: null, notice: null })}
            onCancelAssignment={(id) => { try { setGame((g) => playerCancelAssignment(g, id)); setTheater((t) => ({ ...t, notice: `Incarico ${id} annullato.` })); } catch (e) { setTheater((t) => ({ ...t, notice: e.message })); } }}
            onDeclareWar={(n) => { const r = GAME_DIPLOMACY.declareWar(game, game.player, n); if (r.ok) { setGame(r.state); setTheater((t) => ({ ...t, notice: `Guerra dichiarata a ${NATION_NAMES[n] ?? n}.` })); } else setTheater((t) => ({ ...t, notice: describeDiplomacyFailure(r.reason, r) })); }}
            onClose={() => setTheater(null)} /></Dock>
        ) : hqId && game && unitOf(game, hqId, UNITS_BY_ID) ? (
          <Dock label="Scheda unità"><UnitSheet infos={[unitInfo(game, unitOf(game, hqId, UNITS_BY_ID), { unitsById: unitsView(game, UNITS_BY_ID), officersById: OFFICERS_BY_ID, initial: INITIAL_POSITIONS, provinceName, conditionConfig, templates: [...FORCES_CTX.templates, ...designTemplates(game, ALL_MODULES)], sourcesOf: EQUIPMENT_SOURCES, fillOf, serviceOf: (u) => serviceOfUnit(servicesFile, game, u) })]} canSetPolicy={false} onClose={() => setHqId(null)} onMoveHq={unitOf(game, hqId, UNITS_BY_ID)?.nation === game.player ? (uid) => { setHqMove(uid); setHqId(null); setArmyNotice('Tocca la provincia di destinazione del comando.'); } : undefined} /></Dock>
        ) : sheet && armyGroup && game ? (
          <Dock label="Scheda unità"><UnitSheet openAttach={sheet.attach} infos={sheet.ids.map((id) => unitInfo(game, unitOf(game, id, UNITS_BY_ID), { unitsById: unitsView(game, UNITS_BY_ID), officersById: OFFICERS_BY_ID, initial: INITIAL_POSITIONS, provinceName, conditionConfig, templates: [...FORCES_CTX.templates, ...designTemplates(game, ALL_MODULES)], sourcesOf: EQUIPMENT_SOURCES, fillOf, serviceOf: (u) => serviceOfUnit(servicesFile, game, u) }))}
            canSetPolicy={radialOwn} onFormCommand={armySel.nation === game.player ? formCommand : undefined} onAttachTo={radialOwn ? attachCommand : undefined} onDetach={radialOwn ? detachCommand : undefined} parentOptions={radialOwn ? parentOptions : undefined} childOptions={radialOwn ? childOptions : undefined} onAttachChild={radialOwn ? attachChild : undefined} onPolicy={(uid, p) => setGame((g) => playerSetPolicy(g, uid, p, conditionConfig, unitOf(game, uid, UNITS_BY_ID)?.nation))} onReinforce={radialOwn ? (uid, on) => setGame((g) => setDivisionReinforcement(g, uid, on)) : undefined} onClose={() => setInfoSheet(false)} /></Dock>
        ) : armyGroup && game ? (
          armyGroup.units.length > 1 ? (
          <Dock label="Armata"><ArmyPanel sourcesOf={EQUIPMENT_SOURCES} fillOf={fillOf} orderCount={orderIds.length} childOptions={armySel.nation === game.player ? childOptions : undefined} onAttachChild={armySel.nation === game.player ? attachChild : undefined} templates={FORCES_CTX.templates} moveMode={moveMode} group={{ ...armyGroup, province: armySel.province }} game={game} unitsById={unitsView(game, UNITS_BY_ID)} officersById={OFFICERS_BY_ID} initial={INITIAL_POSITIONS}
            provinceName={provinceName} conditionConfig={conditionConfig} onPolicy={(uid, p) => setGame((g) => playerSetPolicy(g, uid, p, conditionConfig, unitOf(game, uid, UNITS_BY_ID)?.nation))} onReinforce={(uid, on) => setGame((g) => setDivisionReinforcement(g, uid, on))} onPriority={(uid, on) => setGame((g) => setDivisionPriority(g, uid, on))} canMove={armySel.nation === game.player && moveNet !== null} selected={armyChecked} onToggle={toggleArmy} onSelectAll={(ids) => setArmyChecked(new Set(ids))} onClear={() => setArmyChecked(new Set())} flag={flagsFile.flags[armySel.nation]} nationName={NATION_NAMES[armySel.nation]}
            onAssign={armySel.nation === game.player && moveNet ? startAssign : undefined} entrenchOf={(id) => entrenchOf(game, id, THEATER_CTX.entrenchCfg)} onEntrench={armySel.nation === game.player && moveNet ? (on) => { try { setGame((g) => playerToggleEntrench(g, { unitIds: [...armyChecked], on, ctx: THEATER_CTX })); setArmyNotice(on ? 'Le unità scelte si trincerano: il bonus cresce ogni giorno fermo.' : 'Le unità scelte smettono di trincerarsi.'); } catch (e) { setArmyNotice(e.message); } } : undefined} subordinates={subordinatesOf} onAttachUnit={armySel.nation === game.player ? (uid) => setInfoSheet({ unitId: uid, attach: true }) : undefined} onClose={() => setArmySel(null)} onCancel={() => { setGame((g) => cancelOrders(g, [...armyChecked])); setArmyNotice('Ordini annullati: le unità restano dove sono.'); }} notice={armyNotice} /></Dock>
          ) : (
            <div className="order-bar unit-bar" role="status">
              <span><b>{armyGroup.units[0].name}</b> · {provinceName(armySel.province)}<br />
                {armyNotice ?? (moveMode ? 'Tocca sulla mappa la destinazione: territorio tuo = marcia, nemico (in guerra) = attacco.'
                  : game.movement?.orders?.[armyGroup.units[0].id] ? `In marcia verso ${provinceName(game.movement.orders[armyGroup.units[0].id].path.at(-1))}` : (radialOwn ? 'Usa i pulsanti sul segnalino: muovi, trincera, scheda (i), inquadra (catena).' : 'Unità di un’altra nazione: puoi vederla, non dare ordini.'))}</span>
              {game.movement?.orders?.[armyGroup.units[0].id] ? <button type="button" onClick={() => { setGame((g) => cancelOrders(g, [armyGroup.units[0].id])); setArmyNotice('Ordine annullato: l’unità resta dove è.'); }}>Annulla ordine</button> : null}
              <button type="button" aria-label="Chiudi" onClick={() => setArmySel(null)}>×</button>
            </div>
          )
        ) : (command || theater || editor) || (!(seaId && seaById.get(seaId)) && !selectedItem) ? null : infoOpen ? (
          seaId && seaById.get(seaId) ? (
            <Dock label="Zona marittima"><SeaPanel zone={seaById.get(seaId)} byId={seaById} onClose={() => setInfoOpen(false)} onSelect={selectSea} /></Dock>
          ) : (
            <Dock label="Provincia"><ProvincePanel sum={provinceTotal} hqs={selectedItem ? (estimatedHqs.get(selectedItem.props.id) ?? estimatedHqs.get(selectedItem.props.parentProvince ?? selectedItem.props.id) ?? null) : null} onOpenHq={(id) => { setHqId(id); setInfoOpen(false); }} item={selectedItem} nationNames={NATION_NAMES} nationControl={control} provinceResources={provinceResources} provinceData={provinceData} linkStats={linkStats} hydro={provinceData?.hydro ?? null} game={game} onClose={() => setInfoOpen(false)} build={buildOptions ? <ProvinceBuild key={selectedItem.id} options={buildOptions} onOrder={placeOrder} upgrades={provinceUpgrades} links={provinceLinks} ports={provincePorts} focusPortId={selectedItem.id} yards={provinceYards} /> : null} /></Dock>
          )
        ) : (
          <button type="button" className="info-btn" aria-label="Mostra i dati della selezione" onClick={() => { setInfoOpen(true); setCommand(null); setTheater(null); setEditor(null); }}>i</button>
        )}
      </div>
      )}
    </div>
  );
}
