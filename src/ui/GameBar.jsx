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
export function GameStats({ stats, econ = null, onAlerts }) {
  if (!stats) return null;
  const { ecv, men, readiness, divisions, alerts } = stats;
  // Le scorte nel motore compaiono solo se positive: una risorsa assente NON è zero, è «non registrata» → «—».
  const tons = (id) => { const s = econ?.stocks?.find((x) => x.id === id); return s ? `${fmt(s.tons)} t` : '—'; };
  const pieces = econ?.equipmentStocks ? econ.equipmentStocks.reduce((t, e) => t + e.pieces, 0) : null;
  const surplus = econ?.power?.surplus ?? null;
  return (
    <div className="gb-stats" role="region" aria-label="Situazione della nazione">
      <span className="gs"><small>Cassa</small><b>{fmt(ecv)} ECV</b></span>
      <span className={`gs${surplus !== null && surplus < 0 ? ' warn' : ''}`} title="Energia: produzione meno consumo"><small>Energia</small><b>{surplus === null ? '—' : `${surplus > 0 ? '+' : ''}${fmt(surplus)} MW`}</b></span>
      <span className="gs" title="Acciaio in magazzino"><small>Acciaio</small><b>{tons('steel')}</b></span>
      <span className="gs" title="Minerale di ferro in magazzino"><small>Minerale ferro</small><b>{tons('iron_ore')}</b></span>
      <span className="gs" title="Petrolio in magazzino"><small>Petrolio</small><b>{tons('oil')}</b></span>
      <span className="gs" title="Pezzi di equipaggiamento pronti"><small>Prodotti finiti</small><b>{pieces === null ? '—' : fmt(pieces)}</b></span>
      <span className="gs"><small>Uomini liberi</small><b>{fmt(men)}</b></span>
      <span className="gs"><small>Prontezza</small><b>{readiness === null ? '—' : `${readiness}%`}</b></span>
      <span className="gs"><small>Divisioni</small><b>{divisions}</b></span>
      <button type="button" className={`gs gs-btn${alerts ? ' warn' : ''}`} onClick={onAlerts} disabled={!alerts} aria-label={alerts ? `${alerts} allarmi: apri il Teatro` : 'Nessun allarme'}><small>Allarmi</small><b>{alerts}</b></button>
    </div>
  );
}
