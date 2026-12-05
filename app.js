import { demoPlants } from './fixtures.js';

const doc = (selector) => document.querySelector(selector);
const number = new Intl.NumberFormat('en-US');
const storageKey = 'jollyrx-creator-demo-v1';
const certificationOptions = ['WHO-GMP', 'Schedule M'];
const dosageOptions = ['Tablets', 'Capsules', 'Injectables'];
const tabs = ['vault', 'quotes', 'catalog'];
const stages = ['New', 'Reviewed'];

let storageAvailable = true;
let state;
try {
  state = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
} catch {
  storageAvailable = false;
}
state ??= { plants: demoPlants, quotes: [] };

const ui = {
  title: doc('#view-title'), description: doc('#view-description'), add: doc('#add-plant'),
  search: doc('#search'), filter: doc('#filter'), columns: doc('#columns'), rows: doc('#rows'),
  count: doc('#result-count'), empty: doc('#empty'), table: doc('#records'),
  catalog: doc('#catalog-grid'), dialog: doc('#editor'), fields: doc('#editor-fields'),
  form: doc('#editor-form'), error: doc('#form-error'), notice: doc('#live-status'),
};
let view = 'vault';
let editId;
let opener;
let editorMode;

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content != null) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function tileRibbon() {
  const track = doc('.ribbon-track');
  const colors = ['#ba7d9f', '#da9ba9', '#ebb4a7', '#9974a4', '#67698f', '#7b9cbd', '#b7b0da', '#d697b5'];
  for (let index = 0; index < 30; index += 1) {
    const t = index / 29;
    const tile = element('span', null, 'tile');
    const styles = {
      position: `${103 * t}%`,
      height: `${54 + Math.sin(t * Math.PI * 3.8) * 21}%`,
      color: colors[Math.floor(t * 16) % colors.length],
      depth: index % 2 ? '#7f587a' : '#67708e',
      z: `${50 * Math.cos(t * Math.PI * 5)}px`,
      rx: `${75 * Math.sin(t * Math.PI * 3.4)}deg`,
      ry: `${42 + 27 * Math.cos(t * Math.PI * 3)}deg`,
      delay: `${-index * .16}s`,
    };
    for (const [key, value] of Object.entries(styles)) tile.style.setProperty(`--${key}`, value);
    track.append(tile);
  }
}

function action(label, handler, className = 'quiet-button') {
  const button = element('button', label, className);
  button.type = 'button';
  button.addEventListener('click', handler);
  return button;
}

function pill(label, secondary) {
  return element('span', label, secondary ? 'tag secondary' : 'tag');
}

function tableRow(values, header = false) {
  const row = element('tr');
  for (const value of values) {
    const cell = element(header ? 'th' : 'td');
    if (header) cell.scope = 'col';
    if (value instanceof Node) cell.append(value);
    else cell.textContent = value;
    row.append(cell);
  }
  return row;
}

function matches(values) {
  const query = ui.search.value.trim().toLowerCase();
  return values.some((value) => value.toLowerCase().includes(query));
}

function renderTable() {
  const filter = ui.filter.value;
  let headings;
  let rows;
  if (view === 'vault') {
    headings = ['Masked Node ID', 'Plant name', 'Dosage form', 'Certification', 'MOQ', 'Record'];
    rows = state.plants.filter((plant) =>
      matches([plant.Masked_Node_ID, plant.Real_Plant_Name]) && (!filter || filter === plant.Certification)
    ).map((plant) => tableRow([
      element('span', plant.Masked_Node_ID, 'node'), plant.Real_Plant_Name, plant.Dosage_Form,
      pill(plant.Certification, plant.Certification === 'Schedule M'), number.format(plant.MOQ),
      action('Open ↗', (event) => openPlant(plant, event.currentTarget)),
    ]));
  } else {
    headings = ['Masked Node ID', 'Demo buyer', 'Email', 'Target quantity', 'Status', 'Update'];
    rows = state.quotes.filter((quote) =>
      matches([quote.node, quote.buyer, quote.email]) && (!filter || filter === quote.status)
    ).map((quote) => tableRow([
      element('span', quote.node, 'node'), quote.buyer, quote.email, number.format(quote.quantity),
      pill(quote.status, quote.status === 'New'),
      quote.status === 'New' ? action('Mark reviewed', () => {
        update({ ...state, quotes: state.quotes.map((item) =>
          item.id === quote.id ? { ...item, status: 'Reviewed' } : item) });
        renderTable();
        (ui.rows.querySelector('button') ?? ui.filter).focus();
        announce(`Quote for ${quote.node} marked reviewed.`);
      }) : '—',
    ]));
  }
  ui.columns.replaceChildren(tableRow(headings, true));
  ui.rows.replaceChildren(...rows);
  ui.empty.hidden = rows.length > 0;
  ui.empty.textContent = view === 'quotes' && state.quotes.length === 0
    ? 'No quote requests yet. Submit one from the Masked Catalog.'
    : 'No matching records.';
  ui.count.textContent = `${rows.length} ${rows.length === 1 ? 'record' : 'records'}`;
}

