// Everything is the same kind of item: a name plus its own list of items
const STORAGE_KEY = 'planner-notes';

const $ = (id) => document.getElementById(id);

const root = JSON.parse(localStorage.getItem(STORAGE_KEY))
  || { id: '', name: 'All notes', checklist: false, done: false, items: [] };

let current = root; // the list being shown

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(root));
}

// Look through every level for the item with this id
function find(item, id) {
  if (item.id === id) return item;
  for (const child of item.items) {
    const match = find(child, id);
    if (match) return match;
  }
  return null;
}

// How many items are inside, counting all levels
function countInside(item) {
  return item.items.reduce((total, child) => total + 1 + countInside(child), 0);
}

// The chain of items leading to this one, like a folder path
function pathTo(item, target) {
  if (item === target) return [item];
  for (const child of item.items) {
    const rest = pathTo(child, target);
    if (rest) return [item, ...rest];
  }
  return null;
}

// Title such as: Packing > Camping gear > Clothing
function showTitle() {
  const path = pathTo(root, current).slice(1); // leave out the main list
  const parts = path.flatMap((item, i) => {
    const last = i === path.length - 1;
    const part = document.createElement(last ? 'span' : 'a');
    part.textContent = item.name;
    if (!last) part.href = '#' + item.id; // tap to jump back up
    return i ? [' > ', part] : [part];
  });
  $('list-title').replaceChildren(...parts);
}

function closeForm() {
  $('add-form').reset();
  $('add-form').hidden = true;
  $('add-button').hidden = false;
}

function render() {
  showTitle();
  $('list-title').hidden = current === root; // no title on the main list
  $('checklist-toggle').hidden = current === root;
  $('checklist-switch').checked = current.checklist;
  $('note-list').replaceChildren(...current.items.map(row));
}

function row(item) {
  const li = document.createElement('li');

  const link = document.createElement('a');
  link.href = '#' + item.id;
  const name = document.createElement('span');
  name.textContent = item.name;
  link.append(name);
  if (item.items.length) link.append('›'); // has something inside
  li.append(link);

  if (current.checklist) {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = item.done;
    box.setAttribute('aria-label', 'Check off ' + item.name);
    box.addEventListener('change', () => {
      item.done = box.checked;
      save();
    });
    li.append(box);
  }

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'remove-button';
  remove.textContent = '✕';
  remove.setAttribute('aria-label', 'Delete ' + item.name);
  remove.addEventListener('click', async () => {
    const inside = countInside(item);
    const extra = inside ? ` and the ${inside} item${inside === 1 ? '' : 's'} inside it` : '';
    if (!(await ask.confirm(`Delete ${item.name}${extra}?`))) return;
    current.items = current.items.filter((other) => other !== item);
    save();
    render();
  });
  li.append(remove);

  return li;
}

// The part after # in the address says which list is open, so Back goes up
function openFromAddress() {
  current = find(root, location.hash.slice(1)) || root;
  closeForm();
  render();
}

$('add-button').addEventListener('click', () => {
  $('add-button').hidden = true;
  $('add-form').hidden = false;
  $('item-input').focus();
});

$('add-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const name = $('item-input').value.trim();
  if (name) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    current.items.push({ id, name, checklist: false, done: false, items: [] });
    save();
    render();
  }
  closeForm();
});

$('checklist-switch').addEventListener('change', () => {
  current.checklist = $('checklist-switch').checked;
  save();
  render();
});

window.addEventListener('hashchange', openFromAddress);
openFromAddress();
