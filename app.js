/**
 * Summer Calendar - June 2026
 * Ultra-minimalist controller with real-time address bar (URL hash) sync
 */

// Calendar Configuration for June 2026
const YEAR = 2026;
const MONTH = 5; // 0-indexed June
const TOTAL_DAYS = 30;

// Application State
let busyDays = [];

// DOM References
const gridContainer = document.getElementById('calendar-grid-container');
const toastAlert = document.getElementById('toast-alert');

// --- Initialization ---
function init() {
    // 1. Check if URL has shared busy days hash (primary)
    const urlLoaded = loadStateFromUrl();
    
    // 2. If no hash, fall back to browser localStorage
    if (!urlLoaded) {
        loadStateFromLocalStorage();
    }
    
    // 3. Render the initial calendar layout
    renderCalendar();
    
    // 4. Ensure hash is in sync (in case we loaded from localStorage)
    syncStateToUrl();

    // 5. Listen for manual URL hash changes (if a user pastes a new hash)
    window.addEventListener('hashchange', () => {
        if (loadStateFromUrl()) {
            renderCalendar();
        }
    });
}

// --- Calendar Rendering ---
function renderCalendar() {
    gridContainer.innerHTML = '';
    
    // Get starting weekday index for June 1, 2026
    const firstDayOfWeek = new Date(YEAR, MONTH, 1).getDay(); // 0 = Sunday, 1 = Monday...
    const adjustedFirstDay = (firstDayOfWeek + 6) % 7; // Convert to Mon = 0, Sun = 6
    
    // 1. Render blank placeholder padding cells for previous month days
    for (let i = 0; i < adjustedFirstDay; i++) {
        const paddingCell = document.createElement('div');
        paddingCell.className = 'day-cell empty';
        gridContainer.appendChild(paddingCell);
    }
    
    // 2. Render June's 30 active days
    for (let day = 1; day <= TOTAL_DAYS; day++) {
        const cell = document.createElement('div');
        cell.className = 'day-cell';
        
        // Visual indicator check
        if (busyDays.includes(day)) {
            cell.classList.add('busy');
        }
        
        // Day number text
        cell.innerText = day;
        
        // Click event to toggle busy state
        cell.addEventListener('click', () => {
            const index = busyDays.indexOf(day);
            if (index === -1) {
                busyDays.push(day);
            } else {
                busyDays.splice(index, 1);
            }
            
            // Instantly toggle class for fluid click micro-animations
            cell.classList.toggle('busy');
            
            // Sync states
            saveStateToLocalStorage();
            syncStateToUrl();
        });
        
        gridContainer.appendChild(cell);
    }
}

// --- Real-time URL Hash Syncer ---
function syncStateToUrl() {
    if (busyDays.length > 0) {
        // Keep elements sorted ascending to guarantee clean visual hashes
        const sorted = [...busyDays].sort((a, b) => a - b);
        
        // Using replaceState ensures clicking days does not clutter browser back-button history
        const hashStr = `#days=${sorted.join(',')}`;
        window.history.replaceState(null, document.title, window.location.pathname + hashStr);
    } else {
        // Clear hash if no busy dates
        window.history.replaceState(null, document.title, window.location.pathname);
    }
}

function loadStateFromUrl() {
    const hash = window.location.hash;
    if (hash && hash.startsWith('#days=')) {
        const daysStr = hash.substring(6);
        if (daysStr) {
            // Parse CSV numbers, validate limits
            const parsedDays = daysStr.split(',')
                .map(d => parseInt(d.trim()))
                .filter(d => !isNaN(d) && d >= 1 && d <= TOTAL_DAYS);
            
            // Prevent redundant triggers
            if (JSON.stringify(parsedDays.sort()) !== JSON.stringify([...busyDays].sort())) {
                busyDays = parsedDays;
                showToastAlert();
                return true;
            }
        }
    }
    return false;
}

// --- Browser Local Storage Persistence ---
function saveStateToLocalStorage() {
    localStorage.setItem('summersync_busy_days', JSON.stringify(busyDays));
}

function loadStateFromLocalStorage() {
    const saved = localStorage.getItem('summersync_busy_days');
    if (saved) {
        try {
            busyDays = JSON.parse(saved);
            return true;
        } catch (e) {
            console.error("Local storage read error", e);
        }
    }
    return false;
}

// --- Toast Alert display ---
let toastTimer = null;
function showToastAlert() {
    clearTimeout(toastTimer);
    toastAlert.classList.add('show');
    toastTimer = setTimeout(() => {
        toastAlert.classList.remove('show');
    }, 2800);
}

// Start Application
window.addEventListener('DOMContentLoaded', init);
