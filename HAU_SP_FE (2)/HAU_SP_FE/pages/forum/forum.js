// ============================================
// FORUM.JS - Diễn đàn thảo luận HauHub
// TÍCH HỢP API - GIỮ NGUYÊN GIAO DIỆN GỐC
// ============================================

// ========== CẤU HÌNH API ==========
const API_BASE = '/api/forums';
const ADMIN_API_BASE = '/api/admin';

function getAuthToken() {
    return localStorage.getItem('token');
}

async function callAPI(endpoint, method = 'GET', body = null, useAdmin = false) {
    const token = getAuthToken();
    if (!token) {
        window.location.href = '/pages/auth/login.html';
        throw new Error('No token');
    }
    const headers = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    };
    const options = { method, headers };
    if (body) options.body = JSON.stringify(body);
    
    const baseUrl = useAdmin ? ADMIN_API_BASE : API_BASE;
    const response = await fetch(`${baseUrl}${endpoint}`, options);
    
    if (response.status === 401) {
        localStorage.removeItem('token');
        window.location.href = '/pages/auth/login.html';
        throw new Error('Unauthorized');
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (method !== 'DELETE') {
        const data = await response.json();
        if (endpoint.includes('/topics') && !endpoint.includes('/trending') && data.content && data.content.length > 0) {
            console.log(`[API Debug] ${endpoint} - authorType sample:`, data.content[0].authorType);
        }
        return data;
    }
    return null;
}

// ========== DỮ LIỆU TỪ API ==========
let posts = [];
let commentsData = {};
let currentUser = null;
let currentPage = 0;
let totalPages = 0;
let totalElements = 0;
let currentFilter = 'all';
let currentDepartmentId = null;
let sortOrder = 'newest';
let currentCategoryId = null;
let activeMenuItem = null;
let currentSearchKeyword = null;

// ========== DOM Elements ==========
const createPostModal = document.getElementById('createPostModal');
const createPostBtn = document.getElementById('createPostBtnDesktop');
const closeModalBtn = document.getElementById('closeModalBtn');
const mobileFabBtn = document.getElementById('mobileFabBtn');
const postsContainer = document.getElementById('postsContainer');
const filterChips = document.querySelectorAll('.filter-chip');
const sortBtn = document.getElementById('sortBtn');
const saveDraftBtn = document.getElementById('saveDraftBtn');
const submitPostBtn = document.getElementById('submitPostBtn');
const postTitle = document.getElementById('postTitle');
const postContent = document.getElementById('postContent');
const postCategory = document.getElementById('postCategory');
const attachmentArea = document.getElementById('attachmentArea');
const fileUpload = document.getElementById('fileUpload');
const addTagBtn = document.getElementById('addTagBtn');
const draftTime = document.getElementById('draftTime');

