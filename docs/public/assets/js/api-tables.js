// Column sets and renderers for the API tables on component pages (LitComponentApiPanel.astro).
// One definition per column keeps Name, Type, Description and Default the same width and format in
// every table. All text is escaped before it goes into a template, so a description with an
// apostrophe or a type such as CustomEvent<void> shows as written.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

function paragraphs(text) {
  return String(text)
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .map((line) => `<p class='text-body'>${escapeHtml(line)}</p>`)
    .join('');
}

// Attributes and events use `description`; methods and older rows use `docs`.
function descriptionOf(row) {
  return row.docs ?? row.description ?? '';
}

// Union types ("'a' | 'b'") become one tag per member; anything else is plain text.
function typeCell(text) {
  const value = String(text ?? '');
  if (value.includes('|')) {
    const tags = value
      .split('|')
      .map((member) => member.trim())
      .filter(Boolean)
      .map((member) => `<wc-tag>${escapeHtml(member)}</wc-tag>`)
      .join('');
    return `<div class='col-text' style='display: flex; flex-wrap: wrap; gap:.5rem'>${tags}</div>`;
  }
  return `<div class='col-text'>${escapeHtml(value)}</div>`;
}

const nameColumn = (width) => ({ name: 'name', label: 'Name', width, fixed: true });

const fieldNameColumn = (width) => ({ name: 'fieldName', label: 'Field name', width });

const typeColumn = (width) => ({
  name: 'type',
  label: 'Type',
  width,
  template: (row) => typeCell((row.expandedType ?? row.type)?.text),
});

const descriptionColumn = (width) => ({
  name: 'description',
  label: 'Description',
  width,
  template: (row) => {
    const text = descriptionOf(row);
    if (!text) return '';
    return `<div class='col-text' title='${escapeHtml(text)}'>${paragraphs(text)}</div>`;
  },
});

const defaultColumn = (width) => ({
  name: 'default',
  label: 'Default',
  width,
  template: (row) => `<div class='col-text'>${escapeHtml(row.default ?? '')}</div>`,
});

// Widths are relative shares of the table and add up to 100 in each table.
export const TABLE_COLUMNS = {
  properties: [nameColumn(20), fieldNameColumn(16), typeColumn(18), descriptionColumn(30), defaultColumn(16)],
  events: [nameColumn(20), typeColumn(24), descriptionColumn(56)],
  methods: [nameColumn(20), descriptionColumn(80)],
  cssCustomProperties: [nameColumn(20), descriptionColumn(80)],
};

export function renderApiTable(element, kind, data) {
  const columns = TABLE_COLUMNS[kind];
  if (!columns) throw new Error(`Unknown API table kind: ${kind}`);
  element.columns = columns;
  element.data = data;
}
