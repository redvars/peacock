import { html, nothing, type TemplateResult } from 'lit';
import type { CalendarEventRenderer, EventType } from './types.js';

/**
 * The default lead of an event: its `avatar` picture (or the initials of `avatarName`), else its
 * `icon`. Nothing when the event has neither.
 */
export function renderEventLead(
  event: Pick<EventType, 'avatar' | 'avatarName' | 'icon'> | undefined,
): TemplateResult | typeof nothing {
  if (!event) return nothing;
  if (event.avatar || event.avatarName) {
    return html`<wc-avatar
      class="event-avatar"
      aria-hidden="true"
      .src=${event.avatar}
      .name=${event.avatarName ?? ''}
    ></wc-avatar>`;
  }
  if (event.icon) {
    return html`<wc-icon
      class="event-icon"
      aria-hidden="true"
      name=${event.icon}
    ></wc-icon>`;
  }
  return nothing;
}

/**
 * The content of an event block: what `eventRenderer` returns, or else the lead and `fallback`.
 * An `eventRenderer` returning `undefined`, `null` or `false` falls back to the default too, so
 * it can restyle some events and leave the rest.
 */
export function renderEventContent(
  renderer: CalendarEventRenderer | undefined,
  context: Parameters<CalendarEventRenderer>[0],
  fallback: TemplateResult | TemplateResult[],
) {
  const custom = renderer?.(context);
  if (custom !== undefined && custom !== null && custom !== false) {
    return custom;
  }
  return html`${renderEventLead(context.event)}${fallback}`;
}
