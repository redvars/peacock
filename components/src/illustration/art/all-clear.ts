import { svg } from 'lit';

/** A shield with a check mark and a night sky: no open incidents, a quiet on-call shift. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="152" rx="46" ry="6"/>
<path class="success-soft" d="M120 34l46 16v36c0 30-20 48-46 58-26-10-46-28-46-58V50z"/>
<path class="success" d="M120 50l32 11v25c0 21-14 34-32 41-18-7-32-20-32-41V61z"/>
<path class="stroke-surface" stroke-width="7" d="m104 90 12 12 22-24"/>
<path class="accent" d="M180 40a14 14 0 1 0 12 22 12 12 0 0 1-12-22z"/>
<path class="primary" d="M56 52l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>
<circle class="accent-alt" cx="190" cy="118" r="4"/>`;
