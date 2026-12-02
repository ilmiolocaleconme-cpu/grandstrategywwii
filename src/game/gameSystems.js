// Lista dei sistemi giornalieri della partita (secondo passo, 26/11/2026): spostata da App.jsx senza modifiche di comportamento.
// Riceve dal componente i valori derivati dai dati (ctx) e importa direttamente tutto il resto. Ordine del giorno: quello di prima.
import { unitsView, unitsList } from '../rules/unitRegistry.js';
import resources from '../../data/resources.json';
import political from '../../data/political_1936.json';
import nations from '../../data/nations.json';
import { controllerOf } from '../map/geo.js';
import initialCash from '../../data/industry/initial_cash.json';
import fertilizerData from '../../data/agriculture/fertilizer_effect.json';
import horseBreeding from '../../data/agriculture/horse_breeding.json';
import hospitalCare from '../../data/medical/hospital_care.json';
import { createForcesActivationSystem } from './forcesState.js';
import { createMobilizationSystem } from './mobilizationState.js';
import eventsFile from '../../data/events/events.json';
import { createEventsSystem } from './eventsState.js';
import { createTradeSystem } from './tradeState.js';
import unitsFile from '../../data/units/units.json';
import deploymentFile from '../../data/units/deployment_1936.json';
import officersFile from '../../data/officers/officers.json';
import { commandersSystem } from './commandersState.js';
import { createMovementSystem } from './movementState.js';
import { createOrbatState } from '../rules/orbat.js';
import { createAiWarSystem } from './aiWarSystem.js';
import { createTheaterSystem, provinceController } from './theaterState.js';
import { atWar } from '../rules/war.js';
import { positionOf } from '../rules/movement.js';
import depotsFile from '../../data/units/depots.json';
import { createModernizationSystem } from './modernizationSystem.js';
import { createReinforcementSystem, depotRoute } from './reinforcementSystem.js';
import battleV2File from '../../data/units/battle_v2.json';
import { groupUnlocked, recipeLockReasons } from '../data/equipmentProduction.js';
import { createCasualtySystem } from './casualtyState.js';
import { barracksOrigins } from './barracksState.js';
import { createFacilityCaptureSystem } from '../rules/facilityPlacement.js';
import facilityPlacementFile from '../../data/industry/facility_placement.json';
import { servicePriority } from '../data/services.js';
import { completeFormations, availableManpower } from '../rules/commandFormation.js';
import { createConditionSystem } from './conditionState.js';
import { createCommandDistanceSystem } from './commandDistanceState.js';
import { createEconomySystem } from './economySystem.js';
import mineSites from '../../data/resources/mine_sites.json';
import equipmentProductionTable from '../../data/units/equipment/equipment_production.json';
import productionExperienceFile from '../../data/industry/production_experience.json';
import mobilizationLaws from '../../data/units/mobilization_laws.json';
import extractionBaseline from '../../data/resources/extraction_baseline.json';
import hydroPlants from '../../data/resources/hydro_plants.json';
import { techsOf } from './research.js';
import historicalTechFile from '../../data/research/historical_tech_dates.json';
import { createHistoricalTechSystem } from './historicalTech.js';
import doctrinesFile from '../../data/ai/doctrines.json';
import { doctrinesOf } from '../data/doctrines.js';
import servicesFile from '../../data/units/services.json';
import barracksFile from '../../data/military/barracks.json';
import { createPromotionSystem } from './honorsState.js';
import { createRetoolSystem } from './retoolSystem.js';
import { modelScore } from '../rules/aiProduction.js';

/** ctx: valori costruiti dal componente (App.jsx) con il loro nome. Ritorna la lista dei sistemi del giorno. */
export function createGameSystems(ctx) {
  const { ALL_MODULES, EQUIPMENT_CLASSES_WITH_MODELS, EQUIPMENT_PREDECESSORS, EQUIPMENT_RECIPE_BY_EQ, EQUIPMENT_RELATED, EQUIPMENT_SOURCES, FORCES_CTX, GAME_AI, GAME_AI_DIPLOMACY, GAME_AI_TRADE, GAME_BUILD, GAME_CATALOG, GAME_DIPLOMACY, GAME_RESEARCH, GAME_SEA, GAME_SECURITY, INITIAL_POSITIONS, MOVE_NET, START_ECONOMY, THEATER_CTX, UNITS_BY_ID, WEAPON_OF, conditionConfig, controlFn, economyData, gameNet, hospitalManpower, placeControllerOf } = ctx;
  return [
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
}
