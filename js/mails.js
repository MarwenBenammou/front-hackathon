// Mails functionality
let emails = [];
let currentEmailId = null;
const API_BASE_URL = 'http://localhost:4000/api/gmail';
let availableSourceLanguages = [];
let availableTargetLanguages = [];

// Helper function to extract and format email body with images
function formatEmailBody(body) {
    if (!body) return { html: '<p>No content available</p>', hasHtml: false };
    
    // Check if body contains HTML
    const hasHtml = body.includes('<!DOCTYPE html') || body.includes('<html');
    
    if (hasHtml) {
        // Extract the HTML portion
        const htmlStart = body.indexOf('<!DOCTYPE html');
        if (htmlStart !== -1) {
            let htmlContent = body.substring(htmlStart);
            
            // Clean up the HTML: remove script tags and dangerous content
            htmlContent = htmlContent.replace(/<script[^>]*>.*?<\/script>/gis, '');
            htmlContent = htmlContent.replace(/on\w+="[^"]*"/gi, ''); // Remove inline event handlers
            
            // Make images responsive
            htmlContent = htmlContent.replace(/<img/gi, '<img style="max-width: 100%; height: auto;"');
            
            return { html: htmlContent, hasHtml: true };
        }
    }
    
    // If no HTML, clean the plain text version
    let cleaned = body;
    
    // Remove [image: ...] tags from plain text
    cleaned = cleaned.replace(/\[image:[^\]]*\]/gi, '');
    
    // Remove HTML tags if any
    cleaned = cleaned.replace(/<[^>]*>/g, '');
    
    // Replace multiple newlines with double newline
    cleaned = cleaned.replace(/\r\n/g, '\n');
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
    
    // Trim whitespace
    cleaned = cleaned.trim();
    
    // Convert to HTML with line breaks
    cleaned = cleaned.replace(/\n/g, '<br>');
    
    return { html: `<div style="white-space: pre-wrap;">${cleaned}</div>`, hasHtml: false };
}

// Fetch available languages from the API
async function fetchAvailableLanguages() {
    try {
        // Fetch source languages
        const sourceResponse = await fetch(`${API_BASE_URL.replace('/gmail', '')}/translator/langues-source`);
        const sourceData = await sourceResponse.json();
        
        if (sourceData.success && sourceData.langues) {
            availableSourceLanguages = sourceData.langues;
            populateSourceLanguages();
        }
        
        // Fetch target languages
        const targetResponse = await fetch(`${API_BASE_URL.replace('/gmail', '')}/translator/langues-cible`);
        const targetData = await targetResponse.json();
        
        if (targetData.success && targetData.langues) {
            availableTargetLanguages = targetData.langues;
            populateTargetLanguages();
        }
    } catch (error) {
        console.error('Error fetching available languages:', error);
    }
}

// Populate source language dropdown
function populateSourceLanguages() {
    const sourceSelect = document.getElementById('sourceLanguage');
    sourceSelect.innerHTML = '';
    
    availableSourceLanguages.forEach(lang => {
        const option = document.createElement('option');
        option.value = lang.nom;
        option.textContent = `${lang.flag} ${lang.nom}`;
        // Set Auto-détection as default
        if (lang.code === 'auto') {
            option.selected = true;
        }
        sourceSelect.appendChild(option);
    });
}

// Populate target language dropdown
function populateTargetLanguages() {
    const targetSelect = document.getElementById('targetLanguage');
    targetSelect.innerHTML = '';
    
    availableTargetLanguages.forEach(lang => {
        const option = document.createElement('option');
        option.value = lang.nom;
        option.textContent = `${lang.flag} ${lang.nom}`;
        // Set Français as default
        if (lang.code === 'fr') {
            option.selected = true;
        }
        targetSelect.appendChild(option);
    });
}

// Helper function to extract email addresses from a string
function extractEmailAddresses(emailString) {
    if (!emailString) return [];
    
    // Split by comma for multiple recipients
    const parts = emailString.split(',').map(s => s.trim());
    const emails = [];
    
    parts.forEach(part => {
        // Extract email from formats like "Name <email@example.com>" or just "email@example.com"
        const match = part.match(/<([^>]+)>/);
        if (match) {
            emails.push(match[1]);
        } else if (part.includes('@')) {
            emails.push(part);
        }
    });
    
    return emails;
}

// Fetch emails from the API
async function fetchEmails() {
    const loadingSpinner = document.getElementById('emailLoadingSpinner');
    const emailList = document.getElementById('emailList');
    
    try {
        // Show loading spinner
        loadingSpinner.style.display = 'block';
        emailList.style.display = 'none';
        
        const response = await fetch(`${API_BASE_URL}/messages`);
        const data = await response.json();
        
        if (data.success && data.messages) {
            // Transform API data to match our local structure
            emails = data.messages.map(msg => {
                // Extract receivers from to, cc, and bcc fields
                const toReceivers = extractEmailAddresses(msg.to || '');
                const ccReceivers = extractEmailAddresses(msg.cc || '');
                const bccReceivers = extractEmailAddresses(msg.bcc || '');
                
                // Combine all receivers
                const allReceivers = [...toReceivers, ...ccReceivers, ...bccReceivers];
                
                return {
                    id: msg.id,
                    from: msg.from || 'Unknown Sender',
                    to: msg.to || '',
                    cc: msg.cc || '',
                    bcc: msg.bcc || '',
                    receivers: allReceivers, // Array of email addresses
                    subject: msg.subject || '(No Subject)',
                    body: msg.body || '',
                    date: msg.date,
                    unread: true // Mark all fetched emails as unread initially
                };
            });
            
            renderEmailList();
        }
    } catch (error) {
        console.error('Error fetching emails:', error);
        // If API fails, show empty state
        document.getElementById('emptyState').style.display = 'block';
        document.getElementById('emailDetailCard').style.display = 'none';
    } finally {
        // Hide loading spinner
        loadingSpinner.style.display = 'none';
        emailList.style.display = 'block';
    }
}

function renderEmailList() {
    const emailList = document.getElementById('emailList');
    const emailCount = document.getElementById('emailCount');
    
    emailList.innerHTML = '';
    const unreadCount = emails.filter(e => e.unread).length;
    emailCount.textContent = unreadCount;
    
    // Sort by date (newest first)
    const sortedEmails = [...emails].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    sortedEmails.forEach(email => {
        const div = document.createElement('div');
        div.className = `email-item ${email.unread ? 'unread' : ''} ${currentEmailId === email.id ? 'active' : ''}`;
        div.onclick = () => selectEmail(email.id);
        
        const preview = email.body.substring(0, 50) + '...';
        
        div.innerHTML = `
            <div class="email-subject">${email.subject}</div>
            <div class="email-preview">${email.from}</div>
            <div class="email-preview">${preview}</div>
            <small class="text-muted">${new Date(email.date).toLocaleString()}</small>
        `;
        
        emailList.appendChild(div);
    });
}

