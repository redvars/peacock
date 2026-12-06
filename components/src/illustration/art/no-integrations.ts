import { svg } from 'lit';

/** A plug and a socket just apart, with a spark between: nothing connected yet. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="152" rx="66" ry="6"/>
<path class="stroke-primary" stroke-width="6" d="M52 92H38c-8 0-10 12-18 12"/>
<path class="stroke-primary" stroke-width="6" d="M188 92h14c8 0 10 12 18 12"/>
<rect class="primary" x="52" y="74" width="44" height="36" rx="9"/>
<rect class="primary" x="96" y="81" width="16" height="6" rx="3"/>
<rect class="primary" x="96" y="97" width="16" height="6" rx="3"/>
<rect class="primary-soft" x="132" y="74" width="56" height="36" rx="9"/>
<rect class="inset" x="132" y="81" width="14" height="6" rx="3"/>
<rect class="inset" x="132" y="97" width="14" height="6" rx="3"/>
<path class="accent" d="M124 66l-7 15h7l-5 15 12-18h-8z"/>
<circle class="accent-alt" cx="60" cy="48" r="5"/>
<path class="accent" d="M184 46l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>`;
