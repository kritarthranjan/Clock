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
    fullscreenButton.style.display = isFullscreen ? 'none' : 'grid';
    exitFullscreenButton.style.display = isFullscreen ? 'grid' : 'none';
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
const hoursEl = document.getElementById('hours');
const minutesEl = document.getElementById('minutes');
const secondsEl = document.getElementById('seconds');
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const pad = n => String(n).padStart(2, '0');

function updateTime() {
    const now = new Date();
    hoursEl.textContent = pad(now.getHours());
    minutesEl.textContent = pad(now.getMinutes());
    secondsEl.textContent = pad(now.getSeconds());
    clockEl.setAttribute('aria-label', `Current local time ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`);
    secondsEl.classList.remove('tick');
    requestAnimationFrame(() => secondsEl.classList.add('tick'));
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
            temperatureEl.textContent = `${Math.round(data.current.temperature_2m)}°C`;
        })
        .catch(error => {
            console.error('Error fetching temperature:', error);
            temperatureEl.textContent = 'Unable to fetch temperature';
        });
}

function requestLocation() {
    temperatureEl.textContent = 'Requesting location…';
    navigator.geolocation.getCurrentPosition(({ coords }) => {
        updateTemperature(coords.latitude, coords.longitude);
        setInterval(() => updateTemperature(coords.latitude, coords.longitude), WEATHER_REFRESH_MS);
    }, error => {
        console.error('Error getting location:', error);
        temperatureEl.textContent = error.code === error.PERMISSION_DENIED
            ? 'Location blocked · allow in site settings'
            : 'Could not get location · refresh to retry';
    }, { enableHighAccuracy: false, maximumAge: 300000, timeout: 15000 });
}

async function getLocation() {
    if (!navigator.geolocation) {
        temperatureEl.textContent = 'Location unavailable in this browser';
        return;
    }

    try {
        const permission = await navigator.permissions.query({ name: 'geolocation' });
        if (permission.state === 'denied') {
            temperatureEl.textContent = 'Location blocked · allow in site settings';
            permission.addEventListener('change', () => {
                if (permission.state === 'granted' || permission.state === 'prompt') requestLocation();
                else temperatureEl.textContent = 'Location blocked · allow in site settings';
            });
            return;
        }
    } catch {
        // Browsers without the Permissions API can still request geolocation directly.
    }

    requestLocation();
}

showControls();
updateTime();
getLocation();
