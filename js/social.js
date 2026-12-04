const list = document.getElementById('name-list');
const addButton = document.getElementById('add-button');
const form = document.getElementById('add-form');
const input = document.getElementById('name-input');

// "+" swaps itself for the name box
addButton.addEventListener('click', () => {
  addButton.hidden = true;
  form.hidden = false;
  input.focus();
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = input.value.trim();
  if (name) {
    addName(name);
    save();
  }
  form.reset();
  form.hidden = true;
  addButton.hidden = false;
});

function addName(name, saved = '') {
  const item = document.createElement('li');

  const label = document.createElement('span');
  label.textContent = name;

  // Drop-down on the right; it shows whichever icon is selected
  const status = document.createElement('select');
  status.setAttribute('aria-label', 'Status for ' + name);

  const blank = new Option('', '');
  blank.hidden = true;
  status.add(blank);
  status.add(new Option('👍', 'up'));
  status.add(new Option('👎', 'down'));
  status.add(new Option('❓', 'unsure'));
  status.add(new Option('None', 'none'));

  status.value = saved;

  // "None" puts the box back to blank
  status.addEventListener('change', () => {
    if (status.value === 'none') status.value = '';
    save();
  });

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'remove-button';
  remove.textContent = '✕';
  remove.setAttribute('aria-label', 'Delete ' + name);
  remove.addEventListener('click', async () => {
    if (await ask.confirm('Delete ' + name + '?')) {
      item.remove();
      save();
    }
  });

  item.append(label, status, remove);
  list.append(item);
}

// Saving: the list is kept in this browser's localStorage
const STORAGE_KEY = 'planner-social';

function save() {
  const people = [...list.children].map((item) => ({
    name: item.querySelector('span').textContent,
    status: item.querySelector('select').value
  }));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(people));
}

// Rebuild the rows when the page opens, including after using Back
function load() {
  const people = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  list.replaceChildren();
  people.forEach((person) => addName(person.name, person.status));
}

window.addEventListener('pageshow', load);
