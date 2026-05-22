/**
 * Admin Dashboard JavaScript - TÍCH HỢP API THẬT
 */

document.addEventListener('DOMContentLoaded', function() {
    
    // Lấy token từ localStorage
    function getAuthToken() {
        return localStorage.getItem('token');
    }

    // Helper gọi API
    async function callAPI(endpoint, method = 'GET', body = null) {
        const token = getAuthToken();
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        };
        
        const options = {
            method: method,
            headers: headers
        };
        
        if (body) {
            options.body = JSON.stringify(body);
        }
        
        const response = await fetch(`/api/admin/management${endpoint}`, options);
        
        if (!response.ok) {
            if (response.status === 401) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/pages/auth/login.html';
            }
            throw new Error(`HTTP ${response.status}`);
        }
        
        return response.json();
    }
    
    // Helper: Escape HTML
    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    
    // Animate counter
    function animateCounter(element, target) {
        const current = parseInt(element.textContent.replace(/,/g, '')) || 0;
        if (current === target) return;
        
        const increment = Math.ceil(Math.abs(target - current) / 50);
        let count = current;
        const isIncreasing = target > current;
        
        const timer = setInterval(() => {
            if (isIncreasing) {
                count += increment;
                if (count >= target) {
                    count = target;
                    clearInterval(timer);
                }
            } else {
                count -= increment;
                if (count <= target) {
                    count = target;
                    clearInterval(timer);
                }
            }
            element.textContent = count.toLocaleString();
        }, 30);
    }
    
    // Show notification
    function showNotification(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = 'custom-toast';
        toast.style.cssText = `
            position: fixed; bottom: 20px; right: 20px; z-index: 9999;
            padding: 10px 20px; border-radius: 8px; color: white;
            background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#136dec'};
            animation: fadeIn 0.3s ease;
        `;
        toast.innerText = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }
    
    // Load Dashboard Data
    async function loadDashboardData() {
        try {
            // Gọi API lấy thống kê
            const statsData = await callAPI('/stats/summary');
            console.log('Stats data:', statsData);
            
            // Cập nhật 4 ô KPI
            const totalUsersEl = document.getElementById('totalUsers');
            const totalPostsEl = document.getElementById('totalPosts');
            const totalSubjectsEl = document.getElementById('totalSubjects');
            const totalAiDocsEl = document.getElementById('totalAiDocs');
            
            if (totalUsersEl && statsData.totalUsers) animateCounter(totalUsersEl, statsData.totalUsers);
            if (totalPostsEl && statsData.totalPosts) animateCounter(totalPostsEl, statsData.totalPosts);
            if (totalSubjectsEl && statsData.totalSubjects) animateCounter(totalSubjectsEl, statsData.totalSubjects);
            if (totalAiDocsEl && statsData.totalAiDocs) animateCounter(totalAiDocsEl, statsData.totalAiDocs);
            
            // Cập nhật detail text
            const usersDetail = document.getElementById('usersDetail');
            const postsDetail = document.getElementById('postsDetail');
            const subjectsDetail = document.getElementById('subjectsDetail');
            const aiDocsDetail = document.getElementById('aiDocsDetail');
            
            if (usersDetail) usersDetail.textContent = `${statsData.totalUsers || 0} người dùng`;
            if (postsDetail) postsDetail.textContent = `${statsData.totalPosts || 0} bài viết`;
            if (subjectsDetail) subjectsDetail.textContent = `${statsData.totalSubjects || 0} môn học`;
            if (aiDocsDetail) aiDocsDetail.textContent = `${statsData.totalAiDocs || 0} tài liệu`;
            
            // Gọi API lấy danh sách user tích cực
            const activeUsers = await callAPI('/users/active');
            console.log('Active users:', activeUsers);
            
            // Cập nhật bảng người dùng
            updateActiveUsersTable(activeUsers);
            
            // Cập nhật activity log (mock data tạm thời)
            updateActivityLog();
            
        } catch (error) {
            console.error('Error loading dashboard data:', error);
            showNotification('Không thể tải dữ liệu dashboard', 'error');
        }
    }
    
    // Cập nhật bảng người dùng tích cực
   function updateActiveUsersTable(users) {
    const tableBody = document.getElementById('activeUsersTableBody');
    if (!tableBody) return;
    
    if (!users || users.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" style="text-align: center;">Không có dữ liệu</td></tr>';
        return;
    }
    
    tableBody.innerHTML = users.map((user, index) => {
        const avatarInitial = user.fullName ? user.fullName.charAt(0).toUpperCase() : 'U';
        
        // SỬA: So sánh trực tiếp với giá trị TIẾNG VIỆT từ API
        let userTypeDisplay = 'Sinh viên';
        if (user.userType === 'Giảng viên') {
            userTypeDisplay = 'Giảng viên';
        } else if (user.userType === 'Quản trị') {
            userTypeDisplay = 'Quản trị viên';
        } else {
            userTypeDisplay = 'Sinh viên';
        }
        
        const postCount = user.postCount || 0;
        const score = postCount * 10;
        
        return `
            <tr>
                <td>
                    <div class="stats-user-cell">
                        <div class="stats-user-avatar">${avatarInitial}</div>
                        <div class="stats-user-info">
                            <div class="stats-user-name">${escapeHtml(user.fullName || 'Unknown')}</div>
                            <div class="stats-user-role">${escapeHtml(user.userCode || '')}</div>
                        </div>
                    </div>
                </td>
                <td>${escapeHtml(userTypeDisplay)}</td>
                <td class="stats-text-center"><span class="stats-badge primary">${postCount}</span></td>
                <td class="stats-text-center"><span class="stats-badge success">${postCount * 2}</span></td>
                <td class="stats-text-right"><span class="stats-score">${score}</span></td>
            </tr>
        `;
    }).join('');
}
    
    // Cập nhật activity log
    function updateActivityLog() {
        const activityList = document.getElementById('activityList');
        if (!activityList) return;
        
        // Mock data tạm thời (có thể thay bằng API sau)
        const activities = [
            { type: 'success', icon: 'forum', text: 'Người dùng mới đăng ký tài khoản', time: '2 phút trước' },
            { type: 'info', icon: 'school', text: 'Cập nhật danh sách môn học mới', time: '15 phút trước' },
            { type: 'warning', icon: 'smart_toy', text: 'AI đã xử lý tài liệu mới', time: '1 giờ trước' },
            { type: 'info', icon: 'group', text: 'Admin đã thêm người dùng mới', time: '2 giờ trước' }
        ];
        
        activityList.innerHTML = activities.map(act => `
            <div class="stats-activity-item ${act.type}">
                <div class="stats-activity-icon">
                    <span class="material-symbols-outlined">${act.icon}</span>
                </div>
                <div class="stats-activity-content">
                    <div class="stats-activity-text">${escapeHtml(act.text)}</div>
                    <div class="stats-activity-time">${act.time}</div>
                </div>
            </div>
        `).join('');
    }
    
    // Khởi tạo charts (giữ nguyên từ thiết kế)
    function initCharts() {
        // Users chart
        const usersCtx = document.getElementById('stats-users-chart')?.getContext('2d');
        if (usersCtx) {
            new Chart(usersCtx, {
                type: 'line',
                data: { labels: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], datasets: [{ data: [65, 70, 68, 72, 75, 80, 85], borderColor: '#136dec', fill: false }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
            });
        }
        
        // Posts chart
        const postsCtx = document.getElementById('stats-posts-chart')?.getContext('2d');
        if (postsCtx) {
            new Chart(postsCtx, {
                type: 'line',
                data: { labels: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], datasets: [{ data: [45, 52, 48, 55, 60, 65, 70], borderColor: '#10b981', fill: false }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
            });
        }
        
        // Subjects chart
        const subjectsCtx = document.getElementById('stats-courses-chart')?.getContext('2d');
        if (subjectsCtx) {
            new Chart(subjectsCtx, {
                type: 'line',
                data: { labels: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], datasets: [{ data: [12, 15, 14, 16, 18, 20, 22], borderColor: '#f59e0b', fill: false }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
            });
        }
        
        // AI Docs chart
        const aiCtx = document.getElementById('stats-ai-docs-chart')?.getContext('2d');
        if (aiCtx) {
            new Chart(aiCtx, {
                type: 'line',
                data: { labels: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], datasets: [{ data: [8, 12, 10, 15, 18, 22, 25], borderColor: '#ef4444', fill: false }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
            });
        }
    }
    
    // Logout
    function initLogout() {
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/pages/auth/login.html';
            });
        }
    }
    
    // Export report
    function initExportModal() {
        const exportBtn = document.getElementById('stats-export-report-btn');
        const modal = document.getElementById('stats-export-modal');
        const closeModal = document.getElementById('stats-close-export-modal');
        const cancelBtn = document.getElementById('stats-cancel-export');
        const confirmBtn = document.getElementById('stats-confirm-export');
        
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                if (modal) modal.style.display = 'flex';
            });
        }
        
        const closeModalFn = () => {
            if (modal) modal.style.display = 'none';
        };
        
        if (closeModal) closeModal.addEventListener('click', closeModalFn);
        if (cancelBtn) cancelBtn.addEventListener('click', closeModalFn);
        if (confirmBtn) {
            confirmBtn.addEventListener('click', () => {
                showNotification('Đang tạo báo cáo...', 'info');
                setTimeout(() => {
                    closeModalFn();
                    showNotification('Báo cáo đã được tạo!', 'success');
                }, 1500);
            });
        }
        
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) closeModalFn();
            });
        }
    }
    
    // Initialize user info
    function initUserInfo() {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            try {
                const user = JSON.parse(userStr);
                const userNameEl = document.getElementById('adminName');
                if (userNameEl) userNameEl.textContent = user.fullName || user.username || 'Admin';
            } catch (e) {}
        }
    }
    
    // Initialize
    async function init() {
        console.log('Initializing Admin Dashboard...');
        initUserInfo();
        initLogout();
        initExportModal();
        initCharts();
        await loadDashboardData();
    }
    
    init();
});