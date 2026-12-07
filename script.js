const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const body = document.body;
const storage = {
    get(key, fallback) {
        try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
    },
    set(key, value) {
        try { localStorage.setItem(key, value); } catch {}
    }
};

const themeButton = $('#theme-toggle');
const theme = storage.get('clock-theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
body.classList.toggle('light-mode', theme === 'light');
body.classList.toggle('dark-mode', theme !== 'light');
themeButton.addEventListener('click', () => {
    const next = body.classList.contains('dark-mode') ? 'light' : 'dark';
    body.classList.toggle('light-mode', next === 'light');
    body.classList.toggle('dark-mode', next === 'dark');
    storage.set('clock-theme', next);
});

const fullscreenButton = $('#fullscreen-button');
const exitFullscreenButton = $('#exit-fullscreen-button');
async function toggleFullscreen() {
    try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
    } catch (error) {
        console.error('Fullscreen failed:', error);
    }
}
fullscreenButton.addEventListener('click', toggleFullscreen);
exitFullscreenButton.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => {
    const active = Boolean(document.fullscreenElement);
    fullscreenButton.hidden = active;
    exitFullscreenButton.hidden = !active;
});

const panels = $$('.panel');
const tabs = $$('.tab');
function showPanel(id) {
    panels.forEach(panel => {
        const active = panel.id === id;
        panel.hidden = !active;
        panel.classList.toggle('active', active);
    });
    tabs.forEach(tab => {
        const active = tab.dataset.panel === id;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
    });
}
tabs.forEach(tab => tab.addEventListener('click', () => showPanel(tab.dataset.panel)));

let use24Hour = storage.get('clock-format', '24') === '24';
let showSeconds = storage.get('clock-seconds', 'true') !== 'false';
const formatButton = $('#format-toggle');
const secondsButton = $('#seconds-toggle');
const hoursEl = $('#hours');
const minutesEl = $('#minutes');
const secondsEl = $('#seconds');
const meridiemEl = $('#meridiem');
const clockEl = $('.clock-display');
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const zoneCity = timezone.split('/').pop().replaceAll('_', ' ');
$('#timezone-label').textContent = timezone.replaceAll('_', ' ');
$('#clock-location').textContent = `Your device · ${timezone.replaceAll('_', ' ')}`;
$('#local-city').textContent = zoneCity.toUpperCase();

function updateFormatControls() {
    formatButton.textContent = use24Hour ? '24H' : '12H';
    formatButton.setAttribute('aria-label', `Switch to ${use24Hour ? '12' : '24'}-hour time`);
    secondsButton.classList.toggle('selected', showSeconds);
    secondsButton.setAttribute('aria-pressed', String(showSeconds));
    secondsButton.textContent = `SECONDS ${showSeconds ? 'ON' : 'OFF'}`;
}

formatButton.addEventListener('click', () => {
    use24Hour = !use24Hour;
    storage.set('clock-format', use24Hour ? '24' : '12');
    updateFormatControls();
    updateTime();
});
secondsButton.addEventListener('click', () => {
    showSeconds = !showSeconds;
    storage.set('clock-seconds', showSeconds);
    updateFormatControls();
    updateTime();
});

let clockTimer;
function updateTime() {
    clearTimeout(clockTimer);
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: use24Hour ? 'h23' : 'h12'
    }).formatToParts(now);
    const value = type => parts.find(part => part.type === type)?.value || '';
    hoursEl.textContent = value('hour');
    minutesEl.textContent = value('minute');
    secondsEl.textContent = value('second');
    meridiemEl.textContent = value('dayPeriod');
    secondsEl.hidden = !showSeconds;
    $('.seconds-colon').hidden = !showSeconds;
    clockEl.setAttribute('aria-label', `Current local time ${new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: 'numeric', minute: '2-digit', second: showSeconds ? '2-digit' : undefined, hourCycle: use24Hour ? 'h23' : 'h12' }).format(now)}`);
    const dateParts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).formatToParts(now);
    const dateValue = type => dateParts.find(part => part.type === type)?.value || '';
    $('#day-date').textContent = `${dateValue('weekday').toUpperCase()}  ·  ${dateValue('month').toUpperCase()} ${dateValue('day')}, ${dateValue('year')}`;
    updateWorldClocks();
    clockTimer = setTimeout(updateTime, 1000 - now.getMilliseconds());
}
updateFormatControls();
updateTime();

