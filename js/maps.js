// Free services meant for light use: OpenStreetMap map and search, OSRM routing
const SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
const ROUTE_URL = 'https://router.project-osrm.org/route/v1/driving/';
const STORAGE_KEY = 'planner-map-routes';
const $ = (id) => document.getElementById(id);

const map = L.map('map').setView([45.68, -111.04], 12); // Bozeman
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, routing by OSRM'
}).addTo(map);

const drawing = L.layerGroup().addTo(map); // markers and route line
let points = { start: null, end: null };   // each is { name, lat, lon }
let request = 0;                           // ignores out-of-date answers
let routes = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(routes));
const say = (text) => { $('status').textContent = text; };
const inputFor = (which) => document.querySelector(`[data-point="${which}"] input`);

function setPoint(which, point) {
  points[which] = point;
  inputFor(which).value = point.name;
  $('results').replaceChildren();
  update();
}

function marker(point, color) {
  L.circleMarker([point.lat, point.lon], { radius: 8, color, fillOpacity: 0.9 }).addTo(drawing);
}

// Redraw the markers, and the route once both ends are chosen
async function update() {
  const mine = ++request;
  const { start, end } = points;
  drawing.clearLayers();
  $('save-button').disabled = true;
  if (start) marker(start, '#007E69');
  if (end) marker(end, '#b3261e');

  if (!start || !end) {
    const point = start || end;
    if (point) map.setView([point.lat, point.lon], 13);
    say(start ? 'Now choose a destination.' : end ? 'Now choose a start.'
      : $('add-button').hidden ? 'Search for a destination.' : '');
    return;
  }

  say('Finding a route...');
  try {
    const url = `${ROUTE_URL}${start.lon},${start.lat};${end.lon},${end.lat}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    const data = await response.json();
    if (mine !== request) return;
    if (data.code !== 'Ok') throw new Error(data.code);

    const route = data.routes[0];
    const line = L.geoJSON(route.geometry, { style: { color: '#007E69', weight: 5 } }).addTo(drawing);
    map.fitBounds(line.getBounds(), { padding: [20, 20] });
    say(`${(route.distance / 1609.34).toFixed(1)} miles, about ${Math.round(route.duration / 60)} min driving`);
    $('save-button').disabled = false;
  } catch (error) {
    if (mine === request) say('Could not find a driving route. Try different places.');
  }
}

// Search runs only when you press Enter or Search
async function search(which, text) {
  say('Searching...');
  document.querySelector(`[data-point="${which}"]`).after($('results')); // under that box
  $('results').replaceChildren();
  try {
    const params = new URLSearchParams({
      format: 'jsonv2', limit: '5', q: text,
      viewbox: '-112,46.2,-110,45.2' // favor places near Bozeman
    });
    const response = await fetch(`${SEARCH_URL}?${params}`);
    if (!response.ok) throw new Error('Search failed');
    const places = await response.json();
    say(places.length ? 'Pick a result.' : 'Nothing found. Try adding a town or state.');
    places.forEach((place) => {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.textContent = place.display_name;
      choice.addEventListener('click', () => setPoint(which, {
        name: place.name || place.display_name.split(',')[0],
        lat: Number(place.lat),
        lon: Number(place.lon)
      }));
      const item = document.createElement('li');
      item.append(choice);
      $('results').append(item);
    });
  } catch (error) {
    say('Search is unavailable right now. Check your connection.');
  }
}

document.querySelectorAll('.search').forEach((form) => {
  const which = form.dataset.point;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = form.querySelector('input').value.trim();
    if (text) search(which, text);
  });
  // Typing something new drops the old choice
  form.querySelector('input').addEventListener('input', () => {
    if (!points[which]) return;
    points[which] = null;
    update();
  });
});

// Tapping the map fills the start first, then the destination
map.on('click', (event) => {
  if ($('add-button').hidden === false) return; // only while adding a route
  const which = !points.start ? 'start' : !points.end ? 'end' : null;
  if (which) setPoint(which, { name: 'Dropped pin', lat: event.latlng.lat, lon: event.latlng.lng });
});

// "+" swaps itself for the search boxes
function showPlanner(open) {
  document.querySelector('.planner').hidden = !open;
  $('add-button').hidden = open;
  clearAll();
}

function clearAll() {
  points = { start: null, end: null };
  document.querySelectorAll('.search').forEach((form) => form.reset());
  $('results').replaceChildren();
  update();
}

function button(text, className, label, onClick) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = text;
  element.setAttribute('aria-label', label);
  element.addEventListener('click', onClick);
  return element;
}

function renderSaved() {
  $('route-list').replaceChildren(...routes.map((route) => {
    const item = document.createElement('li');
    item.append(
      button(route.title, 'open', 'Show ' + route.title, () => {
        showPlanner(false);
        document.querySelector('.content').scrollTop = 0; // back up to the map
        points = { start: route.start, end: route.end };
        update();
      }),
      button('✕', 'remove', 'Delete ' + route.title, async () => {
        if (!(await ask.confirm(`Delete ${route.title}?`))) return;
        routes = routes.filter((other) => other !== route);
        save();
        renderSaved();
      })
    );
    return item;
  }));
}

$('save-button').addEventListener('click', async () => {
  const title = await ask.prompt('Name this route:', points.end.name);
  if (!title) return;
  routes.push({ title, start: points.start, end: points.end });
  save();
  renderSaved();
  showPlanner(false);
});

$('add-button').addEventListener('click', () => showPlanner(true));
$('cancel-button').addEventListener('click', () => showPlanner(false));
renderSaved();
