// Forgot Password - Simple version (1 step: send email -> receive new password)

function showError(elementId, message) {
    const errorEl = document.getElementById(elementId);
    if (errorEl) {
        errorEl.textContent = message;
        setTimeout(() => {
            if (errorEl.textContent === message) errorEl.textContent = '';
        }, 5000);
    }
}

function setLoading(isLoading) {
    const btn = document.getElementById('sendBtn');
    if (!btn) return;
    const btnText = btn.querySelector('.btn-text');
    const loader = btn.querySelector('.btn-loader');
    
    if (isLoading) {
        btn.disabled = true;
        if (btnText) btnText.style.opacity = '0.7';
        if (loader) loader.classList.add('visible');
    } else {
        btn.disabled = false;
        if (btnText) btnText.style.opacity = '1';
        if (loader) loader.classList.remove('visible');
    }
}

async function sendResetRequest(email) {
    setLoading(true);
    
    try {
        const response = await fetch('/api/auth/forgot-password', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email: email })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            // Hide form, show success message
            document.getElementById('forgotPasswordForm').style.display = 'none';
            document.getElementById('successMessage').style.display = 'block';
        } else {
            showError('emailError', data.error || 'Email không tồn tại trong hệ thống');
        }
    } catch (error) {
        console.error('Reset password error:', error);
        showError('emailError', 'Lỗi kết nối đến server. Vui lòng thử lại.');
    } finally {
        setLoading(false);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('forgotPasswordForm');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = document.getElementById('resetEmail').value;
            if (!email) {
                showError('emailError', 'Vui lòng nhập email');
                return;
            }
            sendResetRequest(email);
        });
    }
});