function renderCatalog() {
  const cards = state.plants.map(({ Masked_Node_ID, Dosage_Form, Certification, MOQ }) => {
    const card = element('article', null, 'card');
    const list = element('dl');
    for (const [label, value] of [
      ['Dosage form', Dosage_Form], ['Certification', Certification], ['MOQ', `${number.format(MOQ)} units`],
    ]) {
      const line = element('div');
      line.append(element('dt', label), element('dd', value));
      list.append(line);
    }
    const button = action('Request quote ↗', (event) => openQuote(Masked_Node_ID, event.currentTarget), 'button');
    button.setAttribute('aria-label', `Request quote for ${Masked_Node_ID}`);
    card.append(element('h3', Masked_Node_ID, 'node'), list, button);
    return card;
  });
  ui.catalog.replaceChildren(...cards);
}

function updateCount() {
  const pending = state.quotes.filter((quote) => quote.status === 'New').length;
  doc('#nav-count').textContent = pending ? String(pending) : '';
}

function display() {
  const route = location.hash.slice(1);
  view = tabs.includes(route) ? route : view;
  const pages = {
    vault: ['Plant Vault', 'View and edit the fictional records behind each masked listing.'],
    quotes: ['RFQ Inbox', 'Review demo inquiries by buyer, quantity, and masked Node ID.'],
    catalog: ['Masked Catalog', 'Preview the four fields a buyer sees and submit a fictional quote request.'],
  };
  [ui.title.textContent, ui.description.textContent] = pages[view];
  document.title = `JollyRx · ${pages[view][0]}`;
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash.slice(1) === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  ui.table.hidden = view === 'catalog';
  ui.catalog.hidden = view !== 'catalog';
  ui.add.hidden = view !== 'vault';
  if (view === 'catalog') renderCatalog();
  else {
    const [filterLabel, choices, placeholder] = view === 'vault'
      ? ['Certification', certificationOptions, 'Search node or plant']
      : ['Status', stages, 'Search node, buyer, or email'];
    doc('#filter-title').textContent = filterLabel;
    ui.search.placeholder = placeholder;
    ui.search.value = '';
    ui.filter.replaceChildren(new Option(`All ${filterLabel.toLowerCase()}s`, ''),
      ...choices.map((choice) => new Option(choice)));
    renderTable();
  }
  updateCount();
}

function announce(message) {
  ui.notice.textContent = message;
}

function update(nextState) {
  state = nextState;
  if (storageAvailable) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      storageAvailable = false;
    }
  }
  if (!storageAvailable) doc('#demo-note').textContent = 'Fictional records only. Changes reset when this page reloads.';
  updateCount();
}

function formField(name, label, settings = {}) {
  const { value = '', options, type = 'text', wide, readOnly, maxLength = 100 } = settings;
  const outer = element('label', label, wide ? 'wide' : '');
  const input = element(options ? 'select' : 'input');
  if (options) input.append(...options.map((choice) => new Option(choice)));
  else {
    input.type = type;
    input.readOnly = Boolean(readOnly);
    if (type === 'number') {
      input.min = '1';
      input.max = '1000000000';
      input.step = '1';
    } else {
      input.maxLength = maxLength;
      if (name === 'Masked_Node_ID') {
        input.pattern = 'NODE-[A-Z]{2}-[0-9]{2}';
        input.placeholder = 'NODE-XX-00';
        input.title = 'Use NODE-XX-00 format.';
      }
    }
  }
  input.name = name;
  input.value = String(value || options?.[0] || '');
  input.required = true;
  outer.append(input);
  return outer;
}

