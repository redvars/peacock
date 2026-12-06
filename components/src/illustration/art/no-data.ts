import { svg } from 'lit';

/** A chart panel with dashed, empty bars: no data to plot yet. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="152" rx="62" ry="6"/>
<rect class="surface" x="56" y="40" width="128" height="108" rx="10"/>
<path class="stroke" stroke-width="2.5" d="M72 54v82h96"/>
<rect class="stroke-dashed" stroke-width="2.5" x="84" y="104" width="16" height="32" rx="3"/>
<rect class="stroke-dashed" stroke-width="2.5" x="108" y="84" width="16" height="52" rx="3"/>
<rect class="stroke-dashed" stroke-width="2.5" x="132" y="112" width="16" height="24" rx="3"/>
<circle class="primary" cx="164" cy="64" r="4"/>
<path class="accent" d="M196 44l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>
<circle class="accent-alt" cx="46" cy="124" r="5"/>`;
