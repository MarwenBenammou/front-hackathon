// Google Drive API Configuration
const CLIENT_ID = '298042150535-q7osh201bftrtaop5oaj4i3vglpm5cg2.apps.googleusercontent.com';
const API_KEY = 'AIzaSyBSvdXQFrNZ_CBBw-8WY9giVRHJAJ3iGRk';
const SCOPES = 'https://www.googleapis.com/auth/drive';

let tokenClient;
let gisInited = false;
let isSignedIn = false;
let accessToken = null;

// Archive functionality
const GOOGLE_DRIVE_FOLDER_ID = '110PTmLKFkKXtZklpkh7VjXcYmGVZWcr2'; // Your specific Google Drive folder

let folders = [];
let files = [];
let currentFolder = GOOGLE_DRIVE_FOLDER_ID;

// Initialize Google Identity Services
function initializeGoogleAuth() {
    if (typeof google !== 'undefined' && google.accounts) {
        tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID,
            scope: SCOPES,
            callback: '', // defined later
        });
        gisInited = true;
        document.getElementById('authButton').style.display = 'inline-block';
    }
}

// Sign in/out functions
function handleAuthClick() {
    tokenClient.callback = async (resp) => {
        if (resp.error !== undefined) {
            console.error('Auth error:', resp);
            alert('Authentication failed: ' + resp.error);
            return;
        }
        accessToken = resp.access_token;
        isSignedIn = true;
        document.getElementById('authButton').style.display = 'none';
        document.getElementById('signoutButton').style.display = 'inline-block';
        
        // Load folder structure first, then load files
        await loadGoogleDriveFolders();
        await loadGoogleDriveFiles();
    };

    if (accessToken === null) {
        tokenClient.requestAccessToken({prompt: 'consent'});
    } else {
        tokenClient.requestAccessToken({prompt: ''});
    }
}

function handleSignoutClick() {
    if (accessToken !== null) {
        google.accounts.oauth2.revoke(accessToken);
        accessToken = null;
        isSignedIn = false;
        document.getElementById('authButton').style.display = 'inline-block';
        document.getElementById('signoutButton').style.display = 'none';
        files = [];
        renderFiles();
    }
}

function saveFolders() {
    localStorage.setItem('folders', JSON.stringify(folders));
}

function saveFiles() {
    localStorage.setItem('files', JSON.stringify(files));
}

// Load folders from Google Drive
async function loadGoogleDriveFolders(parentId = null) {
    try {
        // Build query to get all folders (recursively if needed)
        let query;
        if (parentId) {
            query = encodeURIComponent(`'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`);
        } else {
            // Get all folders from the main folder
            query = encodeURIComponent(`'${GOOGLE_DRIVE_FOLDER_ID}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`);
        }
        
        const url = `https://www.googleapis.com/drive/v3/files?pageSize=100&fields=files(id,name,parents)&q=${query}`;
        
        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Accept': 'application/json'
            }
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            console.error('API Error:', errorData);
            throw new Error(errorData.error?.message || 'Failed to load folders');
        }
        
        const data = await response.json();
        const driveFolders = data.files || [];
        
        // Add root folder
        if (!parentId) {
            folders = [{
                id: GOOGLE_DRIVE_FOLDER_ID,
                name: 'Email attachment Archive',
                parent: null
            }];
        }
        
        // Add all subfolders
        driveFolders.forEach(folder => {
            folders.push({
                id: folder.id,
                name: folder.name,
                parent: folder.parents && folder.parents[0] ? folder.parents[0] : GOOGLE_DRIVE_FOLDER_ID
            });
        });
        
        // Recursively load subfolders
        for (const folder of driveFolders) {
            await loadSubFolders(folder.id);
        }
        
        console.log(`Loaded ${folders.length} folders from Google Drive`);
        saveFolders();
        renderFolderTree();
    } catch (err) {
        console.error('Error loading folders:', err);
    }
}

// Recursively load subfolders
async function loadSubFolders(parentId) {
    try {
        const query = encodeURIComponent(`'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`);
        const url = `https://www.googleapis.com/drive/v3/files?pageSize=100&fields=files(id,name,parents)&q=${query}`;
        
        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Accept': 'application/json'
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            const subFolders = data.files || [];
            
            subFolders.forEach(folder => {
                if (!folders.find(f => f.id === folder.id)) {
                    folders.push({
                        id: folder.id,
                        name: folder.name,
                        parent: parentId
                    });
                }
            });
            
            // Recursively load sub-subfolders
            for (const folder of subFolders) {
                await loadSubFolders(folder.id);
            }
        }
    } catch (err) {
        console.error('Error loading subfolders:', err);
    }
}