const cities = [
    { name: 'New York', zone: 'America/New_York' },
    { name: 'Los Angeles', zone: 'America/Los_Angeles' },
    { name: 'Chicago', zone: 'America/Chicago' },
    { name: 'Toronto', zone: 'America/Toronto' },
    { name: 'Mexico City', zone: 'America/Mexico_City' },
    { name: 'São Paulo', zone: 'America/Sao_Paulo' },
    { name: 'London', zone: 'Europe/London' },
    { name: 'Paris', zone: 'Europe/Paris' },
    { name: 'Dubai', zone: 'Asia/Dubai' },
    { name: 'Mumbai', zone: 'Asia/Kolkata' },
    { name: 'Singapore', zone: 'Asia/Singapore' },
    { name: 'Hong Kong', zone: 'Asia/Hong_Kong' },
    { name: 'Tokyo', zone: 'Asia/Tokyo' },
    { name: 'Sydney', zone: 'Australia/Sydney' },
    { name: 'Auckland', zone: 'Pacific/Auckland' }
];
const citySelect = $('#city-select');
const worldList = $('#world-list');
const worldEmpty = $('#world-empty');
const savedZones = () => {
    try { return JSON.parse(storage.get('clock-world-zones', '["Europe/London","America/New_York","Asia/Tokyo"]')); }
    catch { return ['Europe/London', 'America/New_York', 'Asia/Tokyo']; }
};
let worldZones = savedZones().filter(zone => cities.some(city => city.zone === zone));
cities.forEach(city => citySelect.add(new Option(city.name, city.zone)));

function renderWorldClocks() {
    worldList.replaceChildren();
    worldEmpty.hidden = worldZones.length > 0;
    for (const zone of worldZones) {
        const city = cities.find(item => item.zone === zone);
        const row = document.createElement('article');
        row.className = 'world-row';
        const info = document.createElement('div');
        info.className = 'world-city-info';
        const name = document.createElement('h2');
        name.textContent = city.name;
        const zoneName = document.createElement('p');
        zoneName.textContent = zone.replaceAll('_', ' ');
        info.append(name, zoneName);
        const time = document.createElement('time');
        time.className = 'world-time';
        time.dataset.zone = zone;
        const offset = document.createElement('span');
        offset.className = 'world-offset';
        offset.dataset.offset = zone;
        const remove = document.createElement('button');
        remove.className = 'remove-city';
        remove.type = 'button';
        remove.textContent = '×';
        remove.setAttribute('aria-label', `Remove ${city.name}`);
        remove.addEventListener('click', () => {
            worldZones = worldZones.filter(item => item !== zone);
            saveWorldZones();
            renderWorldClocks();
        });
        row.append(info, time, offset, remove);
        worldList.append(row);
    }
    updateWorldClocks();
}

function saveWorldZones() {
    storage.set('clock-world-zones', JSON.stringify(worldZones));
}
function updateWorldClocks() {
    const now = new Date();
    $$('.world-time').forEach(el => {
        el.textContent = new Intl.DateTimeFormat('en-US', { timeZone: el.dataset.zone, hour: '2-digit', minute: '2-digit', hourCycle: use24Hour ? 'h23' : 'h12' }).format(now);
    });
    $$('.world-offset').forEach(el => {
        el.textContent = new Intl.DateTimeFormat('en-US', { timeZone: el.dataset.offset, timeZoneName: 'shortOffset' }).formatToParts(now).find(part => part.type === 'timeZoneName')?.value || '';
    });
}
citySelect.addEventListener('change', () => {
    const zone = citySelect.value;
    if (zone && !worldZones.includes(zone)) {
        worldZones.push(zone);
        saveWorldZones();
        renderWorldClocks();
    }
    citySelect.value = '';
});
renderWorldClocks();

