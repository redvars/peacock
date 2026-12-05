export type CalendarViewType = {
  /** Text of the view's button. Defaults to Peacock's `day`, `week` or `month` string, else `value`. */
  label?: string;
  value: string;
  type: 'column' | 'month';
  days?: number;
};

export type CalendarEventVariant = 'tonal' | 'filled' | 'outlined' | 'striped';

export type EventType = {
  /**
   * When the event starts. An event lasting a day or more, or running from one midnight to
   * another, is shown in the all-day row.
   */
  start: Date;
  /** When the event ends, exclusive: an all-day event on November 4 ends at midnight on November 5. */
  end: Date;
  title: string;
  /** A palette color name, such as `blue` or `green`. */
  color?: string;
  /** URL of a picture shown at the start of the event, such as a person's avatar. */
  avatar?: string;
  /** Name for the avatar: its initials show when there is no `avatar` picture, or it fails to load. */
  avatarName?: string;
  /** Name of an icon shown at the start of the event, when there is no avatar. */
  icon?: string;
  /**
   * How the event is drawn: `tonal` (default), `filled` in the solid color, `outlined` with only a
   * border, or `striped` with diagonal stripes, which suits holidays and time off.
   */
  variant?: CalendarEventVariant;
  /** Identifies the event, so `applyCalendarChange()` finds it after the array was replaced. */
  id?: string | number;
  /** `false` keeps this event in place when the calendar is `editable`. */
  editable?: boolean;
  [key: string]: any;
};

/** What an `eventRenderer` is told about the event block it draws the content of. */
export type CalendarEventRenderContext<T extends EventType = EventType> = {
  /** The event, the object from `events`. */
  event: T;
  /** The title, or the calendar's "(no title)" text. */
  title: string;
  /** Where the block is drawn: a resize shows the times it would give. */
  start: Date;
  end: Date;
  /** Whether the event is whole days, shown in the all-day row, a month's bars or a day column of a timeline. */
  allDay: boolean;
  /** Which view draws the block. */
  view: 'column' | 'month' | 'timeline';
};

/**
 * Draws the content inside an event block, in place of the avatar, icon and title. Return a Lit
 * template, a DOM node or a string; return `undefined` to keep the default content for that event. The block
 * itself, its color, handles and drag stay the calendar's.
 */
export type CalendarEventRenderer<T extends EventType = EventType> = (
  context: CalendarEventRenderContext<T>,
) => unknown;

/** How an `event-change` changed the event. */
export type CalendarEventChangeAction = 'move' | 'resize';

/** Detail of `event-change`. */
export type CalendarEventChangeDetail = {
  /** The event as it was, the object from `events`. */
  event: EventType;
  /** The new start. */
  start: Date;
  /** The new end. */
  end: Date;
  /** `move` when the event was dragged, `resize` when its start or end was. */
  action: CalendarEventChangeAction;
};

/** Detail of `event-add`. */
export type CalendarEventAddDetail = {
  /** Start of the range the person drew or clicked. */
  start: Date;
  /** End of the range, exclusive: midnight after the last day of an all-day range. */
  end: Date;
  /** Whether the range is whole days, drawn in the all-day row or the month view. */
  allDay: boolean;
};
