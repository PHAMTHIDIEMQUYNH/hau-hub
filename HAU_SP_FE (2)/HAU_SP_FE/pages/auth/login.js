/**
 * Login Page JavaScript - ĐÃ FIX JWT TOKEN
 * API: POST /api/auth/login
 * Response field: token (not accessToken)
 */

document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const loginForm = document.getElementById('loginForm');
    const roleButtons = document.querySelectorAll('.role-btn');
    const loginBtn = document.getElementById('loginBtn');
    const loginLoader = document.getElementById('loginLoader');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    
    // Current selected role (chỉ để UI)
    let selectedRole = 'student';
    
    // Initialize
    initializeRoleSelection();
    initializeFormValidation();
    loginForm.addEventListener('submit', handleLoginSubmit);
    initializePasswordToggle();
    
    function initializeRoleSelection() {
        roleButtons.forEach(button => {
            button.addEventListener('click', function() {
                roleButtons.forEach(btn => {
                    btn.classList.remove('active');
                    btn.setAttribute('aria-selected', 'false');
                });
                
                this.classList.add('active');
                this.setAttribute('aria-selected', 'true');
                selectedRole = this.getAttribute('data-role');
                updateFormForRole(selectedRole);
            });
        });
    }
    
    function updateFormForRole(role) {
        const usernameLabel = document.querySelector('label[for="username"]');
        switch(role) {
            case 'student':
                usernameLabel.textContent = 'Mã số sinh viên / ID';
                usernameInput.placeholder = 'Ví dụ: 225101xxxx';
                break;
            case 'teacher':
                usernameLabel.textContent = 'Mã giảng viên / ID';
                usernameInput.placeholder = 'Ví dụ: GVxxxxx';
                break;
            case 'admin':
                usernameLabel.textContent = 'Tên đăng nhập / ID';
                usernameInput.placeholder = 'Nhập tên đăng nhập';
                break;
        }
    }
    
    function initializeFormValidation() {
        usernameInput.addEventListener('input', () => validateUsername(usernameInput.value));
        passwordInput.addEventListener('input', () => validatePassword(passwordInput.value));
    }
    
    function validateUsername(value) {
        const errorElement = document.getElementById('usernameError');
        if (!value.trim()) {
            errorElement.textContent = 'Vui lòng nhập mã định danh';
            return false;
        }
        if (value.length < 3) {
            errorElement.textContent = 'Mã định danh không hợp lệ';
            return false;
        }
        errorElement.textContent = '';
        return true;
    }
    
    function validatePassword(value) {
        const errorElement = document.getElementById('passwordError');
        if (!value) {
            errorElement.textContent = 'Vui lòng nhập mật khẩu';
            return false;
        }
        errorElement.textContent = '';
        return true;
    }
    
    /**
     * Handle login form submission - GỌI API THẬT
     */
    async function handleLoginSubmit(event) {
        event.preventDefault();
        
        const username = usernameInput.value.trim();
        const password = passwordInput.value;
        
        if (!validateUsername(username) || !validatePassword(password)) {
            showNotification('Vui lòng kiểm tra lại thông tin', 'error');
            return;
        }
        
        setLoadingState(true);
        
        try {
            // Gọi API login
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: username,
                    password: password
                })
            });
            
            const data = await response.json();
            console.log('Login response:', data);
            
            if (response.ok) {
                // LẤY TOKEN TỪ FIELD "token" (theo JwtResponse.java)
                const token = data.token;
                
                if (!token) {
                    console.error('No token in response:', data);
                    showNotification('Lỗi: Không nhận được token từ server', 'error');
                    setLoadingState(false);
                    return;
                }
                
                console.log('Token saved:', token.substring(0, 50) + '...');
                
                // Lưu token và thông tin user
                localStorage.setItem('token', token);
                localStorage.setItem('user', JSON.stringify({
                    id: data.id,
                    username: data.username,
                    userCode: data.userCode,
                    userType: data.userType,
                    role: data.role,
                    name: data.username || data.userCode
                }));
                
                showNotification('Đăng nhập thành công!', 'success');
                
                // Chuyển hướng dựa trên role
                setTimeout(() => {
                    redirectToDashboard(data.role);
                }, 1500);
            } else {
                showNotification(data.message || 'Sai tên đăng nhập hoặc mật khẩu', 'error');
                setLoadingState(false);
            }
            
        } catch (error) {
            console.error('Login error:', error);
            showNotification('Lỗi kết nối máy chủ. Vui lòng thử lại sau.', 'error');
            setLoadingState(false);
        }
    }
    
    /**
     * Chuyển hướng theo Role - ĐÃ SỬA ĐÚNG
     */
    function redirectToDashboard(role) {
        let path = '/pages/';
        
        // ROLE_ADMIN, ROLE_LECTURER, ROLE_STUDENT từ Spring Security
        if (role === 'ROLE_ADMIN') {
            path += 'admin/admin-dashboard.html';
        } else if (role === 'ROLE_LECTURER') {
            path += 'academic/course-classes.html';
        } else {
            path += 'academic/class-management.html';
        }
        
        console.log('Redirecting to:', path);
        window.location.href = path;
    }
    
    function setLoadingState(isLoading) {
        loginBtn.disabled = isLoading;
        loginBtn.style.opacity = isLoading ? '0.8' : '1';
        if (isLoading) loginLoader.classList.remove('hidden');
        else loginLoader.classList.add('hidden');
    }
    
    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.style.cssText = `position:fixed;top:20px;right:20px;padding:12px 24px;border-radius:8px;background:${type==='success'?'#10B981':'#EF4444'};color:white;z-index:9999;font-weight:500;box-shadow:0 4px 12px rgba(0,0,0,0.1);z-index:10000;`;
        notification.textContent = message;
        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 4000);
    }
    
    function initializePasswordToggle() {
        const toggle = document.getElementById('passwordToggle');
        if (toggle) {
            toggle.addEventListener('click', () => {
                const type = passwordInput.type === 'password' ? 'text' : 'password';
                passwordInput.type = type;
                const icon = toggle.querySelector('.toggle-icon');
                if (icon) {
                    icon.textContent = type === 'password' ? 'visibility_off' : 'visibility';
                }
            });
        }
    }
});