import { svg } from 'lit';

/** A row of code boxes, three filled, with a check badge: enter your verification code. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="154" rx="52" ry="6"/>
<rect class="surface" x="50" y="50" width="140" height="62" rx="12"/>
<rect class="inset" x="57" y="64" width="16" height="34" rx="5"/>
<rect class="inset" x="79" y="64" width="16" height="34" rx="5"/>
<rect class="inset" x="101" y="64" width="16" height="34" rx="5"/>
<rect class="inset" x="123" y="64" width="16" height="34" rx="5"/>
<rect class="inset" x="145" y="64" width="16" height="34" rx="5"/>
<rect class="inset" x="167" y="64" width="16" height="34" rx="5"/>
<circle class="primary" cx="65" cy="81" r="4.5"/>
<circle class="primary" cx="87" cy="81" r="4.5"/>
<circle class="primary" cx="109" cy="81" r="4.5"/>
<circle class="success" cx="120" cy="124" r="20"/>
<path class="stroke-surface" stroke-width="5" d="m110 124 7 7 14-15"/>
<path class="accent" d="M204 44l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>
<circle class="accent-alt" cx="40" cy="128" r="5"/>`;
