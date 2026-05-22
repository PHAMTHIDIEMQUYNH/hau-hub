/**
 * Forum Management - TÍCH HỢP API THẬT
 */

// ========== CẤU HÌNH API ==========
const API_BASE = '/api/admin';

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
    
    if (method !== 'DELETE') return await response.json();
    return null;
}

// ========== API CALLS ==========
async function getAllTopics(page = 0, size = 100) {
    return await callAPI(`/forum/topics?page=${page}&size=${size}`);
}

async function getTopicDetail(topicId) {
    return await callAPI(`/forum/topics/${topicId}`);
}

async function deleteTopic(topicId) {
    return await callAPI(`/forum/topics/${topicId}`, 'DELETE');
}

async function approveTopic(topicId) {
    return await callAPI(`/forum/topics/${topicId}/approve`, 'PUT');
}

async function getForumStats() {
    return await callAPI('/forum/stats');
}

async function getViolationTrends() {
    return await callAPI('/forum/trends');
}

async function blockUser(userId) {
    return await callAPI(`/forum/users/${userId}/block`, 'POST');
}

async function unblockUser(userId) {
    return await callAPI(`/forum/users/${userId}/unblock`, 'POST');
}

// ========== CLASS FORUM MANAGEMENT ==========
class ForumManagement {
    constructor() {
        this.currentPage = 1;
        this.itemsPerPage = 5;
        this.filterType = 'all';
        this.filterStatus = 'all';
        this.searchTerm = '';
        this.reports = [];
        this.selectedReportId = null;
        this.selectedAction = null;
        
        this.init();
    }

    async init() {
        await this.loadReports();
        this.setupEventListeners();
    }

    async loadReports() {
        try {
            const data = await getAllTopics(0, 100);
            this.reports = data.content || [];
            this.updateStats();
            this.updateTrends();
            this.renderReports();
            this.updatePagination();
        } catch (error) {
            console.error('Error loading reports:', error);
            this.showNotification('Không thể tải danh sách bài viết', 'error');
        }
    }

    updateStats() {
        const total = this.reports.length;
        const pending = this.reports.filter(r => !r.isApproved && !r.isDeleted).length;
        const approved = this.reports.filter(r => r.isApproved && !r.isDeleted).length;
        const deleted = this.reports.filter(r => r.isDeleted).length;
        
        const pendingEl = document.getElementById('pending-count');
        const resolvedEl = document.getElementById('resolved-count');
        const accuracyEl = document.getElementById('accuracy-rate');
        
        if (pendingEl) pendingEl.textContent = pending;
        if (resolvedEl) resolvedEl.textContent = approved;
        if (accuracyEl) accuracyEl.textContent = total > 0 ? Math.round((approved / total) * 100) : 0;
        
        const pendingFooter = document.querySelector('.violation-stat-card.pending .violation-stat-footer');
        if (pendingFooter) pendingFooter.innerHTML = `<span class="trend-up">${pending} bài viết</span>`;
        
        const resolvedFooter = document.querySelector('.violation-stat-card.resolved .violation-stat-footer');
        if (resolvedFooter) resolvedFooter.innerHTML = `<span class="trend-up">${approved} bài</span>`;
        
        const accuracyFooter = document.querySelector('.violation-stat-card.accuracy .violation-stat-footer');
        if (accuracyFooter) accuracyFooter.innerHTML = `<span class="trend-stable">● ${total > 0 ? Math.round((approved / total) * 100) : 0}%</span>`;
    }

    updateTrends() {
        const trendsContainer = document.getElementById('trends-container');
        if (!trendsContainer) return;
        
        const total = this.reports.length;
        const pending = this.reports.filter(r => !r.isApproved && !r.isDeleted).length;
        const approved = this.reports.filter(r => r.isApproved && !r.isDeleted).length;
        
        trendsContainer.innerHTML = `
            <div class="trend-item">
                <div class="trend-info">
                    <span>Chờ duyệt</span>
                    <span class="trend-value primary">${total > 0 ? Math.round((pending / total) * 100) : 0}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill primary" style="width: ${total > 0 ? (pending / total) * 100 : 0}%"></div>
                </div>
            </div>
            <div class="trend-item">
                <div class="trend-info">
                    <span>Đã duyệt</span>
                    <span class="trend-value success">${total > 0 ? Math.round((approved / total) * 100) : 0}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill success" style="width: ${total > 0 ? (approved / total) * 100 : 0}%"></div>
                </div>
            </div>
        `;
    }

