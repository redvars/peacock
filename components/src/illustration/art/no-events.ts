import { svg } from 'lit';

/** A calendar page with empty, dashed days: nothing scheduled. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="152" rx="62" ry="6"/>
<rect class="surface" x="60" y="46" width="120" height="98" rx="10"/>
<path class="primary" d="M60 56a10 10 0 0 1 10-10h100a10 10 0 0 1 10 10v18H60z"/>
<rect class="primary-soft" x="86" y="36" width="8" height="18" rx="4"/>
<rect class="primary-soft" x="146" y="36" width="8" height="18" rx="4"/>
<circle class="inset" cx="82" cy="92" r="5"/><circle class="inset" cx="104" cy="92" r="5"/><circle class="inset" cx="126" cy="92" r="5"/><circle class="inset" cx="148" cy="92" r="5"/>
<circle class="inset" cx="82" cy="114" r="5"/><circle class="inset" cx="104" cy="114" r="5"/><circle class="inset" cx="126" cy="114" r="5"/>
<circle class="stroke-dashed" stroke-width="2.5" cx="152" cy="114" r="9"/>
<path class="accent" d="M196 56l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>
<circle class="accent-alt" cx="48" cy="120" r="5"/>`;