async function selectEmail(emailId) {
    currentEmailId = emailId;
    const email = emails.find(e => e.id === emailId);
    
    if (email) {
        // Mark as read
        email.unread = false;
        
        // Hide empty state and show detail card
        document.getElementById('emptyState').style.display = 'none';
        document.getElementById('emailDetailCard').style.display = 'block';
        
        // Show loading in email body
        const emailBodyElement = document.getElementById('emailBody');
        emailBodyElement.innerHTML = '<div class="text-center p-3"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div></div>';
        
        // Populate email details
        document.getElementById('emailSubject').textContent = email.subject;
        document.getElementById('emailFrom').textContent = email.from;
        document.getElementById('emailDate').textContent = new Date(email.date).toLocaleString();
        
        // Show/hide and populate To, CC, BCC fields
        const toContainer = document.getElementById('emailToContainer');
        const ccContainer = document.getElementById('emailCcContainer');
        const bccContainer = document.getElementById('emailBccContainer');
        
        if (email.to && email.to.trim()) {
            document.getElementById('emailTo').textContent = email.to;
            toContainer.style.display = 'block';
        } else {
            toContainer.style.display = 'none';
        }
        
        if (email.cc && email.cc.trim()) {
            document.getElementById('emailCc').textContent = email.cc;
            ccContainer.style.display = 'block';
        } else {
            ccContainer.style.display = 'none';
        }
        
        if (email.bcc && email.bcc.trim()) {
            document.getElementById('emailBcc').textContent = email.bcc;
            bccContainer.style.display = 'block';
        } else {
            bccContainer.style.display = 'none';
        }
        
        // Small delay to show loading animation
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Display email body with images
        const formattedBody = formatEmailBody(email.body);
        
        // Use innerHTML to render HTML content with images
        emailBodyElement.innerHTML = formattedBody.html;
        
        // Add some styling for better display
        emailBodyElement.style.maxWidth = '100%';
        emailBodyElement.style.overflow = 'auto';
        
        // Hide translation and summary sections
        document.getElementById('translationSection').style.display = 'none';
        document.getElementById('summarySection').style.display = 'none';
        
        renderEmailList();
    }
}

function showTranslationSection() {
    const translationSection = document.getElementById('translationSection');
    const translatedText = document.getElementById('translatedText');
    
    // Clear previous translation
    translatedText.innerHTML = '';
    
    // Show the translation section with language selectors
    translationSection.style.display = 'block';
}

async function performTranslation() {
    const emailBody = document.getElementById('emailBody');
    // Get text content (strips HTML)
    const textContent = emailBody.innerText || emailBody.textContent;
    const translatedText = document.getElementById('translatedText');
    
    // Get current email details
    const email = emails.find(e => e.id === currentEmailId);
    if (!email) return;
    
    // Get selected languages from dropdowns
    const sourceLanguage = document.getElementById('sourceLanguage').value;
    const targetLanguage = document.getElementById('targetLanguage').value;
    
    try {
        // Show loading state
        translatedText.innerHTML = '<em>Translating...</em>';
        
        // Call the translation API
        const response = await fetch(`${API_BASE_URL.replace('/gmail', '')}/translator/traduire`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                subject: email.subject,
                body: textContent,
                langue_source: sourceLanguage,
                langue_cible: targetLanguage
            })
        });
        
        const data = await response.json();
        
        // Display the translation
        if (data.success) {
            let translationHTML = `
                <div style="margin-bottom: 15px;">
                    <strong>📧 Translated Subject:</strong><br>
                    ${data.subject_traduit}
                </div>
                <div style="margin-bottom: 10px;">
                    <strong>📄 Translated Body:</strong><br>
                    <div style="white-space: pre-wrap; margin-top: 5px;">${data.body_traduit}</div>
                </div>
            `;
            
            if (data.langue_source_detectee) {
                translationHTML += `
                    <div style="font-size: 0.9em; color: #666; margin-top: 10px;">
                        <strong>🌐 Detected Language:</strong> ${data.langue_source_detectee}<br>
                        <strong>➡️ Target Language:</strong> ${data.langue_cible}
                    </div>
                `;
            }
            
            translatedText.innerHTML = translationHTML;
        } else {
            translatedText.textContent = `Translation failed: ${data.error || 'Unknown error'}`;
        }
        
    } catch (error) {
        console.error('Error translating email:', error);
        translatedText.textContent = 'Failed to translate email. Please try again.';
    }
}

async function summarizeEmail() {
    const emailBody = document.getElementById('emailBody');
    // Get text content (strips HTML)
    const textContent = emailBody.innerText || emailBody.textContent;
    const summarySection = document.getElementById('summarySection');
    const summaryText = document.getElementById('summaryText');
    
    // Get current email details
    const email = emails.find(e => e.id === currentEmailId);
    if (!email) return;
    
    try {
        // Show loading state
        summaryText.innerHTML = '<em>Generating summary...</em>';
        summarySection.style.display = 'block';
        
        // Call the summarizer API
        const response = await fetch(`${API_BASE_URL.replace('/gmail', '')}/summarizer/resumer`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                subject: email.subject,
                body: textContent
            })
        });
        
        const data = await response.json();
        
        // Display the summary with all details
        if (data.success && data.resume) {
            let summaryHTML = `
                <div style="margin-bottom: 15px;">
                    <strong>📝 Summary:</strong><br>
                    ${data.resume}
                </div>
            `;
            
            if (data.points_cles && data.points_cles.length > 0) {
                summaryHTML += `
                    <div style="margin-bottom: 10px;">
                        <strong>🔑 Key Points:</strong>
                        <ul style="margin: 5px 0; padding-left: 20px;">
                            ${data.points_cles.map(point => `<li>${point}</li>`).join('')}
                        </ul>
                    </div>
                `;
            }
            
            if (data.langue_detectee) {
                summaryHTML += `
                    <div style="font-size: 0.9em; color: #666;">
                        <strong>🌐 Language:</strong> ${data.langue_detectee}
                    </div>
                `;
            }
            
            summaryText.innerHTML = summaryHTML;
        } else {
            summaryText.textContent = 'Could not generate summary. Please try again.';
        }
        
    } catch (error) {
        console.error('Error summarizing email:', error);
        summaryText.textContent = 'Failed to generate summary. Please try again.';
    }
    
    summarySection.style.display = 'block';
}

// Store extracted todos temporarily before saving
let extractedTodos = [];
let todoModalInstance = null;

