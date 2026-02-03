/**
 * UI Controller Module
 * Manages all UI interactions, tool selection, and user interface updates
 */

const UIController = (function () {
    // UI elements
    let toolButtons;
    let colorButtons;
    let customColorInput;
    let brushSlider;
    let brushValue;
    let brushPreview;
    let undoBtn;
    let redoBtn;
    let clearBtn;
    let userCountDisplay;
    let roomDisplay;
    let cursorsContainer;

    // Cursor tracking
    const activeCursors = new Map();

    /**
     * Initialize UI controllers
     */
    function init() {
        // Get UI elements - use new selectors
        toolButtons = document.querySelectorAll('.toolbar-btn[data-tool]');
        colorButtons = document.querySelectorAll('.color-swatch');
        customColorInput = document.getElementById('customColor');
        brushSlider = document.getElementById('strokeSize');
        brushValue = document.getElementById('sizeValue');
        brushPreview = document.getElementById('brushPreviewDot');
        undoBtn = document.getElementById('undoBtn');
        redoBtn = document.getElementById('redoBtn');
        clearBtn = document.getElementById('clearBtn');
        userCountDisplay = document.getElementById('userCount');
        roomDisplay = document.getElementById('roomDisplay');
        cursorsContainer = document.getElementById('cursorsContainer');

        setupEventListeners();
        if (brushPreview) updateBrushPreview();

        console.log('UI Controller initialized');
    }

    /**
     * Restore panel minimized/maximized state from localStorage
     */
    function restorePanelState() {
        const toolsPanel = document.getElementById('toolsPanel');
        const isMinimized = localStorage.getItem('tools_panel_minimized') === 'true';

        if (isMinimized && toolsPanel) {
            toolsPanel.classList.add('minimized');
        }
    }

    /**
     * Set up event listeners
     */
    function setupEventListeners() {
        // Tool selection
        toolButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const tool = btn.dataset.tool;
                selectTool(tool);
            });
        });

        // Color selection
        colorButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const color = btn.dataset.color;
                selectColor(color);

                // Sync custom color input
                customColorInput.value = color;
            });
        });

        // Custom color input
        if (customColorInput) {
            customColorInput.addEventListener('input', (e) => {
                selectColor(e.target.value);

                // Remove active class from preset colors
                colorButtons.forEach(btn => btn.classList.remove('active'));
            });
        }

        // Brush size slider
        if (brushSlider) {
            brushSlider.addEventListener('input', (e) => {
                const size = parseInt(e.target.value);
                if (brushValue) brushValue.textContent = size + 'px';
                updateBrushPreview();

                if (window.CanvasModule) {
                    window.CanvasModule.setBrushSize(size);
                }
            });
        }

        // Action buttons
        if (undoBtn) {
            undoBtn.addEventListener('click', () => {
                if (window.CanvasModule) {
                    window.CanvasModule.undo();
                }
            });
        }

        if (redoBtn) {
            redoBtn.addEventListener('click', () => {
                if (window.CanvasModule) {
                    window.CanvasModule.redo();
                }
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                Notifications.showConfirm(
                    'Are you sure you want to clear the entire board? This action cannot be undone.',
                    () => {
                        // Confirmed - clear the board
                        if (window.CanvasModule) {
                            window.CanvasModule.clear();
                        }
                        Notifications.success('Board cleared');
                    }
                );
            });
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Don't trigger shortcuts if user is typing in an input or textarea
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
                return;
            }

            // Undo: Ctrl+Z
            if (e.ctrlKey && e.key === 'z') {
                e.preventDefault();
                if (window.CanvasModule) {
                    window.CanvasModule.undo();
                }
            }

            // Redo: Ctrl+Y
            if (e.ctrlKey && e.key === 'y') {
                e.preventDefault();
                if (window.CanvasModule) {
                    window.CanvasModule.redo();
                }
            }

            // Tool shortcuts
            if (!e.ctrlKey && !e.altKey && !e.metaKey) {
                switch (e.key.toLowerCase()) {
                    case 'p':
                        selectTool('pen');
                        break;
                    case 't':
                        selectTool('text');
                        break;
                    case 'r':
                        selectTool('rectangle');
                        break;
                    case 'c':
                        selectTool('circle');
                        break;
                    case 'l':
                        selectTool('line');
                        break;
                    case 'e':
                        selectTool('eraser');
                        break;
                }
            }
        });
    }

    /**
     * Select a tool
     */
    function selectTool(tool) {
        // Update UI
        toolButtons.forEach(btn => {
            if (btn.dataset.tool === tool) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Update canvas module
        if (window.CanvasModule) {
            window.CanvasModule.setTool(tool);
        }
    }

    /**
     * Select a color
     */
    function selectColor(color) {
        // Update UI
        colorButtons.forEach(btn => {
            if (btn.dataset.color === color) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Update brush preview color
        updateBrushPreview();

        // Update canvas module
        if (window.CanvasModule) {
            window.CanvasModule.setColor(color);
        }
    }

    /**
     * Update brush preview
     */
    function updateBrushPreview() {
        const size = parseInt(brushSlider.value);
        const color = customColorInput.value;

        brushPreview.style.width = size + 'px';
        brushPreview.style.height = size + 'px';
        brushPreview.style.backgroundColor = color;
    }

    /**
     * Update user count display
     */
    function updateUserCount(count) {
        const text = count === 1 ? '1 user' : count + ' users';
        userCountDisplay.textContent = text;
    }

    /**
     * Update room display
     */
    function updateRoomDisplay(roomId) {
        roomDisplay.textContent = 'Room: ' + roomId;
    }

    /**
     * Update or create a user cursor
     */
    function updateCursor(userId, x, y, color, username) {
        let cursor = activeCursors.get(userId);

        if (!cursor) {
            // Create new cursor
            cursor = document.createElement('div');
            cursor.className = 'user-cursor';
            cursor.style.backgroundColor = color;

            const label = document.createElement('span');
            label.className = 'user-cursor-label';
            label.textContent = username || userId.substring(0, 8);
            cursor.appendChild(label);

            cursorsContainer.appendChild(cursor);
            activeCursors.set(userId, cursor);
        }

        // Update position
        cursor.style.left = x + 'px';
        cursor.style.top = y + 'px';
    }

    /**
     * Remove a user cursor
     */
    function removeCursor(userId) {
        const cursor = activeCursors.get(userId);
        if (cursor) {
            cursor.remove();
            activeCursors.delete(userId);
        }
    }

    // Public API
    return {
        init,
        selectTool,
        selectColor,
        updateUserCount,
        updateRoomDisplay,
        updateCursor,
        removeCursor
    };
})();

// Make it globally available
window.UIController = UIController;
