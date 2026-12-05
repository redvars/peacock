import { html, LitElement, nothing, svg, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { styleMap } from 'lit/directives/style-map.js';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import { isRtl } from '@/__internal/i18n/locale.js';
import styles from './gantt-chart.scss';

/** A task of the chart. Dates are `YYYY-MM-DD` strings and `end` is the last day, inclusive. */
export interface GanttTask {
  id: string;
  name: string;
  /** First day of the task, `YYYY-MM-DD`. */
  start: string;
  /** Last day of the task, inclusive, `YYYY-MM-DD`. Ignored for a milestone. */
  end: string;
  /** Percent done, 0 to 100. Drawn as a filled part of the bar. */
  progress?: number;
  /** Ids of the tasks this one waits for. An arrow runs from each of them to this task. */
  dependsOn?: string[];
  /** The id of the group (summary) task this task belongs to. */
  parentId?: string;
  /** Draws a diamond on the `start` day instead of a bar. */
  milestone?: boolean;
  [key: string]: unknown;
}

/** How much horizontal space a day takes. */
export type GanttZoom = 'day' | 'week' | 'month';

/** Detail of the `task-change` event. */
export interface GanttTaskChangeDetail {
  taskId: string;
  /** The new first day, `YYYY-MM-DD`. */
  start: string;
  /** The new last day, inclusive, `YYYY-MM-DD`. */
  end: string;
  /** The first day before the change. */
  previousStart: string;
  /** The last day before the change. */
  previousEnd: string;
  kind: 'move' | 'resize';
}

/** Detail of the `task-click` event. */
export interface GanttTaskClickDetail {
  taskId: string;
}

interface Row {
  task: GanttTask;
  depth: number;
  summary: boolean;
  /** First and last day, as day numbers. For a summary, the span of its children. */
  from: number;
  to: number;
}

interface Pending {
  taskId: string;
  from: number;
  to: number;
}

interface Press {
  pointerId: number;
  taskId: string;
  mode: 'move' | 'start' | 'end';
  x: number;
  from: number;
  to: number;
  moved: boolean;
}

const DAY_MS = 86_400_000;
const PIXELS_PER_DAY: Record<GanttZoom, number> = {
  day: 36,
  week: 14,
  month: 4,
};
/** Pixels the pointer moves before a press becomes a drag. */
const DRAG_DISTANCE = 4;

/** `YYYY-MM-DD` to a day number (days since 1970-01-01, UTC), or NaN. */
export function parseGanttDate(value: string | undefined): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!match) return Number.NaN;
  return Math.floor(Date.UTC(+match[1], +match[2] - 1, +match[3]) / DAY_MS);
}

