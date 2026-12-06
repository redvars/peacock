import { svg } from 'lit';

/** An envelope with a check badge and motion lines: your message is on its way. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="124" cy="152" rx="58" ry="6"/>
<rect class="surface" x="64" y="62" width="116" height="78" rx="10"/>
<path class="primary-soft" d="M64 72a10 10 0 0 1 10-10h96a10 10 0 0 1 10 10l-58 42z"/>
<path class="stroke" stroke-width="2.5" d="m68 68 52 40 52-40"/>
<path class="stroke" stroke-width="3" d="M30 86h18M24 102h24M34 118h14"/>
<circle class="success" cx="178" cy="62" r="16"/>
<path class="stroke-surface" stroke-width="4" d="m170 62 6 6 11-12"/>
<path class="accent" d="M80 34l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>
<circle class="accent-alt" cx="200" cy="116" r="5"/>`;
