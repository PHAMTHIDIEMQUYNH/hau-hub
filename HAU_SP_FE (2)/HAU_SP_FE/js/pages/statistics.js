// File: ../../js/pages/statistics.js
// ĐÃ XÓA IMPORT GÂY LỖI - SỬ DỤNG BIẾN CHART TOÀN CỤC TỪ CDN TRONG HTML

document.addEventListener('DOMContentLoaded', function() {
    // Khởi tạo các biểu đồ với số liệu giả lập ban đầu
    initCharts();
});

// Hàm để trang Dashboard gọi khi có số liệu thật
window.updateCharts = function(realTotalUsers, realTotalPosts) {
    console.log("Đang cập nhật biểu đồ với dữ liệu thật:", realTotalUsers);
    // Logic cập nhật Chart nếu cần thiết
};

function initCharts() {
    // Vẽ các biểu đồ mini trên card KPI
    createMiniChart('users-chart', [30, 45, 60, 70, 85, 90, 100], '#0A2463');
    createMiniChart('posts-chart', [10, 20, 15, 30, 45, 50, 60], '#10b981');
    createMiniChart('courses-chart', [5, 10, 15, 12, 18, 22, 25], '#f59e0b');
    createMiniChart('ai-docs-chart', [2, 5, 8, 12, 15, 18, 20], '#ef4444');
    
    // Biểu đồ lớn
    createUserGrowthChart();
}

function createMiniChart(id, data, color) {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['', '', '', '', '', '', ''],
            datasets: [{
                data: data,
                borderColor: color,
                borderWidth: 2,
                pointRadius: 0,
                fill: false,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { x: { display: false }, y: { display: false } }
        }
    });
}

function createUserGrowthChart() {
    const canvas = document.getElementById('user-growth-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7'],
            datasets: [{
                label: 'Người dùng',
                data: [500, 800, 1200, 1500, 1700, 1750, 1785],
                borderColor: '#0A2463',
                backgroundColor: 'rgba(10, 36, 99, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } }
        }
    });
}