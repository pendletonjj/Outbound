const STORAGE_KEY = 'planner-schedule';
const $ = (id) => document.getElementById(id);

let events = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let day = new Date();      // the day being shown, starts on today
let month = new Date();    // the month shown in the calendar
let editingId = null;      // null means we are adding a new event

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(events));

// "2026-01-15" using local time
function key(date) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// "13:30" -> minutes after midnight
function minutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

// An end time of 12:00 AM means the end of the day
const endMinutes = (time) => minutes(time) || 1440;

function clock(time) {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

function button(text, className, label, onClick) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.className = className;
  if (label) element.setAttribute('aria-label', label);
  element.addEventListener('click', onClick);
  return element;
}

// Events that overlap are placed side by side
function layout(list) {
  const boxes = list
    .map((event) => {
      const top = Math.min(minutes(event.start), 1410);
      // Very short events still get a box tall enough to tap
      return { event, top, bottom: Math.max(endMinutes(event.end), top + 30) };
    })
    .sort((a, b) => a.top - b.top || a.bottom - b.bottom);

  let group = [];
  let columns = []; // where each column currently ends
  const finish = () => group.forEach((box) => { box.count = columns.length; });

  boxes.forEach((box) => {
    if (columns.every((end) => end <= box.top)) {
      finish();
      group = [];
      columns = [];
    }
    let column = columns.findIndex((end) => end <= box.top);
    if (column === -1) column = columns.length;
    columns[column] = box.bottom;
    box.column = column;
    group.push(box);
  });
  finish();
  return boxes;
}

function eventBox({ event, top, bottom, column, count }) {
  const box = document.createElement('div');
  // Boxes under 45 minutes only have room for the title
  box.className = bottom - top < 45 ? 'event short' : 'event';
  box.style.background = event.color || '#007E69';
  box.style.top = top + 'px';
  box.style.height = (bottom - top) + 'px';
  box.style.left = (column * 100 / count) + '%';
  box.style.width = (100 / count) + '%';

  const open = button('', 'open', null, () => openForm(event));
  const title = document.createElement('strong');
  title.textContent = event.title;
  const times = document.createElement('span');
  times.textContent = `${clock(event.start)} - ${clock(event.end)}`;
  open.append(title, times);

  const remove = button('✕', 'remove', 'Delete ' + event.title, async () => {
    if (!(await ask.confirm(`Delete ${event.title}?`))) return;
    events = events.filter((other) => other !== event);
    save();
    render();
  });

  box.append(open, remove);
  return box;
}

function render() {
  const isToday = key(day) === key(new Date());
  $('day-label').textContent = isToday ? 'Today'
    : day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  const timeline = $('timeline');
  timeline.replaceChildren();

  for (let h = 0; h < 24; h++) {
    const line = document.createElement('div');
    line.className = 'hour';
    line.style.top = (h * 60) + 'px';
    line.textContent = `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
    timeline.append(line);
  }

  const area = document.createElement('div');
  area.id = 'events';
  area.append(...layout(events.filter((event) => event.date === key(day))).map(eventBox));
  timeline.append(area);
}

// Show a day, scrolled to its first event (or 7 AM)
function showDay(date) {
  day = date;
  render();
  const starts = events.filter((event) => event.date === key(day)).map((event) => minutes(event.start));
  $('scroller').scrollTop = starts.length ? Math.min(...starts) : 420;
}

function moveDay(step) {
  showDay(new Date(day.getFullYear(), day.getMonth(), day.getDate() + step));
}

// The same form is used to add and to edit
function openForm(event) {
  editingId = event ? event.id : null;
  $('dialog-title').textContent = event ? 'Edit event' : 'New event';
  $('title').value = event ? event.title : '';
  $('date').value = event ? event.date : key(day);
  $('start').value = event ? event.start : '';
  $('end').value = event ? event.end : '';
  $('error').textContent = '';
  $('event-form').elements.color.value = (event && event.color) || '#007E69';
  $('event-dialog').showModal();
}

$('event-form').addEventListener('submit', (submit) => {
  submit.preventDefault();
  const details = {
    title: $('title').value.trim(),
    date: $('date').value,
    start: $('start').value,
    end: $('end').value,
    color: $('event-form').elements.color.value
  };
  if (!details.title) {
    $('error').textContent = 'Enter a title.';
    return;
  }
  if (endMinutes(details.end) <= minutes(details.start)) {
    $('error').textContent = 'End time must be after start time.';
    return;
  }

  if (editingId) {
    Object.assign(events.find((event) => event.id === editingId), details);
  } else {
    events.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ...details });
  }
  save();
  $('event-dialog').close();

  // Jump to the day the event is on
  const [y, m, d] = details.date.split('-').map(Number);
  day = new Date(y, m - 1, d);
  render();
  $('scroller').scrollTop = minutes(details.start);
});

function renderCalendar() {
  const year = month.getFullYear();
  const index = month.getMonth();
  $('month-label').textContent = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const grid = $('month-grid');
  grid.replaceChildren();
  ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].forEach((name) => {
    const heading = document.createElement('span');
    heading.textContent = name;
    grid.append(heading);
  });

  // Blank spaces before the 1st
  for (let i = 0; i < new Date(year, index, 1).getDay(); i++) {
    grid.append(document.createElement('span'));
  }

  const total = new Date(year, index + 1, 0).getDate();
  for (let d = 1; d <= total; d++) {
    const date = new Date(year, index, d);
    const classes = [
      key(date) === key(new Date()) ? 'is-today' : '',
      key(date) === key(day) ? 'selected' : ''
    ].join(' ');
    grid.append(button(d, classes, null, () => {
      $('calendar-dialog').close();
      showDay(date);
    }));
  }
}

function moveMonth(step) {
  month = new Date(month.getFullYear(), month.getMonth() + step, 1);
  renderCalendar();
}

$('prev-day').addEventListener('click', () => moveDay(-1));
$('next-day').addEventListener('click', () => moveDay(1));
$('add-button').addEventListener('click', () => openForm(null));
$('cancel').addEventListener('click', () => $('event-dialog').close());
$('calendar-button').addEventListener('click', () => {
  month = new Date(day.getFullYear(), day.getMonth(), 1);
  renderCalendar();
  $('calendar-dialog').showModal();
});
$('prev-month').addEventListener('click', () => moveMonth(-1));
$('next-month').addEventListener('click', () => moveMonth(1));
$('close-calendar').addEventListener('click', () => $('calendar-dialog').close());

showDay(day);