function openEditor(title, caption, label, fields, trigger) {
  opener = trigger;
  doc('#editor-title').textContent = title;
  doc('#editor-caption').textContent = caption;
  doc('#save-button').textContent = label;
  ui.error.textContent = '';
  ui.fields.replaceChildren(...fields);
  ui.dialog.showModal();
  (ui.fields.querySelector('input:not([readonly]), select') ?? ui.fields.firstElementChild)?.focus();
}

function openPlant(plant, trigger) {
  editorMode = 'plant';
  editId = plant?.Masked_Node_ID;
  const fields = [
    ['Masked_Node_ID', 'Masked Node ID', { readOnly: Boolean(editId) }],
    ['Real_Plant_Name', 'Plant name', {}],
    ['Factory_Address', 'Factory address', { wide: true }],
    ['License_No', 'License number', {}],
    ['Molecule', 'Molecule', {}],
    ['Dosage_Form', 'Dosage form', { options: dosageOptions }],
    ['Certification', 'Certification', { options: certificationOptions }],
    ['MOQ', 'MOQ in units', { type: 'number' }],
  ].map(([name, label, settings]) => formField(name, label, { value: plant?.[name], ...settings }));

  openEditor(editId ? 'Plant record' : 'Add demo plant',
    'Use fictional plant details.', 'Save plant', fields, trigger);
}

function openQuote(node, trigger) {
  editorMode = 'quote';
  editId = node;
  openEditor('Request a quote', 'Use an example.com email for this demo.', 'Submit demo quote', [
    formField('node', 'Masked Node ID', { value: node, readOnly: true, wide: true }),
    formField('buyer', 'Buyer name'),
    formField('email', 'Demo email', { type: 'email', value: 'buyer@example.com', maxLength: 254 }),
    formField('quantity', 'Target quantity', { type: 'number', wide: true }),
  ], trigger);
}

function buildRecord(data) {
  const id = data.Masked_Node_ID.trim().toUpperCase();
  if (!editId && state.plants.some((plant) => plant.Masked_Node_ID === id)) {
    throw new Error('This masked Node ID already exists.');
  }
  const plant = { ...data, Masked_Node_ID: editId ?? id, MOQ: Number(data.MOQ) };
  if (editId) return { ...state, plants: state.plants.map((item) => item.Masked_Node_ID === editId ? plant : item) };
  return { ...state, plants: [...state.plants, plant] };
}

function buildQuote(data) {
  if (!/^[^@\s]+@example\.com$/i.test(data.email)) throw new Error('Enter a demo email ending in @example.com.');
  if (!state.plants.some((plant) => plant.Masked_Node_ID === editId)) throw new Error('This Node ID is unavailable.');
  const quote = { id: crypto.randomUUID(), node: editId, buyer: data.buyer, email: data.email,
    quantity: Number(data.quantity), status: 'New' };
  return { ...state, quotes: [quote, ...state.quotes] };
}

ui.form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = Object.fromEntries([...new FormData(ui.form)].map(([name, value]) => [name, value.trim()]));
  if (Object.values(data).some((value) => !value)) {
    ui.error.textContent = 'Complete all fields before saving.';
    return;
  }
  try {
    update(editorMode === 'plant' ? buildRecord(data) : buildQuote(data));
  } catch (error) {
    ui.error.textContent = error.message;
    return;
  }
  ui.dialog.close();
  if (editorMode === 'plant') {
    renderTable();
    announce(`Plant record ${editId ?? data.Masked_Node_ID} saved.`);
  } else {
    location.hash = 'quotes';
    announce(`Quote for ${editId} saved to the RFQ Inbox.`);
  }
});

doc('.close').addEventListener('click', () => ui.dialog.close());
ui.dialog.addEventListener('close', () => {
  if (opener?.isConnected && !(view === 'quotes' && editorMode === 'quote')) opener.focus();
  else ui.title.focus();
});
ui.title.tabIndex = -1;
ui.add.addEventListener('click', () => openPlant(null, ui.add));
ui.search.addEventListener('input', renderTable);
ui.filter.addEventListener('change', renderTable);
doc('#filters').addEventListener('submit', (event) => event.preventDefault());
window.addEventListener('hashchange', () => {
  if (!tabs.includes(location.hash.slice(1))) return;
  display();
  doc('#workspace').scrollIntoView({ behavior: 'auto' });
  ui.title.focus({ preventScroll: true });
});
tileRibbon();
display();
