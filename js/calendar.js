// Calendar functionality
let currentDate = new Date();
let events = JSON.parse(localStorage.getItem('calendarEvents')) || [];
let googleEvents = JSON.parse(localStorage.getItem('googleCalendarEvents')) || [];
let isGoogleConnected = localStorage.getItem('googleCalendarConnected') === 'true';

// Google Calendar API Configuration
const CLIENT_ID = '298042150535-q7osh201bftrtaop5oaj4i3vglpm5cg2.apps.googleusercontent.com';
const API_KEY = 'AIzaSyBSvdXQFrNZ_CBBw-8WY9giVRHJAJ3iGRk';
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest';
const SCOPES = 'https://www.googleapis.com/auth/calendar.readonly';

let tokenClient;
let gapiInited = false;
let gisInited = false;

const currentMonthElement = document.getElementById('currentMonth');
const calendarBody = document.getElementById('calendarBody');
const prevMonthBtn = document.getElementById('prevMonth');
const nextMonthBtn = document.getElementById('nextMonth');
const saveEventBtn = document.getElementById('saveEvent');
const eventsList = document.getElementById('eventsList');
const authorizeButton = document.getElementById('authorizeButton');
const signoutButton = document.getElementById('signoutButton');
const refreshButton = document.getElementById('refreshButton');
const authStatus = document.getElementById('authStatus');
const lastSyncInfo = document.getElementById('lastSyncInfo');

function renderCalendar() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    currentMonthElement.textContent = new Date(year, month).toLocaleDateString('en-US', { 
        month: 'long', 
        year: 'numeric' 
    });
    
    // Clear previous calendar
    calendarBody.innerHTML = '';
    
    // Get first day of month and number of days
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    
    let date = 1;
    let nextMonthDate = 1;
    
    // Create 6 rows for calendar
    for (let i = 0; i < 6; i++) {
        const row = document.createElement('tr');
        
        // Create 7 cells for each day of week
        for (let j = 0; j < 7; j++) {
            const cell = document.createElement('td');
            
            if (i === 0 && j < firstDay) {
                // Previous month days
                const prevDate = daysInPrevMonth - firstDay + j + 1;
                cell.innerHTML = `<div class="calendar-day other-month">${prevDate}</div>`;
            } else if (date > daysInMonth) {
                // Next month days
                cell.innerHTML = `<div class="calendar-day other-month">${nextMonthDate}</div>`;
                nextMonthDate++;
            } else {
                // Current month days
                const cellDate = new Date(year, month, date);
                const dateString = cellDate.toISOString().split('T')[0];
                
                const isToday = dateString === new Date().toISOString().split('T')[0];
                
                cell.innerHTML = `<div class="calendar-day ${isToday ? 'today' : ''}">${date}</div>`;
                
                // Add events for this day (both local and Google events)
                const localDayEvents = events.filter(e => e.date === dateString);
                const googleDayEvents = googleEvents.filter(e => e.date === dateString);
                const allDayEvents = [...localDayEvents, ...googleDayEvents];
                
                allDayEvents.forEach(event => {
                    const eventEl = document.createElement('div');
                    eventEl.className = event.source === 'google' ? 'calendar-event google-event' : 'calendar-event';
                    eventEl.textContent = event.title;
                    eventEl.title = `${event.time} - ${event.title}`;
                    cell.appendChild(eventEl);
                });
                
                date++;
            }
            
            row.appendChild(cell);
        }
        
        calendarBody.appendChild(row);
    }
    
    renderEventsList();
}

