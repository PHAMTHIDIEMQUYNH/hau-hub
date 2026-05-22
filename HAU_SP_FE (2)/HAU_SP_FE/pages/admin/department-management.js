/**
 * Quản lý Đào tạo - Tích hợp API thật
 * GIỮ NGUYÊN THIẾT KẾ HTML/CSS
 */

// ========== CẤU HÌNH API ==========
const API_BASE = '/api/admin/management';

function getAuthToken() {
    return localStorage.getItem('token');
}

async function callAPI(endpoint, method = 'GET', body = null) {
    const token = getAuthToken();
    if (!token) {
        window.location.href = '/pages/auth/login.html';
        throw new Error('No token');
    }
    
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
    
    const options = { method, headers };
    if (body) options.body = JSON.stringify(body);
    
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
    
    return response.json();
}

// ========== API CALLS ==========
async function fetchDepartments() {
    return await callAPI('/faculties');
}

async function fetchSubjects() {
    return await callAPI('/subjects');
}

// ========== STATE ==========
let departments = [];
let subjects = [];
let currentTab = 'departments';
let currentSubjectPage = 1;
let itemsPerPage = 5;
let filterDepartment = 'all';
let filterStatus = 'all';
let searchTerm = '';

// ========== UTILITIES ==========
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
        background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#0A2463'};
        animation: fadeIn 0.3s ease;
        font-size: 14px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    `;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ========== RENDER DEPARTMENTS ==========
async function loadDepartments() {
    try {
        const data = await fetchDepartments();
        departments = data || [];
        renderDepartments();
        updateDepartmentStats();
    } catch (error) {
        console.error('Error loading departments:', error);
        showNotification('Không thể tải danh sách khoa', 'error');
    }
}

function renderDepartments() {
    const tbody = document.getElementById('faculties-table-body');
    if (!tbody) return;
    
    if (departments.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-row">
                <td colspan="6" style="text-align: center; padding: 40px;">
                    <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
                        <span class="material-symbols-outlined" style="font-size: 48px; color: #94a3b8;">domain</span>
                        <p style="color: #64748b;">Chưa có dữ liệu khoa</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = departments.map(dept => `
        <tr class="department-item" data-id="${dept.id}">
            <td><span class="code-badge">${escapeHtml(dept.departmentCode || dept.code || '---')}</span></td>
            <td>
                <div class="faculty-info">
                    <div class="faculty-avatar">${escapeHtml((dept.departmentName || dept.name || 'K').charAt(0))}</div>
                    <div>
                        <div class="faculty-name">${escapeHtml(dept.departmentName || dept.name)}</div>
                        <div class="faculty-description">${escapeHtml(dept.description || '')}</div>
                    </div>
                </div>
            </div>
            <td><span class="count-badge">0</span></td>
            <td>${escapeHtml(dept.deanName || 'Chưa cập nhật')}</div>
            <td><span class="status-badge active">Hoạt động</span></div>
            <td>
                <div class="action-buttons">
                    <button class="action-btn edit" data-id="${dept.id}">
                        <span class="material-symbols-outlined">edit</span>
                    </button>
                    <button class="action-btn delete" data-id="${dept.id}">
                        <span class="material-symbols-outlined">delete</span>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
    
    // Gắn sự kiện
    document.querySelectorAll('.action-btn.edit').forEach(btn => {
        btn.onclick = () => showNotification('Tính năng đang phát triển', 'info');
    });
    document.querySelectorAll('.action-btn.delete').forEach(btn => {
        btn.onclick = () => showNotification('Tính năng đang phát triển', 'info');
    });
}

function updateDepartmentStats() {
    const totalFaculties = departments.length;
    const totalFacultiesEl = document.getElementById('total-faculties');
    if (totalFacultiesEl) totalFacultiesEl.textContent = totalFaculties;
}

