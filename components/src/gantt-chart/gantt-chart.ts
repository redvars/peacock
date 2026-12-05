import { html, LitElement, nothing, svg, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { styleMap } from 'lit/directives/style-map.js';
import { I18nController } from '@/__internal/i18n/i18n-controller.js';
import { isRtl } from '@/__internal/i18n/locale.js';
import { renderCalendarHeader } from '@/calendar/calendar-header.js';
import styles from './gantt-chart.scss';

/** Who a task is assigned to. */
export interface GanttAssignee {
  name: string;
  /** Image of the person's avatar; without it, their initials show. */
  src?: string;
}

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
  /** The id of the group (parent) task this task belongs to. */
  parentId?: string;
  /** Draws a diamond on the `start` day instead of a bar. */
  milestone?: boolean;
  /** Shown as a badge. `todo`, `in-progress`, `done` and `blocked` have colors of their own. */
  status?: string;
  /** Shown as an avatar beside the bar and in the assignee column. */
  assignee?: GanttAssignee;
  /** `false` keeps this task in place when the chart is not `readonly`. */
  editable?: boolean;
  [key: string]: unknown;
}

/** How much horizontal space a day takes. */
export type GanttZoom = 'day' | 'week' | 'month' | 'quarter';

/** A column of the task list besides the name, which is always shown. */
export type GanttColumn = 'assignee' | 'status' | 'start' | 'end' | 'progress';

/**
 * A column of your own in the task list. `render` returns what the cell shows for a task: a
 * string, a Lit template or a DOM node.
 */
export interface GanttCustomColumn {
  /** Identifies the column. */
  id: string;
  /** The column header. */
  label: string;
  /** Width in rem. Defaults to `8`. */
  width?: number;
  render: (task: GanttTask) => unknown;
}

/** Detail of the `task-add` event. */
export interface GanttTaskAddDetail {
  /** The group the person asked to add a task to; none for the toolbar's button. */
  parentId?: string;
}

/** What the list needs to draw a column. */
interface ColumnSpec {
  key: string;
  label: string;
  rem: number;
  builtin?: GanttColumn;
  render?: (task: GanttTask) => unknown;
}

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

/** Detail of the `task-toggle` event. */
export interface GanttTaskToggleDetail {
  taskId: string;
  /** Whether the group is expanded now. */
  expanded: boolean;
}

/** Detail of the `zoom-change` event. */
export interface GanttZoomChangeDetail {
  zoom: GanttZoom;
}

