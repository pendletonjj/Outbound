// Two levels: the main list of lists, and the plain items inside each list
const STORAGE_KEY = 'planner-notes';

const $ = (id) => document.getElementById(id);

const root = JSON.parse(localStorage.getItem(STORAGE_KEY))
  || { id: '', name: 'All notes', checklist: false, done: false, items: [] };

let current = root; // the list being shown

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(root));
}

// How many items are inside a list
const countInside = (item) => item.items.length;

function closeForm() {
  $('add-form').reset();
  $('add-form').hidden = true;
  $('add-button').hidden = false;
}

function render() {
  $('list-title').textContent = current.name;
  $('list-title').hidden = current === root; // no title on the main list
  $('checklist-toggle').hidden = current === root;
  $('checklist-switch').checked = current.checklist;
  $('note-list').replaceChildren(...current.items.map(row));
}

function row(item) {
  const li = document.createElement('li');

  const name = document.createElement('span');
  name.textContent = item.name;
  if (current === root) {
    // On the main list, tapping a name opens that list
    const link = document.createElement('a');
    link.href = '#' + item.id;
    link.append(name, '›');
    li.append(link);
  } else {
    li.append(name); // items inside a list are plain
  }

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
  current = root.items.find((list) => list.id === location.hash.slice(1)) || root;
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
