const themeToggleButton = document.getElementById('theme-toggle');
const body = document.body;
const THEME_KEY = 'clock-theme';

function applyTheme(theme) {
    body.classList.toggle('dark-mode', theme === 'dark');
    body.classList.toggle('light-mode', theme !== 'dark');
}

function getSavedTheme() {
    try {
        return localStorage.getItem(THEME_KEY);
    } catch {
        return null;
    }
}

applyTheme(getSavedTheme() || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

themeToggleButton.addEventListener('click', () => {
    const next = body.classList.contains('dark-mode') ? 'light' : 'dark';
    applyTheme(next);
    try {
        localStorage.setItem(THEME_KEY, next);
    } catch {}
});

const fullscreenButton = document.getElementById('fullscreen-button');
const exitFullscreenButton = document.getElementById('exit-fullscreen-button');

function toggleFullScreen() {
    const action = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
    action.catch(error => console.error('Fullscreen failed:', error));
}

fullscreenButton.addEventListener('click', toggleFullScreen);
exitFullscreenButton.addEventListener('click', toggleFullScreen);

let wakeLock = null;

async function setWakeLock(enabled) {
    try {
        if (enabled && !wakeLock && 'wakeLock' in navigator) {
            wakeLock = await navigator.wakeLock.request('screen');
            wakeLock.addEventListener('release', () => { wakeLock = null; });
        } else if (!enabled && wakeLock) {
            await wakeLock.release();
        }
    } catch (error) {
        console.error('Wake lock failed:', error);
    }
}

document.addEventListener('fullscreenchange', () => {
    const isFullscreen = Boolean(document.fullscreenElement);
    fullscreenButton.style.display = isFullscreen ? 'none' : 'block';
    exitFullscreenButton.style.display = isFullscreen ? 'block' : 'none';
    setWakeLock(isFullscreen);
});

// the browser drops the lock when the tab is hidden; take it back on return
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && document.fullscreenElement) setWakeLock(true);
});

const IDLE_MS = 2000;
let idleTimer;

function showControls() {
    body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => body.classList.add('idle'), IDLE_MS);
}

['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach(type =>
    document.addEventListener(type, showControls, { passive: true })
);

const clockEl = document.getElementById('clock');
const dayDateEl = document.getElementById('day-date');
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const pad = n => String(n).padStart(2, '0');

function updateTime() {
    const now = new Date();
    clockEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    dayDateEl.textContent = `${DAYS[now.getDay()]} ${pad(now.getDate())}/${pad(now.getMonth() + 1)}`;
    setTimeout(updateTime, 1000 - now.getMilliseconds());
}

const WEATHER_REFRESH_MS = 10 * 60 * 1000;
const temperatureEl = document.getElementById('temperature');

function updateTemperature(latitude, longitude) {
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m`)
        .then(response => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.json();
        })
        .then(data => {
            temperatureEl.textContent = `Temperature: ${Math.round(data.current.temperature_2m)}°C`;
        })
        .catch(error => {
            console.error('Error fetching temperature:', error);
            temperatureEl.textContent = 'Unable to fetch temperature';
        });
}

function getLocation() {
    if (!navigator.geolocation) {
        temperatureEl.textContent = 'Location not supported';
        return;
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
        updateTemperature(coords.latitude, coords.longitude);
        setInterval(() => updateTemperature(coords.latitude, coords.longitude), WEATHER_REFRESH_MS);
    }, error => {
        console.error('Error getting location:', error);
        temperatureEl.textContent = 'Location permission needed';
    });
}

showControls();
updateTime();
getLocation();