const weatherUnitButtons = $$('.unit-button');
let temperatureUnit = storage.get('clock-temperature-unit', 'celsius');
let locationCoordinates = null;
let weatherRefreshTimer;
let locationPending = false;
const weatherCodes = {
    0: 'Clear sky', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast',
    45: 'Foggy', 48: 'Icy fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
    56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
    66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
    77: 'Snow grains', 80: 'Passing showers', 81: 'Rain showers', 82: 'Heavy showers',
    85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm · hail', 99: 'Thunderstorm · hail'
};
const weatherSymbols = {
    clear: 'M24 7v3m0 14v3M7 24h3m14 0h3M12 12l2 2m20 20 2 2M12 36l2-2m20-20 2-2M24 12a12 12 0 1 0 0 24 12 12 0 0 0 0-24Z',
    cloud: 'M14 31h20a8 8 0 0 0 .7-16A12 12 0 0 0 12 18a7 7 0 0 0 2 13Z',
    rain: 'M14 27h20a8 8 0 0 0 .7-16A12 12 0 0 0 12 14a7 7 0 0 0 2 13Zm4 5-2 5m10-5-2 5m10-5-2 5'
};
function weatherIcon(code) {
    const path = code === 0 ? weatherSymbols.clear : code >= 51 && code <= 82 ? weatherSymbols.rain : weatherSymbols.cloud;
    $('#weather-icon').innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${path}"></path></svg>`;
}
function setTemperatureUnit(unit) {
    temperatureUnit = unit;
    storage.set('clock-temperature-unit', unit);
    weatherUnitButtons.forEach(button => {
        const active = button.dataset.unit === unit;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
    });
    $('#temperature-unit').textContent = unit === 'celsius' ? '°C' : '°F';
    if (locationCoordinates) loadWeather();
}
weatherUnitButtons.forEach(button => button.addEventListener('click', () => setTemperatureUnit(button.dataset.unit)));
setTemperatureUnit(temperatureUnit);

