/// <reference types="mocha" />
import { html } from 'lit';
import { fixtureSync, expect, waitUntil } from '@open-wc/testing';
import {
  GanttChart,
  type GanttTask,
  type GanttTaskChangeDetail,
} from '../src/gantt-chart/index.js';

if (!customElements.get('wc-gantt-chart'))
  customElements.define('wc-gantt-chart', GanttChart);

const tasks = (): GanttTask[] => [
  { id: 'g', name: 'Group', start: '2026-03-02', end: '2026-03-02' },
  {
    id: 'a',
    name: 'Design',
    parentId: 'g',
    start: '2026-03-02',
    end: '2026-03-06',
    progress: 50,
  },
  {
    id: 'b',
    name: 'Build',
    parentId: 'g',
    start: '2026-03-09',
    end: '2026-03-13',
    dependsOn: ['a'],
  },
  {
    id: 'm',
    name: 'Launch',
    start: '2026-03-16',
    end: '2026-03-16',
    milestone: true,
  },
];

async function mount(
  template = html`<wc-gantt-chart label="Plan"></wc-gantt-chart>`,
) {
  const el = fixtureSync<GanttChart>(template);
  el.tasks = tasks();
  await el.updateComplete;
  return el;
}

const bar = (el: GanttChart, id: string) =>
  el.shadowRoot!.querySelector<HTMLElement>(`[data-task="${id}"]`)!;