async function extractTodos() {
    const emailBody = document.getElementById('emailBody');
    // Get text content (strips HTML)
    const textContent = emailBody.innerText || emailBody.textContent;
    
    // Get current email details
    const email = emails.find(e => e.id === currentEmailId);
    if (!email) return;
    
    // Open modal and show loading
    const todoModal = document.getElementById('todoModal');
    const todoModalContent = document.getElementById('todoModalContent');
    const saveSelectedBtn = document.getElementById('saveSelectedTodosBtn');
    
    todoModalContent.innerHTML = '<p class="text-center"><em>Extracting tasks...</em></p>';
    saveSelectedBtn.disabled = true;
    
    // Show modal using Bootstrap 5 API
    if (!todoModalInstance) {
        // Check if bootstrap is loaded
        if (typeof window.bootstrap !== 'undefined') {
            todoModalInstance = new window.bootstrap.Modal(todoModal);
        } else {
            // Fallback: use data-bs attributes
            todoModal.classList.add('show');
            todoModal.style.display = 'block';
            document.body.classList.add('modal-open');
            
            // Create backdrop
            const backdrop = document.createElement('div');
            backdrop.className = 'modal-backdrop fade show';
            backdrop.id = 'todoModalBackdrop';
            document.body.appendChild(backdrop);
        }
    }
    
    if (todoModalInstance) {
        todoModalInstance.show();
    }
    
    try {
        // Call the TODO extractor API with categorization
        const response = await fetch(`${API_BASE_URL.replace('/gmail', '')}/todos/categoriser`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                subject: email.subject,
                body: textContent
            })
        });
        
        const data = await response.json();
        
        // Display the extracted TODOs with checkboxes
        if (data.success && data.nombre_todos > 0) {
            // Store todos for saving later
            extractedTodos = [];
            let todoIndex = 0;
            
            let todoHTML = `
                <div class="alert alert-info">
                    <strong>📊 Total Tasks Found:</strong> ${data.nombre_todos}
                </div>
            `;
            
            // Display urgent todos with checkboxes
            if (data.todos_urgents && data.todos_urgents.length > 0) {
                todoHTML += `
                    <div class="mb-4">
                        <h6 style="color: #d9534f;">🔴 Urgent Tasks</h6>
                `;
                data.todos_urgents.forEach(todo => {
                    const id = `todo-${todoIndex++}`;
                    extractedTodos.push({
                        id: id,
                        titre: todo.titre,
                        description: todo.description || todo.titre,
                        priorite: 'haute',
                        deadline: todo.deadline || null,
                        assignee: todo.assignee || null,
                        status: 'to do',
                        selected: true
                    });
                    todoHTML += `
                        <div class="form-check mb-2">
                            <input class="form-check-input todo-checkbox" type="checkbox" value="${id}" id="${id}" checked>
                            <label class="form-check-label" for="${id}">
                                <strong>${todo.titre}</strong>
                                ${todo.deadline ? `<span class="badge bg-danger ms-2">${todo.deadline}</span>` : ''}
                                ${todo.description && todo.description !== todo.titre ? `<br><small class="text-muted">${todo.description}</small>` : ''}
                            </label>
                        </div>
                    `;
                });
                todoHTML += `</div>`;
            }
            
            // Display important todos with checkboxes
            if (data.todos_importants && data.todos_importants.length > 0) {
                todoHTML += `
                    <div class="mb-4">
                        <h6 style="color: #f0ad4e;">🟡 Important Tasks</h6>
                `;
                data.todos_importants.forEach(todo => {
                    const id = `todo-${todoIndex++}`;
                    extractedTodos.push({
                        id: id,
                        titre: todo.titre,
                        description: todo.description || todo.titre,
                        priorite: 'moyenne',
                        deadline: todo.deadline || null,
                        assignee: todo.assignee || null,
                        status: 'to do',
                        selected: true
                    });
                    todoHTML += `
                        <div class="form-check mb-2">
                            <input class="form-check-input todo-checkbox" type="checkbox" value="${id}" id="${id}" checked>
                            <label class="form-check-label" for="${id}">
                                <strong>${todo.titre}</strong>
                                ${todo.deadline ? `<span class="badge bg-warning ms-2">${todo.deadline}</span>` : ''}
                                ${todo.description && todo.description !== todo.titre ? `<br><small class="text-muted">${todo.description}</small>` : ''}
                            </label>
                        </div>
                    `;
                });
                todoHTML += `</div>`;
            }
            
            // Display normal todos with checkboxes
            if (data.todos_normaux && data.todos_normaux.length > 0) {
                todoHTML += `
                    <div class="mb-4">
                        <h6 style="color: #5bc0de;">🔵 Normal Tasks</h6>
                `;
                data.todos_normaux.forEach(todo => {
                    const id = `todo-${todoIndex++}`;
                    extractedTodos.push({
                        id: id,
                        titre: todo.titre,
                        description: todo.description || todo.titre,
                        priorite: 'basse',
                        deadline: todo.deadline || null,
                        assignee: todo.assignee || null,
                        status: 'to do',
                        selected: true
                    });
                    todoHTML += `
                        <div class="form-check mb-2">
                            <input class="form-check-input todo-checkbox" type="checkbox" value="${id}" id="${id}" checked>
                            <label class="form-check-label" for="${id}">
                                <strong>${todo.titre}</strong>
                                ${todo.deadline ? `<span class="badge bg-info ms-2">${todo.deadline}</span>` : ''}
                                ${todo.description && todo.description !== todo.titre ? `<br><small class="text-muted">${todo.description}</small>` : ''}
                            </label>
                        </div>
                    `;
                });
                todoHTML += `</div>`;
            }
            
            // Display statistics
            if (data.statistiques) {
                todoHTML += `
                    <div class="alert alert-secondary mt-3">
                        <strong>📊 Statistics:</strong><br>
                        <small>
                            Urgent: ${data.statistiques.urgents || 0} | 
                            Important: ${data.statistiques.importants || 0} | 
                            Normal: ${data.statistiques.normaux || 0}<br>
                            With Deadline: ${data.statistiques.avec_deadline || 0} | 
                            Without Deadline: ${data.statistiques.sans_deadline || 0}
                        </small>
                    </div>
                `;
            }
            
            if (data.langue_detectee) {
                todoHTML += `
                    <div class="text-muted mt-2">
                        <small><strong>🌐 Detected Language:</strong> ${data.langue_detectee}</small>
                    </div>
                `;
            }
            
            todoModalContent.innerHTML = todoHTML;
            saveSelectedBtn.disabled = false;
            
            // Add event listeners to checkboxes
            document.querySelectorAll('.todo-checkbox').forEach(checkbox => {
                checkbox.addEventListener('change', updateSelectedCount);
            });
            
            updateSelectedCount();
        } else {
            todoModalContent.innerHTML = '<div class="alert alert-warning">No tasks found in this email.</div>';
            extractedTodos = [];
            saveSelectedBtn.disabled = true;
        }
        
    } catch (error) {
        console.error('Error extracting todos:', error);
        todoModalContent.innerHTML = '<div class="alert alert-danger">Failed to extract tasks. Please try again.</div>';
        extractedTodos = [];
        saveSelectedBtn.disabled = true;
    }
}

function updateSelectedCount() {
    const checkboxes = document.querySelectorAll('.todo-checkbox');
    const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
    const saveBtn = document.getElementById('saveSelectedTodosBtn');
    
    saveBtn.textContent = `Save Selected (${checkedCount})`;
    saveBtn.disabled = checkedCount === 0;
}

