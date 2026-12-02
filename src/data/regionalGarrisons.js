// Sedi di guarnigione al 1/1/1936 per le unità attive senza una stazione risolvibile, da regole ESPLICITE (scelta dell'utente del 29/11/2026:
// «1» = scope delle 388 unità attive al 1/1/1936).
// Fonte principale: data/units/source/garrigioni_regionali_1936.csv (conteggi PER REGIONE, non per unità, con città). Ogni regola cita la riga
// del CSV che usa; le regole senza riga del CSV dichiarano che vengono dalla conoscenza generale e hanno affidabilità bassa.
// Ripartizione: le unità di una regola, in ordine di id, vanno a turno nelle città della regola (round-robin). È una scelta dichiarata, non un dato.
// Funzioni PURE: l'I/O sta in scripts/build-deployment.js. Una città o provincia che non risolve lancia un errore (mai un'unità persa in silenzio).
import { parseCsv } from './csv.js';
import { norm } from './deployment.js';
import { isActiveAt } from './units.js';

export const REGIONAL_SOURCE_FILE = 'garrigioni_regionali_1936.csv';
export const REGIONAL_DATE = '1936-01-01';

const byStation = (station) => (u) => Boolean(u.station) && norm(u.station) === norm(station);
const noStation = (u) => !u.station;
const city = (province, seat) => ({ province, seat });

/** Regole in ordine: la prima che prende un'unità vince. csv: [paese, regione] nel CSV; null = conoscenza generale (affidabilità bassa). */
export const REGIONAL_RULES = [
  // distretto transbaikalico (02/12/2026): la provincia di Čita esiste già nel catalogo (P_USSR_CHITA), come sede coerente con la caserma VO-11
  { match: byStation('transbaikalico'), cities: [city('P_USSR_CHITA', 'Čita')], reliability: 'media (conoscenza generale)', src: 'sede del distretto transbaikalico a Čita; coerente con la caserma USSR-VO-11 nel file delle caserme (data/military/barracks.json)' },
  // divisioni senza stazione e fuori dal CSV: sede da fonte esterna (29/11/2026). src = fonte; reliability = affidabilità dichiarata.
  { match: (u) => u.nation === 'DEU' && u.name === '23. Infanterie-Division' && noStation(u), cities: [city('P_DEU_KURMARK', 'Potsdam')], reliability: 'media (fonte secondaria)', src: 'Wikipedia EN, infobox "23rd Infantry Division (Wehrmacht)": guarnigione Potsdam, Wehrkreis III; non verificata su fonti ufficiali' },
  { match: (u) => u.nation === 'GBR' && u.name === '3rd Infantry Division' && noStation(u), cities: [city('P_GBR_WILTSHIRE', 'Bulford')], reliability: 'media (fonte secondaria)', src: 'britishmilitaryhistory.co.uk, Southern Command 1930: quartier generale a Bulford (Wiltshire)' },
  { match: (u) => u.nation === 'GBR' && u.name === '4th Infantry Division' && noStation(u), cities: [city('P_GBR_ESSEX', 'Comando Orientale (sede non confermata)')], reliability: 'bassa', src: 'britishmilitaryhistory.co.uk: divisione nel Comando Orientale (Eastern Command); sede precisa non trovata, provincia dell\'Essex per il comando' },
  { match: (u) => u.nation === 'GBR' && u.name === '5th Infantry Division' && noStation(u), cities: [city('P_GBR_YORKSHIRE', 'Catterick')], reliability: 'media (fonte secondaria)', src: 'britishmilitaryhistory.co.uk e Wikipedia: Comando Settentrionale, quartier generale a Catterick Camp (North Yorkshire)' },
  { match: (u) => u.nation === 'USA' && u.name === '1st Infantry Division' && noStation(u), cities: [city('P_USA_MASSACHUSETTS', 'Fort Devens')], reliability: 'bassa', src: 'ipotesi: I Corpo d\'area (Massachusetts), sede Fort Devens non confermata da fonte per il 1936' },
  { match: (u) => u.nation === 'USA' && u.name === '2nd Infantry Division' && noStation(u), cities: [city('P_USA_TEXAS', 'Fort Sam Houston')], reliability: 'media (fonte secondaria)', src: 'fonte generale sulle divisioni USA: 2ª divisione concentrata a Fort Sam Houston (Texas); data 1936 non precisata' },
  { match: (u) => u.nation === 'USA' && u.name === '3rd Infantry Division' && noStation(u), cities: [city('P_USA_WASHINGTON', 'Fort Lewis')], reliability: 'media (fonte secondaria)', src: 'Lewis Army Museum: la 3ª divisione a Fort Lewis (Washington) nel 1938; per il 1936 si estende quella sede' },
  // stazioni del catalogo non riconosciute
  { match: byStation('Rhône / Lyon'), cities: [city('P_FRA_RHONE', 'Lione')], csv: ['Francia', 'Sud-est'] },
  { match: byStation('Algeri / Algeria'), cities: [city('P_ALG_ALGER', 'Algeri')], csv: ['Francia', 'Nord Africa'] },
  { match: byStation('Nord / Lille'), cities: [city('P_FRA_NORD', 'Lilla')], csv: ['Francia', 'Nord'] },
  { match: byStation('Somme / Amiens'), cities: [city('P_FRA_SOMME', 'Amiens')], csv: ['Francia', 'Nord'] },
  { match: byStation('Francia orientale'), cities: [city('P_FRA_BAS_RHIN', 'Strasburgo')], csv: ['Francia', 'Est'] },
  { match: (u) => byStation('bielorusso')(u) || byStation('Distretto militare bielorusso')(u), cities: [city('P_USSR_MINSK', 'Minsk')], csv: ['Unione Sovietica', 'Bielorussia'] },
  { match: byStation('Distretto militare di Kiev'), cities: [city('P_USSR_KIEV', 'Kiev')], csv: ['Unione Sovietica', 'Ucraina'] },
  { match: byStation('Distretto militare di Leningrado'), cities: [city('P_USSR_LENINGRAD', 'Leningrado')], csv: null, note: 'sede del distretto di Leningrado, non nel CSV' },
  { match: byStation('del Volga'), cities: [city('P_USSR_SAMARA', 'Kuibyshev')], csv: null, note: 'sede del distretto del Volga (Kuibyshev), non nel CSV' },
  { match: byStation('degli Urali'), cities: [city('P_USSR_SVERDLOVSK', 'Sverdlovsk')], csv: null, note: 'sede del distretto degli Urali, non nel CSV' },
  { match: byStation('siberiano'), cities: [city('P_USSR_NOVOSIBIRSK', 'Novosibirsk')], csv: null, note: 'sede del distretto siberiano (Novosibirsk), non nel CSV' },
  { match: byStation('del Caucaso Settentrionale'), cities: [city('P_USSR_ABSHERON', 'Baku')], csv: ['Unione Sovietica', 'Caucaso'] },
  // Tbilisi (Tiflis) è nel CSV (Caucaso) ma non nel catalogo città: la provincia è Kvemo Kartli, come nel file delle caserme
  { match: byStation('transcaucasico'), cities: [city('P_USSR_KVEMO_KARTLI', 'Tbilisi')], csv: ['Unione Sovietica', 'Caucaso'] },
  { match: byStation("dell'Asia Centrale"), cities: [city('P_USSR_SAMARKAND', 'Samarcanda')], csv: ['Unione Sovietica', 'Asia centrale'] },
  { match: byStation('Estremo Oriente'), cities: [city('P_USSR_KHABAROVSK', 'Chabarovsk')], csv: ['Unione Sovietica', 'Estremo Oriente'] },
  // senza stazione
  { match: (u) => noStation(u) && u.name === 'Kwantung Army', cities: [city('P_MAN_JILIN', 'Changchun')], csv: ['Giappone', 'Manciuria'] },
  { match: (u) => u.nation === 'JPN' && u.echelon === 'division' && noStation(u), cities: [city('P_JPN_TOKYO', 'Tokyo'), city('P_JPN_OSAKA_PREFECTURE', 'Osaka'), city('P_JPN_AICHI_PREFECTURE', 'Nagoya')], csv: ['Giappone', 'Honshu'] },
  { match: (u) => u.nation === 'USSR' && (u.echelon === 'division' || u.echelon === 'brigade') && noStation(u), cities: [city('P_USSR_MINSK', 'Minsk'), city('P_USSR_SMOLENSK', 'Smolensk'), city('P_USSR_KIEV', 'Kiev')], csv: ['Unione Sovietica', 'Fronte occidentale'] },
];