// ========== RENDER SUBJECTS ==========
async function loadSubjects() {
    try {
        const data = await fetchSubjects();
        subjects = data || [];
        renderSubjects();
        updateSubjectStats();
    } catch (error) {
        console.error('Error loading subjects:', error);
        showNotification('Không thể tải danh sách môn học', 'error');
    }
}

function getFilteredSubjects() {
    return subjects.filter(subject => {
        const matchesDepartment = filterDepartment === 'all' || subject.departmentId == filterDepartment;
        const matchesSearch = searchTerm === '' ||
            (subject.subjectCode || '').toLowerCase().includes(searchTerm) ||
            (subject.subjectName || '').toLowerCase().includes(searchTerm);
        return matchesDepartment && matchesSearch;
    });
}

function getPaginatedSubjects() {
    const filtered = getFilteredSubjects();
    const start = (currentSubjectPage - 1) * itemsPerPage;
    return filtered.slice(start, start + itemsPerPage);
}

function renderSubjects() {
    const tbody = document.getElementById('subjects-table-body');
    if (!tbody) return;
    
    const paginatedSubjects = getPaginatedSubjects();
    
    if (paginatedSubjects.length === 0) {
        tbody.innerHTML = `
            <tr class="empty-row">
                <td colspan="6" style="text-align: center; padding: 40px;">
                    <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
                        <span class="material-symbols-outlined" style="font-size: 48px; color: #94a3b8;">menu_book</span>
                        <p style="color: #64748b;">Không tìm thấy môn học nào</p>
                    </div>
                </div>
            </div>
        `;
        return;
    }
    
    tbody.innerHTML = paginatedSubjects.map(subject => `
        <tr class="subject-item" data-id="${subject.id}">
            <td><span class="subject-code">${escapeHtml(subject.subjectCode || '---')}</span></div>
            <td>
                <div class="subject-info">
                    <div class="subject-name">${escapeHtml(subject.subjectName || 'Không có tên')}</div>
                    <div class="subject-category">${escapeHtml(subject.category || 'Chuyên ngành')}</div>
                </div>
            </div>
            <td><span class="department-name">${escapeHtml(subject.departmentName || 'Chưa phân khoa')}</span></div>
            <td class="text-center"><span class="credit-count">${subject.credits || 0}</span></div>
            <td class="text-center"><span class="status-badge active">Đang mở</span></div>
            <td>
                <div class="action-buttons">
                    <button class="action-btn view" data-id="${subject.id}">
                        <span class="material-symbols-outlined">visibility</span>
                    </button>
                    <button class="action-btn edit" data-id="${subject.id}">
                        <span class="material-symbols-outlined">edit_square</span>
                    </button>
                    <button class="action-btn delete" data-id="${subject.id}">
                        <span class="material-symbols-outlined">delete</span>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
    
    // Gắn sự kiện
    document.querySelectorAll('.action-btn.view').forEach(btn => {
        btn.onclick = () => showNotification('Tính năng đang phát triển', 'info');
    });
    document.querySelectorAll('.action-btn.edit').forEach(btn => {
        btn.onclick = () => showNotification('Tính năng đang phát triển', 'info');
    });
    document.querySelectorAll('.action-btn.delete').forEach(btn => {
        btn.onclick = () => showNotification('Tính năng đang phát triển', 'info');
    });
    
    updateSubjectPagination();
}

function updateSubjectStats() {
    const totalSubjects = subjects.length;
    const totalSubjectsEl = document.getElementById('total-subjects');
    if (totalSubjectsEl) totalSubjectsEl.textContent = totalSubjects;
}

function updateSubjectPagination() {
    const totalSubjects = getFilteredSubjects().length;
    const totalPages = Math.ceil(totalSubjects / itemsPerPage);
    const startIndex = (currentSubjectPage - 1) * itemsPerPage + 1;
    const endIndex = Math.min(startIndex + itemsPerPage - 1, totalSubjects);
    
    const paginationInfo = document.querySelector('.pagination-info');
    if (paginationInfo) {
        paginationInfo.innerHTML = `
            Hiển thị <span class="highlight">${startIndex}-${endIndex}</span> trên <span class="highlight">${totalSubjects}</span> môn học
        `;
    }
    
    const prevBtn = document.querySelector('.pagination-btn.prev');
    const nextBtn = document.querySelector('.pagination-btn.next');
    if (prevBtn) prevBtn.disabled = currentSubjectPage === 1;
    if (nextBtn) nextBtn.disabled = currentSubjectPage === totalPages || totalPages === 0;
    
    // Cập nhật phân trang buttons
    const paginationContainer = document.querySelector('.pagination');
    if (paginationContainer && totalPages > 0) {
        let pageButtons = '';
        for (let i = 1; i <= Math.min(totalPages, 5); i++) {
            pageButtons += `<button class="pagination-page ${i === currentSubjectPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
        }
        const existingPages = paginationContainer.querySelectorAll('.pagination-page:not(.prev):not(.next)');
        existingPages.forEach(el => el.remove());
        
        const prevBtnEl = paginationContainer.querySelector('.prev');
        const nextBtnEl = paginationContainer.querySelector('.next');
        if (prevBtnEl && nextBtnEl) {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = pageButtons;
            while (tempDiv.firstChild) {
                paginationContainer.insertBefore(tempDiv.firstChild, nextBtnEl);
            }
        }
        
        document.querySelectorAll('.pagination-page[data-page]').forEach(btn => {
            btn.onclick = () => {
                currentSubjectPage = parseInt(btn.dataset.page);
                renderSubjects();
            };
        });
    }
}