function selectAllTodos() {
    const checkboxes = document.querySelectorAll('.todo-checkbox');
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);
    
    checkboxes.forEach(checkbox => {
        checkbox.checked = !allChecked;
    });
    
    const selectAllBtn = document.getElementById('selectAllTodosBtn');
    selectAllBtn.textContent = allChecked ? 'Select All' : 'Deselect All';
    
    updateSelectedCount();
}

async function saveSelectedTodos() {
    // Get selected todos
    const checkboxes = document.querySelectorAll('.todo-checkbox:checked');
    const selectedIds = Array.from(checkboxes).map(cb => cb.value);
    
    if (selectedIds.length === 0) {
        alert('Please select at least one task to save!');
        return;
    }
    
    // Filter extracted todos to only include selected ones
    const todosToSave = extractedTodos
        .filter(todo => selectedIds.includes(todo.id))
        .map(({ id, selected, ...todo }) => todo); // Remove id and selected fields
    
    const saveBtn = document.getElementById('saveSelectedTodosBtn');
    const originalText = saveBtn.textContent;
    
    try {
        // Show loading state
        saveBtn.textContent = 'Saving...';
        saveBtn.disabled = true;
        
        // Call the save API
        const response = await fetch(`${API_BASE_URL.replace('/gmail', '')}/todos/sauvegarder-todos`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                todos: todosToSave,
                eviter_doublons: true
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert(`✅ Successfully saved ${data.nombre_ajoutes} task(s) to your TO DO list!\n${data.nombre_doublons > 0 ? `Skipped ${data.nombre_doublons} duplicate(s).` : ''}`);
            
            // Close modal
            if (todoModalInstance && typeof todoModalInstance.hide === 'function') {
                todoModalInstance.hide();
            } else {
                // Fallback: manually hide modal
                const todoModal = document.getElementById('todoModal');
                todoModal.classList.remove('show');
                todoModal.style.display = 'none';
                document.body.classList.remove('modal-open');
                
                // Remove backdrop
                const backdrop = document.getElementById('todoModalBackdrop');
                if (backdrop) {
                    backdrop.remove();
                }
            }
            
            // Reset the extracted todos
            extractedTodos = [];
        } else {
            alert('Failed to save tasks: ' + (data.error || 'Unknown error'));
        }
        
    } catch (error) {
        console.error('Error saving todos:', error);
        alert('Failed to save tasks. Please try again.');
    } finally {
        // Reset button state
        saveBtn.textContent = originalText;
        saveBtn.disabled = false;
    }
}

function deleteEmail() {
    if (currentEmailId && confirm('Are you sure you want to delete this email?')) {
        emails = emails.filter(e => e.id !== currentEmailId);
        
        // Hide detail card and show empty state
        document.getElementById('emailDetailCard').style.display = 'none';
        document.getElementById('emptyState').style.display = 'block';
        
        currentEmailId = null;
        renderEmailList();
    }
}

// Refresh emails from API
function refreshEmails() {
    fetchEmails();
}

// Response Modal Variables
let responseModalInstance = null;
let currentGeneratedResponse = null;

// Show Response Modal
function showResponseModal() {
    const email = emails.find(e => e.id === currentEmailId);
    if (!email) {
        alert('Please select an email first!');
        return;
    }

    const responseModal = document.getElementById('responseModal');
    const generatedResponseSection = document.getElementById('generatedResponseSection');
    const responseLoadingState = document.getElementById('responseLoadingState');
    const copyResponseBtn = document.getElementById('copyResponseBtn');
    const sendResponseBtn = document.getElementById('sendResponseBtn');
    const generateVariationsBtn = document.getElementById('generateVariationsBtn');
    
    // Reset modal state
    generatedResponseSection.style.display = 'none';
    responseLoadingState.style.display = 'none';
    copyResponseBtn.style.display = 'none';
    sendResponseBtn.style.display = 'none';
    generateVariationsBtn.style.display = 'none';
    document.getElementById('responseContext').value = '';
    document.getElementById('responseTone').value = 'professionnel';
    currentGeneratedResponse = null;
    
    // Show modal
    if (!responseModalInstance) {
        if (typeof window.bootstrap !== 'undefined') {
            responseModalInstance = new window.bootstrap.Modal(responseModal);
        } else {
            responseModal.classList.add('show');
            responseModal.style.display = 'block';
            document.body.classList.add('modal-open');
            
            const backdrop = document.createElement('div');
            backdrop.className = 'modal-backdrop fade show';
            backdrop.id = 'responseModalBackdrop';
            document.body.appendChild(backdrop);
        }
    }
    
    if (responseModalInstance) {
        responseModalInstance.show();
    }
}

