/**
 * Extended Canvas Tools
 * Additional drawing tools for professional whiteboard
 */

// Extend the existing CanvasModule with new tools
(function () {
    'use strict';

    // Wait for CanvasModule to be available
    if (!window.CanvasModule) {
        console.error('CanvasModule not found');
        return;
    }

    // Store original methods
    const originalPreviewShape = window.CanvasModule.previewShape;
    const originalFinalizeShape = window.CanvasModule.finalizeShape;

    /**
     * Draw Triangle
     */
    function drawTriangle(ctx, startX, startY, endX, endY) {
        const width = endX - startX;
        const height = endY - startY;

        ctx.beginPath();
        ctx.moveTo(startX + width / 2, startY); // Top point
        ctx.lineTo(startX, startY + height);     // Bottom left
        ctx.lineTo(startX + width, startY + height); // Bottom right
        ctx.closePath();
        ctx.stroke();
    }

    /**
     * Draw Star (5-pointed)
     */
    function drawStar(ctx, centerX, centerY, endX, endY) {
        const radius = Math.sqrt(Math.pow(endX - centerX, 2) + Math.pow(endY - centerY, 2));
        const innerRadius = radius * 0.4;
        const points = 5;

        ctx.beginPath();
        for (let i = 0; i < points * 2; i++) {
            const angle = (i * Math.PI) / points - Math.PI / 2;
            const r = i % 2 === 0 ? radius : innerRadius;
            const x = centerX + r * Math.cos(angle);
            const y = centerY + r * Math.sin(angle);

            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }
        ctx.closePath();
        ctx.stroke();
    }

    /**
     * Draw Arrow
     */
    function drawArrow(ctx, startX, startY, endX, endY) {
        const headLength = 20;
        const angle = Math.atan2(endY - startY, endX - startX);

        // Draw line
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Draw arrowhead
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
        ctx.stroke();
    }

    /**
     * Highlighter Effect
     */
    function drawHighlighter(ctx, x1, y1, x2, y2, color, size) {
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.strokeStyle = color;
        ctx.lineWidth = size * 3; // Highlighter is wider
        ctx.lineCap = 'square';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
    }

    /**
     * Enhanced Preview Shape - Add new shapes
     */
    window.CanvasModule.enhancedPreviewShape = function (startX, startY, endX, endY, tool, ctx) {
        ctx.strokeStyle = window.CanvasModule.currentColor || '#000000';
        ctx.lineWidth = window.CanvasModule.brushSize || 3;

        switch (tool) {
            case 'triangle':
                drawTriangle(ctx, startX, startY, endX, endY);
                break;
            case 'star':
                drawStar(ctx, startX, startY, endX, endY);
                break;
            case 'arrow':
                drawArrow(ctx, startX, startY, endX, endY);
                break;
            case 'rectangle':
                const width = endX - startX;
                const height = endY - startY;
                ctx.strokeRect(startX, startY, width, height);
                break;
            case 'circle':
                const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
                ctx.beginPath();
                ctx.arc(startX, startY, radius, 0, Math.PI * 2);
                ctx.stroke();
                break;
        }
    };

    /**
     * Image Upload Handler
     */
    window.CanvasModule.uploadImage = function () {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';

        input.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.getElementById('whiteboard');
                    const ctx = canvas.getContext('2d');

                    // Scale image to fit canvas
                    const maxWidth = canvas.width * 0.5;
                    const maxHeight = canvas.height * 0.5;
                    let width = img.width;
                    let height = img.height;

                    if (width > maxWidth) {
                        height *= maxWidth / width;
                        width = maxWidth;
                    }
                    if (height > maxHeight) {
                        width *= maxHeight / height;
                        height = maxHeight;
                    }

                    // Draw centered
                    const x = (canvas.width - width) / 2;
                    const y = (canvas.height - height) / 2;

                    ctx.drawImage(img, x, y, width, height);

                    if (window.CanvasModule.saveState) {
                        window.CanvasModule.saveState();
                    }

                    if (window.Notifications) {
                        window.Notifications.success('Image uploaded!');
                    }
                };
                img.src = event.target.result;
            };
            reader.readAsDataURL(file);
        };

        input.click();
    };

    /**
     * Add Sticky Note
     */
    window.CanvasModule.addStickyNote = function () {
        const text = prompt('Enter note text:');
        if (!text) return;

        const canvas = document.getElementById('whiteboard');
        const ctx = canvas.getContext('2d');

        // Note properties
        const noteWidth = 200;
        const noteHeight = 150;
        const x = (canvas.width - noteWidth) / 2;
        const y = (canvas.height - noteHeight) / 2;

        // Draw note background
        ctx.fillStyle = '#FFF59D'; // Yellow sticky note color
        ctx.fillRect(x, y, noteWidth, noteHeight);

        // Draw border
        ctx.strokeStyle = '#F9A825';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, noteWidth, noteHeight);

        // Draw text
        ctx.fillStyle = '#000000';
        ctx.font = '14px Inter, sans-serif';

        // Word wrap
        const words = text.split(' ');
        let line = '';
        let lineY = y + 25;
        const lineHeight = 20;
        const maxWidth = noteWidth - 20;

        for (let i = 0; i < words.length; i++) {
            const testLine = line + words[i] + ' ';
            const metrics = ctx.measureText(testLine);

            if (metrics.width > maxWidth && i > 0) {
                ctx.fillText(line, x + 10, lineY);
                line = words[i] + ' ';
                lineY += lineHeight;
            } else {
                line = testLine;
            }
        }
        ctx.fillText(line, x + 10, lineY);

        if (window.CanvasModule.saveState) {
            window.CanvasModule.saveState();
        }

        if (window.Notifications) {
            window.Notifications.success('Sticky note added!');
        }
    };

    /**
     * Pan/Hand Tool Variables
     */
    let isPanning = false;
    let panStartX = 0;
    let panStartY = 0;
    let canvasOffsetX = 0;
    let canvasOffsetY = 0;

    /**
     * Enable Pan Mode
     */
    window.CanvasModule.setPanMode = function (enabled) {
        const canvas = document.getElementById('whiteboard');
        if (!canvas) return;

        if (enabled) {
            canvas.style.cursor = 'grab';
        } else {
            canvas.style.cursor = 'crosshair';
        }
    };

    /**
     * Select/Move Tool Variables
     */
    let selectedObject = null;
    let selectionBox = { x: 0, y: 0, width: 0, height: 0 };

    /**
     * Draw Selection Box
     */
    window.CanvasModule.drawSelectionBox = function (x, y, width, height) {
        const canvas = document.getElementById('whiteboard');
        const ctx = canvas.getContext('2d');

        ctx.save();
        ctx.strokeStyle = '#667eea';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(x, y, width, height);
        ctx.restore();
    };

    /**
     * Draw Spray Paint
     */
    function drawSpray(ctx, x, y, color, size) {
        ctx.fillStyle = color;
        const density = size * 2;
        for (let i = 0; i < density; i++) {
            const offsetX = (Math.random() - 0.5) * size * 4;
            const offsetY = (Math.random() - 0.5) * size * 4;
            ctx.fillRect(x + offsetX, y + offsetY, 1, 1);
        }
    }

    /**
     * Flood Fill (Bucket Tool)
     */
    function floodFill(startX, startY, fillColor, emit = true) {
        const canvas = document.getElementById('whiteboard');
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        const startPos = (Math.floor(startY) * canvas.width + Math.floor(startX)) * 4;
        const startR = data[startPos];
        const startG = data[startPos + 1];
        const startB = data[startPos + 2];
        const startA = data[startPos + 3];

        // Helper to parse hex color
        const fillR = parseInt(fillColor.slice(1, 3), 16);
        const fillG = parseInt(fillColor.slice(3, 5), 16);
        const fillB = parseInt(fillColor.slice(5, 7), 16);
        const fillA = 255;

        if (startR === fillR && startG === fillG && startB === fillB) return;

        const stack = [[Math.floor(startX), Math.floor(startY)]];

        while (stack.length) {
            const [x, y] = stack.pop();
            let currentY = y;

            while (currentY >= 0 && matchColor(x, currentY)) {
                currentY--;
            }
            currentY++;

            let reachLeft = false;
            let reachRight = false;

            while (currentY < canvas.height && matchColor(x, currentY)) {
                setColor(x, currentY);

                if (x > 0) {
                    if (matchColor(x - 1, currentY)) {
                        if (!reachLeft) {
                            stack.push([x - 1, currentY]);
                            reachLeft = true;
                        }
                    } else if (reachLeft) {
                        reachLeft = false;
                    }
                }

                if (x < canvas.width - 1) {
                    if (matchColor(x + 1, currentY)) {
                        if (!reachRight) {
                            stack.push([x + 1, currentY]);
                            reachRight = true;
                        }
                    } else if (reachRight) {
                        reachRight = false;
                    }
                }
                currentY++;
            }
        }

        ctx.putImageData(imageData, 0, 0);

        if (emit && window.SocketHandler && window.SocketHandler.emitFloodFill) {
            window.SocketHandler.emitFloodFill(startX, startY, fillColor);
        }

        if (window.CanvasModule && window.CanvasModule.saveState) {
            window.CanvasModule.saveState();
        }

        function matchColor(x, y) {
            const pos = (y * canvas.width + x) * 4;
            return data[pos] === startR &&
                data[pos + 1] === startG &&
                data[pos + 2] === startB &&
                data[pos + 3] === startA;
        }

        function setColor(x, y) {
            const pos = (y * canvas.width + x) * 4;
            data[pos] = fillR;
            data[pos + 1] = fillG;
            data[pos + 2] = fillB;
            data[pos + 3] = fillA;
        }
    }

    /**
     * Add specialized tool methods to CanvasModule
     */
    window.CanvasModule.drawSpray = function (x, y, color, size) {
        const canvas = document.getElementById('whiteboard');
        const ctx = canvas.getContext('2d');
        drawSpray(ctx, x, y, color, size);
    };

    window.CanvasModule.floodFill = floodFill;

    console.log('✅ Extended Canvas Tools loaded');

})();