    getFilteredReports() {
        let filtered = [...this.reports];
        
        if (this.filterType !== 'all') {
            if (this.filterType === 'pending') {
                filtered = filtered.filter(r => !r.isApproved && !r.isDeleted);
            } else if (this.filterType === 'approved') {
                filtered = filtered.filter(r => r.isApproved && !r.isDeleted);
            } else if (this.filterType === 'deleted') {
                filtered = filtered.filter(r => r.isDeleted);
            }
        }
        
        if (this.filterStatus !== 'all') {
            if (this.filterStatus === 'pending') {
                filtered = filtered.filter(r => !r.isApproved && !r.isDeleted);
            } else if (this.filterStatus === 'approved') {
                filtered = filtered.filter(r => r.isApproved && !r.isDeleted);
            } else if (this.filterStatus === 'deleted') {
                filtered = filtered.filter(r => r.isDeleted);
            }
        }
        
        if (this.searchTerm) {
            const term = this.searchTerm.toLowerCase();
            filtered = filtered.filter(r => 
                (r.title || '').toLowerCase().includes(term) ||
                (r.author?.fullName || '').toLowerCase().includes(term)
            );
        }
        
        return filtered;
    }

    getStatusText(report) {
        if (report.isDeleted) return 'Đã xóa';
        if (report.isApproved) return 'Đã duyệt';
        return 'Chờ duyệt';
    }

    getStatusClass(report) {
        if (report.isDeleted) return 'deleted';
        if (report.isApproved) return 'approved';
        return 'pending';
    }

