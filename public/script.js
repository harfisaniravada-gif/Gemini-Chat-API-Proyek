document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('chat-form');
    const input = document.getElementById('user-input');
    const chatBox = document.getElementById('chat-box');
    const chatList = document.getElementById('chat-list');
    const chatTitle = document.getElementById('chat-title');
    const newChatBtn = document.getElementById('new-chat-btn');
    const deleteChatBtn = document.getElementById('delete-chat-btn');

    const STORAGE_KEY = 'chat_history_v1';
    let conversations = [];
    let currentChatId = null;
    let isLoading = false;

    // Initialize
    loadConversations();
    if (conversations.length === 0) {
        createNewChat();
    } else {
        openChat(conversations[0].id);
    }

    // Event Listeners
    form.addEventListener('submit', handleSendMessage);
    newChatBtn.addEventListener('click', createNewChat);
    deleteChatBtn.addEventListener('click', deleteCurrentChat);

    function generateId() {
        return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    }

    function sanitizeText(text) {
        return String(text).replace(/[#*]/g, '').trim();
    }

    function scrollToBottom() {
        setTimeout(() => {
            chatBox.scrollTop = chatBox.scrollHeight;
        }, 0);
    }

    function loadConversations() {
        const saved = localStorage.getItem(STORAGE_KEY);
        conversations = saved ? JSON.parse(saved) : [];
    }

    function saveConversations() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    }

    function getCurrentChat() {
        return conversations.find(c => c.id === currentChatId);
    }

    function createNewChat() {
        const newChat = {
            id: generateId(),
            title: 'New Conversation',
            messages: [],
            createdAt: new Date().toISOString()
        };
        conversations.unshift(newChat);
        saveConversations();
        openChat(newChat.id);
    }

    function openChat(chatId) {
        currentChatId = chatId;
        const chat = getCurrentChat();
        
        if (!chat) return;

        // Update title
        chatTitle.textContent = chat.title;

        // Clear chat box
        chatBox.innerHTML = '';

        // Render messages
        chat.messages.forEach(msg => {
            addMessageToUI(msg.role, msg.text);
        });

        scrollToBottom();
        renderChatList();
    }

    function deleteCurrentChat() {
        if (conversations.length === 1) {
            alert('Cannot delete the last chat!');
            return;
        }

        if (confirm('Delete this conversation?')) {
            conversations = conversations.filter(c => c.id !== currentChatId);
            saveConversations();
            openChat(conversations[0].id);
        }
    }

    function renderChatList() {
        chatList.innerHTML = '';
        conversations.forEach(chat => {
            const item = document.createElement('div');
            item.className = `chat-item ${chat.id === currentChatId ? 'active' : ''}`;
            
            const title = document.createElement('span');
            title.className = 'chat-item-title';
            title.textContent = chat.title;
            title.addEventListener('click', () => openChat(chat.id));
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'chat-item-delete';
            deleteBtn.textContent = '❌';
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (conversations.length === 1) {
                    alert('Cannot delete the last chat!');
                    return;
                }
                if (confirm('Delete this chat?')) {
                    conversations = conversations.filter(c => c.id !== chat.id);
                    saveConversations();
                    if (currentChatId === chat.id) {
                        openChat(conversations[0].id);
                    } else {
                        renderChatList();
                    }
                }
            });
            
            item.appendChild(title);
            item.appendChild(deleteBtn);
            chatList.appendChild(item);
        });
    }

    function addMessageToUI(role, text) {
        const div = document.createElement('div');
        div.className = `message ${role}`;
        const span = document.createElement('span');
        span.className = 'message-content';
        
        if (role === 'bot') {
            span.textContent = sanitizeText(text);
        } else {
            span.textContent = text;
        }
        
        div.appendChild(span);
        chatBox.appendChild(div);
        scrollToBottom();
        return div;
    }

    function addThinking() {
        const div = document.createElement('div');
        div.className = 'message bot';
        const span = document.createElement('span');
        span.className = 'message-content';
        span.textContent = 'Thinking...';
        div.appendChild(span);
        chatBox.appendChild(div);
        scrollToBottom();
        return div;
    }

    async function handleSendMessage(e) {
        e.preventDefault();
        
        const userText = input.value.trim();
        if (!userText || isLoading) return;
        
        isLoading = true;
        const chat = getCurrentChat();

        // Add user message to UI and chat
        addMessageToUI('user', userText);
        chat.messages.push({ role: 'user', text: userText });
        input.value = '';
        input.focus();

        // Update chat title if first message
        if (chat.messages.length === 1) {
            chat.title = userText.substring(0, 30) + (userText.length > 30 ? '...' : '');
            chatTitle.textContent = chat.title;
            renderChatList();
        }

        // Show thinking
        const thinkingEl = addThinking();

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ conversation: chat.messages })
            });

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }

            const responseText = await res.text();
            let data;

            try {
                data = JSON.parse(responseText);
            } catch (e) {
                throw new Error('Invalid JSON response');
            }

            thinkingEl.remove();

            if (data && data.result) {
                const botText = sanitizeText(data.result);
                addMessageToUI('bot', botText);
                chat.messages.push({ role: 'model', text: botText });
            } else {
                addMessageToUI('bot', 'Sorry, no response received.');
            }

        } catch (error) {
            console.error('Error:', error);
            thinkingEl.remove();
            addMessageToUI('bot', 'Failed to get response from server.');
        } finally {
            isLoading = false;
            saveConversations();
        }
    }
});