// ========== HÀM TIỆN ÍCH ==========
function showNotification(message, type = 'info') {
    const oldNotification = document.querySelector('.notification');
    if (oldNotification) oldNotification.remove();
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `<span class="material-symbols-outlined">${type === 'success' ? 'check_circle' : type === 'error' ? 'error' : 'info'}</span><span>${message}</span>`;
    notification.style.cssText = `
        position: fixed; top: 80px; right: 1rem; padding: 0.75rem 1.25rem;
        border-radius: 0.75rem; background-color: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
        color: white; display: flex; align-items: center; gap: 0.5rem; z-index: 1000;
        font-size: 0.875rem; box-shadow: 0 4px 12px rgba(0,0,0,0.15); animation: slideIn 0.3s ease;
    `;
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatRelativeTime(dateString) {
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

function updateDraftTime() {
    if (draftTime) {
        const now = new Date();
        draftTime.textContent = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    }
    setTimeout(updateDraftTime, 60000);
}

function getCurrentUser() {
    const userStr = localStorage.getItem('user');
    if (userStr) {
        try {
            return JSON.parse(userStr);
        } catch(e) {}
    }
    return null;
}

// ========== PHÂN BIỆT GIẢNG VIÊN ==========
function isLecturer(userType) {
    return userType === 'Giảng viên' || userType === 'lecturer';
}

function getLecturerBadge() {
    return `<span class="lecturer-badge" style="display: inline-flex; align-items: center; gap: 0.25rem; background: #fef3c7; color: #d97706; font-size: 0.65rem; font-weight: 500; padding: 0.125rem 0.5rem; border-radius: 9999px; margin-left: 0.5rem;">
        <span class="material-symbols-outlined" style="font-size: 0.875rem;">school</span>
        <span>Giảng viên</span>
    </span>`;
}

// ========== API CALLS ==========
async function fetchTopics(page = 0, categoryId = null, departmentId = null, size = 10) {
    let url = `/topics?page=${page}&size=${size}`;
    if (categoryId && categoryId !== 'all') {
        url += `&categoryId=${categoryId}`;
    } else if (departmentId) {
        url += `&departmentId=${departmentId}`;
    }
    return await callAPI(url);
}

async function searchTopicsByKeyword(keyword, page = 0, size = 10) {
    const url = `/topics/search?keyword=${encodeURIComponent(keyword)}&page=${page}&size=${size}`;
    return await callAPI(url);
}

async function fetchTrendingTopics(limit = 5) {
    return await callAPI(`/topics/trending?limit=${limit}`);
}

async function fetchActiveUsers(limit = 5) {
    console.log('Active members feature coming soon');
    return [];
}

async function createNewTopic(title, content, categoryId) {
    return await callAPI('/topics', 'POST', { categoryId: parseInt(categoryId), title, content, isPinned: false });
}

async function updateTopic(topicId, title, content, categoryId) {
    return await callAPI(`/topics/${topicId}`, 'PUT', { title, content, categoryId });
}

async function deleteTopic(topicId) {
    return await callAPI(`/topics/${topicId}`, 'DELETE');
}

async function fetchTopicDetail(topicId) {
    return await callAPI(`/topics/${topicId}`);
}

async function fetchPosts(topicId) {
    return await callAPI(`/topics/${topicId}/posts`);
}

async function createNewPost(topicId, content, parentPostId = null) {
    const body = { content };
    if (parentPostId) body.parentPostId = parentPostId;
    return await callAPI(`/topics/${topicId}/posts`, 'POST', body);
}

async function likeTopic(topicId) {
    return await callAPI(`/topics/${topicId}/like`, 'POST');
}

async function createReply(postId, content) {
    return await callAPI(`/posts/${postId}/replies`, 'POST', { content });
}

async function fetchCategories() {
    return await callAPI('/categories');
}

async function fetchDepartments() {
    return await callAPI('/departments');
}

// ========== PHÂN TRANG ==========
function renderPagination() {
    const oldPagination = document.querySelector('.forum-pagination');
    if (oldPagination) oldPagination.remove();
    
    if (totalPages <= 1) return;
    
    const paginationDiv = document.createElement('div');
    paginationDiv.className = 'forum-pagination';
    paginationDiv.style.cssText = 'display: flex; justify-content: center; align-items: center; gap: 0.5rem; margin-top: 2rem; padding: 1rem 0;';
    
    let paginationHtml = '';
    paginationHtml += `<button class="pagination-nav-btn" id="prevPageBtn" ${currentPage === 0 ? 'disabled' : ''} style="padding: 0.5rem 1rem; border: 1px solid #e2e8f0; background: white; border-radius: 0.5rem; cursor: pointer; ${currentPage === 0 ? 'opacity: 0.5; cursor: not-allowed;' : ''}">‹ Trước</button>`;
    
    const maxVisible = 5;
    let startPage = Math.max(0, currentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages - 1, startPage + maxVisible - 1);
    if (endPage - startPage + 1 < maxVisible) {
        startPage = Math.max(0, endPage - maxVisible + 1);
    }
    
    if (startPage > 0) {
        paginationHtml += `<button class="pagination-page-btn" data-page="0" style="padding: 0.5rem 0.75rem; border: 1px solid #e2e8f0; background: white; border-radius: 0.5rem; cursor: pointer;">1</button>`;
        if (startPage > 1) paginationHtml += `<span style="padding: 0 0.25rem;">...</span>`;
    }
    
    for (let i = startPage; i <= endPage; i++) {
        paginationHtml += `<button class="pagination-page-btn ${i === currentPage ? 'active' : ''}" data-page="${i}" style="padding: 0.5rem 0.75rem; border: 1px solid ${i === currentPage ? '#0A2463' : '#e2e8f0'}; background: ${i === currentPage ? '#0A2463' : 'white'}; color: ${i === currentPage ? 'white' : '#333'}; border-radius: 0.5rem; cursor: pointer;">${i + 1}</button>`;
    }
    
    if (endPage < totalPages - 1) {
        if (endPage < totalPages - 2) paginationHtml += `<span style="padding: 0 0.25rem;">...</span>`;
        paginationHtml += `<button class="pagination-page-btn" data-page="${totalPages - 1}" style="padding: 0.5rem 0.75rem; border: 1px solid #e2e8f0; background: white; border-radius: 0.5rem; cursor: pointer;">${totalPages}</button>`;
    }
    
    paginationHtml += `<button class="pagination-nav-btn" id="nextPageBtn" ${currentPage >= totalPages - 1 ? 'disabled' : ''} style="padding: 0.5rem 1rem; border: 1px solid #e2e8f0; background: white; border-radius: 0.5rem; cursor: pointer; ${currentPage >= totalPages - 1 ? 'opacity: 0.5; cursor: not-allowed;' : ''}">Sau ›</button>`;
    
    paginationDiv.innerHTML = paginationHtml;
    postsContainer.insertAdjacentElement('afterend', paginationDiv);
    
    document.querySelectorAll('.pagination-page-btn').forEach(btn => {
        if (!btn.disabled && btn.dataset.page !== undefined) {
            btn.addEventListener('click', async () => {
                currentPage = parseInt(btn.dataset.page);
                await loadPosts();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        }
    });
    
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    if (prevBtn && !prevBtn.disabled) {
        prevBtn.addEventListener('click', async () => {
            if (currentPage > 0) {
                currentPage--;
                await loadPosts();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    }
    if (nextBtn && !nextBtn.disabled) {
        nextBtn.addEventListener('click', async () => {
            if (currentPage < totalPages - 1) {
                currentPage++;
                await loadPosts();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    }
}

// ========== LOAD CATEGORIES VÀO SELECT ==========
async function loadCategoriesToSelect() {
    try {
        const categories = await fetchCategories();
        if (postCategory) {
            postCategory.innerHTML = '<option value="all">Toàn trường</option>';
            categories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.id;
                option.textContent = cat.name;
                postCategory.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

// ========== LOAD TRENDING VÀO SIDEBAR ==========
async function loadTrending() {
    const trendingContainer = document.querySelector('.trending-list');
    if (!trendingContainer) return;
    try {
        const trending = await fetchTrendingTopics(5);
        if (!trending || trending.length === 0) {
            trendingContainer.innerHTML = '<div class="trending-item">Chưa có bài viết nổi bật</div>';
            return;
        }
        trendingContainer.innerHTML = trending.map(item => `
            <div class="trending-item" data-topic-id="${item.id}" style="cursor:pointer;">
                <span class="trending-tag">#Hot</span>
                <span class="trending-title">${escapeHtml(item.title)}</span>
                <span class="trending-count">${item.viewCount || 0} lượt xem</span>
            </div>
        `).join('');
        trendingContainer.querySelectorAll('.trending-item').forEach(item => {
            item.addEventListener('click', () => openCommentModal(parseInt(item.dataset.topicId)));
        });
    } catch (error) {
        trendingContainer.innerHTML = '<div class="trending-item">Lỗi tải dữ liệu</div>';
    }
}

// ========== LOAD THÀNH VIÊN NỔI BẬT ==========
async function loadActiveMembers() {
    const membersContainer = document.getElementById('membersList');
    if (!membersContainer) return;
    membersContainer.innerHTML = `
        <div class="member-item" style="text-align: center; padding: 1rem; color: #64748b;">
            <span class="material-symbols-outlined">construction</span>
            <p style="font-size: 0.75rem; margin-top: 0.5rem;">Tính năng đang phát triển</p>
        </div>
    `;
}

// ========== LOAD KHOA VÀO SIDEBAR TRÁI ==========
async function loadSidebarDepartments() {
    const facultyNav = document.querySelector('.sidebar-section:nth-child(2) .sidebar-nav');
    if (!facultyNav) return;
    try {
        const departments = await fetchDepartments();
        if (!departments || departments.length === 0) {
            facultyNav.innerHTML = '<a href="#" class="sidebar-link">Chưa có khoa</a>';
            return;
        }
        facultyNav.innerHTML = departments.map(dept => `
            <a href="#" class="sidebar-link" data-department-id="${dept.id}">
                <span class="material-symbols-outlined">domain</span>
                <span>${escapeHtml(dept.name)}</span>
            </a>
        `).join('');
        
        facultyNav.querySelectorAll('.sidebar-link').forEach(link => {
            link.addEventListener('click', async (e) => {
                e.preventDefault();
                const departmentId = link.dataset.departmentId;
                currentDepartmentId = departmentId;
                currentFilter = 'all';
                currentSearchKeyword = null;
                currentPage = 0;
                await loadPosts();
                document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
                link.classList.add('active');
                activeMenuItem = link;
            });
        });
    } catch (error) {
        console.error('Error loading departments:', error);
        facultyNav.innerHTML = '<a href="#" class="sidebar-link">Lỗi tải khoa</a>';
    }
}

// ========== LOAD KẾT QUẢ TÌM KIẾM ==========
async function loadSearchResults(keyword) {
    if (!postsContainer) return;
    postsContainer.innerHTML = '<div style="text-align:center;padding:2rem;">🔍 Đang tìm kiếm...</div>';
    try {
        const data = await searchTopicsByKeyword(keyword, currentPage, 10);
        totalPages = data.totalPages;
        totalElements = data.totalElements;
        posts = data.content;
        
        if (!posts || posts.length === 0) {
            postsContainer.innerHTML = `<div style="text-align:center;padding:2rem;">🔍 Không tìm thấy kết quả cho "<strong>${escapeHtml(keyword)}</strong>"</div>`;
            return;
        }
        
        posts.forEach(post => {
            if (!post.authorType) post.authorType = 'Sinh viên';
        });
        
        renderPostsFromAPI();
        renderPagination();
    } catch (error) {
        console.error('Search error:', error);
        postsContainer.innerHTML = '<div style="text-align:center;padding:2rem;color:red;">Lỗi tìm kiếm</div>';
    }
}

// ========== LOAD POSTS ==========
async function loadPosts() {
    if (!postsContainer) return;
    
    if (currentSearchKeyword) {
        await loadSearchResults(currentSearchKeyword);
        return;
    }
    
    postsContainer.innerHTML = '<div style="text-align:center;padding:2rem;">Đang tải bài viết...</div>';
    try {
        let data;
        if (currentDepartmentId) {
            data = await fetchTopics(currentPage, null, currentDepartmentId, 10);
        } else if (currentFilter !== 'all') {
            data = await fetchTopics(currentPage, parseInt(currentFilter), null, 10);
        } else {
            data = await fetchTopics(currentPage, null, null, 10);
        }
        
        totalPages = data.totalPages;
        totalElements = data.totalElements;
        posts = data.content;
        
        if (!posts || posts.length === 0) {
            postsContainer.innerHTML = '<div style="text-align:center;padding:2rem;">Chưa có bài viết nào. Hãy tạo bài viết đầu tiên!</div>';
            return;
        }
        
        try {
            const testApi = await fetch('/api/forums/departments', {
                headers: { 'Authorization': `Bearer ${getAuthToken()}` }
            });
            if (testApi.ok) {
                console.log('[DEBUG] Token vẫn hoạt động tốt');
            }
        } catch (e) {
            console.log('[DEBUG] Token check:', e.message);
        }
        
        posts.forEach(post => {
            if (!post.authorType) {
                post.authorType = 'Sinh viên';
            }
        });
        
        renderPostsFromAPI();
        renderPagination();
    } catch (error) {
        console.error('Load posts error:', error);
        postsContainer.innerHTML = '<div style="text-align:center;padding:2rem;color:red;">Lỗi tải bài viết</div>';
    }
}

function renderPostsFromAPI() {
    if (!postsContainer) return;
    postsContainer.innerHTML = '';
    posts.forEach(post => {
        const postEl = createPostElementFromAPI(post);
        postsContainer.appendChild(postEl);
    });
    attachPostEventListeners();
}

function createPostMenu(postId, authorId, authorType) {
    const currentUserObj = getCurrentUser();
    const isAuthor = currentUserObj && (currentUserObj.id === authorId);
    const isAdmin = currentUserObj && currentUserObj.userType === 'Quản trị';
    
    if (!isAuthor && !isAdmin) return '';
    
    return `
        <div class="post-menu-dropdown" style="position: relative;">
            <button class="action-btn post-more-btn" data-post-id="${postId}" style="background: none; border: none; cursor: pointer;">
                <span class="material-symbols-outlined">more_horiz</span>
            </button>
            <div class="post-menu-content" id="postMenu-${postId}" style="display: none; position: absolute; right: 0; top: 100%; background: white; border-radius: 0.5rem; box-shadow: 0 4px 12px rgba(0,0,0,0.15); z-index: 100; min-width: 120px;">
                <button class="post-menu-edit" data-post-id="${postId}" style="display: block; width: 100%; padding: 0.5rem 1rem; text-align: left; background: none; border: none; cursor: pointer; color: #333;">✏️ Sửa bài viết</button>
                <button class="post-menu-delete" data-post-id="${postId}" style="display: block; width: 100%; padding: 0.5rem 1rem; text-align: left; background: none; border: none; cursor: pointer; color: #ef4444;">🗑️ Xóa bài viết</button>
            </div>
        </div>
    `;
}

function createPostElementFromAPI(post) {
    const postEl = document.createElement('article');
    postEl.className = 'post-card';
    postEl.dataset.postId = post.id;
    
    const authorName = post.authorName || 'Unknown';
    const authorType = post.authorType || 'Sinh viên';
    const isLect = isLecturer(authorType);
    
    const authorAvatar = `https://ui-avatars.com/api/?background=e0e0e0&color=333&name=${encodeURIComponent(authorName)}`;
    const timeAgo = formatRelativeTime(post.createdAt);
    const categoryName = post.categoryName || 'Chung';
    const postCount = post.totalPosts || 0;
    
    const menuHtml = createPostMenu(post.id, post.authorId, authorType);
    const lecturerBadge = isLect ? `<span class="lecturer-badge" style="display: inline-flex; align-items: center; gap: 0.25rem; background: #eef2f6; color: #333; font-size: 0.65rem; font-weight: 500; padding: 0.125rem 0.5rem; border-radius: 9999px; margin-left: 0.5rem;">
        <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined'; font-size: 0.875rem;">school</span>
        <span>Giảng viên</span>
    </span>` : '';
    
    const avatarHtml = `<div class="post-card-avatar" style="background-image: url('${authorAvatar}');"></div>`;
    
    postEl.innerHTML = `
        <div class="post-card-header">
            <div class="post-card-user">
                ${avatarHtml}
                <div class="post-card-info">
                    <div>
                        <h4>${escapeHtml(authorName)}${lecturerBadge}</h4>
                        <span class="faculty-badge">${escapeHtml(categoryName)}</span>
                    </div>
                    <p class="post-meta">${timeAgo}</p>
                </div>
            </div>
            ${menuHtml}
        </div>
        <div class="post-card-content">
            <h3 class="post-card-title">${escapeHtml(post.title)}</h3>
            <p class="post-card-description">${escapeHtml(post.content ? post.content.substring(0, 200) : '')}${post.content && post.content.length > 200 ? '...' : ''}</p>
        </div>
        <div class="post-card-actions">
            <div class="action-buttons">
                <button class="action-btn like-btn" data-post-id="${post.id}">
                    <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined';">favorite</span>
                    <span class="like-count">${post.viewCount || 0}</span>
                </button>
                <button class="action-btn comment-btn" data-post-id="${post.id}">
                    <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined';">chat_bubble</span>
                    <span class="comment-count">${postCount}</span>
                </button>
                <button class="action-btn share-btn" data-post-id="${post.id}">
                    <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined';">cycle</span>
                    <span>Chia sẻ</span>
                </button>
            </div>
            <button class="action-btn share-btn-mobile" data-post-id="${post.id}">
                <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined';">send</span>
                <span>Chia sẻ</span>
            </button>
        </div>
    `;
    return postEl;
}

function attachPostEventListeners() {
    document.querySelectorAll('.like-btn').forEach(btn => {
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        newBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const postId = parseInt(newBtn.dataset.postId);
            try {
                const result = await likeTopic(postId);
                if (result && result.likeCount !== undefined) {
                    const likeCountSpan = newBtn.querySelector('.like-count');
                    if (likeCountSpan) {
                        likeCountSpan.textContent = result.likeCount;
                    }
                    showNotification('Đã thích bài viết!', 'success');
                }
            } catch (error) {
                console.error('Error liking topic:', error);
                showNotification('Lỗi khi thích bài viết', 'error');
            }
        });
    });
    
    document.querySelectorAll('.comment-btn').forEach(btn => {
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        newBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const postId = parseInt(newBtn.dataset.postId);
            openCommentModal(postId);
        });
    });
    
    document.querySelectorAll('.share-btn, .share-btn-mobile').forEach(btn => {
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        newBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const postId = parseInt(newBtn.dataset.postId);
            sharePost(postId);
        });
    });
    
    document.querySelectorAll('.post-more-btn').forEach(btn => {
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        newBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const postId = newBtn.dataset.postId;
            const menu = document.getElementById(`postMenu-${postId}`);
            if (menu) {
                const isVisible = menu.style.display === 'block';
                document.querySelectorAll('.post-menu-content').forEach(m => m.style.display = 'none');
                menu.style.display = isVisible ? 'none' : 'block';
            }
        });
    });
    
    document.querySelectorAll('.post-menu-edit').forEach(btn => {
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        newBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const postId = parseInt(newBtn.dataset.postId);
            const post = posts.find(p => p.id === postId);
            if (post) {
                openEditPostModal(post);
            }
            const menu = document.getElementById(`postMenu-${postId}`);
            if (menu) menu.style.display = 'none';
        });
    });
    
    document.querySelectorAll('.post-menu-delete').forEach(btn => {
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        newBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const postId = parseInt(newBtn.dataset.postId);
            if (confirm('Bạn có chắc chắn muốn xóa bài viết này?')) {
                try {
                    await deleteTopic(postId);
                    showNotification('Đã xóa bài viết!', 'success');
                    currentPage = 0;
                    await loadPosts();
                } catch (error) {
                    console.error('Error deleting topic:', error);
                    showNotification('Lỗi khi xóa bài viết', 'error');
                }
            }
            const menu = document.getElementById(`postMenu-${postId}`);
            if (menu) menu.style.display = 'none';
        });
    });
    
    document.addEventListener('click', () => {
        document.querySelectorAll('.post-menu-content').forEach(menu => {
            menu.style.display = 'none';
        });
    });
}

// ========== MODAL SỬA BÀI VIẾT ==========
let editModal = null;

function openEditPostModal(post) {
    if (!editModal) {
        editModal = document.createElement('div');
        editModal.id = 'editPostModal';
        editModal.className = 'modal-overlay hidden';
        editModal.innerHTML = `
            <div class="modal-container" style="max-width: 700px;">
                <div class="modal-header">
                    <div class="modal-title">
                        <h1>Sửa bài viết</h1>
                    </div>
                    <button class="modal-close-btn" id="closeEditModalBtn">
                        <span class="material-symbols-outlined">close</span>
                    </button>
                </div>
                <div class="modal-content">
                    <div class="form-group">
                        <label class="form-label">Tiêu đề</label>
                        <input type="text" id="editPostTitle" class="post-title-input" style="width: 100%;">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Nội dung</label>
                        <textarea id="editPostContent" class="post-content" rows="8" style="width: 100%;"></textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <div class="footer-buttons">
                        <button class="secondary-btn" id="cancelEditBtn">Hủy</button>
                        <button class="primary-btn" id="submitEditBtn">Cập nhật</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(editModal);
        
        document.getElementById('closeEditModalBtn').onclick = () => closeEditModal();
        document.getElementById('cancelEditBtn').onclick = () => closeEditModal();
        editModal.onclick = (e) => { if (e.target === editModal) closeEditModal(); };
    }
    
    document.getElementById('editPostTitle').value = post.title;
    document.getElementById('editPostContent').value = post.content;
    editModal.dataset.postId = post.id;
    editModal.dataset.categoryId = post.categoryId;
    editModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    
    const submitBtn = document.getElementById('submitEditBtn');
    const newSubmitBtn = submitBtn.cloneNode(true);
    submitBtn.parentNode.replaceChild(newSubmitBtn, submitBtn);
    
    newSubmitBtn.onclick = async () => {
        const newTitle = document.getElementById('editPostTitle').value.trim();
        const newContent = document.getElementById('editPostContent').value.trim();
        const postId = parseInt(editModal.dataset.postId);
        const categoryId = parseInt(editModal.dataset.categoryId);
        
        if (!newTitle || !newContent) {
            showNotification('Vui lòng nhập đầy đủ tiêu đề và nội dung', 'error');
            return;
        }
        
        try {
            await updateTopic(postId, newTitle, newContent, categoryId);
            showNotification('Đã cập nhật bài viết!', 'success');
            closeEditModal();
            await loadPosts();
        } catch (error) {
            console.error('Error updating topic:', error);
            showNotification('Lỗi khi cập nhật bài viết', 'error');
        }
    };
}

function closeEditModal() {
    if (editModal) {
        editModal.classList.add('hidden');
        document.body.style.overflow = 'auto';
    }
}

// ========== MODAL BÌNH LUẬN ==========
let commentModal = null;

function createCommentModal() {
    const modal = document.createElement('div');
    modal.id = 'commentModal';
    modal.className = 'modal-overlay hidden';
    modal.innerHTML = `
        <div class="modal-container" style="max-width: 700px;">
            <div class="modal-header" style="background: #f8fafc; color: #0d131b; border-bottom: 1px solid #eef2f6; padding: 16px; display: flex; justify-content: space-between; align-items: center;">
                <div class="modal-title">
                    <h1 style="color: #0d131b; margin: 0; font-size: 1.5rem;">Bình luận</h1>
                    <p style="color: #64748b; margin: 4px 0 0 0;">Chia sẻ ý kiến của bạn về bài viết</p>
                </div>
                <button class="modal-close-btn" id="closeCommentModalBtn" style="background: none; border: none; color: #64748b; cursor: pointer; font-size: 24px;">
                    <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined' !important;">close</span>
                </button>
            </div>
            <div class="modal-content" style="padding: 0;">
                <div id="originalPostContainer" class="original-post-container"></div>
                <div class="comments-section" style="padding: 1.5rem;">
                    <div class="comments-header" style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1rem; padding-bottom: 0.5rem; border-bottom: 1px solid #eef2f6;">
                        <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined' !important;">chat_bubble</span>
                        <h3 style="margin: 0;">Bình luận (<span id="commentCount">0</span>)</h3>
                    </div>
                    <div class="comments-list" id="commentsList" style="max-height: 400px; overflow-y: auto; margin-bottom: 1rem;"></div>
                    <div class="comment-input-area" style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid #eef2f6;">
                        <div class="comment-input-wrapper" style="display: flex; gap: 0.75rem;">
                            <div class="comment-input-avatar">
                                <img src="https://ui-avatars.com/api/?background=e0e0e0&color=333&name=Me" alt="Avatar" style="width: 40px; height: 40px; border-radius: 50%;">
                            </div>
                            <div class="comment-input-field" style="flex: 1;">
                                <textarea id="commentInput" placeholder="Viết bình luận của bạn..." rows="2" style="width: 100%; padding: 0.75rem; border: 1px solid #e2e8f0; border-radius: 0.75rem; font-size: 0.875rem; resize: vertical; font-family: inherit;"></textarea>
                                <div class="comment-input-actions" style="display: flex; justify-content: flex-end; align-items: center; margin-top: 0.5rem;">
                                    <button class="btn-primary" id="submitCommentBtn" style="background: #0A2463; color: white; border: none; padding: 8px 20px; border-radius: 20px; cursor: pointer; font-weight: 500;">Đăng bình luận</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    return modal;
}

function attachCommentModalEvents(modal, postId) {
    const closeBtn = modal.querySelector('#closeCommentModalBtn');
    if (closeBtn) {
        closeBtn.onclick = () => {
            modal.classList.add('hidden');
            document.body.style.overflow = 'auto';
        };
    }
    
    const submitBtn = modal.querySelector('#submitCommentBtn');
    if (submitBtn) {
        const newSubmitBtn = submitBtn.cloneNode(true);
        submitBtn.parentNode.replaceChild(newSubmitBtn, submitBtn);
        
        newSubmitBtn.onclick = async () => {
            const commentInput = modal.querySelector('#commentInput');
            const commentText = commentInput?.value.trim();
            
            if (!commentText) {
                showNotification('Vui lòng nhập nội dung bình luận', 'error');
                return;
            }
            
            const currentPostId = postId || parseInt(modal.dataset.currentPost);
            
            try {
                const result = await createNewPost(currentPostId, commentText);
                if (result) {
                    commentInput.value = '';
                    await loadCommentsFromAPI(currentPostId);
                    showNotification('Đã thêm bình luận!', 'success');
                    await loadPosts();
                }
            } catch (error) {
                console.error('Error creating post:', error);
                showNotification('Lỗi khi tạo bình luận', 'error');
            }
        };
    }
    
    modal.onclick = (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
            document.body.style.overflow = 'auto';
        }
    };
}

async function openCommentModal(postId) {
    const post = posts.find(p => p.id === postId);
    if (!post) {
        console.error('Post not found:', postId);
        return;
    }
    
    if (!commentModal) {
        commentModal = createCommentModal();
        document.body.appendChild(commentModal);
    }
    
    commentModal.dataset.currentPost = postId;
    renderOriginalPostFromAPI(post);
    await loadCommentsFromAPI(postId);
    commentModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    attachCommentModalEvents(commentModal, postId);
}

function renderOriginalPostFromAPI(post) {
    const container = document.getElementById('originalPostContainer');
    if (!container) return;
    
    const authorName = post.authorName || post.author || 'Unknown';
    const authorType = post.authorType || post.userType || 'Sinh viên';
    const isLect = isLecturer(authorType);
    
    const avatarUrl = `https://ui-avatars.com/api/?background=${isLect ? 'fef3c7' : 'e0e0e0'}&color=${isLect ? 'd97706' : '333'}&name=${encodeURIComponent(authorName)}&bold=true&length=2&size=64`;
    const timeAgo = formatRelativeTime(post.createdAt);
    const categoryName = post.categoryName || 'Chung';
    
    const lecturerBadge = isLect ? `<span class="lecturer-badge" style="display: inline-flex; align-items: center; gap: 0.25rem; background: #fef3c7; color: #d97706; font-size: 0.65rem; font-weight: 500; padding: 0.125rem 0.5rem; border-radius: 9999px; margin-left: 0.5rem;">
        <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined' !important; font-size: 0.875rem;">school</span>
        <span>Giảng viên</span>
    </span>` : '';
    
    container.innerHTML = `
        <div class="original-post" style="padding: 1.5rem; border-bottom: 1px solid #eef2f6; background: #fafbfc;">
            <div class="original-post-header" style="display: flex; gap: 1rem; margin-bottom: 1rem;">
                <div class="original-post-avatar" style="width: 48px; height: 48px; border-radius: 50%; background-size: cover; background-position: center; background-image: url('${avatarUrl}'); ${isLect ? 'border: 2px solid #f59e0b;' : ''}"></div>
                <div class="original-post-info" style="flex: 1;">
                    <div class="original-post-author" style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                        <strong style="font-size: 0.875rem;">${escapeHtml(authorName)}</strong>
                        ${lecturerBadge}
                        <span class="faculty-badge" style="font-size: 0.7rem; padding: 2px 8px; background: #eef2f6; border-radius: 12px;">${escapeHtml(categoryName)}</span>
                    </div>
                    <div class="original-post-meta" style="font-size: 0.7rem; color: #64748b; margin-top: 0.25rem;">${timeAgo}</div>
                </div>
            </div>
            <div class="original-post-content">
                <h4 class="original-post-title" style="font-size: 1rem; font-weight: 600; margin-bottom: 0.5rem;">${escapeHtml(post.title)}</h4>
                <p class="original-post-text" style="font-size: 0.875rem; color: #475569; line-height: 1.5; margin-bottom: 1rem; white-space: pre-line;">${escapeHtml(post.content)}</p>
            </div>
            <div class="original-post-stats" style="display: flex; gap: 1.5rem; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid #eef2f6;">
                <div class="stat" style="display: flex; align-items: center; gap: 0.375rem; font-size: 0.75rem; color: #64748b;">
                    <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined' !important; font-size: 18px;">favorite</span>
                    <span>${post.viewCount || 0}</span>
                </div>
                <div class="stat" style="display: flex; align-items: center; gap: 0.375rem; font-size: 0.75rem; color: #64748b;">
                    <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined' !important; font-size: 18px;">chat_bubble</span>
                    <span>${post.totalPosts || 0}</span>
                </div>
            </div>
        </div>
    `;
}

async function loadCommentsFromAPI(postId) {
    const commentsList = document.getElementById('commentsList');
    const commentCountSpan = document.getElementById('commentCount');
    if (!commentsList) return;
    try {
        const postsData = await fetchPosts(postId);
        commentsData[postId] = postsData;
        const rootPosts = postsData.filter(p => !p.parentPostId);
        if (commentCountSpan) commentCountSpan.textContent = rootPosts.length;
        if (rootPosts.length === 0) {
            commentsList.innerHTML = `<div class="no-comments" style="text-align: center; padding: 2rem; color: #64748b;">Chưa có bình luận nào. Hãy là người đầu tiên bình luận!</div>`;
            return;
        }
        commentsList.innerHTML = rootPosts.map(comment => renderCommentItemFromAPI(comment, postsData)).join('');
        attachCommentItemEventsFromAPI(postId);
    } catch (error) {
        commentsList.innerHTML = '<div class="no-comments">Lỗi tải bình luận</div>';
    }
}

function renderCommentItemFromAPI(comment, allPosts) {
    const authorName = comment.authorName || 'Unknown';
    const authorType = comment.authorType || 'Sinh viên';
    const isLect = isLecturer(authorType);
    const authorAvatar = `https://ui-avatars.com/api/?background=${isLect ? 'fef3c7' : 'e0e0e0'}&color=${isLect ? 'd97706' : '333'}&name=${encodeURIComponent(authorName)}&bold=true&length=2&size=64`;
    const timeAgo = formatRelativeTime(comment.createdAt);
    const replies = allPosts.filter(p => p.parentPostId === comment.id);
    
    const lecturerBadge = isLect ? `<span class="lecturer-badge" style="display: inline-flex; align-items: center; gap: 0.25rem; background: #fef3c7; color: #d97706; font-size: 0.65rem; font-weight: 500; padding: 0.125rem 0.5rem; border-radius: 9999px; margin-left: 0.5rem;">
        <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined' !important; font-size: 0.875rem;">school</span>
        <span>Giảng viên</span>
    </span>` : '';
    
    return `
        <div class="comment-item" data-comment-id="${comment.id}" style="display: flex; gap: 1rem; padding: 1rem 0; border-bottom: 1px solid #eef2f6;">
            <div class="comment-avatar" style="width: 40px; height: 40px; border-radius: 50%; background-size: cover; background-position: center; flex-shrink: 0; background-image: url('${authorAvatar}'); ${isLect ? 'border: 2px solid #f59e0b;' : ''}"></div>
            <div class="comment-content" style="flex: 1;">
                <div class="comment-header" style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.25rem;">
                    <strong class="comment-author" style="font-size: 0.875rem; font-weight: 600;">${escapeHtml(authorName)}</strong>
                    ${lecturerBadge}
                    <span class="comment-time" style="font-size: 0.65rem; color: #94a3b8;">${timeAgo}</span>
                </div>
                <p class="comment-text" style="font-size: 0.875rem; color: #1f2937; line-height: 1.5; margin-bottom: 0.5rem; white-space: pre-line;">${escapeHtml(comment.content)}</p>
                <div class="comment-footer" style="display: flex; align-items: center; gap: 1rem;">
                    <button class="comment-like-btn" data-comment-id="${comment.id}" style="background: none; border: none; cursor: pointer; color: #64748b; display: flex; align-items: center; gap: 0.25rem;">
                        <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined' !important; font-size: 16px;">thumb_up</span>
                        <span class="like-count">${comment.likeCount || 0}</span>
                    </button>
                    <button class="comment-reply-btn" data-comment-id="${comment.id}" style="background: none; border: none; cursor: pointer; color: #64748b; display: flex; align-items: center; gap: 0.25rem;">
                        <span class="material-symbols-outlined" style="font-family: 'Material Symbols Outlined' !important; font-size: 16px;">reply</span>
                        <span>Trả lời</span>
                    </button>
                </div>
                <div class="reply-input hidden" id="replyInput-${comment.id}" style="margin-top: 0.75rem; margin-left: 2rem; display: none;">
                    <div class="reply-input-wrapper" style="display: flex; gap: 0.75rem;">
                        <div class="reply-avatar" style="width: 32px; height: 32px; border-radius: 50%; background-size: cover; background-position: center; background-image: url('https://ui-avatars.com/api/?background=e0e0e0&color=333&name=Me')"></div>
                        <div class="reply-field" style="flex: 1;">
                            <textarea placeholder="Viết phản hồi..." rows="2" style="width: 100%; padding: 0.5rem; border: 1px solid #e2e8f0; border-radius: 0.5rem; font-size: 0.75rem; resize: vertical; font-family: inherit;"></textarea>
                            <div class="reply-actions" style="display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 0.5rem;">
                                <button class="btn-secondary cancel-reply" style="padding: 4px 12px; border-radius: 4px; background: #e2e8f0; border: none; cursor: pointer; font-size: 0.7rem;">Hủy</button>
                                <button class="btn-primary submit-reply" style="padding: 4px 12px; border-radius: 4px; background: #0A2463; color: white; border: none; cursor: pointer; font-size: 0.7rem;">Phản hồi</button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="replies-section" id="replies-${comment.id}" style="margin-top: 0.75rem; margin-left: 2rem;">
                    ${renderRepliesFromAPI(replies)}
                </div>
            </div>
        </div>
    `;
}

function renderRepliesFromAPI(replies) {
    if (!replies || replies.length === 0) return '';
    return `<div class="replies-list" style="display: flex; flex-direction: column; gap: 0.75rem;">${replies.map(reply => {
        const replyAuthorName = reply.authorName || 'Unknown';
        const replyAuthorType = reply.authorType || 'Sinh viên';
        const isReplyLect = isLecturer(replyAuthorType);
        const replyBadge = isReplyLect ? getLecturerBadge() : '';
        return `
        <div class="reply-item" style="display: flex; gap: 0.75rem; padding: 0.5rem 0; border-left: 2px solid ${isReplyLect ? '#f59e0b' : '#e2e8f0'}; padding-left: 0.75rem;">
            <div class="reply-avatar" style="width: 28px; height: 28px; border-radius: 50%; background-size: cover; background-position: center; flex-shrink: 0; background-image: url('https://ui-avatars.com/api/?background=${isReplyLect ? 'fef3c7' : 'e0e0e0'}&color=${isReplyLect ? 'd97706' : '333'}&name=${encodeURIComponent(replyAuthorName)}'); ${isReplyLect ? 'border: 1px solid #f59e0b;' : ''}"></div>
            <div class="reply-content" style="flex: 1;">
                <div class="reply-header" style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.25rem;">
                    <strong style="font-size: 0.75rem;">${escapeHtml(replyAuthorName)}${replyBadge}</strong>
                    <span class="reply-time" style="font-size: 0.6rem; color: #94a3b8;">${formatRelativeTime(reply.createdAt)}</span>
                </div>
                <p class="reply-text" style="font-size: 0.75rem; color: #475569; margin-bottom: 0.25rem; white-space: pre-line;">${escapeHtml(reply.content)}</p>
                <div class="reply-footer" style="display: flex; gap: 0.75rem;">
                    <button class="reply-like-btn" data-reply-id="${reply.id}" style="background: none; border: none; cursor: pointer; color: #64748b; display: flex; align-items: center; gap: 0.25rem; font-size: 0.6rem;">
                        <span class="material-symbols-outlined">thumb_up</span>
                        <span>${reply.likeCount || 0}</span>
                    </button>
                </div>
            </div>
        </div>
    `}).join('')}</div>`;
}

function attachCommentItemEventsFromAPI(postId) {
    document.querySelectorAll('.comment-like-btn').forEach(btn => {
        btn.onclick = async (e) => {
            e.stopPropagation();
            const commentId = parseInt(btn.dataset.commentId);
            await likePost(commentId);
            showNotification('Đã thích bình luận!', 'success');
            await loadCommentsFromAPI(postId);
        };
    });
    
    document.querySelectorAll('.comment-reply-btn').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const commentId = parseInt(btn.dataset.commentId);
            const replyInput = document.getElementById(`replyInput-${commentId}`);
            if (replyInput) {
                replyInput.style.display = replyInput.style.display === 'none' ? 'block' : 'none';
            }
        };
    });
    
    document.querySelectorAll('.cancel-reply').forEach(btn => {
        btn.onclick = (e) => {
            const replyInput = btn.closest('.reply-input');
            if (replyInput) replyInput.style.display = 'none';
        };
    });
    
    document.querySelectorAll('.submit-reply').forEach(btn => {
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        newBtn.onclick = async (e) => {
            e.stopPropagation();
            const replyInput = newBtn.closest('.reply-input');
            const commentId = parseInt(replyInput.id.split('-')[1]);
            const textarea = replyInput.querySelector('textarea');
            const replyText = textarea.value.trim();
            
            if (!replyText) {
                showNotification('Vui lòng nhập nội dung phản hồi', 'error');
                return;
            }
            
            try {
                await createReply(commentId, replyText);
                textarea.value = '';
                replyInput.style.display = 'none';
                showNotification('Đã thêm phản hồi!', 'success');
                await loadCommentsFromAPI(postId);
                await loadPosts();
            } catch (error) {
                console.error('Error creating reply:', error);
                showNotification('Lỗi khi tạo phản hồi', 'error');
            }
        };
    });
}