// Load files from Google Drive
async function loadGoogleDriveFiles(folderId = null) {
    folderId = folderId || currentFolder;
    try {
        // Build query to get files (excluding folders) in specific folder
        const query = encodeURIComponent(`'${folderId}' in parents and mimeType!='application/vnd.google-apps.folder' and trashed=false`);
        const url = `https://www.googleapis.com/drive/v3/files?pageSize=100&fields=files(id,name,mimeType,size,modifiedTime,parents)&q=${query}`;
        
        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Accept': 'application/json'
            }
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            console.error('API Error:', errorData);
            throw new Error(errorData.error?.message || 'Failed to load files');
        }
        
        const data = await response.json();
        const driveFiles = data.files || [];
        
        // Filter out folders and map to our format
        files = driveFiles
            .filter(file => file.mimeType !== 'application/vnd.google-apps.folder')
            .map(file => ({
                id: file.id,
                name: file.name,
                type: getFileTypeFromMime(file.mimeType),
                mimeType: file.mimeType,
                size: file.size ? Math.round(file.size / 1024) : 0,
                folder: file.parents && file.parents[0] ? file.parents[0] : folderId,
                modified: new Date(file.modifiedTime).toISOString().split('T')[0]
            }));
        
        console.log(`Loaded ${files.length} files (folders excluded) from folder ${folderId}`);
        renderFiles();
    } catch (err) {
        console.error('Error loading files:', err);
        alert('Error loading files from Google Drive: ' + err.message);
    }
}

function getFileTypeFromMime(mimeType) {
    if (!mimeType) return 'file';
    if (mimeType.includes('pdf')) return 'pdf';
    if (mimeType.includes('document') || mimeType.includes('word')) return 'doc';
    if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'xls';
    if (mimeType.includes('image')) return 'img';
    if (mimeType.includes('text')) return 'txt';
    if (mimeType.includes('folder')) return 'folder';
    return 'file';
}

function getFileIcon(type) {
    const icons = {
        'pdf': '📄',
        'doc': '📝',
        'xls': '📊',
        'img': '🖼️',
        'txt': '📃',
        'folder': '📁',
        'file': '📄'
    };
    return icons[type] || '📄';
}

function renderFolderTree() {
    const folderTree = document.getElementById('folderTree');
    folderTree.innerHTML = '';
    
    if (folders.length === 0) {
        folderTree.innerHTML = '<div style="padding: 10px;">Sign in to view folders</div>';
        return;
    }
    
    function createFolderElement(folder, level = 0) {
        const children = folders.filter(f => f.parent === folder.id);
        const hasChildren = children.length > 0;
        
        const div = document.createElement('div');
        div.className = `folder-item ${currentFolder === folder.id ? 'active' : ''}`;
        div.style.paddingLeft = `${level * 20}px`;
        div.style.cursor = 'pointer';
        
        // Add expand/collapse icon if has children
        const icon = hasChildren ? '📁' : '📁';
        div.innerHTML = `<span style="margin-right: 5px;">${icon}</span>${folder.name}`;
        
        div.onclick = () => selectFolder(folder.id);
        folderTree.appendChild(div);
        
        // Render children recursively
        children.forEach(child => createFolderElement(child, level + 1));
    }
    
    // Start from root folder
    const rootFolder = folders.find(f => f.parent === null);
    if (rootFolder) {
        createFolderElement(rootFolder);
    }
    
    // Update parent folder dropdowns
    updateFolderDropdowns();
}

function updateFolderDropdowns() {
    const parentFolder = document.getElementById('parentFolder');
    const fileFolder = document.getElementById('fileFolder');
    
    [parentFolder, fileFolder].forEach(select => {
        select.innerHTML = '';
        folders.forEach(folder => {
            const option = document.createElement('option');
            option.value = folder.id;
            option.textContent = folder.name;
            select.appendChild(option);
        });
    });
}

function selectFolder(folderId) {
    currentFolder = folderId;
    renderFolderTree();
    if (isSignedIn) {
        loadGoogleDriveFiles(folderId);
    } else {
        renderFiles();
    }
}