function renderEventsList() {
    eventsList.innerHTML = '';
    
    // Combine local and Google events
    const allEvents = [...events, ...googleEvents];
    
    // Sort events by date
    const sortedEvents = allEvents.sort((a, b) => new Date(a.date) - new Date(b.date));
    
    if (sortedEvents.length === 0) {
        eventsList.innerHTML = '<li class="list-group-item">No upcoming events</li>';
        return;
    }
    
    sortedEvents.forEach((event, index) => {
        const li = document.createElement('li');
        li.className = 'list-group-item d-flex justify-content-between align-items-center';
        const isGoogleEvent = event.source === 'google';
        const badge = isGoogleEvent ? '<span class="badge bg-success ms-2">Google</span>' : '';
        
        li.innerHTML = `
            <div>
                <strong>${event.title}${badge}</strong><br>
                <small>${new Date(event.date).toLocaleDateString()} at ${event.time}</small><br>
                <small class="text-muted">${event.description || 'No description'}</small>
            </div>
            ${!isGoogleEvent ? `<button class="btn btn-sm btn-danger" onclick="deleteEvent(${index})">Delete</button>` : ''}
        `;
        eventsList.appendChild(li);
    });
}

function deleteEvent(index) {
    events.splice(index, 1);
    localStorage.setItem('calendarEvents', JSON.stringify(events));
    renderCalendar();
}

prevMonthBtn.addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() - 1);
    renderCalendar();
});

nextMonthBtn.addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() + 1);
    renderCalendar();
});

saveEventBtn.addEventListener('click', () => {
    const title = document.getElementById('eventTitle').value;
    const date = document.getElementById('eventDate').value;
    const time = document.getElementById('eventTime').value;
    const description = document.getElementById('eventDescription').value;
    
    if (title && date && time) {
        events.push({ title, date, time, description });
        localStorage.setItem('calendarEvents', JSON.stringify(events));
        
        // Clear form
        document.getElementById('eventForm').reset();
        
        // Close modal
        bootstrap.Modal.getInstance(document.getElementById('addEventModal')).hide();
        
        renderCalendar();
    }
});

// Google Calendar API Functions
function gapiLoaded() {
    gapi.load('client', initializeGapiClient);
}

async function initializeGapiClient() {
    await gapi.client.init({
        apiKey: API_KEY,
        discoveryDocs: [DISCOVERY_DOC],
    });
    gapiInited = true;
    maybeEnableButtons();
}

function gisLoaded() {
    tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: '', // defined later
    });
    gisInited = true;
    maybeEnableButtons();
}

function maybeEnableButtons() {
    if (gapiInited && gisInited) {
        // Check if user was previously connected
        if (isGoogleConnected && gapi.client.getToken() === null) {
            // Try to restore connection silently
            authorizeButton.style.display = 'inline-block';
            signoutButton.style.display = 'none';
            refreshButton.style.display = 'none';
            updateAuthStatus('Click to reconnect to Google Calendar', 'warning');
        } else if (gapi.client.getToken() !== null) {
            // Already connected
            authorizeButton.style.display = 'none';
            signoutButton.style.display = 'inline-block';
            refreshButton.style.display = 'inline-block';
            updateAuthStatus('Connected to Google Calendar', 'success');
            updateLastSyncInfo();
        } else {
            authorizeButton.style.display = 'inline-block';
            signoutButton.style.display = 'none';
            refreshButton.style.display = 'none';
            updateAuthStatus('Ready to connect to Google Calendar', 'info');
        }
        // Render calendar with stored Google events
        renderCalendar();
    }
}

