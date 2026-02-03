/**
 * Canvas Module
 * Handles all canvas drawing operations, tools, and history management
 */

const CanvasModule = (function () {
    // Canvas and context
    let canvas;
    let ctx;

    // Drawing state
    let isDrawing = false;
    let currentTool = 'pen';
    let currentColor = '#000000';
    let brushSize = 3;
    let lastX = 0;
    let lastY = 0;

    // Shape drawing state
    let shapeStartX = 0;
    let shapeStartY = 0;
    let isDrawingShape = false;
    let tempCanvas;
    let tempCtx;

    // Text input state
    let textInputOverlay;
    let canvasTextInput;
    let textX = 0;
    let textY = 0;
    let isTyping = false;

    // History for undo/redo
    let history = [];
    let historyStep = -1;
    const maxHistory = 50;

    // Track draggable images for persistence
    let uploadedImages = [];

    /**
     * Initialize canvas and set up dimensions
     */
    function init() {
        canvas = document.getElementById('whiteboard');
        ctx = canvas.getContext('2d', { willReadFrequently: true });

        // Create temporary canvas for shape preview
        tempCanvas = document.createElement('canvas');
        tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });

        resizeCanvas();

        // Initialize text input overlay
        textInputOverlay = document.getElementById('textInputOverlay');
        canvasTextInput = document.getElementById('canvasTextInput');
        setupTextInputEvents();

        setupEventListeners();

        // Attempt to load from local storage if alone
        setTimeout(() => {
            const roomId = window.SocketHandler ? window.SocketHandler.getRoomId() : null;
            if (roomId) {
                loadFromLocalStorage();
            }
        }, 500);

        // Restore images from localStorage
        restoreImages();

        // Save initial blank state
        saveState();

        console.log('Canvas initialized');
    }

    /**
     * Resize canvas to match window size
     */
    function resizeCanvas() {
        const container = canvas.parentElement;
        const rect = container.getBoundingClientRect();

        // Store current canvas content
        const imageData = canvas.width > 0 ? ctx.getImageData(0, 0, canvas.width, canvas.height) : null;

        // Resize canvas
        canvas.width = rect.width;
        canvas.height = rect.height;
        tempCanvas.width = rect.width;
        tempCanvas.height = rect.height;

        // Restore canvas content if it existed
        if (imageData) {
            ctx.putImageData(imageData, 0, 0);
        }

        // Set drawing properties
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        tempCtx.lineCap = 'round';
        tempCtx.lineJoin = 'round';
    }

    /**
     * Set up mouse event listeners
     */
    function setupEventListeners() {
        canvas.addEventListener('mousedown', handleMouseDown);
        canvas.addEventListener('mousemove', handleMouseMove);
        canvas.addEventListener('mouseup', handleMouseUp);
        canvas.addEventListener('mouseout', handleMouseOut);

        window.addEventListener('resize', resizeCanvas);
    }

    /**
     * Get mouse position relative to canvas
     */
    function getMousePos(e) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    /**
     * Mouse down handler
     */
    function handleMouseDown(e) {
        const pos = getMousePos(e);

        if (currentTool === 'pen') {
            isDrawing = true;
            lastX = pos.x;
            lastY = pos.y;

            // Start path
            ctx.beginPath();
            ctx.moveTo(lastX, lastY);

            // Emit draw-start event
            if (window.SocketHandler) {
                window.SocketHandler.emitDrawStart(pos.x, pos.y, currentColor, brushSize);
            }
        } else if (currentTool === 'highlighter') {
            isDrawing = true;
            lastX = pos.x;
            lastY = pos.y;
            ctx.beginPath();
            ctx.moveTo(lastX, lastY);
        } else if (currentTool === 'spray') {
            isDrawing = true;
            drawSpray(pos.x, pos.y, currentColor, brushSize);
            if (window.SocketHandler) {
                window.SocketHandler.emitDrawMove(pos.x, pos.y, currentColor, brushSize);
            }
        } else if (currentTool === 'bucket') {
            if (window.CanvasModule && window.CanvasModule.floodFill) {
                window.CanvasModule.floodFill(pos.x, pos.y, currentColor);
                saveState(); // Save after fill
            }
        } else if (currentTool === 'image') {
            // Image upload tool
            uploadAndPlaceImage(pos.x, pos.y);
        } else if (currentTool === 'note') {
            // Sticky note tool
            createStickyNote(pos.x, pos.y);
        } else if (currentTool === 'pan') {
            // Pan tool - not needed for infinite canvas
            if (window.showNotification) {
                window.showNotification('Pan tool is not needed - canvas auto-adjusts!', 'info');
            }
        } else if (currentTool === 'select') {
            // Select tool - complex feature
            if (window.showNotification) {
                window.showNotification('Select tool coming in next update!', 'info');
            }
        } else if (currentTool === 'eraser') {
            isDrawing = true;
            lastX = pos.x;
            lastY = pos.y;
            erase(pos.x, pos.y);
        } else if (currentTool === 'text') {
            if (isTyping) {
                finalizeTextEntry();
            }

            textX = pos.x;
            textY = pos.y;
            showTextInput(pos.x, pos.y);
        } else if (['rectangle', 'circle', 'line', 'triangle', 'star', 'arrow'].includes(currentTool)) {
            isDrawingShape = true;
            shapeStartX = pos.x;
            shapeStartY = pos.y;

            // Copy current canvas to temp canvas
            tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
            tempCtx.drawImage(canvas, 0, 0);
        }
    }

    /**
     * Mouse move handler
     */
    function handleMouseMove(e) {
        const pos = getMousePos(e);

        if (currentTool === 'pen' && isDrawing) {
            draw(pos.x, pos.y, currentColor, brushSize);

            // Emit draw-move event
            if (window.SocketHandler) {
                window.SocketHandler.emitDrawMove(pos.x, pos.y, currentColor, brushSize);
            }
        } else if (currentTool === 'highlighter' && isDrawing) {
            drawHighlighter(pos.x, pos.y);

            // Emit highlighter event
            if (window.SocketHandler) {
                window.SocketHandler.emitDrawMove(pos.x, pos.y, currentColor, brushSize * 3);
            }
        } else if (currentTool === 'spray' && isDrawing) {
            drawSpray(pos.x, pos.y, currentColor, brushSize);

            // Emit spray as multiple points using existing draw-move
            if (window.SocketHandler) {
                window.SocketHandler.emitDrawMove(pos.x, pos.y, currentColor, brushSize);
            }
        } else if (currentTool === 'eraser' && isDrawing) {
            erase(pos.x, pos.y);

            // Emit erase event
            if (window.SocketHandler) {
                window.SocketHandler.emitErase(pos.x, pos.y, brushSize);
            }
        } else if (isDrawingShape) {
            // Preview shape
            previewShape(shapeStartX, shapeStartY, pos.x, pos.y);
        }

        // Emit cursor move for live tracking
        if (window.SocketHandler) {
            window.SocketHandler.emitCursorMove(pos.x, pos.y);
        }
    }

    /**
     * Mouse up handler
     */
    function handleMouseUp(e) {
        if (currentTool === 'pen' && isDrawing) {
            isDrawing = false;
            saveState();

            // Emit draw-end event
            if (window.SocketHandler) {
                window.SocketHandler.emitDrawEnd();
            }
        } else if (['highlighter', 'spray', 'eraser'].includes(currentTool) && isDrawing) {
            isDrawing = false;
            saveState();
            if (window.SocketHandler) {
                window.SocketHandler.emitDrawEnd();
            }
        } else if (isDrawingShape) {
            const pos = getMousePos(e);
            finalizeShape(shapeStartX, shapeStartY, pos.x, pos.y);
            isDrawingShape = false;
            saveState();
        }
    }

    /**
     * Mouse out handler
     */
    function handleMouseOut(e) {
        if (isDrawing) {
            isDrawing = false;

            if (currentTool === 'pen') {
                if (window.SocketHandler) {
                    window.SocketHandler.emitDrawEnd();
                }
            }
        }
        if (isDrawingShape) {
            isDrawingShape = false;
        }
    }

    /**
     * Draw a line on the canvas
     */
    function draw(x, y, color, size) {
        ctx.strokeStyle = color;
        ctx.lineWidth = size;

        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);

        lastX = x;
        lastY = y;
    }

    /**
     * Draw highlighter effect (semi-transparent, wider stroke)
     */
    function drawHighlighter(x, y) {
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.strokeStyle = currentColor;
        ctx.lineWidth = brushSize * 3;
        ctx.lineCap = 'square';

        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);

        ctx.restore();

        lastX = x;
        lastY = y;
    }

    /**
     * Draw spray paint effect (random dots)
     */
    function drawSpray(x, y, color, size) {
        ctx.fillStyle = color;
        const density = size * 2;
        for (let i = 0; i < density; i++) {
            const offsetX = (Math.random() - 0.5) * size * 4;
            const offsetY = (Math.random() - 0.5) * size * 4;
            ctx.fillRect(x + offsetX, y + offsetY, 1, 1);
        }
    }

    /**
     * Draw from remote user (for socket events)
     */
    function drawRemote(x, y, color, size) {
        ctx.strokeStyle = color;
        ctx.lineWidth = size;
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
    }

    /**
     * Start remote drawing
     */
    function startRemoteDraw(x, y, color, size) {
        ctx.strokeStyle = color;
        ctx.lineWidth = size;
        ctx.beginPath();
        ctx.moveTo(x, y);
    }

    /**
     * Erase at position
     */
    function erase(x, y) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(x, y, brushSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    /**
     * Add text to canvas
     */
    function addText(x, y, text, color, fontSize = 24) {
        ctx.font = `${fontSize}px 'Inter', sans-serif`;
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
        saveState(); // Save state after adding text
    }

    /**
     * Preview shape while drawing
     */
    function previewShape(startX, startY, endX, endY) {
        // Restore original canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(tempCanvas, 0, 0);

        ctx.strokeStyle = currentColor;
        ctx.lineWidth = brushSize;
        ctx.beginPath();

        if (currentTool === 'rectangle') {
            const width = endX - startX;
            const height = endY - startY;
            ctx.rect(startX, startY, width, height);
        } else if (currentTool === 'circle') {
            const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
            ctx.arc(startX, startY, radius, 0, Math.PI * 2);
        } else if (currentTool === 'line') {
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
        } else if (currentTool === 'triangle') {
            const width = endX - startX;
            const height = endY - startY;
            ctx.moveTo(startX + width / 2, startY); // Top
            ctx.lineTo(startX, startY + height);     // Bottom left
            ctx.lineTo(startX + width, startY + height); // Bottom right
            ctx.closePath();
        } else if (currentTool === 'star') {
            const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
            const innerRadius = radius * 0.4;
            const points = 5;
            for (let i = 0; i < points * 2; i++) {
                const angle = (i * Math.PI) / points - Math.PI / 2;
                const r = i % 2 === 0 ? radius : innerRadius;
                const x = startX + r * Math.cos(angle);
                const y = startY + r * Math.sin(angle);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
        } else if (currentTool === 'arrow') {
            const headLength = 20;
            const angle = Math.atan2(endY - startY, endX - startX);
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(endX, endY);
            ctx.lineTo(
                endX - headLength * Math.cos(angle - Math.PI / 6),
                endY - headLength * Math.sin(angle - Math.PI / 6)
            );
            ctx.moveTo(endX, endY);
            ctx.lineTo(
                endX - headLength * Math.cos(angle + Math.PI / 6),
                endY - headLength * Math.sin(angle + Math.PI / 6)
            );
        }

        ctx.stroke();
    }

    /**
     * Finalize shape drawing
     */
    function finalizeShape(startX, startY, endX, endY) {
        // Shape is already drawn on canvas from preview

        // Emit add-shape event
        if (window.SocketHandler) {
            window.SocketHandler.emitAddShape(
                currentTool,
                startX,
                startY,
                endX,
                endY,
                currentColor,
                brushSize,
                false
            );
        }
    }

    /**
     * Draw shape from remote user
     */
    function drawShape(type, startX, startY, endX, endY, color, size, filled) {
        ctx.strokeStyle = color;
        ctx.lineWidth = size;
        ctx.beginPath();

        if (type === 'rectangle') {
            const width = endX - startX;
            const height = endY - startY;
            ctx.rect(startX, startY, width, height);
        } else if (type === 'circle') {
            const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
            ctx.arc(startX, startY, radius, 0, Math.PI * 2);
        } else if (type === 'line') {
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
        } else if (type === 'triangle') {
            const width = endX - startX;
            const height = endY - startY;
            ctx.moveTo(startX + width / 2, startY);
            ctx.lineTo(startX, startY + height);
            ctx.lineTo(startX + width, startY + height);
            ctx.closePath();
        } else if (type === 'star') {
            const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
            const innerRadius = radius * 0.4;
            const points = 5;
            for (let i = 0; i < points * 2; i++) {
                const angle = (i * Math.PI) / points - Math.PI / 2;
                const r = i % 2 === 0 ? radius : innerRadius;
                const x = startX + r * Math.cos(angle);
                const y = startY + r * Math.sin(angle);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
        } else if (type === 'arrow') {
            const headLength = 20;
            const angle = Math.atan2(endY - startY, endX - startX);
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(endX, endY);
            ctx.lineTo(
                endX - headLength * Math.cos(angle - Math.PI / 6),
                endY - headLength * Math.sin(angle - Math.PI / 6)
            );
            ctx.moveTo(endX, endY);
            ctx.lineTo(
                endX - headLength * Math.cos(angle + Math.PI / 6),
                endY - headLength * Math.sin(angle + Math.PI / 6)
            );
        }

        ctx.stroke();
        saveState(); // Save state after drawing shape
    }

    /**
     * Save current canvas state to history
     */
    function saveState() {
        console.log('saveState called. Current historyStep:', historyStep, 'History length:', history.length);

        // Remove any states after current step (if user undid then drew something new)
        if (historyStep < history.length - 1) {
            history = history.slice(0, historyStep + 1);
            console.log('Trimmed history. New length:', history.length);
        }

        // Add current state
        const dataUrl = canvas.toDataURL();
        history.push(dataUrl);
        historyStep++;
        console.log('State saved. New historyStep:', historyStep, 'New history length:', history.length);

        // Limit history size
        if (history.length > maxHistory) {
            history.shift();
            historyStep--;
            console.log('History limit reached. Trimmed to:', history.length);
        }

        // Persistent storage backup
        saveToLocalStorage(dataUrl);
    }

    /**
     * Save canvas to localStorage
     */
    function saveToLocalStorage(dataUrl) {
        if (!dataUrl) dataUrl = canvas.toDataURL();
        try {
            const roomId = window.SocketHandler ? window.SocketHandler.getRoomId() : 'default';
            if (roomId) {
                localStorage.setItem(`whiteboard_canvas_${roomId}`, dataUrl);
            }
        } catch (e) {
            console.warn('LocalStorage save failed:', e);
        }
    }

    /**
     * Load canvas from localStorage
     */
    function loadFromLocalStorage() {
        try {
            const roomId = window.SocketHandler ? window.SocketHandler.getRoomId() : 'default';
            if (roomId) {
                const dataUrl = localStorage.getItem(`whiteboard_canvas_${roomId}`);
                if (dataUrl) {
                    restoreState(dataUrl);
                    return true;
                }
            }
        } catch (e) {
            console.warn('LocalStorage load failed:', e);
        }
        return false;
    }

    /**
     * Save state from remote action (public wrapper for saveState)
     */
    function saveRemoteState() {
        saveState();
    }

    /**
     * Restore canvas state from data URL
     */
    function restoreState(dataUrl) {
        console.log('restoreState called with dataUrl length:', dataUrl ? dataUrl.length : 0);
        if (!dataUrl) {
            console.error('No dataUrl provided to restoreState');
            return;
        }

        const img = new Image();
        img.onload = function () {
            console.log('Image loaded successfully, drawing to canvas');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
        };
        img.onerror = function () {
            console.error('Failed to load image from dataUrl');
        };
        img.src = dataUrl;
    }

    /**
     * Undo last action
     */
    function undo() {
        console.log('Undo called. Current step:', historyStep, 'History length:', history.length);
        if (historyStep > 0) {
            historyStep--;
            console.log('Undoing to step:', historyStep);
            restoreState(history[historyStep]);

            // Emit undo event
            if (window.SocketHandler) {
                window.SocketHandler.emitUndo();
            }
        } else {
            console.log('Cannot undo: already at beginning');
        }
    }

    /**
     * Redo last undone action
     */
    function redo() {
        console.log('Redo called. Current step:', historyStep, 'History length:', history.length);
        if (historyStep < history.length - 1) {
            historyStep++;
            console.log('Redoing to step:', historyStep);
            restoreState(history[historyStep]);

            // Emit redo event
            if (window.SocketHandler) {
                window.SocketHandler.emitRedo();
            }
        } else {
            console.log('Cannot redo: already at latest state');
        }
    }

    /**
     * Undo from remote user (no socket emission)
     */
    function undoRemote() {
        if (historyStep > 0) {
            historyStep--;
            restoreState(history[historyStep]);
        }
    }

    /**
     * Redo from remote user (no socket emission)
     */
    function redoRemote() {
        if (historyStep < history.length - 1) {
            historyStep++;
            restoreState(history[historyStep]);
        }
    }

    /**
     * Restore canvas state from data URL
     */
    function restoreState(dataUrl) {
        const img = new Image();
        img.onload = function () {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
        };
        img.src = dataUrl;
    }

    /**
     * Clear entire canvas
     */
    function clear() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        saveState();

        // Emit clear-board event
        if (window.SocketHandler) {
            window.SocketHandler.emitClearBoard();
        }
    }

    /**
     * Clear canvas from remote user
     */
    function clearRemote() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        saveState(); // Save the cleared state to history
    }

    /**
     * Get current canvas state as data URL
     */
    function getCanvasState() {
        return canvas.toDataURL();
    }

    /**
     * Restore canvas from data URL
     */
    function restoreCanvasState(dataUrl) {
        const img = new Image();
        img.onload = function () {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            saveState(); // Save to history
        };
        img.src = dataUrl;
    }

    /**
     * Set current tool
     */
    function setTool(tool) {
        if (isTyping && tool !== 'text') {
            finalizeTextEntry();
        }

        currentTool = tool;

        // Update cursor
        if (tool === 'eraser') {
            canvas.style.cursor = 'pointer';
        } else if (tool === 'text') {
            canvas.style.cursor = 'text';
        } else {
            canvas.style.cursor = 'crosshair';
        }
    }

    /**
     * Setup text input overlay events
     */
    function setupTextInputEvents() {
        if (!canvasTextInput || !textInputOverlay) return;

        // Prevent mouse events on the overlay from reaching the canvas
        textInputOverlay.addEventListener('mousedown', (e) => {
            e.stopPropagation();
        });

        textInputOverlay.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        canvasTextInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                finalizeTextEntry();
            } else if (e.key === 'Escape') {
                cancelTextEntry();
            }
        });

        // Only finalize on blur if we are not clicking back into the canvas
        // This can be tricky with the current architecture, so we'll rely on 
        // explicit Enter or clicking elsewhere on the canvas (handled in handleMouseDown)
        // Removing the 'blur' listener for now to prevent accidental termination 
        // when interacting with the input itself (e.g. context menus or browser bugs)
    }

    /**
     * Show text input overlay at specified coordinates
     */
    function showTextInput(x, y) {
        if (!textInputOverlay || !canvasTextInput) return;

        isTyping = true;

        // Position the overlay relative to the canvas container
        textInputOverlay.style.left = `${x}px`;
        textInputOverlay.style.top = `${y - 12}px`;

        textInputOverlay.classList.remove('hidden');
        canvasTextInput.value = '';

        // Use timeout to ensure focus works correctly after mouse event
        setTimeout(() => {
            canvasTextInput.focus();
        }, 10);
    }

    /**
     * Finalize text entry and draw on canvas
     */
    function finalizeTextEntry() {
        if (!isTyping || !canvasTextInput) return;

        const text = canvasTextInput.value; // Don't trim to allow full control
        if (text.trim()) {
            addText(textX, textY, text, currentColor, 24);

            // Emit add-text event
            if (window.SocketHandler) {
                window.SocketHandler.emitAddText(textX, textY, text, currentColor, 24);
            }

            saveState();
        }

        cancelTextEntry();
    }

    /**
     * Hide text input overlay and reset state
     */
    function cancelTextEntry() {
        isTyping = false;
        if (textInputOverlay) {
            textInputOverlay.classList.add('hidden');
        }
    }

    /**
     * Set current color
     */
    function setColor(color) {
        currentColor = color;
    }

    /**
     * Set brush size
     */
    function setBrushSize(size) {
        brushSize = size;
    }

    /**
     * Get current color
     */
    function getColor() {
        return currentColor;
    }

    /**
     * Get brush size
     */
    function getBrushSize() {
        return brushSize;
    }

    /**
     * Upload and place image as draggable element
     */
    function uploadAndPlaceImage(x, y) {
        // Create hidden file input
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'image/*';
        fileInput.style.display = 'none';
        document.body.appendChild(fileInput);

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                const imageData = event.target.result;

                // Create draggable image element
                createDraggableImage(imageData, x, y);

                // Save image data to tracking array and localStorage
                const imageInfo = { imageData, x, y };
                uploadedImages.push(imageInfo);
                saveImages();

                // Broadcast to other users via socket
                if (window.SocketHandler) {
                    window.SocketHandler.emitImageUpload({
                        imageData: imageData,
                        x: x,
                        y: y,
                        width: 300,
                        height: 300
                    });
                }

                if (window.showNotification) {
                    window.showNotification('Image added! Drag to reposition', 'success');
                }
            };
            reader.onerror = () => {
                if (window.showNotification) {
                    window.showNotification('Failed to load image', 'error');
                }
            };
            reader.readAsDataURL(file);

            // Clean up
            document.body.removeChild(fileInput);
        });

        // Trigger file picker
        fileInput.click();
    }

    /**
     * Save uploaded images to localStorage
     */
    function saveImages() {
        try {
            const roomId = window.SocketHandler ? window.SocketHandler.getRoomId() : 'default';
            localStorage.setItem(`whiteboard_images_${roomId}`, JSON.stringify(uploadedImages));
        } catch (e) {
            console.warn('Failed to save images:', e);
        }
    }

    /**
     * Restore uploaded images from localStorage
     */
    function restoreImages() {
        try {
            const roomId = window.SocketHandler ? window.SocketHandler.getRoomId() : 'default';
            const savedImages = localStorage.getItem(`whiteboard_images_${roomId}`);
            if (savedImages) {
                uploadedImages = JSON.parse(savedImages);
                // Recreate all saved images
                uploadedImages.forEach(imgInfo => {
                    createDraggableImage(imgInfo.imageData, imgInfo.x, imgInfo.y);
                });
            }
        } catch (e) {
            console.warn('Failed to restore images:', e);
        }
    }

    /**
     * Create a draggable image element (used by both upload and restore)
     */
    function createDraggableImage(imageData, x, y) {
        const imgContainer = document.createElement('div');
        imgContainer.className = 'draggable-image';
        imgContainer.style.cssText = `
            position: absolute;
            left: ${x}px;
            top: ${y}px;
            cursor: move;
            z-index: 1000;
            border: 2px solid #667eea;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            max-width: 300px;
            max-height: 300px;
        `;

        const img = document.createElement('img');
        img.src = imageData;
        img.style.cssText = `
            width: 100%;
            height: 100%;
            display: block;
            border-radius: 6px;
            user-select: none;
            pointer-events: none;
        `;

        const deleteBtn = document.createElement('button');
        deleteBtn.innerHTML = '✕';
        deleteBtn.className = 'image-delete-btn';
        deleteBtn.style.cssText = `
            position: absolute;
            top: -10px;
            right: -10px;
            width: 24px;
            height: 24px;
            border-radius: 50%;
            border: none;
            background: #ef4444;
            color: white;
            cursor: pointer;
            font-size: 14px;
            display: none;
            align-items: center;
            justify-content: center;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            z-index: 10;
            opacity: 0;
            transition: opacity 0.2s ease;
        `;
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            imgContainer.remove();
            // Remove from array and save
            uploadedImages = uploadedImages.filter(img => img.imageData !== imageData);
            saveImages();
        };

        imgContainer.appendChild(img);
        imgContainer.appendChild(deleteBtn);

        // Show/hide delete button on hover
        imgContainer.addEventListener('mouseenter', () => {
            deleteBtn.style.display = 'flex';
            deleteBtn.style.opacity = '1';
        });
        imgContainer.addEventListener('mouseleave', () => {
            deleteBtn.style.opacity = '0';
            setTimeout(() => {
                if (deleteBtn.style.opacity === '0') {
                    deleteBtn.style.display = 'none';
                }
            }, 200);
        });

        // Make draggable
        let isDragging = false;
        let offsetX, offsetY;

        imgContainer.addEventListener('mousedown', (e) => {
            if (e.target === deleteBtn) return;
            isDragging = true;
            offsetX = e.clientX - imgContainer.offsetLeft;
            offsetY = e.clientY - imgContainer.offsetTop;
            imgContainer.style.cursor = 'grabbing';
        });

        document.addEventListener('mousemove', (e) => {
            if (isDragging) {
                const newX = e.clientX - offsetX;
                const newY = e.clientY - offsetY;
                imgContainer.style.left = newX + 'px';
                imgContainer.style.top = newY + 'px';

                // Update position in array
                const imgIndex = uploadedImages.findIndex(img => img.imageData === imageData);
                if (imgIndex !== -1) {
                    uploadedImages[imgIndex].x = newX;
                    uploadedImages[imgIndex].y = newY;
                }
            }
        });

        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                imgContainer.style.cursor = 'move';
                saveImages(); // Save new position
            }
        });

        // Add to canvas container
        const canvasContainer = canvas.parentElement;
        canvasContainer.appendChild(imgContainer);

        return imgContainer;
    }

    /**
     * Create sticky note
     */
    function createStickyNote(x, y) {
        // Create sticky note div
        const note = document.createElement('div');
        note.className = 'sticky-note';
        note.style.cssText = `
            position: absolute;
            left: ${x}px;
            top: ${y}px;
            width: 200px;
            min-height: 150px;
            background: linear-gradient(135deg, #ffd97d 0%, #ffdd88 100%);
            border: 1px solid #e6be5a;
            border-radius: 4px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            padding: 12px;
            cursor: move;
            z-index: 1000;
        `;

        // Create textarea
        const textarea = document.createElement('textarea');
        textarea.placeholder = 'Type note here...';
        textarea.style.cssText = `
            width: 100%;
            height: 120px;
            background: transparent;
            border: none;
            outline: none;
            resize: none;
            font-family: 'Comic Sans MS', cursive;
            font-size: 14px;
            color: #333;
        `;

        // Create close button
        const closeBtn = document.createElement('button');
        closeBtn.textContent = '×';
        closeBtn.style.cssText = `
            position: absolute;
            top: 4px;
            right: 4px;
            width: 24px;
            height: 24px;
            border: none;
            background: rgba(0,0,0,0.1);
            border-radius: 50%;
            cursor: pointer;
            font-size: 18px;
            line-height: 1;
        `;
        closeBtn.addEventListener('click', () => note.remove());

        note.appendChild(textarea);
        note.appendChild(closeBtn);

        // Make draggable
        let isDragging = false;
        let offsetX, offsetY;

        note.addEventListener('mousedown', (e) => {
            if (e.target === textarea) return;
            isDragging = true;
            offsetX = e.clientX - note.offsetLeft;
            offsetY = e.clientY - note.offsetTop;
            note.style.cursor = 'grabbing';
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            note.style.left = (e.clientX - offsetX) + 'px';
            note.style.top = (e.clientY - offsetY) + 'px';
        });

        document.addEventListener('mouseup', () => {
            isDragging = false;
            note.style.cursor = 'move';
        });

        // Add to canvas container
        const canvasContainer = canvas.parentElement;
        canvasContainer.appendChild(note);

        if (window.showNotification) {
            window.showNotification('Sticky note created!', 'success');
        }

        // Focus textarea
        setTimeout(() => textarea.focus(), 100);
    }

    // Public API
    return {
        init,
        setTool,
        setColor,
        setBrushSize,
        getColor,
        getBrushSize,
        undo,
        redo,
        undoRemote,
        redoRemote,
        clear,
        clearRemote,
        getCanvasState,
        restoreCanvasState,
        saveRemoteState,
        draw: drawRemote,
        startDraw: startRemoteDraw,
        addText,
        drawShape,
        erase,
        // Multi-page support
        getCanvasData: () => canvas.toDataURL(),
        loadCanvasData: (dataUrl) => {
            if (dataUrl) {
                restoreState(dataUrl);
            }
        },
        clearLocal: () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        },
        resetAll: () => {
            // Clear canvas
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Reset history
            history = [];
            historyStep = -1;

            // Save empty state to history
            saveState();

            // Clear localStorage for this room
            try {
                const roomId = window.SocketHandler ? window.SocketHandler.getRoomId() : 'default';
                if (roomId) {
                    localStorage.removeItem(`whiteboard_canvas_${roomId}`);
                }
            } catch (e) {
                console.warn('LocalStorage clear failed:', e);
            }
        },
        drawRemoteImage: (imageData, x, y, width, height) => {
            // Use unified createDraggableImage function for remote images too
            createDraggableImage(imageData, x, y);
        },
        getUploadedImages: () => uploadedImages
    };
})();

// Make it globally available
window.CanvasModule = CanvasModule;