// ========== CHIA SẺ ==========
function sharePost(postId) {
    const post = posts.find(p => p.id === postId);
    if (!post) return;
    let shareModal = document.getElementById('shareModal');
    if (!shareModal) {
        shareModal = createShareModal();
        document.body.appendChild(shareModal);
        attachShareModalEvents(shareModal);
    }
    const shareLink = shareModal.querySelector('#shareLink');
    if (shareLink) shareLink.value = `${window.location.origin}${window.location.pathname}?post=${postId}`;
    shareModal.classList.remove('hidden');
}

function createShareModal() {
    const modal = document.createElement('div');
    modal.id = 'shareModal';
    modal.className = 'modal-overlay hidden';
    modal.innerHTML = `
        <div class="modal-container" style="max-width: 500px; background: white; border-radius: 12px;">
            <div class="modal-header" style="display: flex; justify-content: space-between; padding: 16px; border-bottom: 1px solid #eee;">
                <div class="modal-title"><h1 style="margin: 0;">Chia sẻ bài viết</h1></div>
                <button class="modal-close-btn" id="closeShareModalBtn" style="background: none; border: none; font-size: 24px; cursor: pointer;">&times;</button>
            </div>
            <div class="modal-content" style="padding: 16px;">
                <div class="share-options" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px;">
                    <button class="share-option" data-platform="facebook" style="display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px; border: 1px solid #e2e8f0; border-radius: 12px; background: white; cursor: pointer;">Facebook</button>
                    <button class="share-option" data-platform="twitter" style="display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px; border: 1px solid #e2e8f0; border-radius: 12px; background: white; cursor: pointer;">Twitter</button>
                    <button class="share-option" data-platform="copy" style="display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px; border: 1px solid #e2e8f0; border-radius: 12px; background: white; cursor: pointer;">Sao chép link</button>
                </div>
                <div class="share-link-container" style="padding: 12px; background: #f8fafc; border-radius: 8px;">
                    <input type="text" id="shareLink" readonly style="width: 100%; padding: 8px; border: none; background: transparent; font-size: 0.75rem;">
                </div>
            </div>
        </div>
    `;
    return modal;
}

