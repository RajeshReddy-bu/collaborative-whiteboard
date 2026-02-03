/**
 * Shape Dropdown Handler
 * Manages the shape selection dropdown menu
 */

(function () {
    let shapeDropdown;
    let shapeBtn;
    let selectedShape = 'rectangle';

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    function init() {
        shapeDropdown = document.getElementById('shapeDropdown');
        shapeBtn = document.getElementById('shapeToolBtn');

        if (!shapeBtn || !shapeDropdown) {
            console.warn('Shape dropdown elements not found');
            return;
        }

        setupEventListeners();
        console.log('Shape dropdown initialized');
    }

    function setupEventListeners() {
        // Toggle dropdown on button click
        shapeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleDropdown();
        });

        // Handle shape selection
        const shapeOptions = shapeDropdown.querySelectorAll('.shape-option');
        shapeOptions.forEach(option => {
            option.addEventListener('click', (e) => {
                e.stopPropagation();
                const shape = option.dataset.shape;
                selectShape(shape, option);
            });
        });

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!shapeBtn.contains(e.target) && !shapeDropdown.contains(e.target)) {
                closeDropdown();
            }
        });
    }

    function toggleDropdown() {
        shapeDropdown.classList.toggle('show');
    }

    function closeDropdown() {
        shapeDropdown.classList.remove('show');
    }

    function selectShape(shape, optionElement) {
        selectedShape = shape;

        // Update button to show selected shape
        const shapeSvg = optionElement.querySelector('svg').cloneNode(true);
        const currentSvg = shapeBtn.querySelector('svg:first-child');
        if (currentSvg) {
            currentSvg.replaceWith(shapeSvg);
        }

        // Update tool data attribute
        shapeBtn.dataset.tool = shape;

        // Update active state in UI
        if (window.UIController && window.UIController.setActiveTool) {
            window.UIController.setActiveTool(shape);
        }

        // Activate the tool
        shapeBtn.classList.add('active');
        document.querySelectorAll('.tool-btn').forEach(btn => {
            if (btn !== shapeBtn) {
                btn.classList.remove('active');
            }
        });

        // Set the canvas tool
        if (window.CanvasModule && window.CanvasModule.setTool) {
            window.CanvasModule.setTool(shape);
        }

        closeDropdown();
        console.log('Shape selected:', shape);
    }
})();