// ========== SEARCH & FILTER ==========
function handleSubjectSearch() {
    const searchInput = document.getElementById('subject-search-input');
    if (searchInput) {
        searchTerm = searchInput.value.toLowerCase();
        currentSubjectPage = 1;
        renderSubjects();
    }
}

function handleDepartmentFilter() {
    const filterSelect = document.getElementById('department-filter');
    if (filterSelect) {
        filterDepartment = filterSelect.value;
        currentSubjectPage = 1;
        renderSubjects();
    }
}

// ========== TAB SWITCHING ==========
function switchTab(tabId) {
    currentTab = tabId;
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tab === tabId) btn.classList.add('active');
    });
    
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    const activeTab = document.getElementById(`${tabId}-tab`);
    if (activeTab) activeTab.classList.add('active');
    
    // Cập nhật nút action
    const tabAddBtn = document.getElementById('tab-add-new');
    if (tabAddBtn) {
        const actions = {
            departments: { icon: 'apartment', text: 'Thêm Khoa' },
            subjects: { icon: 'menu_book', text: 'Thêm Môn học' },
            curriculum: { icon: 'calendar_clock', text: 'Tạo Chương trình' },
            reports: { icon: 'insights', text: 'Tạo Báo cáo' }
        };
        const action = actions[tabId];
        if (action) {
            tabAddBtn.innerHTML = `<span class="material-symbols-outlined">${action.icon}</span> ${action.text}`;
        }
    }
}

