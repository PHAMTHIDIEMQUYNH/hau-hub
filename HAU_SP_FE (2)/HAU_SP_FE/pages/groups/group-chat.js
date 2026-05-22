/**
 * HauHub - Group Chat Logic
 * NÂNG CẤP: Real-time polling, nhóm tin nhắn theo ngày, "vừa xong", skeleton loading, reply
 */

class GroupChat {
    constructor() {
        // DOM Elements
        this.chatMessages = document.getElementById('chat-messages');
        this.messageInput = document.getElementById('message-input');
        this.sendButton = document.getElementById('send-message');
        this.searchInput = document.querySelector('.search-input');
        this.chatTitle = document.querySelector('.chat-title');
        
        // File upload elements
        this.fileInput = null;
        this.attachBtn = null;
        
        // State
        this.currentGroupId = null;
        this.currentGroupName = null;
        this.groups = [];
        this.lastMessageId = 0;
        this.pollingInterval = null;
        this.isTabActive = true;
        this.replyingTo = null;  // Lưu tin nhắn đang reply
        
        // Khởi tạo
        this.init();
        this.loadMyGroups();
        this.setupTabVisibility();
    }

    // ==================== HELPER ====================
    
    getAuthToken() {
        return localStorage.getItem('token');
    }

    getCurrentUserId() {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        return user.id;
    }

    getCurrentUserFullName() {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        return user.fullName || 'Người dùng';
    }

    async callAPI(endpoint, method = 'GET', body = null) {
        const token = this.getAuthToken();
        
        if (!token) {
            console.error('No token, redirecting to login...');
            window.location.href = '/pages/auth/login.html';
            throw new Error('No token');
        }
        
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        };
        
        const options = { method, headers };
        if (body) options.body = JSON.stringify(body);
        
