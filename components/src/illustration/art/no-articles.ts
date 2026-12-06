import { svg } from 'lit';

/** An open book with a bookmark and a few lines of text: no knowledge articles yet. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="154" rx="68" ry="6"/>
<path class="primary" d="M52 48v94c24-4 48-2 68 10 20-12 44-14 68-10V48z"/>
<path class="surface" d="M120 58c-12-8-32-10-58-6v82c24-4 46-2 58 6z"/>
<path class="surface" d="M120 58c12-8 32-10 58-6v82c-24-4-46-2-58 6z"/>
<rect class="inset" x="74" y="70" width="34" height="6" rx="3"/>
<rect class="inset" x="74" y="84" width="28" height="6" rx="3"/>
<rect class="inset" x="74" y="98" width="32" height="6" rx="3"/>
<rect class="inset" x="132" y="84" width="34" height="6" rx="3"/>
<rect class="inset" x="132" y="98" width="26" height="6" rx="3"/>
<path class="accent" d="M140 54v28l7-5 7 5V52z"/>
<circle class="accent-alt" cx="44" cy="40" r="5"/>
<path class="primary-soft" d="M196 30l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>`;