function renderFiles() {
    const filesTable = document.getElementById('filesTable');
    const currentFolderName = document.getElementById('currentFolderName');
    
    const folder = folders.find(f => f.id === currentFolder);
    currentFolderName.textContent = folder ? folder.name : 'Files';
    
    // Files are already loaded for the current folder
    const folderFiles = files.filter(f => f.folder === currentFolder);
    
    console.log(`Rendering ${folderFiles.length} files for folder: ${currentFolder}`);
    
    filesTable.innerHTML = '';
    
    if (folderFiles.length === 0) {
        filesTable.innerHTML = '<tr><td colspan="5" class="text-center">No files in this folder. Click "Sign in with Google" if not signed in.</td></tr>';
        return;
    }
    
    folderFiles.forEach(file => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><span class="file-icon">${getFileIcon(file.type)}</span>${file.name}</td>
            <td><span class="badge bg-secondary">${file.type.toUpperCase()}</span></td>
            <td>${file.size} KB</td>
            <td>${new Date(file.modified).toLocaleDateString()}</td>
            <td>
                <button class="btn btn-sm btn-primary me-2" onclick="downloadFile('${file.id}')">Download</button>
                <button class="btn btn-sm btn-danger" onclick="deleteFile('${file.id}')">Delete</button>
            </td>
        `;
        filesTable.appendChild(tr);
    });
}

async function downloadFile(fileId) {
    try {
        const file = files.find(f => f.id === fileId);
        if (!file) return;
        
        if (!isSignedIn) {
            alert('Please sign in to download files');
            return;
        }
        
        const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Download failed');
        }
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
    } catch (err) {
        console.error('Error downloading file:', err);
        alert('Error downloading file: ' + err.message);
    }
}

async function deleteFile(fileId) {
    if (!isSignedIn) {
        alert('Please sign in to delete files');
        return;
    }
    
    if (confirm('Are you sure you want to delete this file?')) {
        try {
            const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${accessToken}`
                }
            });
            
            if (!response.ok) {
                throw new Error('Delete failed');
            }
            
            files = files.filter(f => f.id !== fileId);
            renderFiles();
            alert('File deleted successfully');
        } catch (err) {
            console.error('Error deleting file:', err);
            alert('Error deleting file: ' + err.message);
        }
    }
}

// Create folder
document.getElementById('createFolder').addEventListener('click', async () => {
    const name = document.getElementById('folderName').value;
    const parent = document.getElementById('parentFolder').value;
    
    if (name) {
        if (isSignedIn) {
            try {
                const fileMetadata = {
                    name: name,
                    mimeType: 'application/vnd.google-apps.folder',
                    parents: parent !== 'root' ? [parent] : []
                };
                
                const response = await fetch('https://www.googleapis.com/drive/v3/files', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(fileMetadata)
                });
                
                if (!response.ok) {
                    throw new Error('Folder creation failed');
                }
                
                const result = await response.json();
                
                const folder = {
                    id: result.id,
                    name,
                    parent
                };
                
                folders.push(folder);
                saveFolders();
                renderFolderTree();
                
                alert('Folder created successfully');
            } catch (err) {
                console.error('Error creating folder:', err);
                alert('Error creating folder: ' + err.message);
            }
        } else {
            // Local storage fallback
            const folder = {
                id: name.toLowerCase().replace(/\s+/g, '-'),
                name,
                parent
            };
            
            folders.push(folder);
            saveFolders();
            renderFolderTree();
        }
        
        document.getElementById('folderForm').reset();
        bootstrap.Modal.getInstance(document.getElementById('addFolderModal')).hide();
    }
});

// Upload file
document.getElementById('uploadFile').addEventListener('click', async () => {
    const fileInput = document.getElementById('fileInput');
    const folder = document.getElementById('fileFolder').value;
    
    if (!fileInput.files || fileInput.files.length === 0) {
        alert('Please select a file');
        return;
    }
    
    const file = fileInput.files[0];
    
    if (!isSignedIn) {
        alert('Please sign in to upload files');
        return;
    }
    
    try {
        // Upload to Google Drive
        const metadata = {
            name: file.name,
            mimeType: file.type,
            parents: folder !== 'root' ? [folder] : []
        };
        
        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', file);
        
        const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,parents', {
            method: 'POST',
            headers: new Headers({ 'Authorization': 'Bearer ' + gapi.client.getToken().access_token }),
            body: form
        });
        
        const result = await response.json();
        
        if (response.ok) {
            // Add to local files array
            const newFile = {
                id: result.id,
                name: result.name,
                type: getFileTypeFromMime(result.mimeType),
                mimeType: result.mimeType,
                size: result.size ? Math.round(result.size / 1024) : 0,
                folder: result.parents && result.parents[0] ? result.parents[0] : 'root',
                modified: new Date(result.modifiedTime).toISOString().split('T')[0]
            };
            
            files.push(newFile);
            renderFiles();
            
            alert('File uploaded successfully');
            document.getElementById('uploadForm').reset();
            bootstrap.Modal.getInstance(document.getElementById('uploadFileModal')).hide();
        } else {
            throw new Error(result.error?.message || 'Upload failed');
        }
        
    } catch (err) {
        console.error('Error uploading file:', err);
        alert('Error uploading file: ' + err.message);
    }
});

// Search files
document.getElementById('searchFiles').addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#filesTable tr');
    
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(searchTerm) ? '' : 'none';
    });
});

// Initialize
document.getElementById('authButton').addEventListener('click', handleAuthClick);
document.getElementById('signoutButton').addEventListener('click', handleSignoutClick);

// Load Google Identity Services
window.addEventListener('load', () => {
    // Wait for Google Identity Services to load
    setTimeout(() => {
        initializeGoogleAuth();
    }, 500);
});

saveFolders();
renderFolderTree();
renderFiles();