// Generate Email Response
async function generateEmailResponse() {
    const email = emails.find(e => e.id === currentEmailId);
    if (!email) return;
    
    const emailBody = document.getElementById('emailBody');
    const textContent = emailBody.innerText || emailBody.textContent;
    
    const tone = document.getElementById('responseTone').value;
    const context = document.getElementById('responseContext').value.trim();
    
    const generatedResponseSection = document.getElementById('generatedResponseSection');
    const responseLoadingState = document.getElementById('responseLoadingState');
    const generateBtn = document.getElementById('generateResponseBtn');
    const generateSpinner = document.getElementById('generateSpinner');
    const copyResponseBtn = document.getElementById('copyResponseBtn');
    const sendResponseBtn = document.getElementById('sendResponseBtn');
    const generateVariationsBtn = document.getElementById('generateVariationsBtn');
    
    try {
        // Show loading state
        generateBtn.disabled = true;
        generateSpinner.style.display = 'inline-block';
        responseLoadingState.style.display = 'block';
        generatedResponseSection.style.display = 'none';
        
        let response;
        let data;
        
        // Check if there's a specific client request/instruction
        if (context) {
            // Use the repondre_demande_client endpoint
            response = await fetch(`${API_BASE_URL.replace('/gmail', '')}/responder/demande`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    subject: email.subject,
                    body: textContent,
                    demande_client: context,
                    ton: tone
                })
            });
        } else {
            // Use the standard generer_reponse endpoint
            response = await fetch(`${API_BASE_URL.replace('/gmail', '')}/responder/generer`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    subject: email.subject,
                    body: textContent,
                    ton: tone
                })
            });
        }
        
        data = await response.json();
        
        // Log the response for debugging
        console.log('API Response:', data);
        console.log('Full API Response Structure:', JSON.stringify(data, null, 2));
        
        // Display the generated response
        if (data.success || data.reponse_subject || data.reponse_email) {
            responseLoadingState.style.display = 'none';
            generatedResponseSection.style.display = 'block';
            
            // Store the response for later use
            currentGeneratedResponse = data;
            
            // Fill in the response fields
            let reponseSubject, reponseBody, langueDetectee;
            
            if (context) {
                // Response from repondre_demande_client
                reponseSubject = data.reponse_email?.subject || data.reponse?.subject || `RE: ${email.subject}`;
                reponseBody = data.reponse_email?.body || data.reponse?.body || '';
                langueDetectee = data.langue_detectee || 'Unknown';
            } else {
                // Response from generer_reponse - check multiple possible structures
                reponseSubject = data.reponse_subject || data.reponse?.subject || `RE: ${email.subject}`;
                reponseBody = data.reponse_body || data.reponse?.body || '';
                langueDetectee = data.langue_detectee || 'Unknown';
            }
            
            // Debug logging
            console.log('Raw reponseBody:', reponseBody);
            console.log('reponseBody type:', typeof reponseBody);
            console.log('reponseBody length:', reponseBody?.length);
            
            // Handle different newline formats and ensure proper conversion
            let formattedBody = reponseBody || '';
            
            // Replace escaped newlines (\\n) with actual newlines
            formattedBody = formattedBody.replace(/\\\\n/g, '\n');
            formattedBody = formattedBody.replace(/\\n/g, '\n');
            
            // Also handle \r\n and other formats
            formattedBody = formattedBody.replace(/\\r\\n/g, '\n');
            formattedBody = formattedBody.replace(/\r\n/g, '\n');
            
            console.log('Formatted body:', formattedBody);
            
            document.getElementById('generatedSubject').value = reponseSubject;
            document.getElementById('generatedBody').value = formattedBody;
            
            // Show metadata
            let metadataHTML = `
                <strong>🌐 Detected Language:</strong> ${langueDetectee}<br>
                <strong>🎭 Tone:</strong> ${tone.charAt(0).toUpperCase() + tone.slice(1)}
            `;
            
            if (context) {
                metadataHTML += `<br><strong>📝 Client Request:</strong> ${context}`;
            }
            
            document.getElementById('responseMetadata').innerHTML = metadataHTML;
            
            // Show action buttons
            copyResponseBtn.style.display = 'inline-block';
            sendResponseBtn.style.display = 'inline-block';
            generateVariationsBtn.style.display = 'inline-block';
            
            // Hide variations section
            document.getElementById('variationsSection').style.display = 'none';
        } else {
            throw new Error(data.error || 'Failed to generate response');
        }
        
    } catch (error) {
        console.error('Error generating response:', error);
        responseLoadingState.style.display = 'none';
        alert('Failed to generate email response. Please try again.\n\nError: ' + error.message);
    } finally {
        generateBtn.disabled = false;
        generateSpinner.style.display = 'none';
    }
}

// Generate Response Variations
async function generateResponseVariations() {
    const email = emails.find(e => e.id === currentEmailId);
    if (!email) return;
    
    const emailBody = document.getElementById('emailBody');
    const textContent = emailBody.innerText || emailBody.textContent;
    
    const tone = document.getElementById('responseTone').value;
    const context = document.getElementById('responseContext').value.trim();
    
    const generateVariationsBtn = document.getElementById('generateVariationsBtn');
    const variationsSection = document.getElementById('variationsSection');
    const variationsContent = document.getElementById('variationsContent');
    
    try {
        // Show loading state
        generateVariationsBtn.disabled = true;
        generateVariationsBtn.textContent = 'Generating...';
        variationsContent.innerHTML = '<div class="text-center p-3"><div class="spinner-border text-primary" role="status"></div></div>';
        variationsSection.style.display = 'block';
        
        // Call the generer_reponse_avec_suggestions endpoint
        const response = await fetch(`${API_BASE_URL.replace('/gmail', '')}/responder/demande`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                subject: email.subject,
                body: textContent,
                contexte: context || null,
                ton: tone
            })
        });
        
        const data = await response.json();
        
        if (data.success && data.variations && data.variations.length > 0) {
            let variationsHTML = '';
            
            data.variations.forEach((variation, index) => {
                variationsHTML += `
                    <div class="card mb-3">
                        <div class="card-header">
                            <strong>Variation ${index + 1} - ${variation.ton.charAt(0).toUpperCase() + variation.ton.slice(1)} Tone</strong>
                        </div>
                        <div class="card-body">
                            <div class="mb-2">
                                <strong>Subject:</strong> ${variation.reponse_subject}
                            </div>
                            <div class="mb-2">
                                <strong>Body:</strong>
                                <pre style="white-space: pre-wrap; font-family: inherit;">${variation.reponse_body.replace(/\\n/g, '\n')}</pre>
                            </div>
                            <button class="btn btn-sm btn-outline-primary use-variation-btn" data-index="${index}">
                                Use This Version
                            </button>
                        </div>
                    </div>
                `;
            });
            
            // Add tips if available
            if (data.conseils && data.conseils.length > 0) {
                variationsHTML += `
                    <div class="alert alert-info">
                        <strong>💡 Tips:</strong>
                        <ul class="mb-0">
                            ${data.conseils.map(conseil => `<li>${conseil}</li>`).join('')}
                        </ul>
                    </div>
                `;
            }
            
            variationsContent.innerHTML = variationsHTML;
            
            // Add event listeners to "Use This Version" buttons
            document.querySelectorAll('.use-variation-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const index = parseInt(e.target.dataset.index);
                    const variation = data.variations[index];
                    
                    document.getElementById('generatedSubject').value = variation.reponse_subject;
                    document.getElementById('generatedBody').value = variation.reponse_body.replace(/\\n/g, '\n');
                    document.getElementById('responseTone').value = variation.ton;
                    
                    // Update metadata
                    const metadataHTML = `
                        <strong>🌐 Detected Language:</strong> ${data.langue_detectee}<br>
                        <strong>🎭 Tone:</strong> ${variation.ton.charAt(0).toUpperCase() + variation.ton.slice(1)}
                    `;
                    document.getElementById('responseMetadata').innerHTML = metadataHTML;
                    
                    // Scroll to top
                    document.querySelector('#responseModal .modal-body').scrollTop = 0;
                });
            });
        } else {
            variationsContent.innerHTML = '<div class="alert alert-warning">No variations available.</div>';
        }
        
    } catch (error) {
        console.error('Error generating variations:', error);
        variationsContent.innerHTML = '<div class="alert alert-danger">Failed to generate variations. Please try again.</div>';
    } finally {
        generateVariationsBtn.disabled = false;
        generateVariationsBtn.textContent = 'Generate Variations';
    }
}

