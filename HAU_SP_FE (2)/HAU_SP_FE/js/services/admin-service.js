/**
 * Admin Service - HAU HUB
 * Kết nối API Backend Java (8081) và MySQL
 */
class AdminService {
    constructor() {
        this.baseUrl = '/api/admin/management';
        this.forumUrl = '/api/forums';
    }

    // Tiện ích lấy Token từ bộ nhớ trình duyệt
    getAuthHeaders() {
        const token = localStorage.getItem('auth_token');
        return {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        };
    }

    /**
     * Lấy dữ liệu tổng quan cho 4 thẻ KPI
     */
    async getDashboardStats() {
        const response = await fetch(`${this.baseUrl}/stats/summary`, { 
            headers: this.getAuthHeaders() 
        });
        if (!response.ok) throw new Error('Lỗi lấy thống kê');
        return await response.json();
    }

    /**
     * Lấy danh sách Top 5 người dùng tích cực (Số liệu thật từ SQL)
     */
    async getActiveUsers() {
        const response = await fetch(`${this.baseUrl}/users/active`, { 
            headers: this.getAuthHeaders() 
        });
        if (!response.ok) return [];
        return await response.json();
    }

    /**
     * Lấy danh sách bài đăng mới nhất để làm "Hoạt động gần đây"
     */
    async getRecentTopics() {
        const response = await fetch(`${this.forumUrl}/topics?page=0&size=5`, { 
            headers: this.getAuthHeaders() 
        });
        const data = await response.json();
        return data.content || [];
    }

    // Các hàm mockup thông báo của Hà
    async getNotifications() {
        return [
            { id: 1, type: 'info', title: 'Máy chủ MySQL đang hoạt động', timestamp: 'Vừa xong' },
            { id: 2, type: 'success', title: 'Dữ liệu đã được đồng bộ', timestamp: '10 phút trước' }
        ];
    }
}

window.adminService = new AdminService();