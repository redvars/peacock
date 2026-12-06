import { svg } from 'lit';

/** A clock with a padlock: your session timed out, sign in again. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="152" rx="56" ry="6"/>
<circle class="surface" cx="112" cy="82" r="44"/>
<circle class="stroke-primary" stroke-width="5" cx="112" cy="82" r="44"/>
<rect class="inset" x="110" y="46" width="4" height="8" rx="2"/>
<rect class="inset" x="110" y="110" width="4" height="8" rx="2"/>
<rect class="inset" x="76" y="80" width="8" height="4" rx="2"/>
<path class="stroke-primary" stroke-width="4" d="M112 82V62m0 20 14 10"/>
<path class="stroke" stroke-width="6" d="M154 112v-8a12 12 0 0 1 24 0v8"/>
<rect class="primary" x="146" y="110" width="40" height="32" rx="8"/>
<circle class="on-primary" cx="166" cy="123" r="4"/>
<rect class="on-primary" x="164" y="124" width="4" height="9" rx="2"/>
<path class="accent" d="M192 44l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>`;
