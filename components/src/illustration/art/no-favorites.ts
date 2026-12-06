import { svg } from 'lit';

/** A dashed star outline with an add badge: nothing starred or bookmarked yet. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="152" rx="46" ry="6"/>
<path class="primary-soft" d="M120 44l10.6 27.4 29.3 1.6-22.8 18.6 7.6 28.4L120 104l-24.7 16 7.6-28.4L80.1 73l29.3-1.6z"/>
<path class="stroke-dashed" stroke-width="3" d="M120 44l10.6 27.4 29.3 1.6-22.8 18.6 7.6 28.4L120 104l-24.7 16 7.6-28.4L80.1 73l29.3-1.6z"/>
<circle class="primary" cx="164" cy="122" r="15"/>
<path class="stroke-on-primary" stroke-width="4" d="M164 115v14m-7-7h14"/>
<path class="accent" d="M62 50l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>
<circle class="accent-alt" cx="190" cy="56" r="5"/>`;