function attachShareModalEvents(modal) {
    const closeBtn = modal.querySelector('#closeShareModalBtn');
    if (closeBtn) closeBtn.onclick = () => modal.classList.add('hidden');
    modal.querySelectorAll('.share-option').forEach(btn => {
        btn.onclick = () => {
            const platform = btn.dataset.platform;
            const link = modal.querySelector('#shareLink').value;
            if (platform === 'copy') {
                navigator.clipboard.writeText(link);
                showNotification('Đã sao chép link!', 'success');
            } else if (platform === 'facebook') {
                window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`, '_blank');
            } else if (platform === 'twitter') {
                window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(link)}`, '_blank');
            }
            modal.classList.add('hidden');
        };
    });
    modal.onclick = (e) => { if (e.target === modal) modal.classList.add('hidden'); };
}

// ========== TẠO BÀI VIẾT MỚI ==========
function openCreateModal() {
    if (createPostModal) {
        createPostModal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }
}
function closeCreateModal() {
    if (createPostModal) {
        createPostModal.classList.add('hidden');
        document.body.style.overflow = 'auto';
    }
}
function saveDraft() {
    const draftData = { title: postTitle?.value || '', content: postContent?.value || '', category: postCategory?.value || 'arch' };
    localStorage.setItem('hauhub_forum_draft', JSON.stringify(draftData));
    showNotification('Đã lưu bản nháp!', 'success');
}
async function submitNewPost() {
    const title = postTitle?.value.trim();
    const content = postContent?.value.trim();
    let categoryId = postCategory?.value;
    if (!title || !content) {
        showNotification('Vui lòng nhập tiêu đề và nội dung!', 'error');
        return;
    }
    if (categoryId === 'all') categoryId = 1;
    const result = await createNewTopic(title, content, categoryId);
    if (result && result.id) {
        showNotification('Đăng bài thành công!', 'success');
        postTitle.value = '';
        postContent.value = '';
        closeCreateModal();
        currentPage = 0;
        await loadPosts();
    } else {
        showNotification('Đăng bài thất bại', 'error');
    }
}
function loadSavedDraft() {
    const saved = localStorage.getItem('hauhub_forum_draft');
    if (saved) {
        try {
            const draft = JSON.parse(saved);
            if (postTitle) postTitle.value = draft.title || '';
            if (postContent) postContent.value = draft.content || '';
            if (postCategory) postCategory.value = draft.category || 'arch';
        } catch (e) {}
    }
}

