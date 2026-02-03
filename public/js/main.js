/**
 * Main Application Module
 * Coordinates all modules and handles application initialization
 */

(function () {
    'use strict';

    // DOM elements
    const joinScreen = document.getElementById('joinScreen');
    const whiteboardScreen = document.getElementById('whiteboardScreen');
    const usernameInput = document.getElementById('usernameInput');
    const roomInput = document.getElementById('roomInput');
    const passwordInput = document.getElementById('passwordInput');
    const joinButton = document.getElementById('joinButton');
    const logoutBtn = document.getElementById('logoutBtn');

    // LocalStorage keys
    const ROOM_STORAGE_KEY = 'whiteboard_room_id';
    const USERNAME_STORAGE_KEY = 'whiteboard_username';
    const PASSWORD_STORAGE_KEY = 'whiteboard_password';

    /**
     * Initialize the application
     */
    function init() {
        console.log('🚀 Initializing Collaborative Whiteboard...');

        // Initialize notification system
        if (window.Notifications) {
            window.Notifications.init();
            console.log('✓ Notifications initialized');
        }

        // Initialize Socket.IO handler
        if (window.SocketHandler) {
            window.SocketHandler.init();
        }

        // Check for saved room ID and username
        const savedRoomId = localStorage.getItem(ROOM_STORAGE_KEY);
        const savedUsername = localStorage.getItem(USERNAME_STORAGE_KEY);
        const savedPassword = localStorage.getItem(PASSWORD_STORAGE_KEY) || '';

        // Always set up header buttons
        setupHeaderButtons();

        if (savedRoomId && savedUsername) {
            // Auto-rejoin the last room with saved username
            console.log('Auto-rejoining last room:', savedRoomId);
            usernameInput.value = savedUsername;
            roomInput.value = savedRoomId;
            passwordInput.value = savedPassword;
            autoJoinRoom(savedRoomId, savedUsername, savedPassword);
        } else {
            // Set up join screen
            setupJoinScreen();
        }

        console.log('✓ Application initialized');
    }

    /**
     * Set up join screen event listeners
     */
    function setupJoinScreen() {
        // Focus on username input
        if (usernameInput) usernameInput.focus();

        // Join button click - FIXED: was 'joinBtn', should be 'joinButton'
        const joinBtn = document.getElementById('joinButton');
        if (joinBtn) {
            joinBtn.addEventListener('click', joinRoom);
            console.log('✅ Join button event listener attached');
        } else {
            console.warn('⚠️ Join button not found! Check ID');
        }

        // Enter key to join
        [usernameInput, roomInput, passwordInput].forEach(input => {
            if (input) {
                input.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') {
                        joinRoom();
                    }
                });
            }
        });
    }

    /**
     * Set up global header buttons
     */
    function setupHeaderButtons() {
        const logoutBtn = document.getElementById('logoutBtn');

        if (logoutBtn) {
            logoutBtn.addEventListener('click', logout);
        }
    }

    /**
     * Auto-join a room (from localStorage)
     */
    function autoJoinRoom(roomId, username, password) {
        // Join via socket
        if (window.SocketHandler) {
            window.SocketHandler.joinRoom(roomId, username, password);
        }

        // Hide join screen, show whiteboard
        joinScreen.classList.add('hidden');
        whiteboardScreen.classList.remove('hidden');

        // Initialize modules
        initializeWhiteboard(roomId);
    }

    /**
     * Handle joining a room
     */
    function joinRoom() {
        const username = usernameInput.value.trim();
        const roomId = roomInput.value.trim();
        const password = passwordInput.value.trim();

        console.log('joinRoom called:', { username, roomId, hasPassword: !!password });

        if (!username) {
            console.warn('Validation failed: No username');
            if (window.Notifications) {
                Notifications.warning('Please enter your name');
            } else {
                alert('Please enter your name');
            }
            usernameInput.focus();
            return;
        }

        if (!roomId) {
            console.warn('Validation failed: No room ID');
            if (window.Notifications) {
                Notifications.warning('Please enter a room ID');
            } else {
                alert('Please enter a room ID');
            }
            roomInput.focus();
            return;
        }

        console.log('✓ Validation passed, joining room:', roomId);

        // Save to localStorage
        localStorage.setItem(USERNAME_STORAGE_KEY, username);
        localStorage.setItem(ROOM_STORAGE_KEY, roomId);
        localStorage.setItem(PASSWORD_STORAGE_KEY, password);

        // Join via socket with password
        if (window.SocketHandler) {
            console.log('Calling SocketHandler.joinRoom...');
            window.SocketHandler.joinRoom(roomId, username, password);
        } else {
            console.error('SocketHandler not available!');
            return;
        }

        // Hide join screen, show whiteboard
        joinScreen.classList.add('hidden');
        whiteboardScreen.classList.remove('hidden');

        console.log('✓ UI updated, initializing whiteboard...');

        // Initialize modules
        initializeWhiteboard(roomId);
    }

    /**
     * Logout from current room
     */
    function logout() {
        console.log('Logout requested');

        const confirmLogout = () => {
            console.log('Logout confirmed, leaving room...');

            // Leave room (keep socket connected)
            if (window.SocketHandler) {
                window.SocketHandler.leaveRoom();
                console.log('✓ Left room via SocketHandler');
            }

            // Clear localStorage (keep username for convenience)
            localStorage.removeItem(ROOM_STORAGE_KEY);
            localStorage.removeItem(PASSWORD_STORAGE_KEY);
            console.log('✓ Cleared localStorage');

            // Clear input fields except username
            roomInput.value = '';
            passwordInput.value = '';

            // Hide whiteboard, show join screen
            whiteboardScreen.classList.add('hidden');
            joinScreen.classList.remove('hidden');
            console.log('✓ UI reset to join screen');

            // Clear canvas
            if (window.CanvasModule) {
                const canvas = document.getElementById('whiteboard');
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                console.log('✓ Canvas cleared');
            }

            // Focus on room input for next join
            roomInput.focus();

            if (window.Notifications) {
                Notifications.success('You have left the room');
            }

            console.log('✓ Logout complete');
        };

        // Show confirmation
        if (window.Notifications && window.Notifications.showConfirm) {
            Notifications.showConfirm(
                'Are you sure you want to leave this room?',
                confirmLogout
            );
        } else {
            // Fallback to native confirm
            if (confirm('Are you sure you want to leave this room?')) {
                confirmLogout();
            }
        }
    }

    /**
     * Initialize whiteboard modules
     */
    function initializeWhiteboard(roomId) {
        console.log('Initializing whiteboard for room:', roomId);

        // Initialize modules
        if (window.CanvasModule) {
            window.CanvasModule.init();
        }

        if (window.ProfessionalToolbar) {
            window.ProfessionalToolbar.init();
        }

        if (window.PageManager) {
            window.PageManager.init();
        }

        if (window.ProfessionalToolbar) {
            window.ProfessionalToolbar.updateRoomDisplay(roomId);
        }

        console.log('✅ Whiteboard ready!');

        // Set up logout button
        if (logoutBtn) {
            logoutBtn.addEventListener('click', logout);
        }
    }


    // Start the application when DOM is loaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