/**
 * Guarnigioni da regole esplicite: [{ unit, seat, province, reliability, source }] (stesso formato di data/units/source/*.json).
 * Solo unità attive alla data; ogni città/provincia deve esistere nel catalogo.
 */
export function regionalGarrisons({ units, cities, provinces, csvText, date = REGIONAL_DATE }) {
  const rows = parseCsv(csvText, { name: REGIONAL_SOURCE_FILE });
  const mothers = new Set(provinces.map((p) => p.parentProvince ?? p.id));
  const csvRow = (country, region) => {
    const r = rows.find((x) => x.country === country && x.region === region);
    if (!r) throw new Error(`garrigioni: ${country} – ${region} non è nel CSV`);
    return r;
  };
  const out = [];
  const claimed = new Set();
  const active = units.filter((u) => isActiveAt(u, date, { policy: 'strict' })).sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const rule of REGIONAL_RULES) {
    const list = active.filter((u) => !claimed.has(u.id) && rule.match(u));
    list.forEach((u, i) => {
      const c = rule.cities[i % rule.cities.length];
      if (!mothers.has(c.province)) throw new Error(`garrigioni: provincia ${c.province} (${c.seat}) non è nel catalogo`);
      claimed.add(u.id);
      if (rule.src) {
        out.push({ unit: u.id, seat: c.seat, province: c.province, reliability: rule.reliability, source: rule.src });
      } else if (rule.csv) {
        const r = csvRow(...rule.csv);
        out.push({ unit: u.id, seat: c.seat, province: c.province, reliability: `media, CSV: ${r.certainty}`, source: `CSV garrigioni regionali 1936, ${rule.csv[0]} – ${rule.csv[1]} (${r.garrison_location})` });
      } else {
        out.push({ unit: u.id, seat: c.seat, province: c.province, reliability: 'bassa', source: `conoscenza generale, ${rule.note}` });
      }
    });
  }
  return out;
}