// ========== LỌC VÀ SẮP XẾP ==========
function toggleSortOrder() {
    sortOrder = sortOrder === 'newest' ? 'oldest' : 'newest';
    if (sortBtn) {
        sortBtn.innerHTML = sortOrder === 'newest' ? 'Mới nhất <span class="material-symbols-outlined">expand_more</span>' : 'Cũ nhất <span class="material-symbols-outlined">expand_more</span>';
    }
    loadPosts();
}

function setFilter(filter) {
    currentFilter = filter;
    currentDepartmentId = null;
    currentSearchKeyword = null;
    currentPage = 0;
    loadPosts();
}

// ========== GẮN SỰ KIỆN ==========
function setupEventListeners() {
    if (createPostBtn) createPostBtn.addEventListener('click', openCreateModal);
    if (mobileFabBtn) mobileFabBtn.addEventListener('click', openCreateModal);
    if (closeModalBtn) closeModalBtn.addEventListener('click', closeCreateModal);
    if (createPostModal) createPostModal.addEventListener('click', (e) => { if (e.target === createPostModal) closeCreateModal(); });
    if (saveDraftBtn) saveDraftBtn.addEventListener('click', saveDraft);
    if (submitPostBtn) submitPostBtn.addEventListener('click', submitNewPost);
    if (sortBtn) sortBtn.addEventListener('click', toggleSortOrder);
    
    filterChips.forEach(chip => {
        chip.addEventListener('click', () => {
            filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            setFilter(chip.dataset.filter);
        });
    });
    
    if (postTitle) postTitle.addEventListener('input', saveDraft);
    if (postContent) postContent.addEventListener('input', saveDraft);
    if (attachmentArea && fileUpload) {
        attachmentArea.addEventListener('click', () => fileUpload.click());
        fileUpload.addEventListener('change', () => showNotification(`Đã thêm file!`, 'success'));
    }
    if (addTagBtn) addTagBtn.addEventListener('click', () => showNotification('Tính năng thêm tag đang phát triển', 'info'));
    
    // ========== TÌM KIẾM - KHÔNG REDIRECT ==========
    const searchInput = document.getElementById('searchInput');
    const searchButton = document.getElementById('searchButton');
    
    if (searchButton && searchInput) {
        const performSearch = async () => {
            const keyword = searchInput.value.trim();
            console.log('🔍 Tìm kiếm từ khóa:', keyword);
            
            if (keyword) {
                currentSearchKeyword = keyword;
                currentFilter = 'all';
                currentDepartmentId = null;
                currentPage = 0;
                await loadPosts();
            } else if (currentSearchKeyword) {
                currentSearchKeyword = null;
                currentPage = 0;
                await loadPosts();
            }
        };
        
        searchButton.addEventListener('click', (e) => {
            e.preventDefault();
            performSearch();
        });
        
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                performSearch();
            }
        });
    }
}