// ========== EVENT LISTENERS ==========
function setupEventListeners() {
    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    
    // Subject search
    const searchInput = document.getElementById('subject-search-input');
    if (searchInput) {
        let timeout;
        searchInput.addEventListener('input', () => {
            clearTimeout(timeout);
            timeout = setTimeout(handleSubjectSearch, 300);
        });
    }
    
    // Department filter
    const filterSelect = document.getElementById('department-filter');
    if (filterSelect) {
        filterSelect.addEventListener('change', handleDepartmentFilter);
    }
    
    // Rows per page
    const rowsPerPage = document.getElementById('rows-per-page');
    if (rowsPerPage) {
        rowsPerPage.addEventListener('change', (e) => {
            itemsPerPage = parseInt(e.target.value);
            currentSubjectPage = 1;
            renderSubjects();
        });
    }
    
    // Pagination buttons
    const prevBtn = document.querySelector('.pagination-btn.prev');
    const nextBtn = document.querySelector('.pagination-btn.next');
    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            if (currentSubjectPage > 1) {
                currentSubjectPage--;
                renderSubjects();
            }
        });
    }
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            const total = getFilteredSubjects().length;
            const totalPages = Math.ceil(total / itemsPerPage);
            if (currentSubjectPage < totalPages) {
                currentSubjectPage++;
                renderSubjects();
            }
        });
    }
    
    // Add faculty button
    const addFacultyBtn = document.getElementById('add-faculty-btn');
    if (addFacultyBtn) {
        addFacultyBtn.addEventListener('click', () => showNotification('Tính năng đang phát triển', 'info'));
    }
    
    // Tab add button
    const tabAddBtn = document.getElementById('tab-add-new');
    if (tabAddBtn) {
        tabAddBtn.addEventListener('click', () => {
            if (currentTab === 'departments') {
                showNotification('Tính năng thêm khoa đang phát triển', 'info');
            } else if (currentTab === 'subjects') {
                showNotification('Tính năng thêm môn học đang phát triển', 'info');
            } else {
                showNotification('Tính năng đang phát triển', 'info');
            }
        });
    }
    
    // Refresh button
    const refreshBtn = document.getElementById('tab-refresh');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', async () => {
            if (currentTab === 'departments') {
                await loadDepartments();
            } else if (currentTab === 'subjects') {
                await loadSubjects();
            }
            showNotification('Đã làm mới dữ liệu', 'success');
        });
    }
    
    // Export button
    const exportBtn = document.getElementById('export-data-btn');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => showNotification('Tính năng xuất dữ liệu đang phát triển', 'info'));
    }
    
    // Quick actions
    const importBtn = document.getElementById('import-departments');
    const exportReportBtn = document.getElementById('export-report');
    const manageHeadsBtn = document.getElementById('manage-heads');
    const systemAuditBtn = document.getElementById('system-audit');
    
    if (importBtn) importBtn.addEventListener('click', () => showNotification('Tính năng import đang phát triển', 'info'));
    if (exportReportBtn) exportReportBtn.addEventListener('click', () => showNotification('Tính năng xuất báo cáo đang phát triển', 'info'));
    if (manageHeadsBtn) manageHeadsBtn.addEventListener('click', () => showNotification('Tính năng quản lý trưởng khoa đang phát triển', 'info'));
    if (systemAuditBtn) systemAuditBtn.addEventListener('click', () => showNotification('Tính năng kiểm tra hệ thống đang phát triển', 'info'));
    
    // Chart period change
    const chartSelect = document.getElementById('chart-period');
    if (chartSelect) {
        chartSelect.addEventListener('change', (e) => console.log('Chart period:', e.target.value));
    }
    
    // Logout
    const logoutBtn = document.getElementById('logout-button');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if (confirm('Bạn có chắc muốn đăng xuất?')) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/pages/auth/login.html';
            }
        });
    }
    
    // Create curriculum button
    const createCurriculumBtn = document.getElementById('create-curriculum-btn');
    if (createCurriculumBtn) {
        createCurriculumBtn.addEventListener('click', () => showNotification('Tính năng đang phát triển', 'info'));
    }
    
    // Generate report button
    const generateReportBtn = document.getElementById('generate-report-btn');
    if (generateReportBtn) {
        generateReportBtn.addEventListener('click', () => showNotification('Tính năng đang phát triển', 'info'));
    }
}

// ========== INIT ==========
async function init() {
    console.log('Initializing Department Management...');
    setupEventListeners();
    await loadDepartments();
    await loadSubjects();
    renderSubjects();
}

document.addEventListener('DOMContentLoaded', init);