/**
 * HauHub Admin - AI Documents Management JS
 * TÍCH HỢP API THẬT + INDEX VÀO AI QUA JAVA BACKEND
 */

// ========== CẤU HÌNH API ==========
const API_BASE = '/api/admin';
const AI_API_BASE = 'http://localhost:8082';

function getAuthToken() {
    return localStorage.getItem('token');
}

async function callAPI(endpoint, method = 'GET', body = null, isFormData = false) {
    const token = getAuthToken();
    if (!token) {
        window.location.href = '/pages/auth/login.html';
        throw new Error('No token');
    }
    
    const headers = {};
    if (!isFormData) {
        headers['Content-Type'] = 'application/json';
    }
    headers['Authorization'] = `Bearer ${token}`;
    
    const options = { method, headers };
    if (body) {
        options.body = isFormData ? body : JSON.stringify(body);
    }
    
    const response = await fetch(`${API_BASE}${endpoint}`, options);
    
    if (response.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/pages/auth/login.html';
        throw new Error('Unauthorized');
    }
    
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    
    if (method !== 'DELETE') return await response.json();
    return null;
}

// ========== GỌI JAVA BACKEND ĐỂ INDEX TÀI LIỆU (Java sẽ gọi Python AI) ==========
async function reindexDocumentViaJava(docId) {
    console.log(`📤 Gửi yêu cầu index tài liệu ${docId} tới Java backend...`);
    
    try {
        const response = await fetch(`${API_BASE}/ai/documents/${docId}/reindex`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP ${response.status}: ${errorText}`);
        }
        
        const result = await response.json();
        console.log(`✅ Index thành công qua Java:`, result);
        return result;
    } catch (error) {
        console.error(`❌ Index thất bại:`, error);
        throw error;
    }
}

// ========== API CALLS ==========
async function fetchDocuments() {
    return await callAPI('/ai/documents');
}

async function uploadDocument(file, documentName, documentType) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentName', documentName);
    formData.append('documentType', documentType);
    return await callAPI('/ai/document', 'POST', formData, true);
}

async function deleteDocumentApi(documentId) {
    return await callAPI(`/ai/documents/${documentId}`, 'DELETE');
}

// KHÔNG cần dùng nữa vì đã có reindexDocumentViaJava
// async function markDocumentAsProcessed(documentId) {
//     return await callAPI(`/ai/documents/${documentId}/process`, 'PUT');
// }

// ========== STATE ==========
let documents = [];

// ========== DOM ELEMENTS ==========
const docContainer = document.querySelector('.documents-container');
const searchInput = document.getElementById('document-search');
const uploadModal = document.getElementById('upload-modal');
const uploadBtn = document.getElementById('upload-document-btn');
const closeUploadModal = document.getElementById('close-upload-modal');
const cancelUpload = document.getElementById('cancel-upload');
const startUploadBtn = document.getElementById('start-upload');
const uploadZone = document.getElementById('modal-upload-zone');
const fileInput = document.getElementById('modal-file-input');
const uploadQueue = document.getElementById('upload-queue');
const docCountDisplay = document.getElementById('documents-count');
const storageUsedDisplay = document.getElementById('storage-used');
const logoutBtn = document.getElementById('logout-button');

// ========== UTILITIES ==========
function formatFileSize(bytes) {
    if (!bytes) return '0 KB';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatDate(dateString) {
    if (!dateString) return 'Vừa xong';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Vừa xong';
    if (diffMins < 60) return `${diffMins} phút trước`;
    if (diffHours < 24) return `${diffHours} giờ trước`;
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return date.toLocaleDateString('vi-VN');
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function showNotification(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = 'custom-toast';
    toast.style.cssText = `
        position: fixed; bottom: 20px; right: 20px; z-index: 9999;
        padding: 10px 20px; border-radius: 8px; color: white;
        background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#0A2463'};
        animation: fadeIn 0.3s ease;
        font-size: 14px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    `;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ========== RENDER FUNCTIONS ==========
function renderDocuments(data) {
    if (!docContainer) return;
    
    if (!data || data.length === 0) {
        docContainer.innerHTML = `
            <div class="empty-state" style="text-align: center; padding: 60px 20px;">
                <span class="material-symbols-outlined" style="font-size: 64px; color: #cbd5e1;">description</span>
                <h4 style="margin: 16px 0 8px 0; color: #334155;">Chưa có tài liệu nào</h4>
                <p style="color: #94a3b8; margin-bottom: 20px;">Tải lên tài liệu đầu tiên để bắt đầu</p>
                <button class="btn-primary" id="upload-from-empty" style="padding: 8px 20px;">
                    <span class="material-symbols-outlined">add_box</span>
                    Tải lên tài liệu
                </button>
            </div>
        `;
        const uploadEmptyBtn = document.getElementById('upload-from-empty');
        if (uploadEmptyBtn) uploadEmptyBtn.onclick = () => toggleModal(true);
        return;
    }
    
    docContainer.innerHTML = data.map(doc => `
        <div class="document-item" data-id="${doc.id}" style="cursor: pointer; border-bottom: 1px solid #eef2f6; padding: 16px; display: flex; justify-content: space-between; align-items: center;">
            <div class="doc-info" style="display: flex; align-items: center; gap: 12px; flex: 1;">
                <span class="material-symbols-outlined doc-icon" style="color: #0A2463; font-size: 32px;">description</span>
                <div class="doc-text">
                    <p class="doc-name" style="font-weight: 500; margin: 0 0 4px 0;">${escapeHtml(doc.documentName || 'Không có tên')}</p>
                    <div style="display: flex; gap: 16px;">
                        <span class="doc-time" style="font-size: 0.7rem; color: #64748b;">📅 ${formatDate(doc.createdAt)}</span>
                        <span class="doc-type" style="font-size: 0.7rem; color: #64748b;">📄 ${escapeHtml(doc.documentType || 'Tài liệu')}</span>
                        <span class="doc-size" style="font-size: 0.7rem; color: #64748b;">💾 ${formatFileSize(doc.fileSize || 0)}</span>
                        <span class="doc-status" style="font-size: 0.7rem; color: ${doc.isProcessed ? '#10b981' : '#f59e0b'};">${doc.isProcessed ? '✓ Đã đồng bộ AI' : '⏳ Chờ đồng bộ'}</span>
                    </div>
                </div>
            </div>
            <div class="doc-actions" style="display: flex; gap: 8px;">
                <button class="action-btn view-btn" data-id="${doc.id}" title="Xem tài liệu" style="background: none; border: none; cursor: pointer; padding: 8px; border-radius: 6px;">
                    <span class="material-symbols-outlined" style="font-size: 20px; color: #0A2463;">visibility</span>
                </button>
                <button class="action-btn download-btn" data-id="${doc.id}" title="Tải xuống" style="background: none; border: none; cursor: pointer; padding: 8px; border-radius: 6px;">
                    <span class="material-symbols-outlined" style="font-size: 20px; color: #10b981;">download</span>
                </button>
                <button class="action-btn sync-ai-btn" data-id="${doc.id}" title="Đồng bộ vào AI" style="background: none; border: none; cursor: pointer; padding: 8px; border-radius: 6px;">
                    <span class="material-symbols-outlined" style="font-size: 20px; color: ${doc.isProcessed ? '#10b981' : '#f59e0b'};">${doc.isProcessed ? 'check_circle' : 'sync'}</span>
                </button>
                <button class="action-btn delete-btn" data-id="${doc.id}" title="Xóa tài liệu" style="background: none; border: none; cursor: pointer; padding: 8px; border-radius: 6px;">
                    <span class="material-symbols-outlined" style="font-size: 20px; color: #ef4444;">delete</span>
                </button>
            </div>
        </div>
    `).join('');
    
    // Gắn sự kiện xem
    document.querySelectorAll('.view-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const id = parseInt(btn.dataset.id);
            const doc = documents.find(d => d.id === id);
            if (doc) showDocumentViewer(doc);
        });
    });
    
    // Gắn sự kiện tải
    document.querySelectorAll('.download-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const id = parseInt(btn.dataset.id);
            const doc = documents.find(d => d.id === id);
            if (id) downloadDocument(id, doc?.documentName);
            else showNotification('Không thể tải tài liệu này', 'error');
        });
    });
    
    // Gắn sự kiện đồng bộ AI (gọi qua Java)
    document.querySelectorAll('.sync-ai-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const id = parseInt(btn.dataset.id);
            await handleSyncToAI(id);
        });
    });
    
    // Gắn sự kiện xóa
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const id = parseInt(btn.dataset.id);
            if (confirm('Bạn có chắc chắn muốn xóa tài liệu này?')) {
                await handleDeleteDocument(id);
            }
        });
    });
    
    if (docCountDisplay) docCountDisplay.textContent = data.length.toLocaleString();
    updateStorageStats(data);
}

// ========== ĐỒNG BỘ TÀI LIỆU VÀO AI ==========
async function handleSyncToAI(id) {
    try {
        showNotification('Đang đồng bộ tài liệu vào AI...', 'info');
        
        // Gọi Java backend để re-index (Java sẽ gọi Python AI)
        await reindexDocumentViaJava(id);
        
        // Cập nhật state và render lại
        const doc = documents.find(d => d.id === id);
        if (doc) {
            doc.isProcessed = true;
        }
        
        // Tải lại danh sách để cập nhật trạng thái
        await loadDocuments();
        
        showNotification('Đã đồng bộ tài liệu vào AI thành công!', 'success');
        
    } catch (error) {
        console.error('Sync to AI error:', error);
        showNotification('Không thể đồng bộ với AI: ' + error.message, 'error');
    }
}

// ========== XEM TÀI LIỆU ==========
async function showDocumentViewer(doc) {
    if (!doc || !doc.id) {
        showNotification('Không thể mở tài liệu', 'error');
        return;
    }
    
    showNotification('Đang tải tài liệu...', 'info');
    
    try {
        const token = getAuthToken();
        const response = await fetch(`/api/admin/ai/documents/${doc.id}/download`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.status === 401) {
            showNotification('Phiên đăng nhập hết hạn', 'error');
            window.location.href = '/pages/auth/login.html';
            return;
        }
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, '_blank');
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        
    } catch (error) {
        console.error('Error viewing document:', error);
        showNotification('Không thể tải tài liệu', 'error');
    }
}

// ========== TẢI XUỐNG TÀI LIỆU ==========
async function downloadDocument(docId, fileName) {
    if (!docId) {
        showNotification('Không thể tải tài liệu', 'error');
        return;
    }
    
    try {
        const token = getAuthToken();
        const response = await fetch(`/api/admin/ai/documents/${docId}/download`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.status === 401) {
            showNotification('Phiên đăng nhập hết hạn', 'error');
            window.location.href = '/pages/auth/login.html';
            return;
        }
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName || 'document';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);
        
        showNotification('Đã tải xuống thành công', 'success');
        
    } catch (error) {
        console.error('Error downloading document:', error);
        showNotification('Không thể tải tài liệu', 'error');
    }
}

function updateStorageStats(docs) {
    const totalSizeMB = docs.reduce((sum, doc) => sum + (doc.fileSize || 0), 0) / (1024 * 1024);
    const maxStorageMB = 5120;
    const percentage = Math.min((totalSizeMB / maxStorageMB) * 100, 100);
    
    if (storageUsedDisplay) storageUsedDisplay.textContent = totalSizeMB.toFixed(1) + ' MB';
    const capacityProgress = document.querySelector('.capacity-progress');
    const capacityText = document.querySelector('.capacity-text');
    if (capacityProgress) capacityProgress.style.width = percentage + '%';
    if (capacityText) capacityText.textContent = `${percentage.toFixed(1)}% đã sử dụng`;
}

// ========== CRUD OPERATIONS ==========
async function loadDocuments() {
    try {
        const data = await fetchDocuments();
        documents = data || [];
        renderDocuments(documents);
    } catch (error) {
        console.error('Error loading documents:', error);
        showNotification('Không thể tải danh sách tài liệu', 'error');
        if (docContainer) {
            docContainer.innerHTML = `<div class="error-state" style="text-align: center; padding: 40px; color: red;">Lỗi tải dữ liệu</div>`;
        }
    }
}

async function handleDeleteDocument(id) {
    try {
        await deleteDocumentApi(id);
        documents = documents.filter(doc => doc.id !== id);
        renderDocuments(documents);
        showNotification('Đã xóa tài liệu thành công', 'success');
    } catch (error) {
        showNotification('Không thể xóa tài liệu', 'error');
    }
}

// ========== UPLOAD MODAL ==========
let selectedFiles = [];

function toggleModal(show) {
    if (!uploadModal) return;
    uploadModal.style.display = show ? 'flex' : 'none';
    document.body.style.overflow = show ? 'hidden' : 'auto';
    if (!show) {
        selectedFiles = [];
        if (uploadQueue) uploadQueue.innerHTML = '';
        if (fileInput) fileInput.value = '';
    }
}

function handleFiles(files) {
    selectedFiles = [...files];
    if (!uploadQueue) return;
    uploadQueue.innerHTML = selectedFiles.map((file, index) => `
        <div class="document-item" style="margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; padding: 12px; border: 1px solid #eef2f6; border-radius: 8px;">
            <div class="doc-info" style="display: flex; align-items: center; gap: 12px;">
                <span class="material-symbols-outlined">insert_drive_file</span>
                <div>
                    <p style="margin: 0; font-weight: 500;">${escapeHtml(file.name)}</p>
                    <span style="font-size: 0.7rem; color: #64748b;">${(file.size / (1024 * 1024)).toFixed(2)} MB</span>
                </div>
            </div>
            <div class="progress-container" style="width: 100px; height: 4px; background: #e2e8f0; border-radius: 2px;">
                <div class="progress-bar" data-index="${index}" style="width: 0%; height: 100%; background: #0A2463; border-radius: 2px;"></div>
            </div>
        </div>
    `).join('');
}

async function startUpload() {
    if (selectedFiles.length === 0) {
        showNotification('Vui lòng chọn ít nhất một tệp!', 'error');
        return;
    }
    
    startUploadBtn.disabled = true;
    startUploadBtn.innerHTML = '<span class="material-symbols-outlined">sync</span> Đang xử lý...';
    
    const documentType = document.getElementById('document-tags')?.value || 'Khác';
    let successCount = 0;
    let uploadedDocs = [];
    
    for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        const documentName = file.name.replace(/\.[^/.]+$/, '');
        
        try {
            // Bước 1: Upload lên Java backend
            const uploadResult = await uploadDocument(file, documentName, documentType);
            console.log('📤 Upload result:', uploadResult);
            
            const docId = uploadResult.id || uploadResult.documentId;
            
            if (docId) {
                uploadedDocs.push({ id: docId, name: documentName });
                
                // Cập nhật progress bar
                const progressBar = document.querySelector(`.progress-bar[data-index="${i}"]`);
                if (progressBar) progressBar.style.width = '50%';
                
                // Bước 2: Gọi JAVA backend để index (Java sẽ gọi Python AI)
                try {
                    await reindexDocumentViaJava(docId);
                    console.log(`✅ Index thành công cho ${documentName}`);
                    if (progressBar) {
                        progressBar.style.width = '100%';
                        progressBar.style.background = '#10b981';
                    }
                } catch (indexError) {
                    console.warn(`⚠️ Index thất bại cho ${documentName}:`, indexError);
                    if (progressBar) {
                        progressBar.style.width = '100%';
                        progressBar.style.background = '#f59e0b';
                    }
                    showNotification(`Đã upload nhưng đồng bộ AI thất bại cho ${documentName}`, 'warning');
                }
            } else {
                const progressBar = document.querySelector(`.progress-bar[data-index="${i}"]`);
                if (progressBar) {
                    progressBar.style.width = '100%';
                    progressBar.style.background = '#ef4444';
                }
            }
            
            successCount++;
            
        } catch (error) {
            console.error(`❌ Upload lỗi: ${file.name}`, error);
            showNotification(`Lỗi upload: ${file.name}`, 'error');
            const progressBar = document.querySelector(`.progress-bar[data-index="${i}"]`);
            if (progressBar) {
                progressBar.style.width = '100%';
                progressBar.style.background = '#ef4444';
            }
        }
    }
    
    if (successCount > 0) {
        showNotification(`Đã upload thành công ${successCount} tài liệu. Đang cập nhật...`, 'success');
        await loadDocuments(); // Tải lại danh sách
    }
    
    startUploadBtn.disabled = false;
    startUploadBtn.innerHTML = '<span class="material-symbols-outlined">upload</span> Bắt đầu tải lên';
    toggleModal(false);
}

// ========== SYSTEM METRICS ==========
function updateSystemMetrics() {
    const cpuBar = document.querySelector('.metric-progress.cpu');
    const ramBar = document.querySelector('.metric-progress.ram');
    if (cpuBar) {
        const cpuVal = Math.floor(Math.random() * 60 + 20);
        cpuBar.style.width = cpuVal + '%';
        const cpuDisplay = document.getElementById('cpu-usage');
        if (cpuDisplay) cpuDisplay.textContent = cpuVal + '%';
    }
    if (ramBar) {
        const ramVal = Math.floor(Math.random() * 80 + 15);
        ramBar.style.width = ramVal + '%';
        const ramDisplay = document.getElementById('ram-usage');
        if (ramDisplay) ramDisplay.textContent = ramVal + '%';
    }
}

// ========== EVENT LISTENERS ==========
function setupEventListeners() {
    if (uploadBtn) uploadBtn.onclick = () => toggleModal(true);
    if (closeUploadModal) closeUploadModal.onclick = () => toggleModal(false);
    if (cancelUpload) cancelUpload.onclick = () => toggleModal(false);
    if (startUploadBtn) startUploadBtn.onclick = startUpload;
    if (searchInput) searchInput.oninput = () => {
        const searchTerm = searchInput.value.toLowerCase();
        const filtered = documents.filter(doc => (doc.documentName || '').toLowerCase().includes(searchTerm));
        renderDocuments(filtered);
    };
    if (logoutBtn) logoutBtn.onclick = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/pages/auth/login.html';
    };
    
    if (uploadZone && fileInput) {
        uploadZone.onclick = () => fileInput.click();
        fileInput.onchange = (e) => handleFiles(e.target.files);
        uploadZone.ondrop = (e) => {
            e.preventDefault();
            handleFiles(e.dataTransfer.files);
        };
        uploadZone.ondragover = (e) => e.preventDefault();
    }
    
    if (uploadModal) uploadModal.onclick = (e) => { if (e.target === uploadModal) toggleModal(false); };
}

// ========== INIT ==========
async function init() {
    setupEventListeners();
    await loadDocuments();
    setInterval(updateSystemMetrics, 3000);
}

document.addEventListener('DOMContentLoaded', init);