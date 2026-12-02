import { useState } from 'react';

// Contenitore unico dei pannelli della mappa (passo 3). Il pannello che c'è dentro non cambia: cambia solo il riquadro.
// Su telefono in verticale è un foglio in basso con tre altezze (solo intestazione, metà, piena), toccando la maniglia;
// in orizzontale è una colonna a destra. Il pannello dentro perde il proprio posizionamento assoluto (vedi `.dock` in styles.css).
const HEIGHTS = ['peek', 'half', 'full'];
const ACTION = { peek: 'Allarga il pannello', half: 'Apri a tutta altezza', full: 'Riduci a intestazione' }; // etichetta = azione del prossimo tocco

export default function Dock({ label, children }) {
  const [h, setH] = useState('half');
  const next = () => setH((x) => HEIGHTS[(HEIGHTS.indexOf(x) + 1) % HEIGHTS.length]);
  return (
    <div className="dock" data-h={h} role="region" aria-label={label}>
      <button type="button" className="dock-handle" onClick={next} aria-label={ACTION[h]} title={ACTION[h]}><span aria-hidden="true" /></button>
      <div className="dock-body">{children}</div>
    </div>
  );
}
