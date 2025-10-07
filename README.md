# Orange Dashboard Project

A comprehensive multi-page dashboard application built with Orange Boosted Bootstrap framework.

## Features

- **Chatbot**: Interactive AI assistant for conversations
- **Calendar**: Google Calendar-style event management
- **To-Do List**: Task management with multiple days and priorities
- **Archive**: File management system with folder organization
- **Mails**: Email viewer with translation and summarization features

## Installation Steps

### 1. Download the Project

Create a new folder for your project and save all the provided files in the following structure:

```
orange-dashboard/
├── index.html
├── calendar.html
├── todo.html
├── archive.html
├── mails.html
├── css/
│   └── style.css
├── js/
│   ├── chatbot.js
│   ├── calendar.js
│   ├── todo.js
│   ├── archive.js
│   └── mails.js
└── README.md
```

### 2. No Installation Required

This project uses CDN links for Orange Boosted Bootstrap, so you don't need to install any dependencies. Simply open the HTML files in a web browser.

### 3. Running the Project

#### Option 1: Direct File Opening

- Navigate to your project folder
- Double-click on `index.html` to open it in your default browser

#### Option 2: Using a Local Server (Recommended)

If you have Python installed:

```bash
# Navigate to project folder
cd orange-dashboard

# Python 3
python -m http.server 8000

# Then open: http://localhost:8000
```

If you have Node.js installed:

```bash
# Install http-server globally
npm install -g http-server

# Navigate to project folder
cd orange-dashboard

# Run server
http-server

# Then open: http://localhost:8080
```

If you have VS Code:

- Install the "Live Server" extension
- Right-click on `index.html`
- Select "Open with Live Server"

## Usage Guide

###

## Integrating with the Flask Gmail Query Server

If you have the Flask server (the Gmail Query Test Server) running (example: http://localhost:5000), the chatbot in this frontend will attempt to call the `/api/query` endpoint when a local fallback response is not sufficient.

Quick steps to test:

- Start the Flask server (from the server project directory):

```powershell
# Activate your virtualenv if any, then:
python server.py
```

- Serve this frontend using a simple static server (recommended) so fetch requests go to the correct origin. From this project folder you can use:

```powershell
# Python 3
python -m http.server 8000
# then open http://localhost:8000 in your browser
```

Notes about CORS:

- If you serve the frontend from a different origin/port than the Flask server (for example frontend on http://localhost:8000 and Flask on http://localhost:5000), the browser will block cross-origin requests unless CORS is enabled on the Flask side.
- To enable CORS in Flask install `flask-cors` and add this to your Flask app setup:

```python
from flask_cors import CORS
app = Flask(__name__)
CORS(app)  # allow all origins for testing
```

Security reminder: Allowing all origins is fine for local testing, but lock this down to specific origins for production deployments.

Troubleshooting:

- If the chatbot always shows a backend error, open DevTools (F12) ➜ Network to inspect the request and response. Check for CORS errors in the console.
- Ensure the Flask server is running and accessible at the expected host/port and that `/api/query` responds to POST JSON payloads like { "query": "..." }.
