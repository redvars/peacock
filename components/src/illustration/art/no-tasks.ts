import { svg } from 'lit';

/** A kanban board with a dashed, empty card slot in the middle column: no tasks yet. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="152" rx="66" ry="6"/>
<rect class="surface" x="52" y="44" width="40" height="100" rx="7"/>
<rect class="surface" x="100" y="44" width="40" height="100" rx="7"/>
<rect class="surface" x="148" y="44" width="40" height="100" rx="7"/>
<rect class="primary" x="60" y="52" width="20" height="5" rx="2.5"/>
<rect class="primary" x="108" y="52" width="20" height="5" rx="2.5"/>
<rect class="primary" x="156" y="52" width="20" height="5" rx="2.5"/>
<rect class="inset" x="58" y="66" width="28" height="18" rx="4"/>
<rect class="inset" x="58" y="90" width="28" height="18" rx="4"/>
<rect class="primary-soft" x="154" y="66" width="28" height="18" rx="4"/>
<rect class="stroke-dashed" stroke-width="2.5" x="106" y="66" width="28" height="22" rx="4"/>
<path class="stroke-primary" stroke-width="2.5" d="M120 72v10m-5-5h10"/>
<path class="accent" d="M200 50l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>
<circle class="accent-alt" cx="40" cy="124" r="5"/>`;