        try {
            const response = await fetch(`/api/groups${endpoint}`, options);
            
            if (response.status === 401) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/pages/auth/login.html';
                throw new Error('Unauthorized');
            }
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            if (method !== 'DELETE' && response.status !== 204) {
                return await response.json();
            }
            return null;
            
        } catch (error) {
            console.error(`API call failed: ${endpoint}`, error);
            throw error;
        }
    }

    escapeHTML(str) {
        if (!str) return '';
        const p = document.createElement('p');
        p.textContent = str;
        return p.innerHTML;
    }

    scrollToBottom() {
        if (this.chatMessages) {
            this.chatMessages.scrollTo({
                top: this.chatMessages.scrollHeight,
                behavior: 'smooth'
            });
        }
    }

    showNotification(message, type = 'info') {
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

    // ==================== REAL-TIME POLLING ====================
    
    setupTabVisibility() {
        document.addEventListener('visibilitychange', () => {
            this.isTabActive = !document.hidden;
            if (this.isTabActive && this.currentGroupId) {
                this.loadNewMessages(); // Tải tin nhắn mới khi tab active lại
            }
        });
    }

    startPolling() {
        if (this.pollingInterval) clearInterval(this.pollingInterval);
        
        this.pollingInterval = setInterval(() => {
            if (this.isTabActive && this.currentGroupId) {
                this.loadNewMessages();
            }
        }, 3000); // Polling mỗi 3 giây
    }

    stopPolling() {
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
        }
    }

    async loadNewMessages() {
        if (!this.currentGroupId) return;
        
        try {
            const url = this.lastMessageId > 0 
                ? `/${this.currentGroupId}/messages?since=${this.lastMessageId}`
                : `/${this.currentGroupId}/messages`;
            
            const messages = await this.callAPI(url);
            
            if (messages && messages.length > 0) {
                // Cập nhật lastMessageId lớn nhất
                const maxId = Math.max(...messages.map(m => m.id));
                if (maxId > this.lastMessageId) {
                    this.lastMessageId = maxId;
                }
                
                // Chỉ thêm tin nhắn mới vào cuối danh sách
                this.appendNewMessages(messages);
            }
        } catch (error) {
            console.error('Error loading new messages:', error);
        }
    }

    // ==================== FORMAT TIME ====================
    
    formatMessageTime(createdAt) {
        if (!createdAt) return 'Vừa xong';
        
        try {
            const msgDate = new Date(createdAt);
            const now = new Date();
            const diffSeconds = Math.floor((now - msgDate) / 1000);
            
            // Nếu tin nhắn trong vòng 60 giây -> "vừa xong"
            if (diffSeconds < 60) {
                return 'Vừa xong';
            }
            
            // Nếu trong vòng 1 giờ -> "X phút trước"
            if (diffSeconds < 3600) {
                const minutes = Math.floor(diffSeconds / 60);
                return `${minutes} phút trước`;
            }
            
            // Nếu trong vòng 24 giờ -> hiển thị giờ
            if (diffSeconds < 86400) {
                return msgDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            }
            
            // Hiển thị ngày/tháng
            return msgDate.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
            
        } catch (e) {
            return 'Vừa xong';
        }
    }

    // ==================== GROUP MESSAGES BY DATE ====================
    
    groupMessagesByDate(messages) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        
        const groups = {};
        
        for (const msg of messages) {
            let dateKey;
            if (!msg.createdAt) {
                dateKey = 'Không rõ ngày';
            } else {
                const msgDate = new Date(msg.createdAt);
                msgDate.setHours(0, 0, 0, 0);
                
                if (msgDate.getTime() === today.getTime()) {
                    dateKey = 'Hôm nay';
                } else if (msgDate.getTime() === yesterday.getTime()) {
                    dateKey = 'Hôm qua';
                } else {
                    dateKey = msgDate.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
                }
            }
            
            if (!groups[dateKey]) groups[dateKey] = [];
            groups[dateKey].push(msg);
        }
        
        return groups;
    }

    // ==================== RENDER FUNCTIONS ====================
    
    showSkeletonMessages() {
        if (this.chatMessages) {
            this.chatMessages.innerHTML = `
                <div style="padding: 1rem;">
                    <div class="skeleton-message" style="display: flex; margin-bottom: 16px;">
                        <div style="width: 36px; height: 36px; background: #e5e5ea; border-radius: 50%; margin-right: 8px;"></div>
                        <div style="flex: 1;">
                            <div style="width: 120px; height: 12px; background: #e5e5ea; border-radius: 4px; margin-bottom: 8px;"></div>
                            <div style="width: 200px; height: 40px; background: #e5e5ea; border-radius: 12px;"></div>
                        </div>
                    </div>
                    <div class="skeleton-message" style="display: flex; justify-content: flex-end; margin-bottom: 16px;">
                        <div style="flex: 1; max-width: 70%;">
                            <div style="width: 80px; height: 12px; background: #e5e5ea; border-radius: 4px; margin-bottom: 8px; margin-left: auto;"></div>
                            <div style="width: 180px; height: 40px; background: #e5e5ea; border-radius: 12px; margin-left: auto;"></div>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    renderMessages(messages) {
        const messagesContainer = document.getElementById('chat-messages');
        if (!messagesContainer) return;
        
        if (!messages || messages.length === 0) {
            messagesContainer.innerHTML = `
                <div class="empty-messages" style="text-align: center; padding: 3rem;">
                    <span class="material-symbols-outlined" style="font-size: 3rem;">chat</span>
                    <p>Chưa có tin nhắn nào. Hãy là người đầu tiên nhắn tin!</p>
                </div>
            `;
            return;
        }
        
        const currentUserId = this.getCurrentUserId();
        
        // Sắp xếp tin nhắn theo thời gian tăng dần
        const sortedMessages = [...messages].sort((a, b) => {
            const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return timeA - timeB;
        });
        
        // Cập nhật lastMessageId
        if (sortedMessages.length > 0) {
            this.lastMessageId = Math.max(...sortedMessages.map(m => m.id));
        }
        
        // Nhóm tin nhắn theo ngày
        const groupedMessages = this.groupMessagesByDate(sortedMessages);
        
        let html = '';
        
        for (const [dateLabel, msgs] of Object.entries(groupedMessages)) {
            // Date divider
            html += `
                <div style="display: flex; justify-content: center; margin: 20px 0 16px 0;">
                    <span style="background: #e5e5ea; padding: 4px 12px; border-radius: 20px; font-size: 11px; color: #666;">${dateLabel}</span>
                </div>
            `;
            
            for (const msg of msgs) {
                const isSent = msg.senderId === currentUserId;
                const timeDisplay = this.formatMessageTime(msg.createdAt);
                const senderName = msg.senderName || (isSent ? 'BẠN' : 'Thành viên');
                const initial = senderName.charAt(0).toUpperCase();
                const hasReply = msg.parentMessageId && msg.parentMessageContent;
                
                if (isSent) {
                    html += `
                        <div class="message-item sent" data-message-id="${msg.id}" data-sender-id="${msg.senderId}" data-content="${this.escapeHTML(msg.messageContent)}" style="display: flex; justify-content: flex-end; margin-bottom: 16px;">
                            <div style="max-width: 70%;">
                                ${hasReply ? `
                                    <div style="background: #e0e7ff; border-left: 3px solid #0A2463; padding: 8px 12px; border-radius: 12px; margin-bottom: 4px; font-size: 12px; color: #555; max-width: 100%;">
                                        <span style="font-weight: 600; color: #0A2463;">Trả lời ${this.escapeHTML(msg.parentSenderName || 'tin nhắn')}:</span>
                                        <p style="margin: 4px 0 0 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${this.escapeHTML(msg.parentMessageContent)}</p>
                                    </div>
                                ` : ''}
                                <div style="display: flex; justify-content: flex-end; align-items: center; gap: 8px; margin-bottom: 4px;">
                                    <span style="font-size: 11px; color: #888;">${timeDisplay}</span>
                                    <span style="font-size: 12px; font-weight: 600; color: #0A2463;">BẠN</span>
                                </div>
                                <div style="background: #0A2463; color: white; padding: 10px 14px; border-radius: 18px; border-bottom-right-radius: 4px;">
                                    <p style="margin: 0; font-size: 14px; line-height: 1.4; word-wrap: break-word;">${this.escapeHTML(msg.messageContent)}</p>
                                </div>
                                <div class="message-actions" style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 4px; opacity: 0; transition: opacity 0.2s;">
                                    <button class="reply-btn" data-msg-id="${msg.id}" data-msg-content="${this.escapeHTML(msg.messageContent)}" data-sender-name="${this.escapeHTML(senderName)}" style="background: none; border: none; color: #888; cursor: pointer; font-size: 11px;">Trả lời</button>
                                </div>
                            </div>
                            <div style="margin-left: 8px;">
                                <div style="width: 36px; height: 36px; background: #0A2463; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 14px;">${initial}</div>
                            </div>
                        </div>
                    `;
                } else {
                    html += `
                        <div class="message-item received" data-message-id="${msg.id}" data-sender-id="${msg.senderId}" data-content="${this.escapeHTML(msg.messageContent)}" style="display: flex; margin-bottom: 16px;">
                            <div style="margin-right: 8px;">
                                <div style="width: 36px; height: 36px; background: #e5e5ea; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #333; font-weight: bold; font-size: 14px;">${initial}</div>
                            </div>
                            <div style="max-width: 70%;">
                                ${hasReply ? `
                                    <div style="background: #e0e7ff; border-left: 3px solid #0A2463; padding: 8px 12px; border-radius: 12px; margin-bottom: 4px; font-size: 12px; color: #555;">
                                        <span style="font-weight: 600; color: #0A2463;">Trả lời ${this.escapeHTML(msg.parentSenderName || 'tin nhắn')}:</span>
                                        <p style="margin: 4px 0 0 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${this.escapeHTML(msg.parentMessageContent)}</p>
                                    </div>
                                ` : ''}
                                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                                    <span style="font-size: 12px; font-weight: 600; color: #333;">${this.escapeHTML(senderName)}</span>
                                    <span style="font-size: 11px; color: #888;">${timeDisplay}</span>
                                </div>
                                <div style="background: #f0f0f0; color: #333; padding: 10px 14px; border-radius: 18px; border-bottom-left-radius: 4px;">
                                    <p style="margin: 0; font-size: 14px; line-height: 1.4; word-wrap: break-word;">${this.escapeHTML(msg.messageContent)}</p>
                                </div>
                                <div class="message-actions" style="display: flex; gap: 12px; margin-top: 4px; opacity: 0; transition: opacity 0.2s;">
                                    <button class="reply-btn" data-msg-id="${msg.id}" data-msg-content="${this.escapeHTML(msg.messageContent)}" data-sender-name="${this.escapeHTML(senderName)}" style="background: none; border: none; color: #888; cursor: pointer; font-size: 11px;">Trả lời</button>
                                </div>
                            </div>
                        </div>
                    `;
                }
            }
        }
        
        messagesContainer.innerHTML = html;
        
        // Gắn sự kiện hover cho message actions
        document.querySelectorAll('.message-item').forEach(item => {
            item.addEventListener('mouseenter', () => {
                const actions = item.querySelector('.message-actions');
                if (actions) actions.style.opacity = '1';
            });
            item.addEventListener('mouseleave', () => {
                const actions = item.querySelector('.message-actions');
                if (actions) actions.style.opacity = '0';
            });
        });
        
        // Gắn sự kiện reply
        document.querySelectorAll('.reply-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const msgId = parseInt(btn.dataset.msgId);
                const msgContent = btn.dataset.msgContent;
                const senderName = btn.dataset.senderName;
                this.setReplyMode(msgId, msgContent, senderName);
            });
        });
        
        this.scrollToBottom();
    }

    appendNewMessages(newMessages) {
        // Lọc ra những tin nhắn chưa có trong DOM
        const existingMessageIds = new Set();
        document.querySelectorAll('.message-item').forEach(item => {
            const id = parseInt(item.dataset.messageId);
            if (id) existingMessageIds.add(id);
        });
        
        const reallyNewMessages = newMessages.filter(msg => !existingMessageIds.has(msg.id));
        
        if (reallyNewMessages.length === 0) return;
        
        // Lấy tin nhắn hiện tại
        const currentMessages = this.getAllCurrentMessages();
        const allMessages = [...currentMessages, ...reallyNewMessages];
        
        // Re-render toàn bộ (để đảm bảo thứ tự đúng)
        this.renderMessages(allMessages);
    }

    getAllCurrentMessages() {
        const messages = [];
        document.querySelectorAll('.message-item').forEach(item => {
            const id = parseInt(item.dataset.messageId);
            const senderId = parseInt(item.dataset.senderId);
            const content = item.dataset.content;
            if (id && content) {
                messages.push({ id, senderId, messageContent: content });
            }
        });
        return messages;
    }

    // ==================== REPLY FUNCTIONALITY ====================
    
    setReplyMode(messageId, messageContent, senderName) {
        this.replyingTo = { id: messageId, content: messageContent, senderName };
        
        // Hiển thị UI đang reply
        const existingReplyBar = document.querySelector('.reply-bar');
        if (existingReplyBar) existingReplyBar.remove();
        
        const replyBar = document.createElement('div');
        replyBar.className = 'reply-bar';
        replyBar.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: space-between;
            background: #e0e7ff;
            padding: 8px 16px;
            border-radius: 8px;
            margin-bottom: 8px;
            font-size: 13px;
        `;
        replyBar.innerHTML = `
            <div style="display: flex; align-items: center; gap: 8px;">
                <span class="material-symbols-outlined" style="font-size: 18px;">reply</span>
                <span><strong>Trả lời ${this.escapeHTML(senderName)}</strong>: ${this.escapeHTML(messageContent.substring(0, 50))}${messageContent.length > 50 ? '...' : ''}</span>
            </div>
            <button id="cancelReplyBtn" style="background: none; border: none; cursor: pointer; color: #666;">
                <span class="material-symbols-outlined" style="font-size: 18px;">close</span>
            </button>
        `;
        
        const inputContainer = document.querySelector('.input-container');
        if (inputContainer) {
            inputContainer.insertBefore(replyBar, inputContainer.firstChild);
        }
        
        document.getElementById('cancelReplyBtn')?.addEventListener('click', () => this.cancelReply());
    }

    cancelReply() {
        this.replyingTo = null;
        const replyBar = document.querySelector('.reply-bar');
        if (replyBar) replyBar.remove();
    }

    async handleSendMessage() {
        const text = this.messageInput?.value.trim();
        if (!text || !this.currentGroupId) return;
        
        let success;
        if (this.replyingTo) {
            // Gửi tin nhắn kèm reply
            success = await this.sendReplyMessageAPI(this.currentGroupId, text, this.replyingTo.id);
            this.cancelReply();
        } else {
            success = await this.sendMessageAPI(this.currentGroupId, text);
        }
        
        if (success) {
            this.messageInput.value = '';
            this.messageInput.style.height = 'auto';
            await this.loadMessages(this.currentGroupId);
        } else {
            this.showNotification('Gửi tin nhắn thất bại', 'error');
        }
    }

    async sendReplyMessageAPI(groupId, content, parentMessageId) {
        try {
            await this.callAPI(`/${groupId}/messages`, 'POST', { content, parentMessageId });
            return true;
        } catch (error) {
            console.error('Error sending reply message:', error);
            return false;
        }
    }

    // ==================== API CALLS (GIỮ NGUYÊN) ====================
    
    async loadMyGroups() {
        try {
            this.showSkeletonGroups();
            const groups = await this.callAPI('/my-groups');
            console.log('My groups:', groups);
            
            if (groups && groups.length > 0) {
                this.groups = groups;
                this.renderGroupList(groups);
            } else {
                this.renderEmptyGroups();
            }
        } catch (error) {
            console.error('Error loading groups:', error);
            this.renderEmptyGroups();
            this.showNotification('Không thể tải danh sách nhóm', 'error');
        }
    }

    showSkeletonGroups() {
        const groupListContainer = document.querySelector('.group-list');
        if (groupListContainer) {
            groupListContainer.innerHTML = `
                <div style="padding: 1rem;">
                    <div style="display: flex; gap: 12px; margin-bottom: 16px;">
                        <div style="width: 48px; height: 48px; background: #e5e5ea; border-radius: 12px;"></div>
                        <div style="flex: 1;">
                            <div style="width: 80%; height: 14px; background: #e5e5ea; border-radius: 4px; margin-bottom: 8px;"></div>
                            <div style="width: 60%; height: 12px; background: #e5e5ea; border-radius: 4px;"></div>
                        </div>
                    </div>
                    <div style="display: flex; gap: 12px; margin-bottom: 16px;">
                        <div style="width: 48px; height: 48px; background: #e5e5ea; border-radius: 12px;"></div>
                        <div style="flex: 1;">
                            <div style="width: 75%; height: 14px; background: #e5e5ea; border-radius: 4px; margin-bottom: 8px;"></div>
                            <div style="width: 55%; height: 12px; background: #e5e5ea; border-radius: 4px;"></div>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    renderEmptyGroups() {
        const groupListContainer = document.querySelector('.group-list');
        if (groupListContainer) {
            groupListContainer.innerHTML = `
                <div class="empty-groups" style="text-align: center; padding: 2rem;">
                    <span class="material-symbols-outlined" style="font-size: 3rem;">groups</span>
                    <p>Bạn chưa có nhóm học tập nào</p>
                </div>
            `;
        }
    }

    renderGroupList(groups) {
        const groupListContainer = document.querySelector('.group-list');
        if (!groupListContainer) return;
        
        groupListContainer.innerHTML = groups.map((group, index) => `
            <div class="group-item ${index === 0 ? 'active' : ''}" data-group-id="${group.id}" data-group-name="${this.escapeHTML(group.name)}">
                <div class="group-icon">
                    <span class="material-symbols-outlined">groups</span>
                </div>
                <div class="group-info">
                    <div class="group-header">
                        <h4 class="group-name">${this.escapeHTML(group.name)}</h4>
                        <span class="group-time"></span>
                    </div>
                    <p class="group-preview">${this.escapeHTML(group.description || 'Nhóm học tập')}</p>
                </div>
            </div>
        `).join('');
        
        document.querySelectorAll('.group-item').forEach(item => {
            item.removeEventListener('click', this.boundSwitchGroup);
            this.boundSwitchGroup = (e) => this.switchGroup(e);
            item.addEventListener('click', this.boundSwitchGroup);
        });
        
        if (groups.length > 0) {
            const firstGroup = groups[0];
            this.currentGroupId = firstGroup.id;
            this.currentGroupName = firstGroup.name;
            if (this.chatTitle) this.chatTitle.textContent = firstGroup.name;
            
            this.loadGroupDetail(firstGroup.id);
            this.loadMessages(firstGroup.id);
            this.loadMembers(firstGroup.id);
            this.loadMaterials(firstGroup.id);
            this.startPolling();
        }
    }

    async loadGroupDetail(groupId) {
        try {
            const detail = await this.callAPI(`/${groupId}`);
            console.log('Group detail:', detail);
            this.updateGroupInfo(detail);
            return detail;
        } catch (error) {
            console.error('Error loading group detail:', error);
        }
    }

    async loadMessages(groupId) {
        try {
            this.showSkeletonMessages();
            const messages = await this.callAPI(`/${groupId}/messages`);
            console.log('Messages:', messages);
            this.renderMessages(messages || []);
        } catch (error) {
            console.error('Error loading messages:', error);
            this.renderMessages([]);
        }
    }

    async loadMembers(groupId) {
        try {
            const members = await this.callAPI(`/${groupId}/members`);
            console.log('Members:', members);
            this.renderMembers(members || []);
        } catch (error) {
            console.error('Error loading members:', error);
            this.renderMembers([]);
        }
    }

    async loadMaterials(groupId) {
        try {
            const materials = await this.callAPI(`/${groupId}/materials`);
            console.log('Materials:', materials);
            this.renderMaterials(materials || []);
        } catch (error) {
            console.error('Error loading materials:', error);
            this.renderMaterials([]);
        }
    }

    async sendMessageAPI(groupId, content) {
        try {
            await this.callAPI(`/${groupId}/messages`, 'POST', { content });
            return true;
        } catch (error) {
            console.error('Error sending message:', error);
            return false;
        }
    }

    async uploadFile(groupId, file) {
        const token = this.getAuthToken();
        if (!token) {
            this.showNotification('Vui lòng đăng nhập lại', 'error');
            return false;
        }
        
        const formData = new FormData();
        formData.append('file', file);
        
        try {
            const response = await fetch(`/api/groups/${groupId}/materials/upload`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });
            
            if (response.status === 401) {
                this.showNotification('Phiên đăng nhập hết hạn', 'error');
                return false;
            }
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const result = await response.text();
            console.log('Upload success:', result);
            return true;
            
        } catch (error) {
            console.error('Upload error:', error);
            this.showNotification('Upload file thất bại', 'error');
            return false;
        }
    }

    async downloadMaterial(materialId, fileName) {
        const token = this.getAuthToken();
        if (!token) {
            this.showNotification('Vui lòng đăng nhập lại', 'error');
            return;
        }
        
        try {
            const response = await fetch(`/api/groups/materials/${materialId}/download`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            if (response.status === 401) {
                this.showNotification('Phiên đăng nhập hết hạn, vui lòng đăng nhập lại', 'error');
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                setTimeout(() => {
                    window.location.href = '/pages/auth/login.html';
                }, 1500);
                return;
            }
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName || `file_${materialId}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            this.showNotification('Tải file thành công!', 'success');
            
        } catch (error) {
            console.error('Download error:', error);
            this.showNotification('Tải file thất bại', 'error');
        }
    }

    // ==================== RENDER FUNCTIONS (GIỮ NGUYÊN) ====================

    updateGroupInfo(group) {
        const classInfoEl = document.getElementById('groupClassInfo');
        const subjectCodeEl = document.getElementById('groupSubjectCode');
        const lecturerEl = document.getElementById('groupLecturer');
        
        if (classInfoEl) {
            classInfoEl.innerHTML = `${this.escapeHTML(group.name || 'Nhóm học tập')}`;
        }
        if (subjectCodeEl) {
            subjectCodeEl.textContent = group.subjectCode || group.courseClassCode || '---';
        }
        if (lecturerEl) {
            lecturerEl.textContent = group.lecturerName || 'Đang cập nhật';
        }
        
        const scheduleList = document.querySelector('.faculty-list');
        if (scheduleList && group.scheduleText) {
            scheduleList.innerHTML = `
                <div class="faculty-item">
                    <span class="faculty-dot" style="background: #0A2463;"></span>
                    <span>${this.escapeHTML(group.scheduleText)}</span>
                </div>
            `;
        }
    }

    renderMembers(members) {
        const memberListContainer = document.querySelector('.member-list');
        if (!memberListContainer) return;
        
        if (!members || members.length === 0) {
            memberListContainer.innerHTML = `<div style="text-align: center; padding: 16px; color: #888;">Chưa có thành viên</div>`;
            return;
        }
        
        memberListContainer.innerHTML = members.map(member => {
            const name = member.userName || member.user?.fullName || 'Thành viên';
            const initial = name.charAt(0).toUpperCase();
            const role = member.role === 'LEADER' ? 'TRƯỞNG NHÓM' : (member.role === 'LECTURER' ? 'GIẢNG VIÊN' : 'THÀNH VIÊN');
            
            return `
                <div class="member-item" style="display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #eee;">
                    <div style="width: 40px; height: 40px; background: #0A2463; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;">${initial}</div>
                    <div>
                        <p style="margin: 0; font-weight: 500;">${this.escapeHTML(name)}</p>
                        <p style="margin: 0; font-size: 11px; color: #888;">${role}</p>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderMaterials(materials) {
        const fileGrid = document.getElementById('fileGrid');
        if (!fileGrid) return;
        
        if (!materials || materials.length === 0) {
            fileGrid.innerHTML = `<div style="text-align: center; padding: 16px; color: #888;">Chưa có tài liệu</div>`;
            return;
        }
        
        const displayMaterials = materials.slice(0, 3);
        
        fileGrid.innerHTML = displayMaterials.map(material => `
            <div class="file-item" data-material-id="${material.id}" data-file-name="${this.escapeHTML(material.fileName)}" style="cursor: pointer; text-align: center; padding: 8px; border: 1px solid #eee; border-radius: 8px;">
                <span class="material-symbols-outlined" style="font-size: 32px;">picture_as_pdf</span>
                <div style="font-size: 10px; margin-top: 4px; word-break: break-word; color: #0A2463;">${this.escapeHTML(material.fileName).substring(0, 15)}${material.fileName.length > 15 ? '...' : ''}</div>
            </div>
        `).join('');
        
        document.querySelectorAll('.file-item').forEach(item => {
            const materialId = item.dataset.materialId;
            const fileName = item.dataset.fileName;
            item.addEventListener('click', () => this.downloadMaterial(materialId, fileName));
        });
        
        const viewAllBtn = document.getElementById('viewAllFiles');
        if (viewAllBtn) {
            viewAllBtn.onclick = () => {
                const fileList = materials.map(m => `- ${m.fileName} (${Math.round(m.fileSize / 1024)} KB)`).join('\n');
                alert(`Danh sách tài liệu:\n${fileList}`);
            };
        }
    }

    // ==================== FILE UPLOAD ====================
    
    initFileUpload() {
        this.attachBtn = document.getElementById('attachFileBtn');
        this.fileInput = document.getElementById('fileInput');
        
        if (!this.attachBtn || !this.fileInput) {
            console.log('File upload elements not found');
            return;
        }
        
        console.log('File upload initialized');
        
        this.attachBtn.addEventListener('click', () => {
            console.log('Attach button clicked');
            this.fileInput.click();
        });
        
        this.fileInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            
            console.log('File selected:', file.name);
            
            if (file.size > 10 * 1024 * 1024) {
                this.showNotification('File quá lớn (tối đa 10MB)', 'error');
                this.fileInput.value = '';
                return;
            }
            
            this.showNotification(`Đang upload: ${file.name}...`, 'info');
            
            const success = await this.uploadFile(this.currentGroupId, file);
            
            if (success) {
                this.showNotification(`Upload thành công: ${file.name}`, 'success');
                await this.loadMaterials(this.currentGroupId);
            }
            
            this.fileInput.value = '';
        });
    }

    // ==================== EVENT HANDLERS ====================

    async switchGroup(e) {
        const groupItem = e.currentTarget;
        const groupId = parseInt(groupItem.dataset.groupId);
        const groupName = groupItem.dataset.groupName;
        
        document.querySelectorAll('.group-item').forEach(item => item.classList.remove('active'));
        groupItem.classList.add('active');
        
        this.currentGroupId = groupId;
        this.currentGroupName = groupName;
        if (this.chatTitle) this.chatTitle.textContent = groupName;
        
        // Reset lastMessageId khi chuyển nhóm
        this.lastMessageId = 0;
        
        this.loadGroupDetail(groupId);
        await this.loadMessages(groupId);
        this.loadMembers(groupId);
        this.loadMaterials(groupId);
    }

    filterGroups(query) {
        const filter = query.toLowerCase();
        document.querySelectorAll('.group-item').forEach(item => {
            const name = item.querySelector('.group-name')?.textContent.toLowerCase() || '';
            item.style.display = name.includes(filter) ? 'flex' : 'none';
        });
    }

    // ==================== INIT ====================
    
    init() {
        this.scrollToBottom();
        this.initFileUpload();
        
        if (this.sendButton && this.messageInput) {
            this.sendButton.addEventListener('click', () => this.handleSendMessage());
            this.messageInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.handleSendMessage();
                }
            });
        }
        
        if (this.searchInput) {
            this.searchInput.addEventListener('input', (e) => this.filterGroups(e.target.value));
        }
        
        if (this.messageInput) {
            this.messageInput.addEventListener('input', function() {
                this.style.height = 'auto';
                this.style.height = Math.min(this.scrollHeight, 120) + 'px';
            });
        }
    }
}

// Khởi tạo khi DOM sẵn sàng
document.addEventListener('DOMContentLoaded', () => {
    window.appChat = new GroupChat();
});