import { formatDate } from '../game/calendar.js';
import { MAX_SPEED, SPEEDS } from '../game/speed.js';

const Icon = ({ children }) => <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">{children}</svg>;
const Back = () => <Icon><path d="M10 4v12L2 10zM18 4v12l-8-6z" /></Icon>;
const Pause = () => <Icon><rect x="4" y="3" width="4.5" height="14" rx="1" /><rect x="11.5" y="3" width="4.5" height="14" rx="1" /></Icon>;
const Forward = () => <Icon><path d="M2 4v12l8-6zM10 4v12l8-6z" /></Icon>;

/** Controlli della partita dentro la barra unica in alto: data, nazione e tre pulsanti del tempo (indietro, pausa, avanti). Salva, Esci e gli errori di salvataggio stanno altrove (schermata Partita, sotto la barra). Non possiede stato. */
export default function GameBar({
  game, playerName, running, speed, onBack, onPause, onForward, onStep,
}) {
  const label = SPEEDS.find((s) => s.id === speed)?.label ?? '';
  return (
    <div className="gamebar" role="region" aria-label="Partita">
      <div className="gb-info">
        <strong>{formatDate(game.date)}</strong>
        <span className="muted">{playerName}</span>
      </div>
      <div className="gb-controls">
        <div className="gb-clock" role="group" aria-label="Tempo">
          <button type="button" onClick={onBack} disabled={!running} aria-label="Indietro: rallenta, a 1× mette in pausa"><Back /></button>
          <button type="button" className={`gb-pause${running ? '' : ' paused'}`} onClick={onPause} aria-pressed={!running} aria-label={running ? 'Pausa' : 'In pausa: tocca per riprendere'}><Pause /></button>
          <button type="button" onClick={onForward} disabled={running && speed >= MAX_SPEED} aria-label={running ? 'Avanti: accelera' : 'Avanti: riprendi'}><Forward /></button>
          {running ? <span className="gb-speed" aria-live="polite">{label}</span> : null}
        </div>
        <button type="button" onClick={onStep} disabled={running} aria-label="Avanza di un giorno">+1 g</button>
      </div>
    </div>
  );
}

const fmt = (v) => (v === null || v === undefined ? '—' : Math.round(v).toLocaleString('it-IT'));

/** Indicatori di decisione sempre visibili sulla mappa, sotto la barra: cassa, uomini liberi, prontezza, divisioni, allarmi.
 * `stats` è il riepilogo già calcolato dal motore (rules/commandSummary.js): nessuna formula qui. Gli allarmi aprono il Teatro. */
// Icone a tratto (24×24): ogni indicatore ha un'icona e un titolo leggibile al tocco prolungato, niente etichette scritte.
const SI = ({ children }) => <svg viewBox="0 0 24 24" className="gs-ico" aria-hidden="true">{children}</svg>;
const ICON = {
  ecv: <SI><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v9M9.5 9.5h3.5a1.5 1.5 0 0 1 0 3h-2a1.5 1.5 0 0 0 0 3H15" /></SI>,
  energy: <SI><path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" /></SI>,
  steel: <SI><path d="M3 16.5l3-7h12l3 7z" /><path d="M7 9.5l2 7M14 9.5l-2 7" /></SI>,
  ore: <SI><path d="M4 17l3-8 5-3.5 6 4.5 2 7z" /><path d="M9 14l2-2 3 1" /></SI>,
  oil: <SI><path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z" /></SI>,
  goods: <SI><path d="M3 8l9-5 9 5v8l-9 5-9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></SI>,
  men: <SI><circle cx="9" cy="8" r="3" /><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 11a3 3 0 1 0 0-6M18 14c2 .5 3 2.5 3 6" /></SI>,
  ready: <SI><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" /><path d="M9 12l2 2 4-4" /></SI>,
  div: <SI><rect x="3" y="5" width="18" height="14" /><path d="M3 5l18 14M21 5L3 19" /></SI>,
  alarm: <SI><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" /></SI>,
};
// Numeri compatti (2,9 Mln, 227 k): la barra ha poco spazio; il valore esatto resta nel titolo.
const compact = (v) => (v === null || v === undefined ? '—' : new Intl.NumberFormat('it-IT', { notation: 'compact', maximumFractionDigits: 1 }).format(v));

export function GameStats({ stats, econ = null, onAlerts }) {
  if (!stats) return null;
  const { ecv, men, readiness, divisions, alerts } = stats;
  // Le scorte nel motore compaiono solo se positive: una risorsa assente NON è zero, è «non registrata» → «—».
  const stock = (id) => econ?.stocks?.find((x) => x.id === id)?.tons;
  const tonsOf = (id) => { const t = stock(id); return t === undefined ? null : t; };
  const pieces = econ?.equipmentStocks ? econ.equipmentStocks.reduce((t, e) => t + e.pieces, 0) : null;
  const surplus = econ?.power?.surplus ?? null;
  const chip = (icon, value, title, extra = '') => (
    <span className={`gs${extra}`} title={title} aria-label={title}>{icon}<b>{value}</b></span>
  );
  return (
    <div className="gb-stats" role="region" aria-label="Situazione della nazione">
      <button type="button" className={`gs gs-btn${alerts ? ' warn' : ''}`} onClick={onAlerts} disabled={!alerts} title={alerts ? `${alerts} allarmi: apri il Teatro` : 'Nessun allarme'} aria-label={alerts ? `${alerts} allarmi: apri il Teatro` : 'Nessun allarme'}>{ICON.alarm}<b>{alerts}</b></button>
      {chip(ICON.ecv, compact(ecv), `Cassa: ${fmt(ecv)} ECV`)}
      {chip(ICON.energy, surplus === null ? '—' : `${surplus > 0 ? '+' : ''}${compact(surplus)}`, `Energia: ${surplus === null ? 'dato non disponibile' : `${surplus > 0 ? '+' : ''}${fmt(surplus)} MW`} (produzione meno consumo)`, surplus !== null && surplus < 0 ? ' warn' : '')}
      {chip(ICON.men, compact(men), `Uomini liberi: ${fmt(men)}`)}
      {chip(ICON.goods, compact(pieces), `Prodotti finiti: ${pieces === null ? 'dato non disponibile' : `${fmt(pieces)} pezzi`}`)}
      {chip(ICON.steel, compact(tonsOf('steel')), `Acciaio: ${tonsOf('steel') === null ? 'non registrato' : `${fmt(tonsOf('steel'))} t`}`)}
      {chip(ICON.ore, compact(tonsOf('iron_ore')), `Minerale di ferro: ${tonsOf('iron_ore') === null ? 'non registrato' : `${fmt(tonsOf('iron_ore'))} t`}`)}
      {chip(ICON.oil, compact(tonsOf('oil')), `Petrolio: ${tonsOf('oil') === null ? 'non registrato nei magazzini' : `${fmt(tonsOf('oil'))} t`}`)}
      {chip(ICON.ready, readiness === null ? '—' : `${readiness}%`, `Prontezza: ${readiness === null ? 'dato non disponibile' : `${readiness}%`}`)}
      {chip(ICON.div, divisions, `Divisioni: ${divisions}`)}
    </div>
  );
}