// Copy Response to Clipboard
function copyResponseToClipboard() {
    const subject = document.getElementById('generatedSubject').value;
    const body = document.getElementById('generatedBody').value;
    
    const fullResponse = `Subject: ${subject}\n\n${body}`;
    
    navigator.clipboard.writeText(fullResponse).then(() => {
        const copyBtn = document.getElementById('copyResponseBtn');
        const originalText = copyBtn.textContent;
        
        copyBtn.textContent = '✅ Copied!';
        copyBtn.classList.remove('btn-success');
        copyBtn.classList.add('btn-success');
        
        setTimeout(() => {
            copyBtn.textContent = originalText;
            copyBtn.classList.remove('btn-success');
            copyBtn.classList.add('btn-success');
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy response:', err);
        alert('Failed to copy response to clipboard.');
    });
}

// Send Email Response via Gmail API
async function sendEmailResponse() {
    const email = emails.find(e => e.id === currentEmailId);
    if (!email) {
        alert('No email selected!');
        return;
    }
    
    const subject = document.getElementById('generatedSubject').value;
    const body = document.getElementById('generatedBody').value;
    const sendBtn = document.getElementById('sendResponseBtn');
    
    if (!subject || !body) {
        alert('Please generate a response first!');
        return;
    }
    
    // Confirm before sending
    const confirmSend = confirm(
        `Are you sure you want to send this email?\n\n` +
        `To: ${email.from}\n` +
        `Subject: ${subject}\n\n` +
        `Click OK to send or Cancel to review.`
    );
    
    if (!confirmSend) {
        return;
    }
    
    try {
        // Show loading state
        const originalText = sendBtn.innerHTML;
        sendBtn.disabled = true;
        sendBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Sending...';
        
        // Send the email via Gmail API
        const response = await fetch(`${API_BASE_URL}/messages/send`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                to: email.from,
                subject: subject,
                body: body,
                cc: "", // Optional: add CC recipients if needed
                bcc: "", // Optional: add BCC recipients if needed
                html: true // Set to true if body contains HTML, false for plain text
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Show success message with more details
            let successMsg = '✅ Email sent successfully!\n\n';
            successMsg += `To: ${email.from}\n`;
            successMsg += `Subject: ${subject}\n`;
            
            if (data.messageId) {
                successMsg += `\nMessage ID: ${data.messageId}`;
            }
            
            alert(successMsg);
            
            // Close the modal
            if (responseModalInstance && typeof responseModalInstance.hide === 'function') {
                responseModalInstance.hide();
            } else {
                const responseModal = document.getElementById('responseModal');
                responseModal.classList.remove('show');
                responseModal.style.display = 'none';
                document.body.classList.remove('modal-open');
                const backdrop = document.getElementById('responseModalBackdrop');
                if (backdrop) backdrop.remove();
            }
            
            // Mark the original email as replied (visual indicator)
            email.replied = true;
            renderEmailList();
            
        } else {
            throw new Error(data.error || data.message || 'Failed to send email');
        }
        
    } catch (error) {
        console.error('Error sending email:', error);
        alert('❌ Failed to send email. Please try again.\n\nError: ' + error.message);
    } finally {
        // Reset button state
        sendBtn.disabled = false;
        sendBtn.innerHTML = '📤 Send Response';
    }
}

// Meeting Modal Variables
let meetingModalInstance = null;
let currentMeetingInfo = null;

// Show Meeting Modal and Analyze Email
async function analyzeMeetingFromEmail() {
    const email = emails.find(e => e.id === currentEmailId);
    if (!email) {
        alert('Please select an email first!');
        return;
    }

    const emailBody = document.getElementById('emailBody');
    const textContent = emailBody.innerText || emailBody.textContent;
    
    const meetingModal = document.getElementById('meetingModal');
    const meetingLoadingState = document.getElementById('meetingLoadingState');
    const meetingDetectionSection = document.getElementById('meetingDetectionSection');
    const noMeetingSection = document.getElementById('noMeetingSection');
    const meetingErrorSection = document.getElementById('meetingErrorSection');
    const createCalendarEventBtn = document.getElementById('createCalendarEventBtn');
    
    // Reset modal state
    meetingLoadingState.style.display = 'block';
    meetingDetectionSection.style.display = 'none';
    noMeetingSection.style.display = 'none';
    meetingErrorSection.style.display = 'none';
    createCalendarEventBtn.style.display = 'none';
    currentMeetingInfo = null;
    
    // Show modal
    if (!meetingModalInstance) {
        if (typeof window.bootstrap !== 'undefined') {
            meetingModalInstance = new window.bootstrap.Modal(meetingModal);
        } else {
            meetingModal.classList.add('show');
            meetingModal.style.display = 'block';
            document.body.classList.add('modal-open');
            
            const backdrop = document.createElement('div');
            backdrop.className = 'modal-backdrop fade show';
            backdrop.id = 'meetingModalBackdrop';
            document.body.appendChild(backdrop);
        }
    }
    
    if (meetingModalInstance) {
        meetingModalInstance.show();
    }
    
    try {
        // Extract receivers from email data (to, cc, bcc)
        const receivers = email.receivers && email.receivers.length > 0 
            ? email.receivers 
            : ['hackathon.sofrecom2025@gmail.com'];
        
        // Call the meeting analysis API
        const response = await fetch(`${API_BASE_URL.replace('/gmail', '')}/meeting/analyser`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                subject: email.subject,
                body: textContent,
                sender: email.from,
                receivers: receivers
            })
        });
        
        const data = await response.json();
        
        meetingLoadingState.style.display = 'none';
        
        if (data.is_meeting && data.meeting_detected) {
            // Meeting detected
            currentMeetingInfo = data.meeting_detected;
            
            let meetingHTML = '<div class="mb-3">';
            meetingHTML += `<strong>📌 Title:</strong> ${currentMeetingInfo.title || 'N/A'}<br>`;
            
            if (currentMeetingInfo.proposed_dates && currentMeetingInfo.proposed_dates.length > 0) {
                meetingHTML += `<strong>📅 Proposed Date(s):</strong><br>`;
                currentMeetingInfo.proposed_dates.forEach(date => {
                    const dateObj = new Date(date);
                    meetingHTML += `&nbsp;&nbsp;• ${dateObj.toLocaleString('en-US', { 
                        weekday: 'long', 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    })}<br>`;
                });
            }
            
            if (currentMeetingInfo.duration_minutes) {
                meetingHTML += `<strong>⏱️ Duration:</strong> ${currentMeetingInfo.duration_minutes} minutes<br>`;
            }
            
            if (currentMeetingInfo.location) {
                meetingHTML += `<strong>📍 Location:</strong> ${currentMeetingInfo.location}<br>`;
            } else {
                meetingHTML += `<strong>💻 Location:</strong> Google Meet (will be generated)<br>`;
            }
            
            if (currentMeetingInfo.organizer) {
                meetingHTML += `<strong>👤 Organizer:</strong> ${currentMeetingInfo.organizer}<br>`;
            }
            
            if (currentMeetingInfo.participants && currentMeetingInfo.participants.length > 0) {
                meetingHTML += `<strong>👥 Participants (${currentMeetingInfo.participants.length}):</strong><br>`;
                currentMeetingInfo.participants.forEach(participant => {
                    meetingHTML += `&nbsp;&nbsp;• ${participant}<br>`;
                });
            }
            
            if (currentMeetingInfo.description) {
                meetingHTML += `<strong>📝 Description:</strong> ${currentMeetingInfo.description}<br>`;
            }
            
            if (currentMeetingInfo.needs_confirmation !== undefined) {
                meetingHTML += `<strong>✓ Status:</strong> ${currentMeetingInfo.needs_confirmation ? 'Needs Confirmation' : 'Confirmed'}<br>`;
            }
            
            meetingHTML += '</div>';
            
            // Display email details if available
            if (data.email_details) {
                meetingHTML += '<div class="mt-2 p-2 bg-light rounded"><small>';
                meetingHTML += `<strong>📧 Email Info:</strong><br>`;
                meetingHTML += `Subject: ${data.email_details.subject}<br>`;
                meetingHTML += `From: ${data.email_details.sender}<br>`;
                if (data.email_details.receivers && data.email_details.receivers.length > 0) {
                    meetingHTML += `To: ${data.email_details.receivers.join(', ')}`;
                }
                meetingHTML += '</small></div>';
            }
            
            document.getElementById('meetingDetails').innerHTML = meetingHTML;
            meetingDetectionSection.style.display = 'block';
            
            // Check availability
            const availabilityResult = document.getElementById('availabilityResult');
            if (data.is_available === true) {
                availabilityResult.innerHTML = `
                    <div class="alert alert-success">
                        <strong>✅ Time Slot Available</strong><br>
                        You don't have any conflicts at the proposed time. You can create this meeting.
                    </div>
                `;
                createCalendarEventBtn.style.display = 'inline-block';
            } else if (data.is_available === false) {
                availabilityResult.innerHTML = `
                    <div class="alert alert-danger">
                        <strong>❌ Time Slot Not Available</strong><br>
                        You have a conflict at the proposed time. Please check your calendar.
                    </div>
                `;
            } else {
                availabilityResult.innerHTML = `
                    <div class="alert alert-warning">
                        <strong>⚠️ Could not verify availability</strong><br>
                        Please check your calendar manually before creating this event.
                    </div>
                `;
                createCalendarEventBtn.style.display = 'inline-block';
            }
            
        } else {
            // No meeting detected
            noMeetingSection.style.display = 'block';
        }
        
    } catch (error) {
        console.error('Error analyzing meeting:', error);
        meetingLoadingState.style.display = 'none';
        meetingErrorSection.style.display = 'block';
        document.getElementById('meetingErrorText').textContent = 'Failed to analyze email for meeting information. Please try again.';
    }
}

