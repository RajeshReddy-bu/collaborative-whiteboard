/**
 * Socket Handler Module
 * Manages all Socket.IO communication for real-time collaboration
 */

const SocketHandler = (function () {
    let socket;
    let currentRoomId = null;
    let userId = null;
    let userColor = null;

    /**
     * Initialize socket connection
     */
    function init() {
        // Initialize socket with reconnection options
        socket = io({
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: Infinity
        });

        socket.on('connect', () => {
            userId = socket.id;
            console.log('✅ Connected to server:', userId);

            // Rejoin room if we were in one before disconnect
            if (currentRoomId) {
                const storedUsername = localStorage.getItem('whiteboard_username');
                const storedPassword = localStorage.getItem('whiteboard_password');
                if (storedUsername) {
                    console.log('🔄 Reconnecting to room:', currentRoomId);
                    socket.emit('join-room', {
                        roomId: currentRoomId,
                        username: storedUsername,
                        password: storedPassword || ''
                    });
                }
            }
        });

        socket.on('disconnect', (reason) => {
            console.log('⚠️ Disconnected from server:', reason);
            if (reason === 'io server disconnect') {
                // Server forcefully disconnected - try to reconnect
                socket.connect();
            }
            // Show notification
            if (window.showNotification) {
                window.showNotification('Connection lost. Reconnecting...', 'warning');
            }
        });

        socket.on('connect_error', (error) => {
            console.error('❌ Connection error:', error);
            if (window.showNotification) {
                window.showNotification('Connection error. Retrying...', 'error');
            }
        });

        socket.on('reconnect', (attemptNumber) => {
            console.log('✅ Reconnected after', attemptNumber, 'attempts');
            if (window.showNotification) {
                window.showNotification('Reconnected!', 'success');
            }
        });

        setupEventListeners();
    }

    /**
     * Set up socket event listeners for receiving events
     */
    function setupEventListeners() {
        // User color assignment
        socket.on('user-color', (color) => {
            userColor = color;
            console.log('Assigned color:', color);
        });

        // Users update
        socket.on('users-update', (data) => {
            if (window.ProfessionalToolbar) {
                window.ProfessionalToolbar.updateUserCount(data.count);
            }
        });

        // Join error handling
        socket.on('join-error', (data) => {
            Notifications.error(data.message || 'Failed to join room', 5000);

            // Clear the wrong password from localStorage
            localStorage.removeItem('whiteboard_password');
            localStorage.removeItem('whiteboard_room_id');

            // Clear password input
            const passwordInput = document.getElementById('passwordInput');
            const roomInput = document.getElementById('roomInput');
            if (passwordInput) passwordInput.value = '';
            if (roomInput) roomInput.value = '';

            // Disconnect socket
            if (socket) {
                socket.disconnect();
            }

            // Show join screen, hide whiteboard
            const joinScreen = document.getElementById('joinScreen');
            const whiteboardScreen = document.getElementById('whiteboardScreen');
            if (whiteboardScreen) whiteboardScreen.classList.add('hidden');
            if (joinScreen) joinScreen.classList.remove('hidden');

            // Focus on password input
            if (passwordInput) {
                passwordInput.focus();
            }
        });

        // Drawing events
        socket.on('draw-start', (data) => {
            if (window.CanvasModule) {
                window.CanvasModule.startDraw(data.x, data.y, data.color, data.brushSize);
            }
        });

        socket.on('draw-move', (data) => {
            if (window.CanvasModule) {
                window.CanvasModule.draw(data.x, data.y, data.color, data.brushSize);
            }
        });

        socket.on('draw-end', (data) => {
            // Drawing path complete - save state for undo history
            if (window.CanvasModule) {
                window.CanvasModule.saveRemoteState();
            }
        });

        // Text events
        socket.on('add-text', (data) => {
            if (window.CanvasModule) {
                window.CanvasModule.addText(data.x, data.y, data.text, data.color, data.fontSize);
            }
        });

        // Shape events
        socket.on('add-shape', (data) => {
            if (window.CanvasModule) {
                window.CanvasModule.drawShape(
                    data.type,
                    data.startX,
                    data.startY,
                    data.endX,
                    data.endY,
                    data.color,
                    data.brushSize,
                    data.filled
                );
            }
        });

        // Flood fill events
        socket.on('flood-fill', (data) => {
            if (window.CanvasModule && window.CanvasModule.floodFill) {
                window.CanvasModule.floodFill(data.x, data.y, data.color, false);
            }
        });

        // Eraser events
        socket.on('erase', (data) => {
            if (window.CanvasModule) {
                window.CanvasModule.erase(data.x, data.y);
            }
        });

        // History events
        socket.on('undo', (data) => {
            // Sync undo across all users in the room
            if (window.CanvasModule) {
                window.CanvasModule.undoRemote();
            }
        });

        socket.on('redo', (data) => {
            // Sync redo across all users in the room
            if (window.CanvasModule) {
                window.CanvasModule.redoRemote();
            }
        });

        // Clear board event
        socket.on('clear-board', (data) => {
            if (window.CanvasModule) {
                window.CanvasModule.clearRemote();
            }
        });

        // Image upload event
        socket.on('image-upload', (data) => {
            if (window.CanvasModule) {
                window.CanvasModule.drawRemoteImage(data.imageData, data.x, data.y, data.width, data.height);
            }
        });

        // Cursor tracking events
        socket.on('cursor-move', (data) => {
            if (window.ProfessionalToolbar) {
                window.ProfessionalToolbar.updateCursor(data.userId, data.x, data.y, data.color, data.username);
            }
        });

        socket.on('cursor-remove', (data) => {
            if (window.ProfessionalToolbar) {
                window.ProfessionalToolbar.removeCursor(data.userId);
            }
        });

        // Canvas state synchronization
        socket.on('request-canvas-state', (data) => {
            // Another user is requesting canvas state - send them our canvas
            if (window.CanvasModule) {
                const canvasData = window.CanvasModule.getCanvasState();
                socket.emit('send-canvas-state', {
                    requesterId: data.requesterId,
                    canvasData: canvasData
                });
            }
        });

        socket.on('canvas-state', (data) => {
            // Received canvas state from another user - restore it
            if (window.CanvasModule && data.canvasData) {
                window.CanvasModule.restoreCanvasState(data.canvasData);
            }
        });

        // Page management events
        socket.on('page-change', (data) => {
            if (window.PageManager) {
                window.PageManager.handleRemotePageChange(data.pageNumber);
            }
        });

        socket.on('page-add', (data) => {
            if (window.PageManager) {
                window.PageManager.handleRemotePageAdd(data.pageNumber);
            }
        });

        socket.on('page-delete', (data) => {
            if (window.PageManager) {
                window.PageManager.handleRemotePageDelete(data.pageNumber);
            }
        });
    }

    /**
     * Join a room
     */
    function joinRoom(roomId, username, password) {
        // If socket isn't connected, ensure it's initialized
        if (!socket) {
            console.error('Socket not initialized. Call init() first.');
            return;
        }

        if (!socket.connected) {
            console.log('Socket disconnected, waiting for reconnection...');
            socket.once('connect', () => {
                joinRoomInternal(roomId, username, password);
            });
            return;
        }

        joinRoomInternal(roomId, username, password);
    }

    /**
     * Internal join room function
     */
    function joinRoomInternal(roomId, username, password) {
        currentRoomId = roomId;
        socket.emit('join-room', {
            roomId: roomId,
            username: username,
            password: password || ''
        });
        console.log('Joining room:', roomId, 'as', username);
    }

    /**
     * Leave current room (without disconnecting socket)
     */
    function leaveRoom() {
        if (currentRoomId && socket) {
            socket.emit('leave-room', currentRoomId);
            console.log('Left room:', currentRoomId);
            currentRoomId = null;
        }
    }

    /**
     * Disconnect from server (use sparingly - prefer leaveRoom)
     */
    function disconnect() {
        if (socket) {
            if (currentRoomId) {
                leaveRoom();
            }
            socket.disconnect();
            console.log('Socket disconnected manually');
        }
    }

    /**
     * Reconnect to server
     */
    function reconnect() {
        if (socket && !socket.connected) {
            socket.connect();
            console.log('Socket reconnecting...');
        }
    }

    /**
     * Emit draw-start event
     */
    function emitDrawStart(x, y, color, brushSize) {
        if (currentRoomId) {
            socket.emit('draw-start', {
                roomId: currentRoomId,
                x, y, color, brushSize
            });
        }
    }

    /**
     * Emit draw-move event
     */
    function emitDrawMove(x, y, color, brushSize) {
        if (currentRoomId) {
            socket.emit('draw-move', {
                roomId: currentRoomId,
                x, y, color, brushSize
            });
        }
    }

    /**
     * Emit draw-end event
     */
    function emitDrawEnd() {
        if (currentRoomId) {
            socket.emit('draw-end', {
                roomId: currentRoomId
            });
        }
    }

    /**
     * Emit add-text event
     */
    function emitAddText(x, y, text, color, fontSize) {
        if (currentRoomId) {
            socket.emit('add-text', {
                roomId: currentRoomId,
                x, y, text, color, fontSize
            });
        }
    }

    /**
     * Emit add-shape event
     */
    function emitAddShape(type, startX, startY, endX, endY, color, brushSize, filled) {
        if (currentRoomId) {
            socket.emit('add-shape', {
                roomId: currentRoomId,
                type, startX, startY, endX, endY, color, brushSize, filled
            });
        }
    }

    /**
     * Emit erase event
     */
    function emitErase(x, y, brushSize) {
        if (currentRoomId) {
            socket.emit('erase', {
                roomId: currentRoomId,
                x, y, brushSize
            });
        }
    }

    /**
     * Emit undo event
     */
    function emitUndo() {
        if (currentRoomId) {
            socket.emit('undo', {
                roomId: currentRoomId
            });
        }
    }

    /**
     * Emit redo event
     */
    function emitRedo() {
        if (currentRoomId) {
            socket.emit('redo', {
                roomId: currentRoomId
            });
        }
    }

    /**
     * Emit clear-board event
     */
    function emitClearBoard() {
        if (currentRoomId) {
            socket.emit('clear-board', {
                roomId: currentRoomId
            });
        }
    }

    /**
     * Emit cursor-move event (throttled)
     */
    let cursorMoveTimeout;
    function emitCursorMove(x, y) {
        if (!currentRoomId) return;

        // Throttle cursor updates to reduce network traffic
        clearTimeout(cursorMoveTimeout);
        cursorMoveTimeout = setTimeout(() => {
            socket.emit('cursor-move', {
                roomId: currentRoomId,
                x, y
            });
        }, 50);
    }

    /**
     * Get current room ID
     */
    function getRoomId() {
        return currentRoomId;
    }

    /**
     * Get user color
     */
    function getUserColor() {
        return userColor;
    }

    /**
     * Emit page change event
     */
    function emitPageChange(pageNumber) {
        if (socket && currentRoomId) {
            socket.emit('page-change', {
                roomId: currentRoomId,
                pageNumber: pageNumber
            });
        }
    }

    /**
     * Emit page add event
     */
    function emitPageAdd(pageNumber) {
        if (socket && currentRoomId) {
            socket.emit('page-add', {
                roomId: currentRoomId,
                pageNumber: pageNumber
            });
        }
    }

    /**
     * Emit page delete event
     */
    function emitPageDelete(pageNumber) {
        if (socket && currentRoomId) {
            socket.emit('page-delete', {
                roomId: currentRoomId,
                pageNumber: pageNumber
            });
        }
    }

    /**
     * Emit flood-fill event
     */
    function emitFloodFill(x, y, color) {
        if (currentRoomId) {
            socket.emit('flood-fill', {
                roomId: currentRoomId,
                x, y, color
            });
        }
    }

    /**
     * Emit image upload event
     */
    function emitImageUpload(imageData) {
        if (socket && currentRoomId) {
            socket.emit('image-upload', {
                roomId: currentRoomId,
                imageData: imageData.imageData,
                x: imageData.x,
                y: imageData.y,
                width: imageData.width,
                height: imageData.height
            });
        }
    }

    // Public API
    return {
        init,
        joinRoom,
        leaveRoom,
        disconnect,
        reconnect,
        getRoomId,
        getUserColor,
        emitDrawStart,
        emitDrawMove,
        emitDrawEnd,
        emitAddText,
        emitAddShape,
        emitErase,
        emitUndo,
        emitRedo,
        emitClearBoard,
        emitCursorMove,
        emitFloodFill,
        emitImageUpload,
        emitPageChange,
        emitPageAdd,
        emitPageDelete
    };
})();

// Make it globally available
window.SocketHandler = SocketHandler;