function updateLastSyncInfo() {
    const lastSync = localStorage.getItem('googleCalendarLastSync');
    if (lastSync && lastSyncInfo) {
        const syncDate = new Date(lastSync);
        const now = new Date();
        const diffMinutes = Math.floor((now - syncDate) / (1000 * 60));
        
        let timeAgo;
        if (diffMinutes < 1) {
            timeAgo = 'just now';
        } else if (diffMinutes < 60) {
            timeAgo = `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''} ago`;
        } else {
            const diffHours = Math.floor(diffMinutes / 60);
            timeAgo = `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        }
        
        lastSyncInfo.textContent = `Last synced: ${timeAgo}`;
        lastSyncInfo.style.display = 'block';
    }
}

function updateAuthStatus(message, type) {
    authStatus.textContent = message;
    authStatus.className = `alert alert-${type}`;
    authStatus.style.display = 'block';
    setTimeout(() => {
        authStatus.style.display = 'none';
    }, 5000);
}

function handleAuthClick() {
    tokenClient.callback = async (resp) => {
        if (resp.error !== undefined) {
            updateAuthStatus('Authentication failed: ' + resp.error, 'danger');
            localStorage.setItem('googleCalendarConnected', 'false');
            return;
        }
        authorizeButton.style.display = 'none';
        signoutButton.style.display = 'inline-block';
        refreshButton.style.display = 'inline-block';
        localStorage.setItem('googleCalendarConnected', 'true');
        updateAuthStatus('Successfully connected to Google Calendar!', 'success');
        await listUpcomingEvents();
    };

    if (gapi.client.getToken() === null) {
        tokenClient.requestAccessToken({prompt: 'consent'});
    } else {
        tokenClient.requestAccessToken({prompt: ''});
    }
}

function handleSignoutClick() {
    const token = gapi.client.getToken();
    if (token !== null) {
        google.accounts.oauth2.revoke(token.access_token);
        gapi.client.setToken('');
    }
    authorizeButton.style.display = 'inline-block';
    signoutButton.style.display = 'none';
    refreshButton.style.display = 'none';
    googleEvents = [];
    // Clear stored data
    localStorage.removeItem('googleCalendarEvents');
    localStorage.removeItem('googleCalendarLastSync');
    localStorage.setItem('googleCalendarConnected', 'false');
    if (lastSyncInfo) {
        lastSyncInfo.style.display = 'none';
    }
    updateAuthStatus('Disconnected from Google Calendar', 'info');
    renderCalendar();
}

async function listUpcomingEvents() {
    let response;
    try {
        const request = {
            'calendarId': 'primary',
            'timeMin': (new Date()).toISOString(),
            'showDeleted': false,
            'singleEvents': true,
            'maxResults': 50,
            'orderBy': 'startTime',
        };
        response = await gapi.client.calendar.events.list(request);
    } catch (err) {
        updateAuthStatus('Error fetching events: ' + err.message, 'danger');
        return;
    }

    const events = response.result.items;
    if (!events || events.length === 0) {
        updateAuthStatus('No upcoming events found in Google Calendar', 'info');
        return;
    }

    // Convert Google Calendar events to our format
    googleEvents = events.map(event => {
        const start = event.start.dateTime || event.start.date;
        const startDate = new Date(start);
        return {
            title: event.summary || 'No Title',
            date: startDate.toISOString().split('T')[0],
            time: event.start.dateTime ? startDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'All day',
            description: event.description || '',
            source: 'google'
        };
    });

    // Save to localStorage for persistence
    localStorage.setItem('googleCalendarEvents', JSON.stringify(googleEvents));
    localStorage.setItem('googleCalendarConnected', 'true');
    localStorage.setItem('googleCalendarLastSync', new Date().toISOString());

    updateAuthStatus(`Loaded ${googleEvents.length} events from Google Calendar`, 'success');
    updateLastSyncInfo();
    renderCalendar();
}

async function handleRefreshClick() {
    if (gapi.client.getToken() !== null) {
        updateAuthStatus('Refreshing events...', 'info');
        await listUpcomingEvents();
    } else {
        updateAuthStatus('Please connect to Google Calendar first', 'warning');
    }
}

// Event Listeners
if (authorizeButton) {
    authorizeButton.addEventListener('click', handleAuthClick);
}
if (signoutButton) {
    signoutButton.addEventListener('click', handleSignoutClick);
}
if (refreshButton) {
    refreshButton.addEventListener('click', handleRefreshClick);
}

// Load Google APIs
window.gapiLoaded = gapiLoaded;
window.gisLoaded = gisLoaded;

// Initialize calendar
renderCalendar();

// Load Google API scripts dynamically
const gisScript = document.createElement('script');
gisScript.src = 'https://accounts.google.com/gsi/client';
gisScript.async = true;
gisScript.defer = true;
gisScript.onload = gisLoaded;
document.head.appendChild(gisScript);

// Initialize GAPI
if (typeof gapi !== 'undefined') {
    gapiLoaded();
}