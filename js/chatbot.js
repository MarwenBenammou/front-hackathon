// Chatbot functionality
const chatMessages = document.getElementById('chatMessages');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');

// API base URL for backend calls. Change if your Flask server runs elsewhere.
const API_BASE = (window.API_BASE_URL && window.API_BASE_URL.length) ? window.API_BASE_URL : 'http://localhost:5000';

// Predefined responses
const botResponses = {
    'hello': 'Hello! How can I assist you today?',
    'hi': 'Hi there! What can I do for you?',
    'how are you': 'I\'m doing great, thank you for asking! How can I help you?',
    'what can you do': 'I can help you with general questions, provide information, and have conversations with you!',
    'bye': 'Goodbye! Have a great day!',
    'help': 'I\'m here to help! You can ask me questions or just chat with me.',
    'default': 'That\'s interesting! Could you tell me more, or ask me something else?'
};

function addMessage(message, isUser) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${isUser ? 'user' : 'bot'}`;
    messageDiv.innerHTML = `<strong>${isUser ? 'You' : 'Bot'}:</strong> ${message}`;
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function getBotResponse(userMessage) {
    const lowerMessage = userMessage.toLowerCase().trim();
    
    // Check for keywords in predefined responses
    for (let key in botResponses) {
        if (lowerMessage.includes(key)) {
            return botResponses[key];
        }
    }
    
    // Generate contextual responses
    if (lowerMessage.includes('time')) {
        return `The current time is ${new Date().toLocaleTimeString()}.`;
    }
    
    if (lowerMessage.includes('date')) {
        return `Today's date is ${new Date().toLocaleDateString()}.`;
    }
    
    if (lowerMessage.includes('name')) {
        return 'I\'m your Orange AI Assistant!';
    }
    
    return botResponses['default'];
}

// Call backend query API (/api/query) and return the result string or throw an error
async function queryBackend(message) {
    const payload = { query: message };

    const res = await fetch(`${API_BASE}/api/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!res.ok) {
        // Try to parse error body
        let errText = `Server responded with status ${res.status}`;
        try {
            const errJson = await res.json();
            if (errJson.error) errText = errJson.error;
        } catch (e) {
            // ignore parse errors
        }
        throw new Error(errText);
    }

    const data = await res.json();
    if (!data.success) {
        throw new Error(data.error || 'Unknown error from server');
    }

    // Ensure result is a string
    return (typeof data.result === 'string') ? data.result : JSON.stringify(data.result, null, 2);
}

function sendMessage() {
    const message = userInput.value.trim();
    
    if (message === '') return;
    
    // Add user message
    addMessage(message, true);
    userInput.value = '';
    
    // Simulate bot thinking and try backend when default response is used
    const thinkingId = setTimeout(() => {
        addMessage('Typing...', false);
    }, 250);

    (async () => {
        clearTimeout(thinkingId);

        // First check local response; if it's the default (fallback), try backend
        const localResponse = getBotResponse(message);

        if (localResponse !== botResponses['default']) {
            // Quick local reply
            addMessage(localResponse, false);
            return;
        }

        // If local response is default, query backend for a better answer
        try {
            addMessage('Searching emails...', false);
            const backendResult = await queryBackend(message);
            addMessage(backendResult, false);
        } catch (err) {
            // If backend fails, show local default response and a small error note
            addMessage(botResponses['default'], false);
            addMessage(`[Backend error] ${err.message}`, false);
        }
    })();
}

sendBtn.addEventListener('click', sendMessage);

userInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendMessage();
    }
});