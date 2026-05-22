// class-management.js - ĐÃ SỬA THEO ĐÚNG CẤU TRÚC API

// ==================== HELPER FUNCTIONS ====================
function getAuthToken() {
    return localStorage.getItem('token');
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function showNotification(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `fixed bottom-5 right-5 z-50 px-4 py-2 rounded-lg shadow-lg text-white ${type === 'success' ? 'bg-green-500' : type === 'error' ? 'bg-red-500' : 'bg-blue-500'}`;
    toast.innerText = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ==================== API CALL ====================
async function fetchMyClasses() {
    const token = getAuthToken();
    
    if (!token) {
        console.error('No token found');
        window.location.href = '/pages/auth/login.html';
        return [];
    }
    
    try {
        const response = await fetch('/api/learning/my-classes', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/pages/auth/login.html';
            return [];
        }
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        console.log('My classes:', data);
        return data;
        
    } catch (error) {
        console.error('Error fetching my classes:', error);
        showNotification('Không thể tải danh sách lớp học', 'error');
        return [];
    }
}

// ==================== RENDER FUNCTIONS ====================
async function renderMyClasses() {
    const container = document.getElementById('dynamicContent');
    
    // Show loading
    container.innerHTML = `<div class="loading-indicator"><span class="material-symbols-outlined animate-spin">refresh</span><p>Đang tải dữ liệu...</p></div>`;
    
    // Gọi API
    const myClasses = await fetchMyClasses();
    
    if (myClasses.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="text-align: center; padding: 3rem;">
                <span class="material-symbols-outlined" style="font-size: 4rem;">school</span>
                <p>Bạn chưa đăng ký lớp học nào</p>
            </div>
        `;
        updateStats([]);
        return;
    }
    
    // Render danh sách lớp với đúng field name từ API
    container.innerHTML = myClasses.map(c => `
        <div class="content-card" data-id="${c.classId}" data-type="class">
            <div class="card-header">
                <span class="card-code">${escapeHtml(c.courseClassCode || c.classCode || 'N/A')}</span>
                <span class="card-type registered">Đã đăng ký</span>
            </div>
            <h3 class="card-title">${escapeHtml(c.subjectName || c.name || 'Không có tên')}</h3>
            <div class="card-footer">
                <div class="card-meta">
                    <span><span class="material-symbols-outlined">person</span> ${escapeHtml(c.lecturerName || 'Đang cập nhật')}</span>
                    <span><span class="material-symbols-outlined">menu_book</span> ${escapeHtml(c.subjectCode || '')}</span>
                </div>
            </div>
        </div>
    `).join('');
    
    updateStats(myClasses);
    updateSchedule(myClasses);
}

// ==================== UPDATE STATS ====================
function updateStats(classes) {
    const totalClasses = classes.length;
    // Tạm thời để 0 vì API chưa trả về credits
    const totalCredits = 0;
    
    document.getElementById('totalClasses').textContent = totalClasses;
    document.getElementById('totalCredits').textContent = totalCredits;
    document.getElementById('scheduleCount').textContent = classes.length;
}

function updateSchedule(classes) {
    const scheduleContainer = document.querySelector('.faculty-list');
    if (!scheduleContainer) return;
    
    if (classes.length === 0) {
        scheduleContainer.innerHTML = `<div class="faculty-item"><span>Chưa có lịch học</span></div>`;
        return;
    }
    
    // Hiển thị danh sách các môn đã đăng ký
    scheduleContainer.innerHTML = classes.map(c => `
        <div class="faculty-item">
            <span class="faculty-dot" style="background: #136dec;"></span>
            <span>${escapeHtml(c.subjectName || c.subjectCode || 'Môn học')}</span>
        </div>
    `).join('');
}

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', async () => {
    // Đợi Header render xong
    setTimeout(async () => {
        await renderMyClasses();
    }, 100);
});