/// <reference types="mocha" />
import { html } from 'lit';
import { fixtureSync, expect } from '@open-wc/testing';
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
    const names = [...el.shadowRoot!.querySelectorAll('.name span')].map(
      n => n.textContent,
    );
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
});