// Create Calendar Event
async function createCalendarEvent() {
    if (!currentMeetingInfo) {
        alert('No meeting information available!');
        return;
    }
    
    const createBtn = document.getElementById('createCalendarEventBtn');
    const originalText = createBtn.textContent;
    
    try {
        // Show loading state
        createBtn.disabled = true;
        createBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Creating...';
        
        // Call the meeting creation API
        const response = await fetch(`${API_BASE_URL.replace('/gmail', '')}/meeting/creer`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                meeting_info: currentMeetingInfo
            })
        });
        
        const data = await response.json();
        
        if (data.event_created && data.calendar_event) {
            // Success - show the meeting details in a nice formatted way
            const calEvent = data.calendar_event;
            
            let successMessage = `✅ Meeting created successfully!\n\n`;
            successMessage += `📅 Event: ${calEvent.summary}\n\n`;
            
            if (calEvent.start && calEvent.start.dateTime) {
                const startDate = new Date(calEvent.start.dateTime);
                const endDate = calEvent.end && calEvent.end.dateTime ? new Date(calEvent.end.dateTime) : null;
                
                successMessage += `⏰ Start: ${startDate.toLocaleString('en-US', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    timeZoneName: 'short'
                })}\n`;
                
                if (endDate) {
                    successMessage += `⏰ End: ${endDate.toLocaleString('en-US', { 
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZoneName: 'short'
                    })}\n`;
                }
            }
            
            if (calEvent.location) {
                successMessage += `\n📍 Location: ${calEvent.location}\n`;
            }
            
            if (calEvent.attendees && calEvent.attendees.length > 0) {
                successMessage += `\n👥 Attendees: ${calEvent.attendees.length} invited\n`;
            }
            
            if (calEvent.google_meet_link) {
                successMessage += `\n💻 Google Meet Link:\n${calEvent.google_meet_link}\n`;
                successMessage += `\n(Link copied to clipboard - you can paste it to share!)`;
                
                // Copy Google Meet link to clipboard
                try {
                    navigator.clipboard.writeText(calEvent.google_meet_link);
                } catch (e) {
                    console.error('Failed to copy to clipboard:', e);
                }
            }
            
            if (calEvent.html_link) {
                successMessage += `\n\n🔗 View in Google Calendar:\n${calEvent.html_link}`;
            }
            
            alert(successMessage);
            
            // Close the modal
            if (meetingModalInstance && typeof meetingModalInstance.hide === 'function') {
                meetingModalInstance.hide();
            } else {
                const meetingModal = document.getElementById('meetingModal');
                meetingModal.classList.remove('show');
                meetingModal.style.display = 'none';
                document.body.classList.remove('modal-open');
                const backdrop = document.getElementById('meetingModalBackdrop');
                if (backdrop) backdrop.remove();
            }
            
        } else if (response.status === 409) {
            // Conflict - time slot not available
            alert(`❌ Cannot create meeting: Time slot is not available.\n\n${data.error || 'You have a conflict at the proposed time.'}`);
        } else {
            throw new Error(data.error || 'Failed to create calendar event');
        }
        
    } catch (error) {
        console.error('Error creating calendar event:', error);
        alert(`❌ Failed to create calendar event.\n\nError: ${error.message}`);
    } finally {
        // Reset button state
        createBtn.disabled = false;
        createBtn.textContent = originalText;
    }
}

// Compose New Email Modal
let composeModalInstance = null;

function showComposeModal() {
    const composeModal = document.getElementById('composeModal');
    const composeSendStatus = document.getElementById('composeSendStatus');
    
    // Reset form
    document.getElementById('composeForm').reset();
    document.getElementById('composeHtml').checked = true;
    composeSendStatus.style.display = 'none';
    
    // Show modal
    if (!composeModalInstance) {
        if (typeof window.bootstrap !== 'undefined') {
            composeModalInstance = new window.bootstrap.Modal(composeModal);
        } else {
            composeModal.classList.add('show');
            composeModal.style.display = 'block';
            document.body.classList.add('modal-open');
            
            const backdrop = document.createElement('div');
            backdrop.className = 'modal-backdrop fade show';
            backdrop.id = 'composeModalBackdrop';
            document.body.appendChild(backdrop);
        }
    }
    
    if (composeModalInstance) {
        composeModalInstance.show();
    }
}

