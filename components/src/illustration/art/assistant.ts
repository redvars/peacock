import { svg } from 'lit';

/** A chat bubble holding a large sparkle: ask the AI assistant anything. */
export default svg`<circle class="backdrop" cx="120" cy="88" r="70"/>
<ellipse class="shadow" cx="120" cy="152" rx="56" ry="6"/>
<path class="primary-soft" d="M74 46h92a12 12 0 0 1 12 12v54a12 12 0 0 1-12 12h-48l-24 22v-22H74a12 12 0 0 1-12-12V58a12 12 0 0 1 12-12z"/>
<path class="primary" d="M120 60c2 14 10 24 24 28-14 4-22 14-24 28-2-14-10-24-24-28 14-4 22-14 24-28z"/>
<path class="accent" d="M158 56l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6z"/>
<path class="accent" d="M82 102l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2z"/>
<circle class="accent-alt" cx="196" cy="48" r="5"/>`;