async function loadWeather() {
    if (!locationCoordinates) return;
    const unit = temperatureUnit === 'celsius' ? 'celsius' : 'fahrenheit';
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${locationCoordinates.latitude}&longitude=${locationCoordinates.longitude}&current=temperature_2m,apparent_temperature,weather_code&temperature_unit=${unit}`;
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Weather service returned ${response.status}`);
        const data = await response.json();
        const current = data.current;
        $('#temperature').textContent = Math.round(current.temperature_2m);
        $('#temperature-unit').textContent = temperatureUnit === 'celsius' ? '°C' : '°F';
        $('#feels-like').textContent = `${Math.round(current.apparent_temperature)}°${temperatureUnit === 'celsius' ? 'C' : 'F'}`;
        $('#weather-condition').textContent = weatherCodes[current.weather_code] || 'Current conditions';
        $('#feels-row').hidden = false;
        weatherIcon(current.weather_code);
    } catch (error) {
        console.error('Could not load weather:', error);
        $('#weather-condition').textContent = 'Weather is temporarily unavailable';
    }
}
async function resolveCity(latitude, longitude) {
    try {
        const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`);
        if (!response.ok) throw new Error(`Location service returned ${response.status}`);
        const data = await response.json();
        const city = data.city || data.locality || data.principalSubdivision;
        if (city) {
            $('#weather-city').textContent = city;
            $('#local-city').textContent = city.toUpperCase();
            $('#clock-location').textContent = `${city} · ${timezone.replaceAll('_', ' ')}`;
        }
    } catch (error) {
        console.error('Could not resolve nearby city:', error);
    }
}
function requestLocation() {
    if (!navigator.geolocation) {
        $('#weather-city').textContent = 'Location unavailable';
        $('#weather-condition').textContent = 'Your browser does not support location';
        return;
    }
    if (locationPending) return;
    locationPending = true;
    $('#location-button').disabled = true;
    $('#weather-city').textContent = 'Finding your city…';
    $('#weather-condition').textContent = 'Waiting for location permission';
    navigator.geolocation.getCurrentPosition(({ coords }) => {
        locationPending = false;
        $('#location-button').disabled = false;
        locationCoordinates = { latitude: coords.latitude, longitude: coords.longitude };
        $('#weather-condition').textContent = 'Getting current conditions…';
        resolveCity(coords.latitude, coords.longitude);
        loadWeather();
        clearInterval(weatherRefreshTimer);
        weatherRefreshTimer = setInterval(loadWeather, 600000);
    }, error => {
        locationPending = false;
        $('#location-button').disabled = false;
        console.error('Location request failed:', error);
        const denied = error.code === 1;
        $('#weather-city').textContent = denied ? 'Location is off' : 'Location unavailable';
        $('#weather-condition').textContent = denied ? 'Allow location in your browser settings' : 'Try again when location is available';
    }, { enableHighAccuracy: false, maximumAge: 300000, timeout: 15000 });
}
$('#location-button').addEventListener('click', requestLocation);
requestLocation();

const focusTime = $('#focus-time');
const focusState = $('#focus-state');
const focusProgress = $('#focus-progress');
const focusStart = $('#focus-start');
const focusRadius = 116;
const focusCircumference = 2 * Math.PI * focusRadius;
focusProgress.style.strokeDasharray = `${focusCircumference}`;
let focusDuration = 25 * 60;
let focusRemaining = focusDuration;
let focusDeadline = 0;
let focusInterval;
let focusRunning = false;
function formatDuration(seconds) {
    const value = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}
function renderFocus() {
    focusTime.textContent = formatDuration(focusRemaining);
    focusProgress.style.strokeDashoffset = `${focusCircumference * (1 - focusRemaining / focusDuration)}`;
}
function setFocusRunning(running) {
    focusRunning = running;
    focusStart.querySelector('span').textContent = running ? 'Pause session' : focusRemaining < focusDuration ? 'Resume focus' : 'Start focus';
    focusStart.querySelectorAll('span')[1].textContent = running ? 'Ⅱ' : '→';
    focusState.textContent = running ? 'STAY WITH THIS MOMENT' : focusRemaining < focusDuration ? 'PAUSED · TAKE YOUR TIME' : 'READY WHEN YOU ARE';
}
function stopFocus() {
    clearInterval(focusInterval);
    focusRemaining = focusDuration;
    renderFocus();
    setFocusRunning(false);
}
focusStart.addEventListener('click', () => {
    if (focusRunning) {
        focusRemaining = Math.max(0, (focusDeadline - Date.now()) / 1000);
        clearInterval(focusInterval);
        setFocusRunning(false);
        renderFocus();
        return;
    }
    if (focusRemaining <= 0) focusRemaining = focusDuration;
    focusDeadline = Date.now() + focusRemaining * 1000;
    setFocusRunning(true);
    focusInterval = setInterval(() => {
        focusRemaining = Math.max(0, (focusDeadline - Date.now()) / 1000);
        renderFocus();
        if (focusRemaining <= 0) {
            clearInterval(focusInterval);
            focusRemaining = 0;
            setFocusRunning(false);
            focusState.textContent = 'SESSION COMPLETE · WELL DONE';
            focusStart.querySelector('span').textContent = 'Start again';
        }
    }, 200);
});
$('#focus-reset').addEventListener('click', stopFocus);
$$('.preset').forEach(button => button.addEventListener('click', () => {
    if (focusRunning) return;
    $$('.preset').forEach(item => item.classList.toggle('active', item === button));
    focusDuration = Number(button.dataset.minutes) * 60;
    focusRemaining = focusDuration;
    renderFocus();
    setFocusRunning(false);
}));
renderFocus();

const stopwatchDisplay = $('#stopwatch-time');
const stopwatchToggle = $('#stopwatch-toggle');
const stopwatchLap = $('#stopwatch-lap');
const stopwatchReset = $('#stopwatch-reset');
let stopwatchElapsed = 0;
let stopwatchStartedAt = 0;
let stopwatchFrame;
let stopwatchRunning = false;
let lapCount = 0;
let lastLapElapsed = 0;
function renderStopwatch() {
    const elapsed = stopwatchElapsed + (stopwatchRunning ? performance.now() - stopwatchStartedAt : 0);
    const centiseconds = Math.floor(elapsed / 10);
    const minutes = Math.floor(centiseconds / 6000);
    const seconds = Math.floor(centiseconds / 100) % 60;
    const fraction = centiseconds % 100;
    stopwatchDisplay.innerHTML = `${String(minutes).padStart(2, '0')}<span>:</span>${String(seconds).padStart(2, '0')}<span class="hundredths">.${String(fraction).padStart(2, '0')}</span>`;
    if (stopwatchRunning) stopwatchFrame = requestAnimationFrame(renderStopwatch);
}
stopwatchToggle.addEventListener('click', () => {
    stopwatchRunning = !stopwatchRunning;
    if (stopwatchRunning) {
        stopwatchStartedAt = performance.now();
        stopwatchToggle.querySelector('span').textContent = 'Pause stopwatch';
        stopwatchToggle.querySelectorAll('span')[1].textContent = 'Ⅱ';
        stopwatchLap.disabled = false;
        stopwatchReset.disabled = true;
        renderStopwatch();
    } else {
        stopwatchElapsed += performance.now() - stopwatchStartedAt;
        cancelAnimationFrame(stopwatchFrame);
        stopwatchToggle.querySelector('span').textContent = 'Resume stopwatch';
        stopwatchToggle.querySelectorAll('span')[1].textContent = '→';
        stopwatchReset.disabled = false;
        renderStopwatch();
    }
});
stopwatchLap.addEventListener('click', () => {
    if (!stopwatchRunning) return;
    lapCount++;
    const row = document.createElement('div');
    row.className = 'lap-row';
    const elapsed = stopwatchElapsed + performance.now() - stopwatchStartedAt;
    const split = elapsed - lastLapElapsed;
    lastLapElapsed = elapsed;
    const label = document.createElement('span');
    label.textContent = `Lap ${String(lapCount).padStart(2, '0')}`;
    const time = document.createElement('time');
    time.textContent = `${String(Math.floor(split / 60000)).padStart(2, '0')}:${String(Math.floor(split / 1000) % 60).padStart(2, '0')}.${String(Math.floor(split / 10) % 100).padStart(2, '0')}`;
    row.append(label, time);
    $('#lap-list').prepend(row);
    stopwatchReset.disabled = true;
});
stopwatchReset.addEventListener('click', () => {
    if (stopwatchRunning) return;
    stopwatchElapsed = 0;
    lapCount = 0;
    lastLapElapsed = 0;
    $('#lap-list').replaceChildren();
    stopwatchToggle.querySelector('span').textContent = 'Start stopwatch';
    stopwatchToggle.querySelectorAll('span')[1].textContent = '→';
    stopwatchLap.disabled = true;
    stopwatchReset.disabled = true;
    renderStopwatch();
});

const shortcutsDialog = $('#shortcuts-dialog');
$('#shortcuts-button').addEventListener('click', () => shortcutsDialog.showModal());
$('#close-dialog').addEventListener('click', () => shortcutsDialog.close());
shortcutsDialog.addEventListener('click', event => {
    if (event.target === shortcutsDialog) shortcutsDialog.close();
});
function toggleSeconds() {
    showSeconds = !showSeconds;
    storage.set('clock-seconds', showSeconds);
    updateFormatControls();
    updateTime();
}
document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === '?' && !shortcutsDialog.open) {
        shortcutsDialog.showModal();
        return;
    }
    if (shortcutsDialog.open) return;
    if (event.target instanceof HTMLElement && (/INPUT|SELECT|TEXTAREA/.test(event.target.tagName) || event.target.isContentEditable)) return;
    if (event.key === 'Escape') shortcutsDialog.close();
    else if (['1', '2', '3', '4'].includes(event.key)) showPanel(panels[Number(event.key) - 1].id);
    else if (event.key.toLowerCase() === 't') themeButton.click();
    else if (event.key.toLowerCase() === 'f') toggleFullscreen();
    else if (event.key.toLowerCase() === 's') toggleSeconds();
    else if (event.code === 'Space') {
        if (event.target instanceof HTMLButtonElement) return;
        event.preventDefault();
        if ($('#focus-panel').classList.contains('active')) focusStart.click();
        else if ($('#stopwatch-panel').classList.contains('active')) stopwatchToggle.click();
    }
});

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        updateTime();
        updateWorldClocks();
    }
});
