// Bozeman, MT
const DAYS = 7; // today plus 6: the furthest the arrows can go
const URL_BOZEMAN = 'https://api.open-meteo.com/v1/forecast'
  + '?latitude=45.68&longitude=-111.04'
  + '&current=temperature_2m,weather_code'
  + '&hourly=temperature_2m,precipitation_probability,weather_code'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max'
  + '&temperature_unit=fahrenheit'
  + '&timezone=America%2FDenver'
  + '&forecast_days=' + DAYS;

// Open-Meteo describes conditions with number codes
const CONDITIONS = {
  0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Freezing fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  56: 'Light freezing drizzle', 57: 'Freezing drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
  66: 'Light freezing rain', 67: 'Freezing rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
  80: 'Light rain showers', 81: 'Rain showers', 82: 'Heavy rain showers',
  85: 'Light snow showers', 86: 'Heavy snow showers',
  95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with heavy hail'
};

// Simple icons: clear, cloudy, rain, snow
function icon(code) {
  if (code === 0 || code === 1) return '☀️';
  if ([2, 3, 45, 48].includes(code)) return '☁️';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return '❄️';
  if (code >= 51 && code <= 99) return '🌧️';
  return '';
}

// True before sunrise or after sunset on that date
function isNight(time) {
  const day = data.daily.time.indexOf(time.slice(0, 10));
  return time < data.daily.sunrise[day] || time >= data.daily.sunset[day];
}

const $ = (id) => document.getElementById(id);

let data = null;
let dayIndex = 0; // 0 = today
let view = 'hourly';

const degrees = (value) => value == null ? '--' : Math.round(value) + '°';
const percent = (value) => value == null ? '--' : value + '%';

// Times arrive as Bozeman time, like "2026-01-15T07:55"
function clock(time) {
  const [hour, minute] = time.slice(11).split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

function weekday(date) {
  return new Date(date + 'T12:00').toLocaleDateString('en-US', { weekday: 'short' });
}

// The parts the arrows change
function showDay() {
  const daily = data.daily;
  const date = daily.time[dayIndex];
  const monthDay = new Date(date + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  const isToday = dayIndex === 0;
  // Current conditions only appear on today; other days are styled differently
  document.querySelector('.weather').classList.toggle('other-day', !isToday);
  $('now-label').textContent = isToday ? 'Now' : 'Forecast';
  $('temperature').hidden = !isToday;
  $('radar').hidden = !isToday;
  const code = isToday ? data.current.weather_code : daily.weather_code[dayIndex];
  $('icon').textContent = icon(code);
  $('conditions').textContent = CONDITIONS[code] || 'Unknown';

  $('day-label').textContent = isToday ? 'Today' : `${weekday(date)}, ${monthDay}`;
  $('high-low').textContent = `H ${degrees(daily.temperature_2m_max[dayIndex])}   L ${degrees(daily.temperature_2m_min[dayIndex])}`;
  $('sunrise').textContent = clock(daily.sunrise[dayIndex]);
  $('sunset').textContent = clock(daily.sunset[dayIndex]);

  $('prev-day').disabled = dayIndex === 0;
  $('next-day').disabled = dayIndex === daily.time.length - 1;
}

function column(title, symbol, temp, chance) {
  const box = document.createElement('div');
  box.className = 'column';
  [title, symbol, temp, '💧\uFE0E ' + percent(chance)].forEach((text) => {
    const line = document.createElement('p');
    line.textContent = text;
    box.append(line);
  });
  return box;
}

function showStrip() {
  const strip = $('strip');
  strip.replaceChildren();
  strip.scrollLeft = 0;
  $('hourly-button').setAttribute('aria-pressed', view === 'hourly');
  $('daily-button').setAttribute('aria-pressed', view === 'daily');
  if (!data) return;

  // Other days always show the daily forecast, with a heading instead of buttons
  const isToday = dayIndex === 0;
  document.querySelector('.toggle').hidden = !isToday;
  $('daily-heading').hidden = isToday;

  strip.classList.toggle('daily', !(isToday && view === 'hourly'));

  if (isToday && view === 'hourly') {
    const { hourly, current } = data;
    // Start at the current hour and show 24 hours
    const start = hourly.time.findIndex((time) => time.slice(0, 13) === current.time.slice(0, 13));
    hourly.time.slice(start, start + 24).forEach((time, i) => {
      const title = i === 0 ? 'Now' : clock(time).replace(':00', '');
      // Clear skies at night get a moon
      let symbol = icon(hourly.weather_code[start + i]);
      if (symbol === '☀️' && isNight(i === 0 ? current.time : time)) symbol = '🌙';
      strip.append(column(title, symbol, degrees(hourly.temperature_2m[start + i]),
        hourly.precipitation_probability[start + i]));
    });
  } else {
    const daily = data.daily;
    daily.time.forEach((date, i) => {
      strip.append(column(i === 0 ? 'Today' : weekday(date), icon(daily.weather_code[i]),
        `${degrees(daily.temperature_2m_max[i])} / ${degrees(daily.temperature_2m_min[i])}`,
        daily.precipitation_probability_max[i]));
    });
  }
}

function changeDay(step) {
  dayIndex = Math.min(Math.max(dayIndex + step, 0), data.daily.time.length - 1);
  showDay();
  showStrip();
}

$('prev-day').addEventListener('click', () => changeDay(-1));
$('next-day').addEventListener('click', () => changeDay(1));
$('hourly-button').addEventListener('click', () => { view = 'hourly'; showStrip(); });
$('daily-button').addEventListener('click', () => { view = 'daily'; showStrip(); });

async function loadWeather() {
  try {
    const response = await fetch(URL_BOZEMAN);
    if (!response.ok) throw new Error('Request failed');
    data = await response.json();
    $('temperature').textContent = Math.round(data.current.temperature_2m) + '°F';
    showDay();
    showStrip();
  } catch (error) {
    $('conditions').textContent = 'Could not load the weather. Check your connection and refresh.';
  }
}

loadWeather();
