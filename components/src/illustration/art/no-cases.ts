import { svg } from 'lit';

/** A clipboard with empty, dashed check circles: no cases or tickets assigned. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="152" rx="56" ry="6"/>
<rect class="primary-soft" x="72" y="40" width="96" height="108" rx="10"/>
<rect class="surface" x="82" y="54" width="76" height="86" rx="5"/>
<rect class="primary" x="102" y="32" width="36" height="16" rx="6"/>
<circle class="stroke" stroke-width="2.5" stroke-dasharray="4 4" cx="95" cy="76" r="6"/>
<rect class="inset" x="108" y="73" width="38" height="6" rx="3"/>
<circle class="stroke" stroke-width="2.5" stroke-dasharray="4 4" cx="95" cy="98" r="6"/>
<rect class="inset" x="108" y="95" width="30" height="6" rx="3"/>
<circle class="stroke" stroke-width="2.5" stroke-dasharray="4 4" cx="95" cy="120" r="6"/>
<rect class="inset" x="108" y="117" width="34" height="6" rx="3"/>
<path class="accent" d="M184 44l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>
<circle class="accent-alt" cx="52" cy="62" r="5"/>`;
