/**
 * Summer Calendar - June 2026
 * Ultra-minimalist controller with Live Real-time Group Syncing
 */

// Calendar Configuration for June 2026
const YEAR = 2026;
const MONTH = 5; // 0-indexed June
const TOTAL_DAYS = 30;

// Application State
let busyDays = [];
let roomId = '';
let eventSource = null;

// DOM References
const gridContainer = document.getElementById('calendar-grid-container');
const toastAlert = document.getElementById('toast-alert');

// --- Initialization ---
function init() {
    setupRoom();
    
    // Render initial empty calendar
    renderCalendar();
    
    // Connect to the real-time synchronization tunnel
    connectRealtimeSync();

    // Listen for room changes via address bar (e.g., if someone pastes a different room link)
    window.addEventListener('hashchange', () => {
        const hash = window.location.hash;
        if (hash && hash.startsWith('#room_')) {
            const newRoom = hash.substring(1);
            if (newRoom !== roomId) {
                roomId = newRoom;
                localStorage.setItem('summersync_room_id', roomId);
                busyDays = [];
                renderCalendar();
                connectRealtimeSync();
            }
        }
    });
}

// --- Setup Real-time Room ID ---
function setupRoom() {
    const hash = window.location.hash;
    
    if (hash && hash.startsWith('#room_')) {
        // 1. User opened a shared link (e.g., #room_a9f2k7s)
        roomId = hash.substring(1);
    } else {
        // 2. Check if user has a previously created room in localStorage
        const savedRoom = localStorage.getItem('summersync_room_id');
        if (savedRoom) {
            roomId = savedRoom;
        } else {
            // 3. Generate a fresh, highly unique room ID
            roomId = 'room_' + Math.random().toString(36).substr(2, 9);
        }
        
        // Update URL address bar silently without forcing page jump
        window.history.replaceState(null, document.title, window.location.pathname + '#' + roomId);
    }
    
    localStorage.setItem('summersync_room_id', roomId);
}

// --- Real-time Synchronization Tunnel ---
function connectRealtimeSync() {
    // Clean up any existing connection
    if (eventSource) {
        eventSource.close();
    }
    
    const topic = `summersync_${roomId}`;
    
    // Step A: Poll the latest cached database state to render instantly on load
    fetch(`https://ntfy.sh/${topic}/json?poll=1`)
        .then(res => res.text())
        .then(text => {
            if (!text) return;
            const lines = text.trim().split('\n');
            
            // Loop backwards to find the last valid broadcast of busy days
            for (let i = lines.length - 1; i >= 0; i--) {
                try {
                    const data = JSON.parse(lines[i]);
                    if (data.event === 'message' && data.message) {
                        const days = JSON.parse(data.message);
                        if (Array.isArray(days)) {
                            busyDays = days;
                            saveStateToLocalStorage();
                            renderCalendar();
                            showToastAlert("Calendar synced with group! 🚀");
                            break;
                        }
                    }
                } catch (e) {
                    // Ignore empty lines or system events
                }
            }
        })
        .catch(err => console.error("Initial sync polling failed", err));
        
    // Step B: Connect to the real-time live channel (SSE)
    eventSource = new EventSource(`https://ntfy.sh/${topic}/sse`);
    
    eventSource.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            if (data.event === 'message' && data.message) {
                const days = JSON.parse(data.message);
                if (Array.isArray(days)) {
                    // Only update if incoming array is different from local state
                    if (JSON.stringify(days.sort()) !== JSON.stringify([...busyDays].sort())) {
                        busyDays = days;
                        saveStateToLocalStorage();
                        renderCalendar();
                        showToastAlert("Friend edited the calendar! 🔄");
                    }
                }
            }
        } catch (e) {
            console.error("SSE live synchronization parse failed", e);
        }
    };
    
    eventSource.onerror = (err) => {
        console.warn("Real-time live channel reconnecting...", err);
    };
}

// --- Broadcast Clicks to the Group ---
function broadcastBusyDays() {
    const topic = `summersync_${roomId}`;
    
    // Broadcast the updated busy days array to everyone in the room
    fetch(`https://ntfy.sh/${topic}`, {
        method: 'POST',
        headers: {
            'Title': 'Calendar Update',
            'Tags': 'calendar'
        },
        body: JSON.stringify(busyDays)
    }).catch(err => {
        console.error("Failed to broadcast calendar update", err);
        showToastAlert("Sync error. Check your internet connection!");
    });
}

// --- Calendar Rendering ---
function renderCalendar() {
    gridContainer.innerHTML = '';
    
    // Get starting weekday index for June 1, 2026 (June 1 is a Monday)
    const firstDayOfWeek = new Date(YEAR, MONTH, 1).getDay(); // 0 = Sunday, 1 = Monday...
    const adjustedFirstDay = (firstDayOfWeek + 6) % 7; // Convert to Mon = 0, Sun = 6
    
    // 1. Render blank placeholder padding cells for previous month
    for (let i = 0; i < adjustedFirstDay; i++) {
        const paddingCell = document.createElement('div');
        paddingCell.className = 'day-cell empty';
        gridContainer.appendChild(paddingCell);
    }
    
    // 2. Render June's 30 active days
    for (let day = 1; day <= TOTAL_DAYS; day++) {
        const cell = document.createElement('div');
        cell.className = 'day-cell';
        
        // Active visual check
        if (busyDays.includes(day)) {
            cell.classList.add('busy');
        }
        
        cell.innerText = day;
        
        // Click event to toggle busy state
        cell.addEventListener('click', () => {
            const index = busyDays.indexOf(day);
            if (index === -1) {
                busyDays.push(day);
            } else {
                busyDays.splice(index, 1);
            }
            
            // Toggle red state locally for instantaneous input feedback
            cell.classList.toggle('busy');
            
            // Sync and Broadcast to all browsers connected to the room!
            saveStateToLocalStorage();
            broadcastBusyDays();
        });
        
        gridContainer.appendChild(cell);
    }
}

// --- Browser Local Storage Persistence ---
function saveStateToLocalStorage() {
    localStorage.setItem(`summersync_busy_${roomId}`, JSON.stringify(busyDays));
}

function loadStateFromLocalStorage() {
    const saved = localStorage.getItem(`summersync_busy_${roomId}`);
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
function showToastAlert(message) {
    clearTimeout(toastTimer);
    toastAlert.innerText = message;
    toastAlert.classList.add('show');
    toastTimer = setTimeout(() => {
        toastAlert.classList.remove('show');
    }, 2800);
}

// Start Application
window.addEventListener('DOMContentLoaded', init);
