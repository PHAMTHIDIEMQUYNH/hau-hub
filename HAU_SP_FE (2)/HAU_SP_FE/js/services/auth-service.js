/**
 * Authentication Service
 * Handles login, logout, and authentication related API calls
 * Đã cập nhật: Gọi API thật tới Backend Java (8081)
 */

class AuthService {
    constructor() {
        // Trỏ tới cổng Backend Java của Quỳnh
        this.baseUrl = '/api';
        this.isAuthenticated = this.checkAuthStatus();
        this.currentUser = this.getCurrentUser();
    }
    
    /**
     * Login user - GỌI API THẬT
     * @param {Object} credentials - Login credentials
     * @returns {Promise<Object>} - Login result
     */
    async login(credentials) {
        try {
            // Gọi endpoint /api/auth/login của Spring Boot
            const response = await fetch(`${this.baseUrl}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: credentials.username,
                    password: credentials.password
                })
            });

            const result = await response.json();

            if (response.ok) {
                // Java trả về: {id, username, userCode, userType, role, token, type}
                this.setAuthData(result);
                this.isAuthenticated = true;
                this.currentUser = result;
                return { 
                    success: true, 
                    message: 'Đăng nhập thành công',
                    data: result 
                };
            } else {
                return {
                    success: false,
                    message: result.message || 'Tên đăng nhập hoặc mật khẩu không đúng'
                };
            }
            
        } catch (error) {
            console.error('Login error:', error);
            return {
                success: false,
                message: 'Không thể kết nối đến máy chủ Backend (8081)'
            };
        }
    }
    
    /**
     * MOCKUP - Các hàm quên mật khẩu (Giữ nguyên giả lập theo yêu cầu)
     */
    async sendVerificationCode(email) {
        await new Promise(resolve => setTimeout(resolve, 800));
        const code = "123456";
        console.log(`[MOCKUP] Mã xác nhận cho ${email} là: ${code}`);
        return { success: true, message: 'Mã xác nhận đã được gửi!', data: { code } };
    }

    async verifyResetCode(code, email) {
        await new Promise(resolve => setTimeout(resolve, 600));
        const isValid = /^\d{6}$/.test(code);
        if (isValid) {
            return {
                success: true,
                message: 'Mã xác nhận hợp lệ',
                data: { token: 'reset-token-' + Date.now(), expiresIn: 600 }
            };
        } else {
            return { success: false, message: 'Mã xác nhận không đúng' };
        }
    }

    async resetPassword(token, newPassword) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        return { success: true, message: 'Mật khẩu đã được đặt lại thành công' };
    }

    /**
     * Logout user
     */
    async logout() {
        localStorage.clear();
        this.isAuthenticated = false;
        this.currentUser = null;
        return { success: true, message: 'Đăng xuất thành công' };
    }
    
    /**
     * Lưu dữ liệu vào LocalStorage
     */
    setAuthData(data) {
        if (data.token) {
            localStorage.setItem('auth_token', data.token);
        }
        // Lưu toàn bộ Object user (bao gồm role và userType)
        localStorage.setItem('user_data', JSON.stringify(data));
        
        // Thời gian hết hạn (khớp 24h của BE)
        const expiryTime = Date.now() + (24 * 60 * 60 * 1000);
        localStorage.setItem('auth_expiry', expiryTime.toString());
    }
    
    checkAuthStatus() {
        const token = localStorage.getItem('auth_token');
        const expiry = localStorage.getItem('auth_expiry');
        if (!token || !expiry || Date.now() > parseInt(expiry)) {
            return false;
        }
        return true;
    }
    
    getCurrentUser() {
        const userData = localStorage.getItem('user_data');
        return userData ? JSON.parse(userData) : null;
    }
    
    getToken() {
        return localStorage.getItem('auth_token');
    }

    validatePassword(password) {
        const validations = {
            length: password.length >= 8,
            hasUpperCase: /[A-Z]/.test(password),
            hasNumbers: /\d/.test(password),
            hasSpecialChar: /[!@#$%^&*()]/.test(password)
        };
        const score = Object.values(validations).filter(v => v).length;
        return { valid: score >= 3, strength: score >= 4 ? 'strong' : 'medium', ...validations };
    }
}

window.authService = new AuthService();