interface Row {
  task: GanttTask;
  depth: number;
  summary: boolean;
  /** Ids of the groups the task is in, nearest first. */
  ancestors: string[];
  /** First and last day, as day numbers. For a group, the span of its children. */
  from: number;
  to: number;
  /** Percent done: the task's own, or for a group its children's, weighted by their length. */
  progress: number;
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

interface Tip {
  taskId: string;
  x: number;
  y: number;
}

const DAY_MS = 86_400_000;
const ZOOMS: GanttZoom[] = ['day', 'week', 'month', 'quarter'];
const PIXELS_PER_DAY: Record<GanttZoom, number> = {
  day: 36,
  week: 16,
  month: 6,
  quarter: 2.4,
};
/** Width of each extra column of the task list, in rem. */
const COLUMN_REM: Record<GanttColumn, number> = {
  assignee: 10,
  status: 7.5,
  start: 6.5,
  end: 6.5,
  progress: 5,
};
const ROW_SIZE = 40;
/** The default width of the name column, in pixels. */
const NAME_PX = 224;
/** The narrowest the timeline may get beside the extra columns, in pixels. */
const MIN_TIMELINE = 320;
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
 * @summary A project schedule: a task tree beside bars on a timeline, with status, assignees, progress and dependencies.
 * @overview
 * <p>The chart is data-driven: <code>tasks</code> is an array of
 * <code>{id, name, start, end, progress?, status?, assignee?, dependsOn?, parentId?, milestone?}</code>
 * with dates as <code>YYYY-MM-DD</code> strings. <code>end</code> is the last day, inclusive. The
 * order of <code>tasks</code> is the order of the rows, with children under their parent. A task
 * with children (other tasks whose <code>parentId</code> is its <code>id</code>) is a group: its bar
 * spans its children and can't be dragged, and a button beside its name collapses or expands it,
 * firing <code>task-toggle</code>. <code>collapsed</code> holds the ids of the collapsed groups.</p>
 * <p>The task list on the left always shows the name; <code>columns</code> adds
 * <code>assignee</code>, <code>status</code>, <code>start</code>, <code>end</code> and
 * <code>progress</code>. The list and the date header stay in place while the timeline scrolls.</p>
 * <p>A task in <code>dependsOn</code> draws an arrow from the end of that task to the start of this
 * one. <code>progress</code> fills part of a bar, <code>status</code> shows a badge, and
 * <code>assignee</code> an avatar beside the bar. A <code>milestone</code> is a diamond on its
 * <code>start</code> day. A line marks today. Hovering or focusing a task shows its details.</p>
 * <p>The toolbar has Today, Previous and Next, which scroll the timeline, and a switcher for
 * <code>zoom</code>: <code>day</code>, <code>week</code>, <code>month</code> or
 * <code>quarter</code>. <code>hide-toolbar</code> removes it. With <code>addable</code> an "Add task" button joins it, and a group gets its own add button; both fire <code>task-add</code>. Put your own controls, such as filters, in the <code>actions</code> slot. The chart covers the span of its
 * tasks, or <code>from</code> to <code>to</code> when set.</p>
 * <p>Drag a bar to move it, or its ends to change the dates; days snap. With the keyboard, focus a
 * bar and press Left or Right to move it a day, Shift with the arrow keys to move its end. Either
 * fires the cancelable <code>task-change</code> event; unless it is canceled, the chart applies the
 * change and replaces <code>tasks</code> with a new array. Set <code>readonly</code> to turn editing
 * off. <code>task-click</code> fires on click and Enter.</p>
 *
 * @fires {CustomEvent<{taskId: string, start: string, end: string, previousStart: string, previousEnd: string, kind: 'move' | 'resize'}>} task-change - Dispatched when the person moves or resizes a task. Cancelable: cancel it to keep the dates as they are.
 * @fires {CustomEvent<{taskId: string}>} task-click - Dispatched when the person clicks a task or presses Enter on it.
 * @fires {CustomEvent<{taskId: string, expanded: boolean}>} task-toggle - Dispatched when the person collapses or expands a group.
 * @fires {CustomEvent<{parentId?: string}>} task-add - Dispatched when the person presses an "Add task" button. Only with `addable`.
 * @fires {CustomEvent<{zoom: 'day' | 'week' | 'month' | 'quarter'}>} zoom-change - Dispatched when the person picks another zoom in the toolbar.
 *
 * @slot actions - Controls above the chart, such as filter selects. Shown in a row under the toolbar.
 *
 * @cssprop --gantt-chart-list-inline-size - The width of the task name column. Defaults to `14rem`.
 * @cssprop --gantt-chart-bar-color - The color of a task bar.
 * @cssprop --gantt-chart-summary-color - The color of a group bar.
 *
 * @example
 * ```html
 * <wc-gantt-chart id="plan" label="Release plan" style="height: 20rem"></wc-gantt-chart>
 * <script>
 *   const plan = document.getElementById('plan');
 *   plan.columns = ['assignee', 'status'];
 *   plan.tasks = [
 *     { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-10', progress: 100, status: 'done', assignee: { name: 'Ada Lovelace' } },
 *     { id: 'build', name: 'Build', start: '2026-03-11', end: '2026-03-27', progress: 40, status: 'in-progress', dependsOn: ['design'] },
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

  /** The tasks. Their order is the order of the rows, with children under their parent. */
  @property({ attribute: false }) tasks: GanttTask[] = [];

  /** How wide a day is: `day`, `week`, `month` or `quarter`. */
  @property({ type: String, reflect: true }) zoom: GanttZoom = 'week';

  /** The accessible name of the chart. Defaults to "Gantt chart". */
  @property({ type: String }) label = '';

  /**
   * Columns of the task list besides the name: `assignee`, `status`, `start`, `end`, `progress`, or
   * a column of your own, `{ id, label, width?, render(task) }`.
   */
  @property({ type: Array }) columns: (GanttColumn | GanttCustomColumn)[] = [];

  /** Adds an "Add task" button to the toolbar, and one to every group, which fire `task-add`. */
  @property({ type: Boolean, reflect: true }) addable = false;

  /** Ids of the collapsed groups. */
  @property({ type: Array }) collapsed: string[] = [];

  /** First day shown, `YYYY-MM-DD`. Defaults to a few days before the first task. */
  @property({ type: String }) from = '';

  /** Last day shown, `YYYY-MM-DD`. Defaults to a few days after the last task. */
  @property({ type: String }) to = '';

  /** Turns off moving and resizing tasks. */
  @property({ type: Boolean, reflect: true }) readonly = false;

  /** Hides the line that marks today. */
  @property({ type: Boolean, attribute: 'hide-today' }) hideToday = false;

  /** Hides the toolbar with Today, Previous, Next and the zoom switcher. */
  @property({ type: Boolean, attribute: 'hide-toolbar' }) hideToolbar = false;

  // ── State

  /** The dates of the task being dragged. */
  @state() private pending: Pending | null = null;

  /** The id of the task that holds the tab stop. */
  @state() private activeId = '';

  /** The live region's text. */
  @state() private announcement = '';

  /** Whether something is slotted into the `actions` slot. */
  @state() private hasActions = false;

  /** Width of the chart, to leave room for the timeline beside the task list. */
  @state() private width = 0;

  /** The task whose details show. */
  @state() private tip: Tip | null = null;

  // ── Private fields

  /** Every row, collapsed or not. */
  private allRows: Row[] = [];

  /** The rows shown. */
  private rows: Row[] = [];

  private press: Press | null = null;

  private compact = false;

  private resizeObserver?: ResizeObserver;

  private scrollPending = true;

  private readonly instructionsId = `wc-gantt-chart-instructions-${(instructionsCount += 1)}`;

  private readonly i18n = new I18nController(this);

  // ── Lifecycle

  override connectedCallback() {
    super.connectedCallback();
    if (typeof ResizeObserver === 'undefined') return;
    this.resizeObserver = new ResizeObserver(entries => {
      const width = Math.round(entries[0]?.contentRect.width ?? 0);
      if (width !== this.width) this.width = width;
    });
    this.resizeObserver.observe(this);
  }

  protected override willUpdate(changed: PropertyValues<this>) {
    super.willUpdate(changed);
    // The extra columns are dropped when less than MIN_TIMELINE would be left beside the list.
    const extra = this.__allColumns().reduce((sum, c) => sum + c.rem, 0);
    this.compact =
      this.width > 0 && this.width - (NAME_PX + extra * 16) < MIN_TIMELINE;
    this.allRows = this.__computeRows();
    const collapsed = new Set(this.collapsed);
    this.rows = this.allRows.filter(
      row => !row.ancestors.some(id => collapsed.has(id)),
    );
    if (!this.rows.some(row => row.task.id === this.activeId)) {
      this.activeId = this.rows[0]?.task.id ?? '';
    }
    if (changed.has('tasks') || changed.has('zoom')) this.scrollPending = true;
  }

  protected override updated() {
    if (!this.scrollPending || !this.rows.length) return;
    this.scrollPending = false;
    this.__scrollToStart();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.resizeObserver?.disconnect();
    this.press = null;
    this.pending = null;
    this.tip = null;
  }

  // ── Layout

  private get __zoom(): GanttZoom {
    return ZOOMS.includes(this.zoom) ? this.zoom : 'week';
  }

  private get __pixelsPerDay(): number {
    return PIXELS_PER_DAY[this.__zoom];
  }

  /** The columns shown: none when the chart is too narrow to leave room for the timeline. */
  private get __columns(): ColumnSpec[] {
    return this.compact ? [] : this.__allColumns();
  }

  private __allColumns(): ColumnSpec[] {
    const specs: ColumnSpec[] = [];
    this.columns.forEach(column => {
      if (typeof column === 'string') {
        if (!(column in COLUMN_REM)) return;
        specs.push({
          key: column,
          label: this.i18n.t(this.__columnLabelKey(column)),
          rem: COLUMN_REM[column],
          builtin: column,
        });
      } else if (column && typeof column.render === 'function') {
        specs.push({
          key: column.id,
          label: column.label,
          rem: column.width ?? 8,
          render: column.render,
        });
      }
    });
    return specs;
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
    const visit = (task: GanttTask, depth: number, ancestors: string[]) => {
      if (seen.has(task.id)) return;
      seen.add(task.id);
      const kids = children.get(task.id) ?? [];
      const [from, to] = span(task);
      rows.push({
        task,
        depth,
        summary: kids.length > 0,
        ancestors,
        from,
        to,
        progress: 0,
      });
      kids.forEach(kid => visit(kid, depth + 1, [task.id, ...ancestors]));
    };
    roots.forEach(task => visit(task, 0, []));
    const rowById = new Map(rows.map(row => [row.task.id, row]));
    const weigh = (row: Row, trail: Set<string>): [number, number] => {
      const kids = children.get(row.task.id) ?? [];
      if (!kids.length || trail.has(row.task.id)) {
        const length = row.task.milestone ? 0 : row.to - row.from + 1;
        return [length * this.__progress(row.task), length];
      }
      trail.add(row.task.id);
      let done = 0;
      let total = 0;
      kids.forEach(kid => {
        const child = rowById.get(kid.id);
        if (!child) return;
        const [d, t] = weigh(child, trail);
        done += d;
        total += t;
      });
      trail.delete(row.task.id);
      return [done, total];
    };
    rows.forEach(row => {
      if (!row.summary) {
        Object.assign(row, { progress: this.__progress(row.task) });
        return;
      }
      const [done, total] = weigh(row, new Set());
      Object.assign(row, {
        progress: total > 0 ? Math.round(done / total) : 0,
      });
    });
    return rows.filter(row => !Number.isNaN(row.from));
  }

  /** The first and last day the chart shows, as day numbers. */
  private __range(): [number, number] {
    let lo = Infinity;
    let hi = -Infinity;
    this.allRows.forEach(row => {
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
    const pad = this.__zoom === 'quarter' ? 14 : 3;
    const start = Number.isNaN(from) ? lo - pad : from;
    const end = Number.isNaN(to) ? hi + pad : to;
    return [start, Math.max(start, end)];
  }

  private __rowOf(row: Row): { from: number; to: number } {
    const p = this.pending;
    if (p && p.taskId === row.task.id) return { from: p.from, to: p.to };
    return { from: row.from, to: row.to };
  }

  // ── Scrolling

  private get __scroller(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.scroller');
  }

  private __scrollToStart() {
    const scroller = this.__scroller;
    if (!scroller) return;
    const [first, last] = this.__range();
    const today = Math.floor(Date.now() / DAY_MS);
    // Open on today when it is in range, else on the first task.
    if (!this.hideToday && today >= first && today <= last) {
      this.__scrollToDay(today, false);
    } else {
      scroller.scrollLeft = 0;
    }
  }

  private __scrollToDay(day: number, smooth = true) {
    const scroller = this.__scroller;
    if (!scroller) return;
    const [first] = this.__range();
    const x = (day - first) * this.__pixelsPerDay;
    const list = scroller.querySelector<HTMLElement>('.list')?.offsetWidth ?? 0;
    const visible = scroller.clientWidth - list;
    const target = Math.max(0, x - visible / 2);
    scroller.scrollTo({
      left: isRtl(this) ? -target : target,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }

  private __scrollBy(direction: 1 | -1) {
    const scroller = this.__scroller;
    if (!scroller) return;
    const list = scroller.querySelector<HTMLElement>('.list')?.offsetWidth ?? 0;
    const step = (scroller.clientWidth - list) * 0.8 * direction;
    scroller.scrollBy({
      left: isRtl(this) ? -step : step,
      behavior: 'smooth',
    });
  }

  private __changeZoom(value: string) {
    if (!ZOOMS.includes(value as GanttZoom) || value === this.zoom) return;
    this.zoom = value as GanttZoom;
    this.dispatchEvent(
      new CustomEvent<GanttZoomChangeDetail>('zoom-change', {
        detail: { zoom: this.zoom },
        bubbles: true,
        composed: true,
      }),
    );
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

  private __short(day: number): string {
    return this.__fmt(day, { month: 'short', day: 'numeric' });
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

  private __rangeLabel(): string {
    const [first, last] = this.__range();
    return new Intl.DateTimeFormat(this.i18n.locale, {
      timeZone: 'UTC',
      dateStyle: 'medium',
    }).formatRange(new Date(first * DAY_MS), new Date(last * DAY_MS));
  }

  private __zoomLabel(zoom: GanttZoom): string {
    const t = this.i18n;
    if (zoom === 'quarter') return t.t('ganttQuarter');
    return t.t(zoom);
  }

  private __announce(text: string) {
    this.announcement = '';
    setTimeout(() => {
      this.announcement = text;
    }, 30);
  }

  // ── Groups

  private __toggle(row: Row, expanded?: boolean) {
    const { id } = row.task;
    const isCollapsed = this.collapsed.includes(id);
    const next = expanded ?? isCollapsed;
    if (next === !isCollapsed) return;
    this.collapsed = next
      ? this.collapsed.filter(item => item !== id)
      : [...this.collapsed, id];
    this.dispatchEvent(
      new CustomEvent<GanttTaskToggleDetail>('task-toggle', {
        detail: { taskId: id, expanded: next },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private __add(parentId?: string) {
    this.dispatchEvent(
      new CustomEvent<GanttTaskAddDetail>('task-add', {
        detail: parentId ? { parentId } : {},
        bubbles: true,
        composed: true,
      }),
    );
  }

  private __toggleAll() {
    const groups = this.allRows.filter(row => row.summary);
    const expandAll = groups.some(row => this.collapsed.includes(row.task.id));
    groups.forEach(row => this.__toggle(row, expandAll));
  }

  // ── Editing

  private __canEdit(row: Row): boolean {
    return !this.readonly && !row.summary && row.task.editable !== false;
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
    this.tip = null;
    if (!this.__canEdit(row)) {
      this.press = {
        pointerId: event.pointerId,
        taskId: row.task.id,
        mode: 'move',
        x: event.clientX,
        from: row.from,
        to: row.to,
        moved: false,
      };
      return;
    }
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
    const row = this.rows.find(item => item.task.id === press.taskId);
    if (!row || !this.__canEdit(row)) return;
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

  private __showTip(event: Event, row: Row) {
    if (this.press?.moved) return;
    const chart = this.renderRoot.querySelector<HTMLElement>('.chart');
    const bar = event.currentTarget as HTMLElement;
    if (!chart) return;
    const c = chart.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    this.tip = {
      taskId: row.task.id,
      x: Math.min(Math.max(b.left - c.left, 8), Math.max(8, c.width - 280)),
      y: b.bottom - c.top + 6,
    };
  }

  private __hideTip() {
    this.tip = null;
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
    const columns = this.__columns;
    const extra = columns.reduce((sum, column) => sum + column.rem, 0);
    const groupsCollapsed = this.allRows.some(
      row => row.summary && this.collapsed.includes(row.task.id),
    );
    const hasGroups = this.allRows.some(row => row.summary);

    return html`
      ${this.hideToolbar
        ? nothing
        : html`<div class="calendar-header">${this.__renderToolbar()}</div>`}
      <div class="actions" ?hidden=${!this.addable && !this.hasActions}>
        <slot
          name="actions"
          @slotchange=${(event: Event) => {
            this.hasActions =
              (event.target as HTMLSlotElement).assignedNodes().length > 0;
          }}
        ></slot>
        ${this.addable
          ? html`<wc-button
              class="add-task"
              size="sm"
              @click=${() => this.__add()}
            >
              <wc-icon slot="icon" name="add"></wc-icon>
              ${this.i18n.t('ganttAddTask')}
            </wc-button>`
          : nothing}
      </div>
      <div
        class="chart"
        role="treegrid"
        aria-label=${this.label || this.i18n.t('ganttLabel')}
        aria-rowcount=${this.rows.length}
        style=${styleMap({
          '--_timeline-inline-size': `${width}px`,
          '--_list-size': this.width
            ? `min(calc(var(--gantt-chart-list-inline-size, 14rem) + ${extra}rem), ${Math.floor(this.width * 0.6)}px)`
            : `calc(var(--gantt-chart-list-inline-size, 14rem) + ${extra}rem)`,
          '--_list-columns': `minmax(0, 1fr) ${columns
            .map(column => `${column.rem}rem`)
            .join(' ')}`.trim(),
        })}
      >
        <div class="scroller">
          <div class="head" role="row">
            <div class="list-head" role="columnheader">
              <span class="name-head">
                ${hasGroups
                  ? html`<wc-icon-button
                      variant="text"
                      size="sm"
                      aria-label=${this.i18n.t(
                        groupsCollapsed ? 'ganttExpandAll' : 'ganttCollapseAll',
                      )}
                      @click=${() => this.__toggleAll()}
                    >
                      <wc-icon
                        name=${groupsCollapsed ? 'unfold_more' : 'unfold_less'}
                      ></wc-icon>
                    </wc-icon-button>`
                  : nothing}
                ${this.i18n.t('ganttTaskColumn')}
              </span>
              ${columns.map(
                column => html`<span class="col-head">${column.label}</span>`,
              )}
            </div>
            <div class="scale" aria-hidden="true">
              ${this.__renderScale(first, last, ppd)}
            </div>
          </div>
          <div class="body">
            <div class="list">
              ${this.rows.map((row, index) => this.__renderListRow(row, index))}
            </div>
            <div class="timeline">
              <div class="grid" aria-hidden="true"></div>
              ${this.__renderWeekends(first, last, ppd)}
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
        ${this.__renderTip()}
        <span id=${this.instructionsId} class="visually-hidden"
          >${this.i18n.t('ganttInstructions')}</span
        >
        <div class="visually-hidden" aria-live="polite" role="status">
          ${this.announcement}
        </div>
      </div>
    `;
  }

  private __columnLabelKey(
    key: GanttColumn,
  ):
    | 'ganttAssigneeColumn'
    | 'ganttStatusColumn'
    | 'ganttStartColumn'
    | 'ganttEndColumn'
    | 'ganttProgressColumn' {
    switch (key) {
      case 'assignee':
        return 'ganttAssigneeColumn';
      case 'status':
        return 'ganttStatusColumn';
      case 'start':
        return 'ganttStartColumn';
      case 'end':
        return 'ganttEndColumn';
      default:
        return 'ganttProgressColumn';
    }
  }

  private __renderToolbar() {
    return renderCalendarHeader({
      title: this.__rangeLabel(),
      views: ZOOMS.map(zoom => ({
        value: zoom,
        label: this.__zoomLabel(zoom),
      })),
      view: this.__zoom,
      labels: {
        today: this.i18n.t('today'),
        previous: this.i18n.t('previousPeriod'),
        next: this.i18n.t('nextPeriod'),
      },
      onToday: () => this.__scrollToDay(Math.floor(Date.now() / DAY_MS)),
      onPrevious: () => this.__scrollBy(-1),
      onNext: () => this.__scrollBy(1),
      onViewChange: value => this.__changeZoom(value),
    });
  }

  private __renderStatus(status: string | undefined) {
    if (!status) return nothing;
    return html`<span class="status" data-status=${status}
      >${status.replace(/[-_]+/g, ' ')}</span
    >`;
  }

  private __renderAvatar(assignee: GanttAssignee | undefined) {
    if (!assignee) return nothing;
    return html`<wc-avatar
      size="sm"
      name=${assignee.name}
      src=${assignee.src ?? ''}
      label=${assignee.name}
    ></wc-avatar>`;
  }

  private __renderListRow(row: Row, index: number) {
    const { task } = row;
    const isCollapsed = this.collapsed.includes(task.id);
    return html`<div
      class=${row.summary ? 'name summary' : 'name'}
      role="row"
      aria-rowindex=${index + 1}
      aria-level=${row.depth + 1}
      aria-expanded=${row.summary ? String(!isCollapsed) : nothing}
      style=${styleMap({ '--_depth': String(row.depth) })}
    >
      <span class="name-cell" role="rowheader">
        ${row.summary
          ? html`<wc-icon-button
              class="toggle"
              variant="text"
              size="sm"
              aria-label=${this.i18n.t(
                isCollapsed ? 'ganttExpand' : 'ganttCollapse',
              )(task.name)}
              @click=${() => this.__toggle(row)}
            >
              <wc-icon
                name=${isCollapsed ? 'chevron_right' : 'keyboard_arrow_down'}
              ></wc-icon>
            </wc-icon-button>`
          : html`<span class="toggle-spacer"></span>`}
        <span class="name-text">${task.name}</span>
        ${row.summary && this.addable
          ? html`<wc-icon-button
              class="add-subtask"
              variant="text"
              size="sm"
              aria-label=${this.i18n.t('ganttAddTaskTo')(task.name)}
              @click=${() => this.__add(task.id)}
            >
              <wc-icon name="add"></wc-icon>
            </wc-icon-button>`
          : nothing}
      </span>
      ${this.__columns.map(column => {
        const key = column.builtin;
        let content: unknown = nothing;
        if (column.render) {
          content = column.render(task);
        } else if (key === 'assignee' && task.assignee) {
          content = html`${this.__renderAvatar(task.assignee)}<span
              class="name-text"
              >${task.assignee.name}</span
            >`;
        } else if (key === 'status') {
          content = this.__renderStatus(task.status);
        } else if (key === 'start') {
          content = this.__date(row.from);
        } else if (key === 'end') {
          content = this.__date(row.to);
        } else if (key === 'progress' && !task.milestone) {
          content = this.__percent(row.progress);
        }
        return html`<span class="cell" data-column=${column.key} role="gridcell"
          >${content}</span
        >`;
      })}
    </div>`;
  }

  /** Shades the weekend days when a day is wide enough to tell them apart. */
  private __renderWeekends(first: number, last: number, ppd: number) {
    if (this.__zoom !== 'day') return nothing;
    const bands: unknown[] = [];
    for (let day = first; day <= last; day += 1) {
      const weekday = new Date(day * DAY_MS).getUTCDay();
      if (weekday === 0 || weekday === 6) {
        bands.push(
          html`<div
            class="weekend"
            style=${styleMap({
              insetInlineStart: `${(day - first) * ppd}px`,
              inlineSize: `${ppd}px`,
            })}
          ></div>`,
        );
      }
    }
    return html`<div class="weekends" aria-hidden="true">${bands}</div>`;
  }

  private __renderScale(first: number, last: number, ppd: number) {
    const zoom = this.__zoom;
    const upper: unknown[] = [];
    const lower: unknown[] = [];
    const tick = (
      kind: 'upper' | 'lower',
      from: number,
      to: number,
      text: string,
    ) =>
      html`<div
        class="tick ${kind}"
        style=${styleMap({
          insetInlineStart: `${(from - first) * ppd}px`,
          inlineSize: `${(to - from + 1) * ppd}px`,
        })}
      >
        <span class="tick-text">${text}</span>
      </div>`;

    const monthKey = (day: number) => {
      const date = new Date(day * DAY_MS);
      return date.getUTCFullYear() * 12 + date.getUTCMonth();
    };
    const quarterKey = (day: number) => Math.floor(monthKey(day) / 3);
    const group = (
      key: (day: number) => number,
      label: (day: number) => string,
      into: unknown[],
      kind: 'upper' | 'lower',
    ) => {
      let start = first;
      for (let day = first + 1; day <= last + 1; day += 1) {
        if (day > last || key(day) !== key(start)) {
          into.push(tick(kind, start, day - 1, label(start)));
          start = day;
        }
      }
    };

    if (zoom === 'quarter') {
      group(
        quarterKey,
        day => {
          const quarter = (quarterKey(day) % 4) + 1;
          return `Q${quarter} ${new Date(day * DAY_MS).getUTCFullYear()}`;
        },
        upper,
        'upper',
      );
      group(
        monthKey,
        day => this.__fmt(day, { month: 'short' }),
        lower,
        'lower',
      );
    } else {
      group(
        monthKey,
        day => this.__fmt(day, { month: 'long', year: 'numeric' }),
        upper,
        'upper',
      );
      for (let day = first; day <= last; day += 1) {
        const date = new Date(day * DAY_MS);
        if (zoom === 'day') {
          lower.push(tick('lower', day, day, String(date.getUTCDate())));
        } else if (date.getUTCDay() === 1) {
          lower.push(
            tick(
              'lower',
              day,
              Math.min(day + 6, last),
              String(date.getUTCDate()),
            ),
          );
        }
      }
    }
    return html`<div class="row upper-row">${upper}</div>
      <div class="row lower-row">${lower}</div>`;
  }

  private __renderBar(row: Row, index: number, first: number, ppd: number) {
    const { task } = row;
    const { from, to } = this.__rowOf(row);
    const editable = this.__canEdit(row);
    const left = (from - first) * ppd;
    const barWidth = (to - from + 1) * ppd;
    const progress = this.__progress(task);
    const dragging = this.pending?.taskId === task.id;
    let label: string;
    if (task.milestone) {
      label = this.i18n.t('ganttMilestoneName')(task.name, this.__date(from));
    } else {
      label = this.i18n.t('ganttTaskName')(
        task.name,
        this.__date(from),
        this.__date(to),
        progress > 0 ? this.__percent(progress) : undefined,
      );
    }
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
      : { insetInlineStart: `${left}px`, inlineSize: `${barWidth}px` };
    // The avatar sits inside a bar that is wide enough, else beside it.
    const avatarInside = !task.milestone && barWidth >= 64;
    const avatarAt = task.milestone ? left + ppd / 2 + 16 : left + barWidth + 6;

    return html`<div
      class="row-slot"
      style=${styleMap({ insetBlockStart: `${index * ROW_SIZE}px` })}
    >
      <div
        class=${classes}
        style=${styleMap(style)}
        data-task=${task.id}
        data-status=${task.status ?? nothing}
        role="gridcell"
        tabindex=${task.id === this.activeId ? '0' : '-1'}
        aria-label=${label}
        aria-describedby=${editable ? this.instructionsId : nothing}
        @keydown=${(event: KeyboardEvent) => this.__handleKeyDown(event, row)}
        @focus=${(event: FocusEvent) => {
          this.activeId = task.id;
          this.__showTip(event, row);
        }}
        @blur=${() => this.__hideTip()}
        @pointerenter=${(event: PointerEvent) => this.__showTip(event, row)}
        @pointerleave=${() => this.__hideTip()}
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
              ${avatarInside && task.assignee
                ? html`<span class="bar-avatar inside"
                    >${this.__renderAvatar(task.assignee)}</span
                  >`
                : nothing}
              ${barWidth > 56 || row.summary
                ? html`<span class="bar-label">${task.name}</span>`
                : nothing}
              ${barWidth > 220
                ? html`<span class="bar-dates"
                    >${this.__short(from)} – ${this.__short(to)}</span
                  >`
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
      ${task.assignee && !avatarInside
        ? html`<span
            class="bar-avatar"
            style=${styleMap({ insetInlineStart: `${avatarAt}px` })}
            >${this.__renderAvatar(task.assignee)}</span
          >`
        : nothing}
    </div>`;
  }

  private __renderTip() {
    const { tip } = this;
    if (!tip) return nothing;
    const row = this.rows.find(item => item.task.id === tip.taskId);
    if (!row) return nothing;
    const { task } = row;
    const { from, to } = this.__rowOf(row);
    const byId = new Map(this.allRows.map(item => [item.task.id, item.task]));
    const waits = (task.dependsOn ?? [])
      .map(id => byId.get(id)?.name)
      .filter(Boolean);
    const days = to - from + 1;
    return html`<div
      class="tip"
      aria-hidden="true"
      style=${styleMap({
        insetInlineStart: `${tip.x}px`,
        insetBlockStart: `${tip.y}px`,
      })}
    >
      <div class="tip-title">${task.name}</div>
      <div class="tip-line">
        ${task.milestone
          ? this.__date(from)
          : `${this.__date(from)} – ${this.__date(to)}`}
      </div>
      ${task.milestone
        ? nothing
        : html`<div class="tip-line">
            ${this.i18n.t('ganttDuration')(
              days,
              new Intl.NumberFormat(this.i18n.locale).format(days),
            )}${row.progress > 0
              ? html` · ${this.__percent(row.progress)}`
              : nothing}
          </div>`}
      ${task.status || task.assignee
        ? html`<div class="tip-line tip-meta">
            ${this.__renderStatus(task.status)}
            ${task.assignee
              ? html`<span>${task.assignee.name}</span>`
              : nothing}
          </div>`
        : nothing}
      ${waits.length
        ? html`<div class="tip-line">
            ${this.i18n.t('ganttWaitsFor')}: ${waits.join(', ')}
          </div>`
        : nothing}
    </div>`;
  }

  private __renderDependencies(
    first: number,
    ppd: number,
    width: number,
    rtl: boolean,
  ) {
    // A task inside a collapsed group is drawn on the row of its nearest visible group.
    const index = new Map<string, number>();
    this.rows.forEach((row, i) => index.set(row.task.id, i));
    this.allRows.forEach(row => {
      if (index.has(row.task.id)) return;
      const visible = row.ancestors.find(id => index.has(id));
      if (visible !== undefined)
        index.set(row.task.id, index.get(visible) ?? 0);
    });
    const gap = 8;
    const paths: unknown[] = [];
    this.allRows.forEach(row => {
      const to = index.get(row.task.id);
      if (to === undefined) return;
      (row.task.dependsOn ?? []).forEach(id => {
        const fromIndex = index.get(id);
        if (fromIndex === undefined || fromIndex === to) return;
        const source = this.allRows.find(item => item.task.id === id);
        if (!source) return;
        const a = this.__rowOf(source);
        const b = this.__rowOf(row);
        // The arrow leaves after the assignee's avatar, which sits beside the bar.
        const sourceWidth = (a.to - a.from + 1) * ppd;
        const avatar =
          source.task.assignee && (source.task.milestone || sourceWidth < 64)
            ? 30
            : 0;
        const x1 =
          (a.to - first + 1) * ppd -
          (source.task.milestone ? ppd / 2 - 16 : 0) +
          avatar;
        const x2 = (b.from - first) * ppd + (row.task.milestone ? ppd / 2 : 0);
        const y1 = fromIndex * ROW_SIZE + ROW_SIZE / 2;
        const y2 = to * ROW_SIZE + ROW_SIZE / 2;
        const direction = y2 >= y1 ? 1 : -1;
        const d =
          x2 >= x1 + gap * 2
            ? `M${x1} ${y1} H${x1 + gap} V${y2} H${x2 - 4}`
            : `M${x1} ${y1} H${x1 + gap} V${y1 + direction * (ROW_SIZE / 2)} H${x2 - gap} V${y2} H${x2 - 4}`;
        paths.push(
          svg`<path d=${d} class="dep" marker-end="url(#gantt-arrow)" />`,
        );
      });
    });
    return html`<svg
      class=${rtl ? 'deps rtl' : 'deps'}
      width=${width}
      height=${this.rows.length * ROW_SIZE}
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