describe('wc-gantt-chart', () => {
  it('renders a row per task, with the group first and children indented', async () => {
    const el = await mount();
    const names = [
      ...el.shadowRoot!.querySelectorAll('.name-cell .name-text'),
    ].map(n => n.textContent);
    expect(names).to.deep.equal(['Group', 'Design', 'Build', 'Launch']);
    expect(bar(el, 'g').classList.contains('summary')).to.equal(true);
    expect(bar(el, 'm').classList.contains('milestone')).to.equal(true);
    expect(el.shadowRoot!.querySelectorAll('path.dep').length).to.equal(1);
  });

  it('spans a group over its children', async () => {
    const el = await mount();
    el.zoom = 'day';
    await el.updateComplete;
    // 2026-03-02 to 2026-03-13 is 12 days at 36px.
    expect(bar(el, 'g').style.inlineSize).to.equal('432px');
  });

  it('moves a task by keyboard and fires a cancelable task-change', async () => {
    const el = await mount();
    let detail: GanttTaskChangeDetail | undefined;
    el.addEventListener('task-change', e => {
      detail = (e as CustomEvent<GanttTaskChangeDetail>).detail;
    });
    bar(el, 'a').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    await el.updateComplete;
    expect(detail).to.include({
      taskId: 'a',
      start: '2026-03-03',
      end: '2026-03-07',
      kind: 'move',
    });
    expect(el.tasks.find(t => t.id === 'a')?.start).to.equal('2026-03-03');
  });

  it('resizes the end with Shift and respects preventDefault', async () => {
    const el = await mount();
    el.addEventListener('task-change', e => e.preventDefault());
    bar(el, 'a').dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        shiftKey: true,
        bubbles: true,
      }),
    );
    await el.updateComplete;
    expect(el.tasks.find(t => t.id === 'a')?.end).to.equal('2026-03-06');
  });

  it('does not edit groups or when readonly', async () => {
    const el = await mount();
    let count = 0;
    el.addEventListener('task-change', () => {
      count += 1;
    });
    bar(el, 'g').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    el.readonly = true;
    await el.updateComplete;
    bar(el, 'a').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    expect(count).to.equal(0);
  });

  it('fires task-click on Enter and moves focus with the arrow keys', async () => {
    const el = await mount();
    let id = '';
    el.addEventListener('task-click', e => {
      id = (e as CustomEvent<{ taskId: string }>).detail.taskId;
    });
    bar(el, 'a').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    expect(id).to.equal('a');
    bar(el, 'a').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );
    await el.updateComplete;
    expect(bar(el, 'b').getAttribute('tabindex')).to.equal('0');
  });

  it('collapses a group, hides its children and fires task-toggle', async () => {
    const el = await mount();
    let detail: { taskId: string; expanded: boolean } | undefined;
    el.addEventListener('task-toggle', e => {
      detail = (e as CustomEvent<{ taskId: string; expanded: boolean }>).detail;
    });
    el.shadowRoot!.querySelector<HTMLElement>('.toggle')!.click();
    await el.updateComplete;
    expect(detail).to.deep.equal({ taskId: 'g', expanded: false });
    expect(el.collapsed).to.deep.equal(['g']);
    expect(bar(el, 'a')).to.equal(null);
    expect(bar(el, 'g')).to.not.equal(null);
    // The arrow between the hidden tasks is gone; there is no other.
    expect(el.shadowRoot!.querySelectorAll('path.dep').length).to.equal(0);
  });

  it('shows the extra columns, status badges and assignees', async () => {
    const el = await mount();
    el.columns = ['assignee', 'status', 'progress'];
    el.tasks = tasks().map(t =>
      t.id === 'a'
        ? { ...t, status: 'done', assignee: { name: 'Ada Lovelace' } }
        : t,
    );
    await el.updateComplete;
    expect(el.shadowRoot!.querySelectorAll('.col-head').length).to.equal(3);
    expect(
      el.shadowRoot!.querySelector('.cell .status')?.textContent?.trim(),
    ).to.equal('done');
    expect(el.shadowRoot!.querySelectorAll('.bar-avatar').length).to.equal(1);
  });

  it('switches zoom from the toolbar and supports the quarter view', async () => {
    const el = await mount();
    let zoom = '';
    el.addEventListener('zoom-change', e => {
      zoom = (e as CustomEvent<{ zoom: string }>).detail.zoom;
    });
    const buttons = el.shadowRoot!.querySelectorAll('wc-segmented-button');
    expect(buttons.length).to.equal(4);
    el.zoom = 'quarter';
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('.upper')?.textContent).to.contain(
      'Q1',
    );
    el.shadowRoot!.querySelector('wc-segmented-button-group')!.dispatchEvent(
      new CustomEvent('change', { detail: { value: 'day' } }),
    );
    expect(zoom).to.equal('day');
  });

  it('shows details when a task is focused', async () => {
    const el = await mount();
    bar(el, 'b').dispatchEvent(new FocusEvent('focus'));
    await el.updateComplete;
    const tip = el.shadowRoot!.querySelector('.tip');
    expect(tip?.textContent).to.contain('Build');
    expect(tip?.textContent).to.contain('Waits for: Design');
  });

  it('toggles every group with the header button', async () => {
    const el = await mount();
    const button = () =>
      el.shadowRoot!.querySelector<HTMLElement>('.name-head wc-icon-button')!;
    button().click();
    await el.updateComplete;
    expect(el.collapsed).to.deep.equal(['g']);
    button().click();
    await el.updateComplete;
    expect(el.collapsed).to.deep.equal([]);
    expect(bar(el, 'a')).to.not.equal(null);
  });

  it('draws the avatar inside a wide bar and beside a narrow one', async () => {
    const el = await mount();
    el.zoom = 'day';
    el.tasks = [
      {
        id: 'w',
        name: 'Wide',
        start: '2026-03-02',
        end: '2026-03-06',
        assignee: { name: 'Ada' },
      },
      {
        id: 'n',
        name: 'Narrow',
        start: '2026-03-09',
        end: '2026-03-09',
        assignee: { name: 'Grace' },
      },
    ];
    await el.updateComplete;
    expect(bar(el, 'w').querySelector('.bar-avatar.inside')).to.not.equal(null);
    expect(bar(el, 'n').querySelector('.bar-avatar')).to.equal(null);
    expect(
      el.shadowRoot!.querySelectorAll('.bar-avatar:not(.inside)').length,
    ).to.equal(1);
  });

  it('renders custom columns and fires task-add', async () => {
    const el = await mount();
    el.addable = true;
    el.columns = [{ id: 'cap', label: 'Capacity', render: t => `${t.name}!` }];
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('.col-head')?.textContent).to.equal(
      'Capacity',
    );
    expect(
      el.shadowRoot!.querySelector('[data-column="cap"]')?.textContent?.trim(),
    ).to.equal('Group!');
    const adds: unknown[] = [];
    el.addEventListener('task-add', e => adds.push((e as CustomEvent).detail));
    el.shadowRoot!.querySelector<HTMLElement>('.add-task')!.click();
    el.shadowRoot!.querySelector<HTMLElement>('.add-subtask')!.click();
    expect(adds).to.deep.equal([{}, { parentId: 'g' }]);
  });

  it('hides the extra columns when the chart is too narrow for a timeline', async () => {
    const el = await mount(
      html`<wc-gantt-chart
        label="Plan"
        style="display: block; width: 420px"
      ></wc-gantt-chart>`,
    );
    el.columns = ['assignee', 'status'];
    await waitUntil(
      () => el.shadowRoot!.querySelectorAll('.col-head').length === 0,
    );
    el.style.width = '1400px';
    await waitUntil(
      () => el.shadowRoot!.querySelectorAll('.col-head').length === 2,
    );
  });
});
