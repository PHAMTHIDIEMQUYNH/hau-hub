document.addEventListener('DOMContentLoaded', () => {
    console.log("🚀 AI Chat page loaded");
    
    const chatMessages = document.getElementById('chatMessages');
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendMessage');
    const loadingTemplate = document.getElementById('loading-template');
    const chatHistoryList = document.getElementById('chatHistoryList');
    
    // State
    let currentSessionId = localStorage.getItem('ai_session_id');
    console.log("📌 Current session ID:", currentSessionId);
    
    // ==================== HELPER FUNCTIONS ====================
    
    function getAuthToken() {
        const token = localStorage.getItem('token');
        console.log("🔑 Token exists:", token ? "✅ Yes" : "❌ No");
        if (token) {
            console.log("🔑 Token preview:", token.substring(0, 50) + "...");
        }
        return token;
    }
    
    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/&/g, '&amp;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;')
                  .replace(/"/g, '&quot;')
                  .replace(/'/g, '&#39;');
    }
    
    function scrollToBottom() {
        if (chatMessages) {
            chatMessages.scrollTo({
                top: chatMessages.scrollHeight,
                behavior: 'smooth'
            });
        }
    }
    
    function showNotification(message, type = 'info') {
        const oldToast = document.querySelector('.custom-toast');
        if (oldToast) oldToast.remove();
        
        const toast = document.createElement('div');
        toast.className = 'custom-toast';
        toast.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            z-index: 9999;
            padding: 10px 20px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.2);
            color: white;
            font-size: 14px;
            ${type === 'success' ? 'background: #10b981;' : type === 'error' ? 'background: #ef4444;' : 'background: #136dec;'}
        `;
        toast.innerText = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }
    
    function addWelcomeMessage() {
        console.log("📝 Adding welcome message");
        if (!chatMessages) {
            console.error("❌ chatMessages element not found!");
            return;
        }
        chatMessages.innerHTML = `
            <div class="chat-message assistant">
                <div class="message-avatar">
                    <div class="ai-avatar-small">
                        <span class="material-symbols-outlined">smart_toy</span>
                    </div>
                </div>
                <div class="message-content">
                    <div class="message-sender ai">HauAssistant AI</div>
                    <div class="message-bubble ai">
                        Xin chào! Tôi là trợ lý AI của HauHub. Tôi có thể giúp gì cho bạn trong học tập hôm nay?
                        <div class="quick-actions">
                            <button class="quick-action-chip" data-question="Hướng dẫn đăng ký tín chỉ">📚 Đăng ký tín chỉ</button>
                            <button class="quick-action-chip" data-question="Thông tin học bổng">🎓 Học bổng</button>
                            <button class="quick-action-chip" data-question="Lịch thi">📅 Lịch thi</button>
                        </div>
                    </div>
                    <div class="message-time">Vừa xong</div>
                </div>
            </div>
        `;
        
        document.querySelectorAll('.quick-action-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                const question = chip.dataset.question;
                if (question) {
                    messageInput.value = question;
                    sendMessage();
                }
            });
        });
    }
    
    // ==================== CREATE MESSAGE ELEMENT ====================
    
     // ==================== CREATE MESSAGE ELEMENT (ĐÃ SỬA) ====================

function createMessageElement(role, text, extra = null) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${role === 'user' ? 'user' : 'assistant'}`;

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const avatarHtml = role === 'assistant'
        ? `<div class="message-avatar">
             <div class="ai-avatar-small">
               <span class="material-symbols-outlined">smart_toy</span>
             </div>
           </div>`
        : `<div class="message-avatar">
             <div class="user-avatar">
               <span class="material-symbols-outlined">person</span>
             </div>
           </div>`;

    let formattedText = text ? text.toString() : '';

    // ========== XỬ LÝ CLEAN NỘI DUNG (Chỉ áp dụng cho AI) ==========
    if (role === 'assistant' && formattedText) {
        // Xóa các mẫu lặp thừa thường gặp từ backend
        formattedText = formattedText
            .replace(/^Câu hỏi:.*?\?\s*/is, '')           // Xóa "Câu hỏi: ..."
            .replace(/^Trả lời:\s*/i, '')                 // Xóa "Trả lời:"
            .replace(/^.+?\?:\s*/, '')                    // Fallback
            .replace(/^AI:\s*/i, '')
            .trim();
    }

    // ========== XỬ LÝ BẢNG ==========
    const tablePattern = /(?:\n|^)(\|.*\|)\n\|[-:\s|]+\|\n((?:\|.*\|\n?)+)/g;

    formattedText = formattedText.replace(tablePattern, (match, headerRow, bodyRows) => {
        const headers = headerRow.split('|').filter(cell => cell.trim());
        
        const isComparisonTable = /so sánh|khác nhau|phân biệt|đối chiếu/i.test(match);

        if (!isComparisonTable) {
            // Chuyển bảng thường thành text dễ đọc
            const rows = bodyRows.trim().split('\n').filter(row => row.trim().startsWith('|'));
            let textHtml = '<div style="margin: 8px 0;">';
            for (const row of rows) {
                const cells = row.split('|').filter(cell => cell.trim());
                if (cells.length >= 2) {
                    textHtml += `<div style="margin-bottom: 4px;">
                                    <strong>${cells[0].trim()}:</strong> ${cells.slice(1).join(' - ').trim()}
                                 </div>`;
                }
            }
            textHtml += '</div>';
            return textHtml;
        }

        // Bảng so sánh → giữ nguyên dạng bảng
        const headersHtml = headers.map(cell => 
            `<th style="border: 1px solid #cbd5e1; padding: 8px 12px; background: #1e40af; color: white;">${cell.trim()}</th>`
        ).join('');

        const rows = bodyRows.trim().split('\n').filter(row => row.trim().startsWith('|'));
        const bodyHtml = rows.map(row => {
            const cells = row.split('|').filter(cell => cell.trim());
            return `<tr>${cells.map(cell => 
                `<td style="border: 1px solid #cbd5e1; padding: 8px 12px;">${cell.trim()}</td>`
            ).join('')}</tr>`;
        }).join('');

        return `<div style="overflow-x: auto; margin: 12px 0;">
                    <p style="margin-bottom: 8px; font-weight: 600; color: #1e40af;">📊 So sánh:</p>
                    <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; font-size: 13px;">
                        <thead><tr>${headersHtml}</tr></thead>
                        <tbody>${bodyHtml}</tbody>
                    </table>
                </div>`;
    });

    // ========== XỬ LÝ ĐỊNH DẠNG TEXT ==========
    formattedText = formattedText
        .replace(/&lt;br&gt;/g, '<br>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/`(.*?)`/g, '<code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-family: monospace;">$1</code>')
        .replace(/\n/g, '<br>');

    // Xử lý LaTeX
    formattedText = formattedText.replace(/\\\[([\s\S]*?)\\\]/g, (match, content) => {
        const clean = content.replace(/<br>/g, '').trim();
        return `<div class="math-display" style="background: #f0f9ff; padding: 12px; border-radius: 8px; margin: 12px 0; border-left: 4px solid #3b82f6;">
                    <div style="font-weight: 600; margin-bottom: 8px; color: #1e40af;">📐 Công thức:</div>
                    <div class="math">\\[${clean}\\]</div>
                </div>`;
    });

    formattedText = formattedText.replace(/\\\(([\s\S]*?)\\\)/g, (match, content) => {
        const clean = content.replace(/<br>/g, '').trim();
        return `<span class="math-inline">\\(${clean}\\)</span>`;
    });

    let contentHtml = `<div class="message-text" style="line-height: 1.6;">${formattedText}</div>`;

    // Thêm forum links nếu có
    if (extra && extra.forumLinks && extra.forumLinks.length > 0) {
        contentHtml += `<div class="forum-links" style="margin-top: 12px;">`;
        for (const link of extra.forumLinks) {
            contentHtml += `
                <a href="/pages/forum/forum.html?topicId=${link.id}" target="_blank" style="display: block; padding: 10px 12px; background: rgba(0,0,0,0.05); border-radius: 10px; margin-bottom: 8px; text-decoration: none;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span class="material-symbols-outlined" style="font-size: 18px;">forum</span>
                        <strong style="color: #1d4ed8;">${escapeHtml(link.title)}</strong>
                    </div>
                    <p style="margin: 6px 0 0 26px; font-size: 12px; color: #64748b;">${escapeHtml(link.excerpt)}</p>
                </a>`;
        }
        contentHtml += `</div>`;
    }

    // Thêm gợi ý đăng bài
    if (extra && extra.suggestPost) {
        contentHtml += `
            <div class="suggest-post-box" style="margin-top: 12px; background: #f0f9ff; border-radius: 12px; padding: 12px; border-left: 4px solid #3b82f6;">
                <div style="font-weight: 600; margin-bottom: 8px; color: #1e40af;">📝 Tớ sẽ đăng câu hỏi này lên diễn đàn:</div>
                <div style="margin-bottom: 4px;"><strong>Tiêu đề:</strong> ${escapeHtml(extra.suggestedTitle)}</div>
                <div><strong>Nội dung:</strong> ${escapeHtml(extra.suggestedContent)}</div>
                <div style="margin-top: 12px; display: flex; gap: 12px; justify-content: flex-end;">
                    <button class="confirm-post-btn" data-title="${escapeHtml(extra.suggestedTitle)}" data-content="${escapeHtml(extra.suggestedContent)}" 
                            style="background: #3b82f6; color: white; border: none; padding: 6px 16px; border-radius: 20px; cursor: pointer;">Đăng bài</button>
                    <button class="cancel-post-btn" style="background: #e2e8f0; color: #334155; border: none; padding: 6px 16px; border-radius: 20px; cursor: pointer;">Hủy</button>
                </div>
            </div>`;
    }

    const senderName = role === 'assistant' ? 'HauAssistant AI' : 'Bạn';

    messageDiv.innerHTML = `
        ${avatarHtml}
        <div class="message-content">
            <div class="message-sender ${role === 'assistant' ? 'ai' : 'user'}">${senderName}</div>
            <div class="message-bubble ${role === 'assistant' ? 'ai' : 'user'}">${contentHtml}</div>
            <div class="message-time">${time}</div>
        </div>
    `;

    // Event cho nút đăng bài
    if (extra && extra.suggestPost) {
        const confirmBtn = messageDiv.querySelector('.confirm-post-btn');
        const cancelBtn = messageDiv.querySelector('.cancel-post-btn');

        if (confirmBtn) {
            confirmBtn.addEventListener('click', async () => {
                await handleSuggestPost(confirmBtn.dataset.title, confirmBtn.dataset.content);
            });
        }
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                window.pendingPost = null;
                showNotification('Đã hủy đăng bài', 'info');
            });
        }
    }

    // Render MathJax nếu có
    if (window.MathJax && typeof window.MathJax.typesetPromise === 'function') {
        window.MathJax.typesetPromise([messageDiv]).catch(err => console.log('MathJax error:', err));
    }

    return messageDiv;
}
    
    // ==================== API CALLS ====================
    
    async function callAPI(endpoint, method = 'GET', body = null) {
        const token = getAuthToken();
        console.log(`📡 Calling API: ${method} ${endpoint}`);
        
        if (!token) {
            console.error("❌ No token found! Redirecting to login...");
            showNotification('Vui lòng đăng nhập lại', 'error');
            setTimeout(() => {
                window.location.href = '/pages/auth/login.html';
            }, 1500);
            throw new Error('No token');
        }
        
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        };
        
        const options = { method, headers };
        if (body) options.body = JSON.stringify(body);
        
        console.log("📡 Request options:", { endpoint, method, body: body ? JSON.stringify(body).substring(0, 200) : null });
        
        try {
            const response = await fetch(`/api/ai${endpoint}`, options);
            console.log(`📡 Response status: ${response.status} ${response.statusText}`);
            
            if (response.status === 401) {
                console.error("❌ 401 Unauthorized - Token invalid or expired");
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                showNotification('Phiên đăng nhập hết hạn, vui lòng đăng nhập lại', 'error');
                setTimeout(() => {
                    window.location.href = '/pages/auth/login.html';
                }, 1500);
                throw new Error('Unauthorized');
            }
            
            if (!response.ok) {
                console.error(`❌ HTTP ${response.status}: ${response.statusText}`);
                throw new Error(`HTTP ${response.status}`);
            }
            
            const data = await response.json();
            console.log(`✅ API success:`, data);
            return data;
        } catch (error) {
            console.error(`❌ API call failed: ${endpoint}`, error);
            throw error;
        }
    }
    
    async function sendMessageToAI(query, sessionId) {
    console.log(" Sending message to AI:", { query, sessionId });
    return await callAPI('/chat', 'POST', { 
        query: query, 
        sessionId: sessionId || null 
    });
}
    
    async function getChatSessions() {
        console.log("📋 Fetching chat sessions...");
        try {
            const result = await callAPI('/sessions', 'GET');
            if (Array.isArray(result)) return result;
            if (result && result.data) return result.data;
            return [];
        } catch (error) {
            console.error('Error fetching sessions:', error);
            return [];
        }
    }
    
    async function getChatHistory(sessionId) {
        console.log("📜 Fetching chat history for session:", sessionId);
        try {
            return await callAPI(`/history?sessionId=${sessionId}`, 'GET');
        } catch (error) {
            console.error('Error fetching chat history:', error);
            return [];
        }
    }
    
    async function suggestPost(title, content) {
        console.log("📝 Suggesting post:", { title, content });
        return await callAPI('/suggest-post', 'POST', { title, content });
    }
    
       async function handleSuggestPost(title, content) {
    try {
        showNotification('Đang đăng bài lên diễn đàn...', 'info');
        const result = await suggestPost(title, content);
        
        if (result && result.topicId) {
            // Tạo link đúng
            const forumUrl = `/pages/forum/forum.html?topicId=${result.topicId}`;
            
            // ========== SỬA PHẦN NÀY - TẠO LINK DẠNG HTML CÓ THỂ CLICK ==========
            const linkHtml = `<a href="${forumUrl}" target="_blank" style="display: inline-block; padding: 10px 16px; background: #eef2ff; color: #1d4ed8; border-radius: 10px; text-decoration: none; margin: 10px 0; font-weight: 500;">
                🔗 Xem bài viết chi tiết
            </a>`;
            
            const successMsg = `🧡 **Đã đăng bài thành công!**\n\n📌 **Tiêu đề:** ${title}\n\n${linkHtml}\n\nCậu có thể click vào link để xem bài viết hoặc copy chia sẻ với bạn bè nhé!`;
            // ====================================================================
            
            const confirmMsg = createMessageElement('assistant', successMsg);
            if (chatMessages) chatMessages.appendChild(confirmMsg);
            scrollToBottom();
            
            // Lưu link vào localStorage để hỏi sau
            localStorage.setItem('last_posted_topic_id', result.topicId);
            localStorage.setItem('last_posted_topic_url', forumUrl);
            localStorage.setItem('last_posted_topic_title', title);
            
            window.pendingPost = null;
            
            // KHÔNG tự động redirect, để user tự click link
        } else {
            showNotification('Đăng bài thất bại, vui lòng thử lại', 'error');
        }
    } catch (error) {
        console.error('Error posting to forum:', error);
        showNotification('Đăng bài thất bại: ' + error.message, 'error');
    }
}
    
    // ==================== LOAD CHAT HISTORY LIST ====================
    
    async function loadChatHistoryList() {
        console.log("🔄 Loading chat history list...");
        if (!chatHistoryList) {
            console.error("❌ chatHistoryList element not found!");
            return;
        }
        
        try {
            const sessions = await getChatSessions();
            console.log("📋 Sessions received:", sessions);
            
            if (!sessions || sessions.length === 0) {
                chatHistoryList.innerHTML = `<div class="empty-history">✨ Chưa có cuộc trò chuyện nào</div>`;
                return;
            }
            
            let html = '';
            for (const session of sessions) {
                const sessionId = session.sessionId || session.id;
                const title = session.title || 'Cuộc trò chuyện';
                const isActive = sessionId === currentSessionId ? 'active' : '';
                
                html += `
                    <div class="chat-item ${isActive}" data-session-id="${sessionId}">
                        <div class="chat-item-content">
                            <span class="material-symbols-outlined chat-item-icon">chat</span>
                            <span class="chat-item-title">${escapeHtml(title)}</span>
                        </div>
                    </div>
                `;
            }
            
            chatHistoryList.innerHTML = html;
            
            document.querySelectorAll('.chat-item').forEach(item => {
                item.addEventListener('click', () => {
                    const sessionId = item.dataset.sessionId;
                    if (sessionId) {
                        console.log("🖱️ Clicked on chat item:", sessionId);
                        loadSpecificChat(sessionId);
                    }
                });
            });
            
        } catch (error) {
            console.error('Error loading chat list:', error);
            chatHistoryList.innerHTML = `<div class="empty-history">⚠️ Không thể tải lịch sử</div>`;
        }
    }
    
    // ==================== LOAD SPECIFIC CHAT ====================
    
   async function loadSpecificChat(sessionId) {
    console.log("🔄 Đang tải lịch sử chat:", sessionId);
    if (!sessionId) return;

    currentSessionId = sessionId;
    localStorage.setItem('ai_session_id', sessionId);

    if (chatMessages) {
        chatMessages.innerHTML = '<div style="text-align: center; padding: 50px; color: #64748b;">Đang tải tin nhắn...</div>';
    }

    try {
        const history = await getChatHistory(sessionId);
        console.log("📜 HISTORY RAW:", history);

        if (chatMessages) chatMessages.innerHTML = '';

        if (history && history.length > 0) {
            for (const msg of history) {
                let role = 'assistant';
                let content = msg.content || msg.message || '';

                const type = String(msg.messageType || msg.role || msg.type || '').toLowerCase().trim();

                // Logic phân biệt User - AI
                if (type.includes('người dùng') || 
                    type.includes('user') || 
                    type.includes('học viên') || 
                    type === 'sender' || 
                    msg.isUser === true) {
                    role = 'user';
                }

                console.log(`Tin nhắn: "${content.substring(0, 50)}..." → Type: "${msg.messageType}" → Role: ${role}`);

                const messageDiv = createMessageElement(role, content);
                chatMessages.appendChild(messageDiv);
            }
            scrollToBottom();
        } else {
            addWelcomeMessage();
        }

    } catch (error) {
        console.error('Lỗi tải lịch sử:', error);
        if (chatMessages) {
            chatMessages.innerHTML = '';
            addWelcomeMessage();
        }
    }

    await loadChatHistoryList();
}
    
    // ==================== SEND MESSAGE ====================
    
    async function sendMessage() {
        const text = messageInput?.value.trim();
        console.log("========== SEND MESSAGE ==========");
        console.log("📤 Text:", text);
        console.log("📌 window.pendingPost before check:", window.pendingPost);
        
        if (!text) {
            console.log("❌ Empty message, ignoring");
            return;
        }
        
        // ========== KIỂM TRA CÂU HỎI VỀ LINK BÀI VIẾT ==========
        const lowerText = text.toLowerCase();
        if ((lowerText.includes('link') || lowerText.includes('bài viết')) && 
            (lowerText.includes('vừa đăng') || lowerText.includes('mới đăng'))) {
            
            const lastTopicId = localStorage.getItem('last_posted_topic_id');
            const lastTopicUrl = localStorage.getItem('last_posted_topic_url');
            const lastTopicTitle = localStorage.getItem('last_posted_topic_title');
            
            if (lastTopicId && lastTopicUrl) {
                const linkMsg = createMessageElement('assistant', `🔗 **Bài viết cậu vừa đăng:**\n\n📌 **Tiêu đề:** ${lastTopicTitle || 'Bài viết của bạn'}\n🔗 **Link:** ${lastTopicUrl}\n\nNhấp vào link để xem chi tiết nhé! 🧡`);
                if (chatMessages) chatMessages.appendChild(linkMsg);
                scrollToBottom();
                messageInput.value = '';
                return;
            }
        }
        // ===================================================
        
        // ========== KIỂM TRA LỆNH ĐỒNG Ý ĐĂNG BÀI ==========
        const isConfirm = lowerText === 'ok' || lowerText === 'đăng bài' || lowerText === 'đồng ý' || lowerText === 'có' || lowerText === 'ok giúp mình đi';
        
        console.log("🔍 isConfirm:", isConfirm);
        console.log("🔍 window.pendingPost:", window.pendingPost);
        
        if (isConfirm && window.pendingPost) {
            console.log("📝 User confirmed, creating post...");
            await handleSuggestPost(window.pendingPost.title, window.pendingPost.content);
            window.pendingPost = null;
            messageInput.value = '';
            return;
        }
        // ===================================================
        
        // Hiển thị tin nhắn người dùng
        const userMsg = createMessageElement('user', text);
        if (chatMessages) chatMessages.appendChild(userMsg);
        
        messageInput.value = '';
        messageInput.style.height = 'auto';
        scrollToBottom();
        
        if (loadingTemplate) {
            loadingTemplate.style.display = 'flex';
            scrollToBottom();
        }
        
        try {
            console.log("📤 Calling AI API...");
            const response = await sendMessageToAI(text, currentSessionId);
            console.log("📥 AI Response:", response);
            
            if (response.sessionId) {
                currentSessionId = response.sessionId;
                localStorage.setItem('ai_session_id', currentSessionId);
                console.log("📌 Updated session ID:", currentSessionId);
            }
            
            if (loadingTemplate) loadingTemplate.style.display = 'none';
            
            if (response.has_answer === true) {
                console.log("✅ Case 1: Has answer");
                const aiMsg = createMessageElement('assistant', response.answer);
                if (chatMessages) chatMessages.appendChild(aiMsg);
                window.pendingPost = null;
            }
            else if (response.suggest_forum_links === true && response.forum_suggestions?.length > 0) {
                console.log("🔗 Case 2: Suggest forum links", response.forum_suggestions);
                const aiMsg = createMessageElement('assistant', response.answer, {
                    forumLinks: response.forum_suggestions
                });
                if (chatMessages) chatMessages.appendChild(aiMsg);
                window.pendingPost = null;
            }
            else if (response.suggest_post === true) {
                console.log("📝 Case 3: Suggest post");
                console.log("📝 Saving pendingPost with text:", text);
                
                window.pendingPost = {
                    title: text.length > 100 ? text.substring(0, 100) : text,
                    content: text
                };
                console.log("📝 window.pendingPost saved:", window.pendingPost);
                
                const aiMsg = createMessageElement('assistant', response.answer, {
                    suggestPost: true,
                    suggestedTitle: window.pendingPost.title,
                    suggestedContent: window.pendingPost.content
                });
                if (chatMessages) chatMessages.appendChild(aiMsg);
            }
            else {
                console.log("❓ Case 4: Fallback");
                const aiMsg = createMessageElement('assistant', response.answer || 'Xin lỗi, tớ chưa hiểu câu hỏi của cậu.');
                if (chatMessages) chatMessages.appendChild(aiMsg);
                window.pendingPost = null;
            }
            
            scrollToBottom();
            await loadChatHistoryList();
            
        } catch (error) {
            console.error("❌ Send message error:", error);
            if (loadingTemplate) loadingTemplate.style.display = 'none';
            const errorMsg = createMessageElement('assistant', `Xin lỗi, tớ gặp lỗi: ${error.message}`);
            if (chatMessages) chatMessages.appendChild(errorMsg);
            scrollToBottom();
            showNotification(error.message, 'error');
        }
    }
    
    // ==================== START NEW CHAT ====================
    
    function startNewChat() {
        console.log("🆕 Starting new chat");
        currentSessionId = null;
        localStorage.removeItem('ai_session_id');
        window.pendingPost = null;
        
        if (chatMessages) {
            chatMessages.innerHTML = '';
        }
        addWelcomeMessage();
        
        showNotification('Đã tạo cuộc trò chuyện mới', 'success');
        loadChatHistoryList();
    }
    
    // ==================== CLEAR CHAT ====================
    
    function clearChat() {
        console.log("🗑️ Clearing chat");
        if (confirm('Bạn có chắc muốn xóa toàn bộ tin nhắn?')) {
            if (chatMessages) {
                chatMessages.innerHTML = '';
            }
            addWelcomeMessage();
            showNotification('Đã xóa tin nhắn', 'success');
        }
    }
    
    // ==================== EVENT LISTENERS ====================
    
    console.log("🔌 Setting up event listeners...");
    
    if (sendBtn) {
        sendBtn.addEventListener('click', sendMessage);
        console.log("✅ Send button listener attached");
    } else {
        console.error("❌ Send button not found!");
    }
    
    if (messageInput) {
        messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
        
        messageInput.addEventListener('input', function() {
            this.style.height = 'auto';
            this.style.height = (this.scrollHeight) + 'px';
        });
        console.log("✅ Message input listener attached");
    } else {
        console.error("❌ Message input not found!");
    }
    
    const newChatBtn = document.getElementById('newChatBtn');
    if (newChatBtn) {
        newChatBtn.addEventListener('click', startNewChat);
        console.log("✅ New chat button listener attached");
    } else {
        console.error("❌ New chat button not found!");
    }
    
    const clearChatBtn = document.getElementById('clearChat');
    if (clearChatBtn) {
        clearChatBtn.addEventListener('click', clearChat);
        console.log("✅ Clear chat button listener attached");
    }
    
    const shareChatBtn = document.getElementById('shareChat');
    if (shareChatBtn) {
        shareChatBtn.addEventListener('click', () => {
            navigator.clipboard.writeText(window.location.href);
            showNotification('Đã sao chép liên kết!', 'success');
        });
        console.log("✅ Share button listener attached");
    }
    
    const exportChatBtn = document.getElementById('exportChat');
    if (exportChatBtn) {
        exportChatBtn.addEventListener('click', () => {
            showNotification('Đang chuẩn bị file PDF...', 'info');
        });
        console.log("✅ Export button listener attached");
    }
    
    document.querySelectorAll('.quick-suggestion').forEach(btn => {
        btn.addEventListener('click', () => {
            const suggestion = btn.dataset.suggestion;
            if (suggestion) {
                messageInput.value = suggestion;
                sendMessage();
            }
        });
    });
    console.log("✅ Quick suggestions listeners attached");
    
    document.querySelectorAll('.faq-item').forEach(item => {
        item.addEventListener('click', () => {
            const question = item.querySelector('.faq-question')?.innerText;
            if (question) {
                messageInput.value = question;
                sendMessage();
            }
        });
    });
    console.log("✅ FAQ items listeners attached");
    
    // ==================== KHỞI TẠO ====================
    
    console.log("🎬 Initializing...");
    
    document.querySelectorAll('.quick-action-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const question = chip.dataset.question;
            if (question) {
                messageInput.value = question;
                sendMessage();
            }
        });
    });
    
    loadChatHistoryList();
    
    if (currentSessionId) {
        console.log("📌 Loading existing session:", currentSessionId);
        loadSpecificChat(currentSessionId);
    } else {
        console.log("📌 No existing session, showing welcome message");
        scrollToBottom();
    }
    
    console.log("✅ AI Chat page initialized successfully!");
});