/** A day number to `YYYY-MM-DD`. */
export function formatGanttDate(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

let instructionsCount = 0;

/**
 * @label Gantt chart
 * @tag wc-gantt-chart
 * @rawTag gantt-chart
 *
 * @summary A project schedule: tasks as bars on a timeline, with progress, dependencies and groups.
 * @overview
 * <p>The chart is data-driven: <code>tasks</code> is an array of
 * <code>{id, name, start, end, progress?, dependsOn?, parentId?, milestone?}</code> with dates as
 * <code>YYYY-MM-DD</code> strings. <code>end</code> is the last day, inclusive. The order of
 * <code>tasks</code> is the order of the rows. A task with children (other tasks whose
 * <code>parentId</code> is its <code>id</code>) is a group: its bar spans its children and can't
 * be dragged.</p>
 * <p>A task in <code>dependsOn</code> draws an arrow from the end of that task to the start of
 * this one. <code>progress</code> fills part of a bar. A <code>milestone</code> is a diamond on
 * its <code>start</code> day. A line marks today.</p>
 * <p><code>zoom</code> sets how wide a day is: <code>day</code>, <code>week</code> or
 * <code>month</code>. The chart covers the span of its tasks, or <code>from</code> to
 * <code>to</code> when set.</p>
 * <p>Drag a bar to move it, or its ends to change the dates; days snap. With the keyboard,
 * focus a bar and press Left or Right to move it a day, Shift with the arrow keys to move its
 * end. Either fires the cancelable <code>task-change</code> event; unless it is canceled, the
 * chart applies the change and replaces <code>tasks</code> with a new array. Set
 * <code>readonly</code> to turn editing off. <code>task-click</code> fires on click and Enter.</p>
 *
 * @fires {CustomEvent<{taskId: string, start: string, end: string, previousStart: string, previousEnd: string, kind: 'move' | 'resize'}>} task-change - Dispatched when the person moves or resizes a task. Cancelable: cancel it to keep the dates as they are.
 * @fires {CustomEvent<{taskId: string}>} task-click - Dispatched when the person clicks a task or presses Enter on it.
 *
 * @cssprop --gantt-chart-list-inline-size - The width of the task name column. Defaults to `14rem`.
 * @cssprop --gantt-chart-bar-color - The color of a task bar.
 * @cssprop --gantt-chart-summary-color - The color of a group bar.
 *
 * @example
 * ```html
 * <wc-gantt-chart id="plan" label="Release plan" style="height: 20rem"></wc-gantt-chart>
 * <script>
 *   document.getElementById('plan').tasks = [
 *     { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-10', progress: 100 },
 *     { id: 'build', name: 'Build', start: '2026-03-11', end: '2026-03-27', progress: 40, dependsOn: ['design'] },
 *     { id: 'launch', name: 'Launch', start: '2026-03-30', end: '2026-03-30', milestone: true, dependsOn: ['build'] },
 *   ];
 * </script>
 * ```
 * @tags display
 */
export class GanttChart extends LitElement {
  // ── Static

  static styles = [styles];

  // ── Properties

  /** The tasks. Their order is the order of the rows. */
  @property({ attribute: false }) tasks: GanttTask[] = [];

  /** How wide a day is: `day`, `week` or `month`. */
  @property({ type: String, reflect: true }) zoom: GanttZoom = 'week';

  /** The accessible name of the chart. Defaults to "Gantt chart". */
  @property({ type: String }) label = '';

  /** First day shown, `YYYY-MM-DD`. Defaults to a few days before the first task. */
  @property({ type: String }) from = '';

  /** Last day shown, `YYYY-MM-DD`. Defaults to a few days after the last task. */
  @property({ type: String }) to = '';

  /** Turns off moving and resizing tasks. */
  @property({ type: Boolean, reflect: true }) readonly = false;

  /** Hides the line that marks today. */
  @property({ type: Boolean, attribute: 'hide-today' }) hideToday = false;

  // ── State

  /** The dates of the task being dragged. */
  @state() private pending: Pending | null = null;

  /** The id of the task that holds the tab stop. */
  @state() private activeId = '';

  /** The live region's text. */
  @state() private announcement = '';

  // ── Private fields

  private rows: Row[] = [];

  private press: Press | null = null;

  private readonly instructionsId = `wc-gantt-chart-instructions-${(instructionsCount += 1)}`;

  private readonly i18n = new I18nController(this);

  // ── Lifecycle

  protected override willUpdate(changed: PropertyValues<this>) {
    super.willUpdate(changed);
    this.rows = this.__computeRows();
    if (!this.rows.some(row => row.task.id === this.activeId)) {
      this.activeId = this.rows[0]?.task.id ?? '';
    }
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.press = null;
    this.pending = null;
  }

  // ── Layout

  private get __pixelsPerDay(): number {
    return PIXELS_PER_DAY[this.zoom] ?? PIXELS_PER_DAY.week;
  }

  private __computeRows(): Row[] {
    const byId = new Map(this.tasks.map(task => [task.id, task]));
    const children = new Map<string, GanttTask[]>();
    const roots: GanttTask[] = [];
    this.tasks.forEach(task => {
      if (
        task.parentId &&
        task.parentId !== task.id &&
        byId.has(task.parentId)
      ) {
        const list = children.get(task.parentId) ?? [];
        list.push(task);
        children.set(task.parentId, list);
      } else {
        roots.push(task);
      }
    });

    const rows: Row[] = [];
    const seen = new Set<string>();
    const spanning = new Set<string>();
    const span = (task: GanttTask): [number, number] => {
      const kids = children.get(task.id);
      if (kids?.length && !spanning.has(task.id)) {
        spanning.add(task.id);
        let lo = Infinity;
        let hi = -Infinity;
        kids.forEach(kid => {
          const [a, b] = span(kid);
          if (a < lo) lo = a;
          if (b > hi) hi = b;
        });
        spanning.delete(task.id);
        if (Number.isFinite(lo)) return [lo, hi];
      }
      const start = parseGanttDate(task.start);
      const end = task.milestone ? start : parseGanttDate(task.end);
      return [start, Number.isNaN(end) ? start : Math.max(start, end)];
    };
    const visit = (task: GanttTask, depth: number) => {
      if (seen.has(task.id)) return;
      seen.add(task.id);
      const kids = children.get(task.id) ?? [];
      const [from, to] = span(task);
      rows.push({ task, depth, summary: kids.length > 0, from, to });
      kids.forEach(kid => visit(kid, depth + 1));
    };
    roots.forEach(task => visit(task, 0));
    return rows.filter(row => !Number.isNaN(row.from));
  }

  /** The first and last day the chart shows, as day numbers. */
  private __range(): [number, number] {
    let lo = Infinity;
    let hi = -Infinity;
    this.rows.forEach(row => {
      lo = Math.min(lo, row.from);
      hi = Math.max(hi, row.to);
    });
    const from = parseGanttDate(this.from);
    const to = parseGanttDate(this.to);
    if (!Number.isFinite(lo)) {
      const today = Math.floor(Date.now() / DAY_MS);
      lo = today;
      hi = today + 30;
    }
    const start = Number.isNaN(from) ? lo - 3 : from;
    const end = Number.isNaN(to) ? hi + 3 : to;
    return [start, Math.max(start, end)];
  }

  private __rowOf(row: Row): { from: number; to: number } {
    const p = this.pending;
    if (p && p.taskId === row.task.id) return { from: p.from, to: p.to };
    return { from: row.from, to: row.to };
  }

  // ── Formatting

  private __fmt(day: number, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(this.i18n.locale, {
      timeZone: 'UTC',
      ...options,
    }).format(new Date(day * DAY_MS));
  }

  private __date(day: number): string {
    return this.__fmt(day, { dateStyle: 'medium' });
  }

  private __percent(value: number): string {
    return new Intl.NumberFormat(this.i18n.locale, {
      style: 'percent',
    }).format(value / 100);
  }

  private __progress(task: GanttTask): number {
    const value = Number(task.progress);
    if (!Number.isFinite(value)) return 0;
    return Math.min(100, Math.max(0, value));
  }

  private __announce(text: string) {
    this.announcement = '';
    setTimeout(() => {
      this.announcement = text;
    }, 30);
  }

  // ── Editing

  private __canEdit(row: Row): boolean {
    return !this.readonly && !row.summary;
  }

  private __commit(
    row: Row,
    from: number,
    to: number,
    kind: 'move' | 'resize',
  ) {
    const { task } = row;
    if (from === row.from && to === row.to) return;
    const start = formatGanttDate(from);
    const end = formatGanttDate(task.milestone ? from : to);
    const detail: GanttTaskChangeDetail = {
      taskId: task.id,
      start,
      end,
      previousStart: task.start,
      previousEnd: task.end,
      kind,
    };
    const event = new CustomEvent<GanttTaskChangeDetail>('task-change', {
      detail,
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    if (!this.dispatchEvent(event)) return;
    this.tasks = this.tasks.map(item =>
      item.id === task.id ? { ...item, start, end } : item,
    );
    this.__announce(
      this.i18n.t('ganttChanged')(
        task.name,
        this.__date(from),
        this.__date(to),
      ),
    );
  }

  private __handleKeyDown(event: KeyboardEvent, row: Row) {
    const { key } = event;
    if (key === 'Enter') {
      event.preventDefault();
      this.__click(row.task.id);
      return;
    }
    const index = this.rows.indexOf(row);
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      const next = this.rows[index + (key === 'ArrowDown' ? 1 : -1)];
      if (next) this.__focusBar(next.task.id);
      return;
    }
    if (key === 'Home' || key === 'End') {
      event.preventDefault();
      const next =
        key === 'Home' ? this.rows[0] : this.rows[this.rows.length - 1];
      if (next) this.__focusBar(next.task.id);
      return;
    }
    if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
    event.preventDefault();
    if (!this.__canEdit(row)) return;
    const delta = (key === 'ArrowRight' ? 1 : -1) * (isRtl(this) ? -1 : 1);
    if (event.shiftKey && !row.task.milestone) {
      this.__commit(
        row,
        row.from,
        Math.max(row.from, row.to + delta),
        'resize',
      );
    } else {
      this.__commit(row, row.from + delta, row.to + delta, 'move');
    }
    this.updateComplete.then(() => this.__focusBar(row.task.id));
  }

  private __focusBar(id: string) {
    this.activeId = id;
    this.updateComplete.then(() => {
      this.renderRoot
        .querySelector<HTMLElement>(`[data-task="${CSS.escape(id)}"]`)
        ?.focus();
    });
  }

  private __click(taskId: string) {
    this.dispatchEvent(
      new CustomEvent<GanttTaskClickDetail>('task-click', {
        detail: { taskId },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private __handlePointerDown(
    event: PointerEvent,
    row: Row,
    mode: Press['mode'],
  ) {
    if (event.button !== 0) return;
    this.activeId = row.task.id;
    if (!this.__canEdit(row)) return;
    event.stopPropagation();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture?.(event.pointerId);
    this.press = {
      pointerId: event.pointerId,
      taskId: row.task.id,
      mode: row.task.milestone ? 'move' : mode,
      x: event.clientX,
      from: row.from,
      to: row.to,
      moved: false,
    };
  }

  private __handlePointerMove(event: PointerEvent) {
    const { press } = this;
    if (!press || press.pointerId !== event.pointerId) return;
    const dx = (event.clientX - press.x) * (isRtl(this) ? -1 : 1);
    if (!press.moved && Math.abs(dx) < DRAG_DISTANCE) return;
    press.moved = true;
    const days = Math.round(dx / this.__pixelsPerDay);
    let { from, to } = press;
    if (press.mode === 'move') {
      from += days;
      to += days;
    } else if (press.mode === 'start') {
      from = Math.min(press.from + days, press.to);
    } else {
      to = Math.max(press.to + days, press.from);
    }
    if (!this.pending || this.pending.from !== from || this.pending.to !== to) {
      this.pending = { taskId: press.taskId, from, to };
    }
  }

  private __handlePointerUp(event: PointerEvent) {
    const { press } = this;
    if (!press || press.pointerId !== event.pointerId) return;
    this.press = null;
    const { pending } = this;
    this.pending = null;
    if (!press.moved || !pending) {
      this.__click(press.taskId);
      return;
    }
    const row = this.rows.find(item => item.task.id === press.taskId);
    if (row)
      this.__commit(
        row,
        pending.from,
        pending.to,
        press.mode === 'move' ? 'move' : 'resize',
      );
  }

  private __handlePointerCancel(event: PointerEvent) {
    if (this.press?.pointerId !== event.pointerId) return;
    this.press = null;
    this.pending = null;
  }

  // ── Render

  protected override render() {
    const [first, last] = this.__range();
    const ppd = this.__pixelsPerDay;
    const days = last - first + 1;
    const width = days * ppd;
    const today = Math.floor(Date.now() / DAY_MS);
    const showToday = !this.hideToday && today >= first && today <= last;
    const rtl = isRtl(this);

    return html`
      <div
        class="chart"
        role="treegrid"
        aria-label=${this.label || this.i18n.t('ganttLabel')}
        aria-rowcount=${this.rows.length}
        style=${styleMap({ '--_timeline-inline-size': `${width}px` })}
      >
        <div class="scroller">
          <div class="head" role="row">
            <div class="list-head" role="columnheader">
              ${this.i18n.t('ganttTaskColumn')}
            </div>
            <div class="scale" aria-hidden="true">
              ${this.__renderScale(first, last, ppd)}
            </div>
          </div>
          <div class="body">
            <div class="list">
              ${this.rows.map(
                (row, index) => html`
                  <div
                    class=${row.summary ? 'name summary' : 'name'}
                    role="row"
                    aria-rowindex=${index + 1}
                    aria-level=${row.depth + 1}
                    style=${styleMap({
                      '--_depth': String(row.depth),
                    })}
                  >
                    <span role="rowheader">${row.task.name}</span>
                  </div>
                `,
              )}
            </div>
            <div class="timeline">
              <div class="grid" aria-hidden="true"></div>
              ${showToday
                ? html`<div
                    class="today"
                    title=${this.i18n.t('ganttToday')}
                    style=${styleMap({
                      insetInlineStart: `${(today - first + 0.5) * ppd}px`,
                    })}
                  ></div>`
                : nothing}
              ${this.__renderDependencies(first, ppd, width, rtl)}
              ${repeat(
                this.rows,
                row => row.task.id,
                (row, index) => this.__renderBar(row, index, first, ppd),
              )}
            </div>
          </div>
        </div>
        <span id=${this.instructionsId} class="visually-hidden"
          >${this.i18n.t('ganttInstructions')}</span
        >
        <div class="visually-hidden" aria-live="polite" role="status">
          ${this.announcement}
        </div>
      </div>
    `;
  }

  private __renderScale(first: number, last: number, ppd: number) {
    const upper: unknown[] = [];
    const lower: unknown[] = [];
    let monthStart = first;
    const flush = (end: number) => {
      upper.push(
        html`<div
          class="tick upper"
          style=${styleMap({
            insetInlineStart: `${(monthStart - first) * ppd}px`,
            inlineSize: `${(end - monthStart + 1) * ppd}px`,
          })}
        >
          ${this.__fmt(monthStart, { month: 'long', year: 'numeric' })}
        </div>`,
      );
    };
    for (let day = first; day <= last; day += 1) {
      const date = new Date(day * DAY_MS);
      if (day > first && date.getUTCDate() === 1) {
        flush(day - 1);
        monthStart = day;
      }
      const weekStart = this.zoom === 'week' && date.getUTCDay() === 1;
      if (this.zoom === 'day') {
        lower.push(this.__tick(day, first, ppd, 1, String(date.getUTCDate())));
      } else if (weekStart) {
        lower.push(this.__tick(day, first, ppd, 7, String(date.getUTCDate())));
      }
    }
    flush(last);
    return html`<div class="row upper-row">${upper}</div>
      <div class="row lower-row">${lower}</div>`;
  }

  private __tick(
    day: number,
    first: number,
    ppd: number,
    span: number,
    text: string,
  ) {
    return html`<div
      class="tick lower"
      style=${styleMap({
        insetInlineStart: `${(day - first) * ppd}px`,
        inlineSize: `${span * ppd}px`,
      })}
    >
      ${text}
    </div>`;
  }

  private __renderBar(row: Row, index: number, first: number, ppd: number) {
    const { task } = row;
    const { from, to } = this.__rowOf(row);
    const editable = this.__canEdit(row);
    const left = (from - first) * ppd;
    const barWidth = (to - from + 1) * ppd;
    const progress = this.__progress(task);
    const dragging = this.pending?.taskId === task.id;
    const label = task.milestone
      ? this.i18n.t('ganttMilestoneName')(task.name, this.__date(from))
      : this.i18n.t('ganttTaskName')(
          task.name,
          this.__date(from),
          this.__date(to),
          progress > 0 ? this.__percent(progress) : undefined,
        );
    let kindClass = 'task';
    if (task.milestone) kindClass = 'milestone';
    else if (row.summary) kindClass = 'summary';
    const classes = [
      'bar',
      kindClass,
      editable ? 'editable' : '',
      dragging ? 'dragging' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const style = task.milestone
      ? { insetInlineStart: `${left + ppd / 2}px` }
      : {
          insetInlineStart: `${left}px`,
          inlineSize: `${barWidth}px`,
        };

    return html`<div
      class="row-slot"
      style=${styleMap({
        insetBlockStart: `calc(${index} * var(--_row-size))`,
      })}
    >
      <div
        class=${classes}
        style=${styleMap(style)}
        data-task=${task.id}
        role="gridcell"
        tabindex=${task.id === this.activeId ? '0' : '-1'}
        aria-label=${label}
        aria-describedby=${editable ? this.instructionsId : nothing}
        @keydown=${(event: KeyboardEvent) => this.__handleKeyDown(event, row)}
        @focus=${() => {
          this.activeId = task.id;
        }}
        @pointerdown=${(event: PointerEvent) =>
          this.__handlePointerDown(event, row, 'move')}
        @pointermove=${this.__handlePointerMove}
        @pointerup=${this.__handlePointerUp}
        @pointercancel=${this.__handlePointerCancel}
      >
        ${task.milestone
          ? nothing
          : html`
              ${progress > 0
                ? html`<span
                    class="progress"
                    style=${styleMap({ inlineSize: `${progress}%` })}
                  ></span>`
                : nothing}
              ${barWidth > 56 || row.summary
                ? html`<span class="bar-label">${task.name}</span>`
                : nothing}
              ${editable
                ? html`<span
                      class="handle start"
                      @pointerdown=${(event: PointerEvent) =>
                        this.__handlePointerDown(event, row, 'start')}
                    ></span
                    ><span
                      class="handle end"
                      @pointerdown=${(event: PointerEvent) =>
                        this.__handlePointerDown(event, row, 'end')}
                    ></span>`
                : nothing}
            `}
      </div>
    </div>`;
  }

  private __renderDependencies(
    first: number,
    ppd: number,
    width: number,
    rtl: boolean,
  ) {
    const index = new Map(this.rows.map((row, i) => [row.task.id, i]));
    const rowSize = 40;
    const gap = 8;
    const paths: unknown[] = [];
    this.rows.forEach((row, to) => {
      (row.task.dependsOn ?? []).forEach(id => {
        const fromIndex = index.get(id);
        if (fromIndex === undefined) return;
        const source = this.rows[fromIndex];
        const a = this.__rowOf(source);
        const b = this.__rowOf(row);
        const x1 =
          (a.to - first + 1) * ppd - (source.task.milestone ? ppd / 2 : 0);
        const x2 = (b.from - first) * ppd + (row.task.milestone ? ppd / 2 : 0);
        const y1 = fromIndex * rowSize + rowSize / 2;
        const y2 = to * rowSize + rowSize / 2;
        const direction = y2 >= y1 ? 1 : -1;
        const elbow = Math.max(x1 + gap, Math.min(x2 - gap, x1 + gap));
        const d =
          x2 >= x1 + gap * 2
            ? `M${x1} ${y1} H${x1 + gap} V${y2} H${x2 - 4}`
            : `M${x1} ${y1} H${elbow} V${y1 + direction * (rowSize / 2)} H${x2 - gap} V${y2} H${x2 - 4}`;
        paths.push(
          svg`<path d=${d} class="dep" marker-end="url(#gantt-arrow)" />`,
        );
      });
    });
    return html`<svg
      class=${rtl ? 'deps rtl' : 'deps'}
      width=${width}
      height=${this.rows.length * rowSize}
      aria-hidden="true"
    >
      <defs>
        <marker
          id="gantt-arrow"
          viewBox="0 0 6 6"
          refX="5"
          refY="3"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M0 0 L6 3 L0 6 z" class="arrow" />
        </marker>
      </defs>
      ${paths}
    </svg>`;
  }
}
