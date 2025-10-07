// To-Do List functionality
const API_BASE_URL = 'http://localhost:4000/api/todos';
let tasks = [];

const todoForm = document.getElementById('todoForm');
const todoContainer = document.getElementById('todoContainer');
const filterBtns = document.querySelectorAll('.filter-btn');

let currentFilter = 'all';

// Fetch all todos from API
async function fetchTodos() {
    try {
        // Show loading state
        todoContainer.innerHTML = '<div class="alert alert-info"><em>Loading tasks...</em></div>';
        
        const response = await fetch(`${API_BASE_URL}/lire-todos`);
        const data = await response.json();
        
        if (data.success && data.todos) {
            tasks = data.todos;
            updateTaskCount();
            renderTasks();
        } else {
            todoContainer.innerHTML = '<div class="alert alert-warning">No tasks found.</div>';
        }
    } catch (error) {
        console.error('Error fetching todos:', error);
        todoContainer.innerHTML = '<div class="alert alert-danger">Failed to load tasks. Please check if the API is running.</div>';
    }
}

// Update task counter
function updateTaskCount() {
    const taskCounter = document.getElementById('taskCount');
    if (taskCounter) {
        const pendingTasks = tasks.filter(t => t.status === 'to do' || t.status === 'in progress').length;
        taskCounter.textContent = pendingTasks;
    }
}

function formatDate(dateString) {
    if (!dateString) return 'No Date';
    
    // Handle various date formats
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
        return dateString; // Return original if can't parse
    }
    
    return date.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
}

// Convert deadline to date format for filtering
function getDateFromDeadline(deadline) {
    if (!deadline) return null;
    
    const today = new Date();
    const lowerDeadline = deadline.toLowerCase();
    
    // Handle relative dates
    if (lowerDeadline.includes('today')) {
        return today.toISOString().split('T')[0];
    } else if (lowerDeadline.includes('tomorrow')) {
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        return tomorrow.toISOString().split('T')[0];
    } else if (lowerDeadline.match(/\d{4}-\d{2}-\d{2}/)) {
        // Already in YYYY-MM-DD format
        return lowerDeadline.match(/\d{4}-\d{2}-\d{2}/)[0];
    }
    
    // Try to parse the date
    const parsed = new Date(deadline);
    if (!isNaN(parsed.getTime())) {
        return parsed.toISOString().split('T')[0];
    }
    
    return null;
}

function groupTasksByDate() {
    const grouped = {};
    
    tasks.forEach(task => {
        if (!grouped[task.date]) {
            grouped[task.date] = [];
        }
        grouped[task.date].push(task);
    });
    
    return grouped;
}

function filterTasks() {
    const today = new Date().toISOString().split('T')[0];
    const weekFromNow = new Date();
    weekFromNow.setDate(weekFromNow.getDate() + 7);
    const weekDate = weekFromNow.toISOString().split('T')[0];
    
    switch(currentFilter) {
        case 'today':
            return tasks.filter(task => {
                const taskDate = getDateFromDeadline(task.deadline);
                return taskDate === today;
            });
        case 'week':
            return tasks.filter(task => {
                const taskDate = getDateFromDeadline(task.deadline);
                return taskDate && taskDate >= today && taskDate <= weekDate;
            });
        default:
            return tasks;
    }
}