async function sendComposedEmail() {
    const to = document.getElementById('composeTo').value.trim();
    const cc = document.getElementById('composeCc').value.trim();
    const bcc = document.getElementById('composeBcc').value.trim();
    const subject = document.getElementById('composeSubject').value.trim();
    const body = document.getElementById('composeBody').value.trim();
    const html = document.getElementById('composeHtml').checked;
    
    const sendBtn = document.getElementById('sendComposedEmailBtn');
    const statusAlert = document.getElementById('composeSendStatus');
    
    // Validate required fields
    if (!to || !subject || !body) {
        statusAlert.className = 'alert alert-warning';
        statusAlert.textContent = '⚠️ Please fill in all required fields (To, Subject, and Message)';
        statusAlert.style.display = 'block';
        return;
    }
    
    // Validate email format (basic)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const toEmails = to.split(',').map(e => e.trim());
    const invalidEmails = toEmails.filter(email => !emailRegex.test(email));
    
    if (invalidEmails.length > 0) {
        statusAlert.className = 'alert alert-warning';
        statusAlert.textContent = `⚠️ Invalid email address(es): ${invalidEmails.join(', ')}`;
        statusAlert.style.display = 'block';
        return;
    }
    
    // Confirm before sending
    const confirmSend = confirm(
        `Are you sure you want to send this email?\n\n` +
        `To: ${to}\n` +
        `Subject: ${subject}\n\n` +
        `Click OK to send or Cancel to review.`
    );
    
    if (!confirmSend) {
        return;
    }
    
    try {
        // Show loading state
        const originalText = sendBtn.textContent;
        sendBtn.disabled = true;
        sendBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Sending...';
        statusAlert.style.display = 'none';
        
        // Send the email via Gmail API
        const response = await fetch(`${API_BASE_URL}/messages/send`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                to: to,
                subject: subject,
                body: body,
                cc: cc || "",
                bcc: bcc || "",
                html: html
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Show success message
            statusAlert.className = 'alert alert-success';
            statusAlert.innerHTML = `
                ✅ Email sent successfully!<br>
                <small>To: ${to}</small><br>
                ${data.messageId ? `<small>Message ID: ${data.messageId}</small>` : ''}
            `;
            statusAlert.style.display = 'block';
            
            // Clear form after 2 seconds and close modal
            setTimeout(() => {
                if (composeModalInstance && typeof composeModalInstance.hide === 'function') {
                    composeModalInstance.hide();
                } else {
                    const composeModal = document.getElementById('composeModal');
                    composeModal.classList.remove('show');
                    composeModal.style.display = 'none';
                    document.body.classList.remove('modal-open');
                    const backdrop = document.getElementById('composeModalBackdrop');
                    if (backdrop) backdrop.remove();
                }
                
                document.getElementById('composeForm').reset();
                statusAlert.style.display = 'none';
            }, 2000);
            
        } else {
            throw new Error(data.error || data.message || 'Failed to send email');
        }
        
    } catch (error) {
        console.error('Error sending email:', error);
        statusAlert.className = 'alert alert-danger';
        statusAlert.textContent = `❌ Failed to send email: ${error.message}`;
        statusAlert.style.display = 'block';
    } finally {
        // Reset button state
        sendBtn.disabled = false;
        sendBtn.textContent = '📤 Send Email';
    }
}

// Event listeners
document.getElementById('composeEmailBtn').addEventListener('click', showComposeModal);
document.getElementById('sendComposedEmailBtn').addEventListener('click', sendComposedEmail);
document.getElementById('translateBtn').addEventListener('click', showTranslationSection);
document.getElementById('performTranslateBtn').addEventListener('click', performTranslation);
document.getElementById('summarizeBtn').addEventListener('click', summarizeEmail);
document.getElementById('extractTodoBtn').addEventListener('click', extractTodos);
document.getElementById('respondBtn').addEventListener('click', showResponseModal);
document.getElementById('createMeetBtn').addEventListener('click', analyzeMeetingFromEmail);
document.getElementById('createCalendarEventBtn').addEventListener('click', createCalendarEvent);
document.getElementById('generateResponseBtn').addEventListener('click', generateEmailResponse);
document.getElementById('generateVariationsBtn').addEventListener('click', generateResponseVariations);
document.getElementById('copyResponseBtn').addEventListener('click', copyResponseToClipboard);
document.getElementById('sendResponseBtn').addEventListener('click', sendEmailResponse);
document.getElementById('saveSelectedTodosBtn').addEventListener('click', saveSelectedTodos);
document.getElementById('selectAllTodosBtn').addEventListener('click', selectAllTodos);
document.getElementById('deleteBtn').addEventListener('click', deleteEmail);

// Modal close handlers
const todoModal = document.getElementById('todoModal');
if (todoModal) {
    // Handle modal close buttons
    todoModal.querySelectorAll('[data-bs-dismiss="modal"]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (todoModalInstance && typeof todoModalInstance.hide === 'function') {
                todoModalInstance.hide();
            } else {
                todoModal.classList.remove('show');
                todoModal.style.display = 'none';
                document.body.classList.remove('modal-open');
                const backdrop = document.getElementById('todoModalBackdrop');
                if (backdrop) backdrop.remove();
            }
        });
    });
}

// Meeting modal close handlers
const meetingModal = document.getElementById('meetingModal');
if (meetingModal) {
    meetingModal.querySelectorAll('[data-bs-dismiss="modal"]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (meetingModalInstance && typeof meetingModalInstance.hide === 'function') {
                meetingModalInstance.hide();
            } else {
                meetingModal.classList.remove('show');
                meetingModal.style.display = 'none';
                document.body.classList.remove('modal-open');
                const backdrop = document.getElementById('meetingModalBackdrop');
                if (backdrop) backdrop.remove();
            }
        });
    });
}

// Response modal close handlers
const responseModal = document.getElementById('responseModal');
if (responseModal) {
    responseModal.querySelectorAll('[data-bs-dismiss="modal"]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (responseModalInstance && typeof responseModalInstance.hide === 'function') {
                responseModalInstance.hide();
            } else {
                responseModal.classList.remove('show');
                responseModal.style.display = 'none';
                document.body.classList.remove('modal-open');
                const backdrop = document.getElementById('responseModalBackdrop');
                if (backdrop) backdrop.remove();
            }
        });
    });
}

// Compose modal close handlers
const composeModal = document.getElementById('composeModal');
if (composeModal) {
    composeModal.querySelectorAll('[data-bs-dismiss="modal"]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (composeModalInstance && typeof composeModalInstance.hide === 'function') {
                composeModalInstance.hide();
            } else {
                composeModal.classList.remove('show');
                composeModal.style.display = 'none';
                document.body.classList.remove('modal-open');
                const backdrop = document.getElementById('composeModalBackdrop');
                if (backdrop) backdrop.remove();
            }
        });
    });
}

// Search emails
document.getElementById('searchEmails').addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const emailItems = document.querySelectorAll('.email-item');
    
    emailItems.forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(searchTerm) ? '' : 'none';
    });
});

// Initialize - fetch emails and available languages from API on page load
fetchEmails();
fetchAvailableLanguages();