// ========== KHỞI TẠO ==========
async function init() {
    console.log('🚀 Khởi tạo Forum với API...');
    console.log('📍 Current URL:', window.location.href);
    console.log('📍 Hash:', window.location.hash);
    
    const urlParams = new URLSearchParams(window.location.search);
    const topicIdFromUrl = urlParams.get('topicId');
    
    if (topicIdFromUrl) {
        console.log('🎯 Tìm thấy topicId trong URL:', topicIdFromUrl);
        localStorage.setItem('pending_topic_id', topicIdFromUrl);
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
    }
    
    const userStr = localStorage.getItem('user');
    if (userStr) try { currentUser = JSON.parse(userStr); } catch(e) {}
    
    await loadCategoriesToSelect();
    await loadSidebarDepartments();
    await loadTrending();
    await loadActiveMembers();
    await loadPosts();
    setupEventListeners();
    loadSavedDraft();
    updateDraftTime();
    
    const pendingTopicId = localStorage.getItem('pending_topic_id');
    if (pendingTopicId) {
        localStorage.removeItem('pending_topic_id');
        const topicId = parseInt(pendingTopicId);
        console.log('🎯 Sẽ mở modal cho topicId:', topicId);
        
        setTimeout(async () => {
            try {
                const topicDetail = await fetchTopicDetail(topicId);
                if (topicDetail) {
                    console.log('✅ Tìm thấy bài viết qua API, mở modal...');
                    if (!posts.find(p => p.id === topicId)) {
                        posts.unshift(topicDetail);
                    }
                    openCommentModal(topicId);
                } else {
                    console.log('❌ Không tìm thấy bài viết ID:', topicId);
                    showNotification('Không tìm thấy bài viết', 'error');
                }
            } catch (error) {
                console.error('Lỗi khi tìm bài viết:', error);
                showNotification('Không thể tải bài viết', 'error');
            }
        }, 800);
    }
}

document.addEventListener('DOMContentLoaded', init);

const dynamicStyles = document.createElement('style');
dynamicStyles.textContent = `
    @keyframes slideIn{from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1}}
    .like-btn.liked .material-symbols-outlined{font-variation-settings:'FILL'1;color:#ef4444}
    .original-post-container{border-bottom:1px solid #eef2f6;background:#fafbfc}
    .hidden{display:none!important}
    
    #createPostModal, #createPostModal *,
    #commentModal, #commentModal *,
    #editPostModal, #editPostModal *,
    #shareModal, #shareModal * {
        font-family: 'Inter', 'Space Grotesk', system-ui, -apple-system, sans-serif !important;
    }
    
    .material-symbols-outlined {
        font-family: 'Material Symbols Outlined' !important;
    }
`;
document.head.appendChild(dynamicStyles);