function renderTasks() {
    todoContainer.innerHTML = '';
    updateTaskCount();
    
    const filteredTasks = filterTasks();
    const groupedTasks = {};
    
    // Group by deadline/date or use "No Deadline" group
    filteredTasks.forEach(task => {
        const dateKey = getDateFromDeadline(task.deadline) || 'no-deadline';
        if (!groupedTasks[dateKey]) {
            groupedTasks[dateKey] = [];
        }
        groupedTasks[dateKey].push(task);
    });
    
    const sortedDates = Object.keys(groupedTasks).sort((a, b) => {
        if (a === 'no-deadline') return 1;
        if (b === 'no-deadline') return -1;
        return a.localeCompare(b);
    });
    
    if (sortedDates.length === 0) {
        todoContainer.innerHTML = '<div class="alert alert-info">No tasks found. Add a new task or change the filter.</div>';
        return;
    }
    
    sortedDates.forEach(dateKey => {
        const dayCard = document.createElement('div');
        dayCard.className = 'card mb-3';
        
        const header = document.createElement('div');
        header.className = 'card-header bg-primary text-white';
        const displayDate = dateKey === 'no-deadline' ? 'No Deadline' : formatDate(dateKey);
        header.innerHTML = `<h5>${displayDate}</h5>`;
        
        const body = document.createElement('div');
        body.className = 'card-body';
        
        groupedTasks[dateKey].forEach((task) => {
            const taskDiv = document.createElement('div');
            const isCompleted = task.status === 'done' || task.status === 'completed';
            const priorityMap = {
                'haute': 'high',
                'high': 'high',
                'moyenne': 'medium',
                'medium': 'medium',
                'basse': 'low',
                'low': 'low'
            };
            const priority = priorityMap[task.priorite] || 'medium';
            const priorityLabel = task.priorite || 'medium';
            
            taskDiv.className = `card mb-2 task-card priority-${priority} ${isCompleted ? 'completed' : ''}`;
            taskDiv.innerHTML = `
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start">
                        <div class="form-check flex-grow-1">
                            <input class="form-check-input" type="checkbox" ${isCompleted ? 'checked' : ''} 
                                   onchange="toggleTask(${task.id})">
                            <label class="form-check-label">
                                <strong>${task.titre}</strong>
                                <span class="badge bg-${priority === 'high' ? 'danger' : priority === 'medium' ? 'warning' : 'success'} ms-2">
                                    ${priorityLabel}
                                </span>
                                ${task.deadline ? `<span class="badge bg-info ms-1">📅 ${task.deadline}</span>` : ''}
                                ${task.assignee ? `<span class="badge bg-secondary ms-1">👤 ${task.assignee}</span>` : ''}
                                ${task.date_creation ? `<span class="badge bg-light text-dark ms-1">📅 ${task.date_creation}</span>` : ''}
                                <br>
                                <small class="text-muted">${task.description || 'No description'}</small>
                            </label>
                        </div>
                        <button class="btn btn-sm btn-danger" onclick="deleteTask(${task.id})">Delete</button>
                    </div>
                </div>
            `;
            body.appendChild(taskDiv);
        });
        
        dayCard.appendChild(header);
        dayCard.appendChild(body);
        todoContainer.appendChild(dayCard);
    });
}

async function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    
    try {
        const newStatus = (task.status === 'done' || task.status === 'completed') ? 'to do' : 'done';
        
        const response = await fetch(`${API_BASE_URL}/mettre-a-jour-todo/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                status: newStatus
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Update local task
            task.status = newStatus;
            updateTaskCount();
            renderTasks();
        } else {
            alert('Failed to update task: ' + (data.error || 'Unknown error'));
            // Refresh from server in case of error
            await fetchTodos();
        }
    } catch (error) {
        console.error('Error updating task:', error);
        alert('Failed to update task. Please try again.');
        // Refresh from server in case of error
        await fetchTodos();
    }
}

async function deleteTask(id) {
    if (!confirm('Are you sure you want to delete this task?')) return;
    
    try {
        const response = await fetch(`${API_BASE_URL}/supprimer-todo/${id}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (data.success) {
            tasks = tasks.filter(t => t.id !== id);
            renderTasks();
        } else {
            alert('Failed to delete task: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Error deleting task:', error);
        alert('Failed to delete task. Please try again.');
    }
}

todoForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const title = document.getElementById('taskTitle').value;
    const date = document.getElementById('taskDate').value;
    const priorityValue = document.getElementById('taskPriority').value;
    const description = document.getElementById('taskDescription').value;
    
    // Map priority to French format expected by API
    const priorityMap = {
        'high': 'haute',
        'medium': 'moyenne',
        'low': 'basse'
    };
    
    const newTodo = {
        titre: title,
        description: description || title,
        priorite: priorityMap[priorityValue] || 'moyenne',
        deadline: date || null,
        assignee: null,
        status: 'to do'
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}/sauvegarder-todos`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                todos: [newTodo],
                eviter_doublons: false
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert(`✅ Task added successfully!`);
            todoForm.reset();
            // Refresh the todo list
            await fetchTodos();
        } else {
            alert('Failed to add task: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Error adding task:', error);
        alert('Failed to add task. Please try again.');
    }
});

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        renderTasks();
    });
});

// Add refresh button listener
const refreshBtn = document.getElementById('refreshBtn');
if (refreshBtn) {
    refreshBtn.addEventListener('click', fetchTodos);
}

// Initialize - fetch todos from API
fetchTodos();