    getTimeAgo(dateString) {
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

    getAvatarInitials(name) {
        if (!name) return 'U';
        return name.split(' ').map(part => part[0]).join('').toUpperCase().substring(0, 2);
    }

    escapeHtml(str) {
        if (!str) return '';
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    getPaginatedReports() {
        const filtered = this.getFilteredReports();
        const start = (this.currentPage - 1) * this.itemsPerPage;
        return filtered.slice(start, start + this.itemsPerPage);
    }

    renderReports() {
        const tbody = document.getElementById('reports-table-body');
        const reports = this.getPaginatedReports();
        
        if (!tbody) return;
        
        if (reports.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-row">
                    <td colspan="4" style="text-align: center; padding: 60px;">
                        <div style="display: flex; flex-direction: column; align-items: center; gap: 12px;">
                            <span class="material-symbols-outlined" style="font-size: 48px; color: #94a3b8;">check_circle</span>
                            <p style="color: #64748b;">Không có bài viết nào</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }
        
        tbody.innerHTML = reports.map(report => this.createReportRow(report)).join('');
        this.attachRowEventListeners();
    }

   createReportRow(report) {
    const statusClass = this.getStatusClass(report);
    const statusText = this.getStatusText(report);
    const timeAgo = this.getTimeAgo(report.createdAt);
    const authorName = report.author?.fullName || 'Người dùng';
    const isPending = !report.isApproved && !report.isDeleted;
    
    return `
        <tr class="report-item ${statusClass}" data-report-id="${report.id}">
            <td class="report-content-cell" style="padding: 16px;">
                <div class="report-content ${statusClass}">
                    <div class="report-title" style="font-weight: 600; margin-bottom: 8px;">${this.escapeHtml(report.title || 'Không có tiêu đề')}</div>
                    <div class="report-meta" style="display: flex; align-items: center; gap: 12px;">
                        <div class="user-avatar" style="width: 32px; height: 32px; border-radius: 50%; background: #0A2463; display: inline-flex; align-items: center; justify-content: center; color: white; font-weight: bold;">${this.getAvatarInitials(authorName)}</div>
                        <div class="meta-details">
                            <span class="user-name" style="font-weight: 500;">${this.escapeHtml(authorName)}</span>
                            <span class="report-time" style="font-size: 0.75rem; color: #64748b; display: block;">${timeAgo}</span>
                        </div>
                    </div>
                </div>
            </td>
            <td class="status-cell" style="text-align: center; vertical-align: middle;">
                <span class="violation-tag ${statusClass}" style="display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 0.75rem; font-weight: 500; background: ${statusClass === 'approved' ? '#dcfce7' : statusClass === 'deleted' ? '#fee2e2' : '#fed7aa'}; color: ${statusClass === 'approved' ? '#166534' : statusClass === 'deleted' ? '#991b1b' : '#92400e'};">${statusText}</span>
            </td>
            <td class="id-cell" style="text-align: center; vertical-align: middle;">
                <span style="font-weight: 600; color: #0f172a;">${report.id}</span>
            </td>
            <td class="actions-cell" style="text-align: right; vertical-align: middle;">
                ${isPending ? `
                <div class="action-buttons" style="display: flex; justify-content: flex-end; gap: 8px;">
                    <button class="action-btn approve" data-report-id="${report.id}" title="Duyệt bài" style="background: none; border: none; cursor: pointer; padding: 6px; border-radius: 6px;">
                        <span class="material-symbols-outlined" style="font-size: 20px; color: #10b981;">check_circle</span>
                    </button>
                    <button class="action-btn delete" data-report-id="${report.id}" title="Xóa bài viết" style="background: none; border: none; cursor: pointer; padding: 6px; border-radius: 6px;">
                        <span class="material-symbols-outlined" style="font-size: 20px; color: #ef4444;">delete</span>
                    </button>
                    <button class="action-btn block" data-report-id="${report.id}" title="Khóa người dùng" style="background: none; border: none; cursor: pointer; padding: 6px; border-radius: 6px;">
                        <span class="material-symbols-outlined" style="font-size: 20px; color: #f59e0b;">block</span>
                    </button>
                    <button class="action-btn review" data-report-id="${report.id}" title="Xem chi tiết" style="background: none; border: none; cursor: pointer; padding: 6px; border-radius: 6px;">
                        <span class="material-symbols-outlined" style="font-size: 20px; color: #0A2463;">visibility</span>
                    </button>
                </div>
                ` : `
                <div class="action-buttons" style="display: flex; justify-content: flex-end; gap: 8px;">
                    <button class="action-btn review" data-report-id="${report.id}" title="Xem chi tiết" style="background: none; border: none; cursor: pointer; padding: 6px; border-radius: 6px;">
                        <span class="material-symbols-outlined" style="font-size: 20px; color: #0A2463;">visibility</span>
                    </button>
                    ${!report.isDeleted ? `<button class="action-btn delete" data-report-id="${report.id}" title="Xóa bài viết" style="background: none; border: none; cursor: pointer; padding: 6px; border-radius: 6px;">
                        <span class="material-symbols-outlined" style="font-size: 20px; color: #ef4444;">delete</span>
                    </button>` : ''}
                </div>
                `}
            </td>
        </tr>
    `;
}

    updatePagination() {
        const totalItems = this.getFilteredReports().length;
        const totalPages = Math.ceil(totalItems / this.itemsPerPage);
        
        const currentPageSpan = document.getElementById('current-page');
        const totalPagesSpan = document.getElementById('total-pages');
        const prevBtn = document.getElementById('prev-page');
        const nextBtn = document.getElementById('next-page');
        const paginationContainer = document.getElementById('pagination-buttons');
        
        if (currentPageSpan) currentPageSpan.textContent = this.currentPage;
        if (totalPagesSpan) totalPagesSpan.textContent = totalPages || 1;
        if (prevBtn) prevBtn.disabled = this.currentPage === 1;
        if (nextBtn) nextBtn.disabled = this.currentPage === totalPages || totalPages === 0;
        
        if (paginationContainer && totalPages > 0) {
            let buttonsHtml = '';
            const maxVisible = 3;
            let startPage = Math.max(1, this.currentPage - Math.floor(maxVisible / 2));
            let endPage = Math.min(totalPages, startPage + maxVisible - 1);
            
            if (endPage - startPage < maxVisible - 1) {
                startPage = Math.max(1, endPage - maxVisible + 1);
            }
            
            for (let i = startPage; i <= endPage; i++) {
                buttonsHtml += `<button class="page-btn ${i === this.currentPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
            }
            paginationContainer.innerHTML = buttonsHtml;
            
            document.querySelectorAll('#pagination-buttons .page-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const page = parseInt(btn.dataset.page);
                    if (page) {
                        this.currentPage = page;
                        this.renderReports();
                        this.updatePagination();
                    }
                });
            });
        }
    }

    async handleViewReport(reportId) {
        try {
            const report = await getTopicDetail(reportId);
            this.showReportDetailModal(report);
        } catch (error) {
            this.showNotification('Không thể tải chi tiết bài viết', 'error');
        }
    }

    showReportDetailModal(report) {
        const modalContent = document.getElementById('report-detail-content');
        if (!modalContent) return;
        
        const statusText = this.getStatusText(report);
        const statusClass = this.getStatusClass(report);
        const timeAgo = this.getTimeAgo(report.createdAt);
        const authorName = report.author?.fullName || 'Người dùng';
        const userCode = report.author?.userCode || '';
        const isPending = !report.isApproved && !report.isDeleted;
        const createdAt = report.createdAt ? new Date(report.createdAt).toLocaleString('vi-VN') : 'Không rõ';
        
        modalContent.innerHTML = `
            <div class="report-detail-view" style="padding: 0;">
                <!-- Header -->
                <div class="report-detail-header" style="padding: 20px 24px; border-bottom: 1px solid #eef2f6; background: #f8fafc;">
                    <h3 class="report-detail-title" style="margin: 0 0 8px 0; font-size: 1.25rem; font-weight: 600; color: #0f172a;">${this.escapeHtml(report.title || 'Không có tiêu đề')}</h3>
                    <div class="report-detail-meta" style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <div style="width: 32px; height: 32px; border-radius: 50%; background: #0A2463; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;">${this.getAvatarInitials(authorName)}</div>
                            <div>
                                <div style="font-weight: 500;">${this.escapeHtml(authorName)}</div>
                                <div style="font-size: 0.7rem; color: #64748b;">${this.escapeHtml(userCode)}</div>
                            </div>
                        </div>
                        <div style="width: 1px; height: 24px; background: #e2e8f0;"></div>
                        <div><span style="color: #64748b;">📅</span> ${timeAgo}</div>
                        <div style="width: 1px; height: 24px; background: #e2e8f0;"></div>
                        <div class="status-indicator ${statusClass}" style="display: inline-flex; align-items: center; gap: 6px;">
                            <span class="status-dot" style="width: 8px; height: 8px; border-radius: 50%; background: ${statusClass === 'approved' ? '#10b981' : statusClass === 'deleted' ? '#ef4444' : '#f59e0b'}"></span>
                            <span class="status-text">${statusText}</span>
                        </div>
                    </div>
                </div>
                
                <!-- Body -->
                <div class="report-detail-content" style="padding: 20px 24px;">
                    <!-- Nội dung bài viết -->
                    <div style="margin-bottom: 24px;">
                        <h4 style="margin: 0 0 8px 0; font-size: 0.875rem; font-weight: 600; color: #0f172a;">Nội dung bài viết</h4>
                        <div style="background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #eef2f6;">
                            <p style="margin: 0; line-height: 1.5; color: #334155; white-space: pre-wrap;">${this.escapeHtml(report.content || 'Không có nội dung')}</p>
                        </div>
                    </div>
                    
                    <!-- Thông tin bổ sung - Dạng bảng căn chỉnh -->
                    <div style="margin-bottom: 24px;">
                        <h4 style="margin: 0 0 8px 0; font-size: 0.875rem; font-weight: 600; color: #0f172a;">Thông tin bổ sung</h4>
                        <div style="display: grid; grid-template-columns: 100px 1fr; gap: 12px; background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #eef2f6;">
                            <div style="font-weight: 500; color: #475569;">Người tạo</div>
                            <div>${this.escapeHtml(authorName)} (${this.escapeHtml(userCode)})</div>
                            
                            <div style="font-weight: 500; color: #475569;">Thời gian tạo</div>
                            <div>${createdAt}</div>
                            
                            <div style="font-weight: 500; color: #475569;">ID bài viết</div>
                            <div>${report.id}</div>
                            
                            <div style="font-weight: 500; color: #475569;">Lượt xem</div>
                            <div>${report.viewCount || 0}</div>
                            
                            <div style="font-weight: 500; color: #475569;">Trạng thái</div>
                            <div>${statusText}</div>
                        </div>
                    </div>
                </div>
                
                <!-- Actions -->
                ${isPending ? `
                <div class="report-actions" style="display: flex; justify-content: flex-end; gap: 12px; padding: 16px 24px; border-top: 1px solid #eef2f6; background: #f8fafc;">
                    <button id="approve-report" style="padding: 8px 20px; border-radius: 8px; background: #10b981; border: none; color: white; cursor: pointer; font-weight: 500;">Duyệt bài</button>
                    <button id="delete-report" style="padding: 8px 20px; border-radius: 8px; background: #ef4444; border: none; color: white; cursor: pointer; font-weight: 500;">Xóa bài</button>
                    <button id="block-user" style="padding: 8px 20px; border-radius: 8px; background: #f59e0b; border: none; color: white; cursor: pointer; font-weight: 500;">Khóa người dùng</button>
                </div>
                ` : `
                <div class="report-actions" style="display: flex; justify-content: flex-end; gap: 12px; padding: 16px 24px; border-top: 1px solid #eef2f6; background: #f8fafc;">
                    ${!report.isDeleted ? `<button id="delete-report" style="padding: 8px 20px; border-radius: 8px; background: #ef4444; border: none; color: white; cursor: pointer; font-weight: 500;">Xóa bài</button>` : ''}
                </div>
                `}
            </div>
        `;
        
        this.showModal('report-detail-modal');
        
        // Gắn sự kiện cho các nút trong modal
        const approveBtn = document.getElementById('approve-report');
        const deleteBtn = document.getElementById('delete-report');
        const blockBtn = document.getElementById('block-user');
        
        if (approveBtn) approveBtn.onclick = () => this.handleApproveReport(report.id);
        if (deleteBtn) deleteBtn.onclick = () => this.showActionConfirmation('delete', report.id);
        if (blockBtn) blockBtn.onclick = () => this.showActionConfirmation('block', report.id);
    }

    async handleApproveReport(reportId) {
        await approveTopic(reportId);
        this.showNotification('Đã duyệt bài viết thành công', 'success');
        this.closeModal('report-detail-modal');
        await this.loadReports();
    }

    async handleDeleteReport(reportId) {
        await deleteTopic(reportId);
        this.showNotification('Đã xóa bài viết', 'success');
        this.closeModal('report-detail-modal');
        await this.loadReports();
    }

    async handleBlockUser(userId) {
        await blockUser(userId);
        this.showNotification('Đã khóa người dùng', 'success');
        this.closeModal('report-detail-modal');
        await this.loadReports();
    }

    showActionConfirmation(action, reportId) {
        this.selectedReportId = reportId;
        this.selectedAction = action;
        const report = this.reports.find(r => r.id == reportId);
        
        let message = '';
        let title = '';
        let iconColor = '#f59e0b';
        
        if (action === 'delete') {
            title = 'Xóa bài viết';
            message = `Bạn có chắc chắn muốn xóa bài viết "${report?.title || 'này'}"? Hành động này không thể hoàn tác.`;
            iconColor = '#ef4444';
        } else if (action === 'block') {
            const userName = report?.author?.fullName || 'người dùng này';
            title = 'Khóa người dùng';
            message = `Bạn có chắc chắn muốn khóa người dùng "${userName}"? Người dùng này sẽ không thể đăng bài.`;
            iconColor = '#f59e0b';
        }
        
        const modalTitle = document.querySelector('#action-modal .modal-title');
        const actionIcon = document.getElementById('action-icon');
        const actionMessage = document.getElementById('action-message');
        
        if (modalTitle) modalTitle.textContent = title;
        if (actionIcon) {
            actionIcon.textContent = action === 'delete' ? 'delete_forever' : 'block';
            actionIcon.style.color = iconColor;
        }
        if (actionMessage) actionMessage.textContent = message;
        
        this.showModal('action-modal');
    }

    async confirmAction() {
        if (!this.selectedReportId || !this.selectedAction) return;
        
        if (this.selectedAction === 'delete') {
            await deleteTopic(this.selectedReportId);
            this.showNotification('Đã xóa bài viết thành công', 'success');
        } else if (this.selectedAction === 'block') {
            const report = this.reports.find(r => r.id == this.selectedReportId);
            const userId = report?.author?.id;
            if (userId) {
                await blockUser(userId);
                this.showNotification('Đã khóa người dùng thành công', 'success');
            }
        }
        
        this.closeModal('action-modal');
        await this.loadReports();
        
        this.selectedReportId = null;
        this.selectedAction = null;
    }

    async handleRefreshReports() {
        await this.loadReports();
        this.showNotification('Đã làm mới danh sách', 'success');
    }

    handleExportReports() {
        const reports = this.getFilteredReports();
        const csvContent = this.convertToCSV(reports);
        this.downloadCSV(csvContent, 'hauhub-posts.csv');
        this.showNotification('Đã xuất danh sách thành công', 'success');
    }

    convertToCSV(reports) {
        const headers = ['ID', 'Tiêu đề', 'Tác giả', 'Mã số', 'Trạng thái', 'Ngày tạo', 'Lượt xem'];
        const rows = reports.map(r => [
            r.id,
            r.title || '',
            r.author?.fullName || '',
            r.author?.userCode || '',
            this.getStatusText(r),
            r.createdAt ? new Date(r.createdAt).toLocaleDateString('vi-VN') : '',
            r.viewCount || 0
        ]);
        return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    }

    downloadCSV(content, filename) {
        const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    handleSearch() {
        const searchInput = document.getElementById('report-search');
        if (searchInput) {
            this.searchTerm = searchInput.value;
            this.currentPage = 1;
            this.renderReports();
            this.updatePagination();
        }
    }

    showModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'flex';
            document.body.style.overflow = 'hidden';
        }
    }

    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.style.display = 'none';
            document.body.style.overflow = 'auto';
        }
    }

    showNotification(message, type = 'info') {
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

    setupEventListeners() {
        const refreshBtn = document.getElementById('refresh-reports-btn');
        const exportBtn = document.getElementById('export-reports-btn');
        const typeFilter = document.getElementById('violation-type-filter');
        const statusFilter = document.getElementById('report-status-filter');
        const searchInput = document.getElementById('report-search');
        const prevBtn = document.getElementById('prev-page');
        const nextBtn = document.getElementById('next-page');
        const cancelAction = document.getElementById('cancel-action');
        const confirmAction = document.getElementById('confirm-action');
        const closeReportModal = document.getElementById('close-report-modal');
        const closeActionModal = document.getElementById('close-action-modal');
        const logoutBtn = document.getElementById('logout-button');
        
        if (refreshBtn) refreshBtn.onclick = () => this.handleRefreshReports();
        if (exportBtn) exportBtn.onclick = () => this.handleExportReports();
        if (logoutBtn) logoutBtn.onclick = () => {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/pages/auth/login.html';
        };
        
        if (typeFilter) {
            typeFilter.onchange = (e) => {
                this.filterType = e.target.value;
                this.currentPage = 1;
                this.renderReports();
                this.updatePagination();
            };
        }
        
        if (statusFilter) {
            statusFilter.onchange = (e) => {
                this.filterStatus = e.target.value;
                this.currentPage = 1;
                this.renderReports();
                this.updatePagination();
            };
        }
        
        if (searchInput) {
            let searchTimeout;
            searchInput.oninput = () => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => this.handleSearch(), 300);
            };
        }
        
        if (prevBtn) {
            prevBtn.onclick = () => {
                if (this.currentPage > 1) {
                    this.currentPage--;
                    this.renderReports();
                    this.updatePagination();
                }
            };
        }
        
        if (nextBtn) {
            nextBtn.onclick = () => {
                const totalItems = this.getFilteredReports().length;
                const totalPages = Math.ceil(totalItems / this.itemsPerPage);
                if (this.currentPage < totalPages) {
                    this.currentPage++;
                    this.renderReports();
                    this.updatePagination();
                }
            };
        }
        
        if (cancelAction) cancelAction.onclick = () => this.closeModal('action-modal');
        if (confirmAction) confirmAction.onclick = () => this.confirmAction();
        if (closeReportModal) closeReportModal.onclick = () => this.closeModal('report-detail-modal');
        if (closeActionModal) closeActionModal.onclick = () => this.closeModal('action-modal');
        
        window.onclick = (e) => {
            if (e.target.classList.contains('modal')) {
                e.target.style.display = 'none';
                document.body.style.overflow = 'auto';
            }
        };
    }

    attachRowEventListeners() {
        document.querySelectorAll('.action-btn.review').forEach(btn => {
            btn.onclick = () => this.handleViewReport(btn.dataset.reportId);
        });
        
        document.querySelectorAll('.action-btn.approve').forEach(btn => {
            btn.onclick = () => this.handleApproveReport(btn.dataset.reportId);
        });
        
        document.querySelectorAll('.action-btn.delete').forEach(btn => {
            btn.onclick = () => this.showActionConfirmation('delete', btn.dataset.reportId);
        });
        
        document.querySelectorAll('.action-btn.block').forEach(btn => {
            btn.onclick = () => this.showActionConfirmation('block', btn.dataset.reportId);
        });
        
        document.querySelectorAll('.text-link').forEach(btn => {
            btn.onclick = () => this.handleViewReport(btn.dataset.reportId);
        });
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    new ForumManagement();
});