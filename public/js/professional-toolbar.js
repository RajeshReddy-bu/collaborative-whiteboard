/**
 * Professional Toolbar Controller
 * Handles all toolbar interactions and state management
 */

(function () {
    'use strict';

    let currentTool = 'pen';
    let currentColor = '#000000';
    let currentSize = 3;

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    function init() {
        console.log('🎨 Professional Toolbar initialized');
        setupMinimizeToggle();
        setupToolButtons();
        setupShapesDropdown();
        setupColorPicker();
        setupSizeSlider();
        setupActionButtons();
        setupCollaboration();
    }

    /**
     * Minimize Toggle
     */
    function setupMinimizeToggle() {
        const minimizeBtn = document.getElementById('minimizeBtn');
        const toolbar = document.getElementById('toolbar');

        if (!minimizeBtn || !toolbar) return;

        minimizeBtn.addEventListener('click', () => {
            const isMinimized = toolbar.classList.toggle('minimized');
            minimizeBtn.title = isMinimized ? 'Maximize Toolbar' : 'Minimize Toolbar';

            // Save state
            localStorage.setItem('toolbar_minimized', isMinimized);
        });

        // Restore state
        const savedState = localStorage.getItem('toolbar_minimized') === 'true';
        if (savedState) {
            toolbar.classList.add('minimized');
            minimizeBtn.title = 'Maximize Toolbar';
        }
    }

    /**
     * Tool Buttons
     */
    function setupToolButtons() {
        const toolButtons = document.querySelectorAll('.toolbar-btn[data-tool]');

        toolButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tool = btn.dataset.tool;
                setActiveTool(tool, btn);
            });
        });
    }

    function setActiveTool(tool, button) {
        currentTool = tool;

        // Update active state for all tool buttons matching this tool
        const allToolButtons = document.querySelectorAll('.toolbar-btn[data-tool]');
        allToolButtons.forEach(btn => {
            if (btn.dataset.tool === tool) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // SPECIAL CASE: If tool is a shape, highlight the shapes button
        const isShape = ['rectangle', 'circle', 'triangle', 'star', 'arrow'].includes(tool);
        if (isShape) {
            const shapesBtn = document.getElementById('shapesBtn');
            if (shapesBtn) shapesBtn.classList.add('active');
        }

        // Update canvas tool
        if (window.CanvasModule && window.CanvasModule.setTool) {
            window.CanvasModule.setTool(tool);
        }

        console.log('Tool selected:', tool);
    }

    /**
     * Shapes Dropdown
     */
    let shapesDropdownInitialized = false; // Guard flag

    function setupShapesDropdown() {
        if (shapesDropdownInitialized) {
            console.warn('⚠️ setupShapesDropdown already initialized, skipping...');
            return;
        }

        const shapesBtn = document.getElementById('shapesBtn');
        const shapesMenu = document.getElementById('shapesMenu');

        if (!shapesBtn || !shapesMenu) {
            console.error('❌ Shapes button or menu not found!', { shapesBtn, shapesMenu });
            return;
        }

        console.log('✓ Shapes dropdown elements found');

        shapesDropdownInitialized = true; // Mark as initialized

        // Toggle dropdown
        shapesBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            shapesMenu.classList.toggle('show');
            const isNowShowing = shapesMenu.classList.contains('show');

            // Apply professional styling - icon only
            if (isNowShowing) {
                shapesMenu.style.display = 'block';
                shapesMenu.style.position = 'absolute';
                shapesMenu.style.top = '100%';
                shapesMenu.style.left = '0';
                shapesMenu.style.marginTop = '8px';
                shapesMenu.style.zIndex = '9999999';
                shapesMenu.style.background = 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)';
                shapesMenu.style.border = '1px solid rgba(102, 126, 234, 0.3)';
                shapesMenu.style.borderRadius = '12px';
                shapesMenu.style.boxShadow = '0 10px 40px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05) inset';
                shapesMenu.style.backdropFilter = 'blur(20px)';
                shapesMenu.style.padding = '8px';
                shapesMenu.style.width = 'auto';
            } else {
                shapesMenu.style.display = 'none';
            }

            console.log('🔘 Shapes button clicked! Dropdown is now:', isNowShowing ? 'VISIBLE' : 'HIDDEN');
        });

        // Handle shape selection
        const shapeItems = shapesMenu.querySelectorAll('.dropdown-item');
        console.log(`✓ Found ${shapeItems.length} shape items`);

        shapeItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                const shape = item.dataset.shape;
                console.log('✏️ Shape selected:', shape);
                selectShape(shape, item, shapesBtn, shapesMenu);
            });
        });

        // Close on outside click
        document.addEventListener('click', (e) => {
            if (!shapesBtn.contains(e.target) && !shapesMenu.contains(e.target)) {
                if (shapesMenu.classList.contains('show')) {
                    shapesMenu.classList.remove('show');
                    console.log('🔘 Dropdown closed (outside click)');
                }
            }
        });
    }

    function selectShape(shape, item, btn, menu) {
        console.log('📐 selectShape called with:', shape);

        // Set as active tool
        setActiveTool(shape, btn);

        // Close dropdown
        menu.classList.remove('show');

        console.log('✓ Shape tool activated:', shape);
    }

    /**
     * Color Picker
     */
    function setupColorPicker() {
        const colorSwatches = document.querySelectorAll('.color-swatch');
        const customColorInput = document.getElementById('customColor');

        colorSwatches.forEach(swatch => {
            swatch.addEventListener('click', () => {
                const color = swatch.dataset.color;
                selectColor(color);
            });
        });

        if (customColorInput) {
            customColorInput.addEventListener('input', (e) => {
                selectColor(e.target.value);
            });
        }
    }

    function selectColor(color) {
        currentColor = color;

        // Update active state for swatches
        document.querySelectorAll('.color-swatch').forEach(s => {
            if (s.dataset.color === color) {
                s.classList.add('active');
            } else {
                s.classList.remove('active');
            }
        });

        // Update custom color input
        const customColorInput = document.getElementById('customColor');
        if (customColorInput) {
            customColorInput.value = color;
        }

        // Update canvas color
        if (window.CanvasModule && window.CanvasModule.setColor) {
            window.CanvasModule.setColor(color);
        }

        console.log('Color selected:', color);
    }


    /**
     * Size Slider
     */
    function setupSizeSlider() {
        const slider = document.getElementById('strokeSize');
        const label = document.getElementById('sizeValue');

        if (!slider || !label) return;

        slider.addEventListener('input', (e) => {
            const size = parseInt(e.target.value);
            currentSize = size;
            label.textContent = size + 'px';

            // Update canvas size
            if (window.CanvasModule && window.CanvasModule.setBrushSize) {
                window.CanvasModule.setBrushSize(size);
            }
        });
    }

    /**
     * Action Buttons
     */
    function setupActionButtons() {
        // Helper to add listener to multiple elements with same ID
        const addMultiListener = (id, event, callback) => {
            document.querySelectorAll(`#${id}`).forEach(el => {
                el.addEventListener(event, callback);
            });
        };

        // Undo
        addMultiListener('undoBtn', 'click', () => {
            if (window.CanvasModule && window.CanvasModule.undo) {
                window.CanvasModule.undo();
            }
        });

        // Redo
        addMultiListener('redoBtn', 'click', () => {
            if (window.CanvasModule && window.CanvasModule.redo) {
                window.CanvasModule.redo();
            }
        });

        // Clear with confirmation
        addMultiListener('clearBtn', 'click', () => {
            const confirmAction = () => {
                if (window.CanvasModule && window.CanvasModule.clear) {
                    window.CanvasModule.clear();
                }
            };

            if (window.Notifications && window.Notifications.showConfirm) {
                window.Notifications.showConfirm(
                    'Clear entire board? This action cannot be undone.',
                    confirmAction
                );
            } else {
                if (confirm('Clear entire board? This action cannot be undone.')) {
                    confirmAction();
                }
            }
        });
    }

    /**
     * Collaboration Features
     */
    function setupCollaboration() {
        // Share button
        const shareBtn = document.getElementById('shareBtn');
        if (shareBtn) {
            shareBtn.addEventListener('click', () => {
                copyRoomLink();
            });
        }

        // Leave room button
        const leaveBtn = document.getElementById('leaveRoomBtn');
        if (leaveBtn) {
            leaveBtn.addEventListener('click', () => {
                if (window.Notifications && window.Notifications.showConfirm) {
                    window.Notifications.showConfirm(
                        'Leave this room?',
                        () => {
                            // Logout logic
                            if (window.location) {
                                window.location.reload();
                            }
                        }
                    );
                } else {
                    if (confirm('Leave this room?')) {
                        window.location.reload();
                    }
                }
            });
        }
    }

    function copyRoomLink() {
        const roomId = document.getElementById('roomIdDisplay')?.textContent;
        if (!roomId || roomId === '-') return;

        const link = `${window.location.origin}${window.location.pathname}?room=${roomId}`;

        navigator.clipboard.writeText(link).then(() => {
            if (window.Notifications && window.Notifications.success) {
                window.Notifications.success('Room link copied to clipboard!');
            } else {
                alert('Room link copied!');
            }
        }).catch(() => {
            prompt('Copy this link:', link);
        });
    }

    /**
     * Cursor Tracking Logic (Moved from UIController)
     */
    const activeCursors = new Map();

    function updateCursor(userId, x, y, color, username) {
        const cursorsContainer = document.getElementById('cursorsContainer');
        if (!cursorsContainer) return;

        let cursor = activeCursors.get(userId);

        if (!cursor) {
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

        cursor.style.left = x + 'px';
        cursor.style.top = y + 'px';
    }

    function removeCursor(userId) {
        const cursor = activeCursors.get(userId);
        if (cursor) {
            cursor.remove();
            activeCursors.delete(userId);
        }
    }

    /**
     * Public API
     */
    window.ProfessionalToolbar = {
        init,
        setTool: setActiveTool,
        setColor: selectColor,
        updateUserCount: (count) => {
            const userCount = document.getElementById('userCount');
            if (userCount) {
                userCount.textContent = count === 1 ? '1 User' : `${count} Users`;
            }
        },
        updateRoomDisplay: (roomId) => {
            const roomDisplay = document.getElementById('roomDisplay');
            if (roomDisplay) {
                roomDisplay.textContent = `Room: ${roomId || '-'}`;
            }
        },
        updateCursor,
        removeCursor
    };

})();
