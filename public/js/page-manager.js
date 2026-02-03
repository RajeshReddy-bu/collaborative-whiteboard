/**
 * Page Manager Module
 * Manages multiple canvas pages with navigation and storage
 */

const PageManager = (function () {
    // Page state
    let pages = new Map(); // pageNumber -> canvas data URL
    let currentPageNumber = 1;
    let totalPages = 1;
    let _initialized = false;
    const MAX_PAGES = 20;

    // UI elements
    let prevBtn, nextBtn, addBtn, deleteBtn;
    let currentPageSpan, totalPagesSpan;

    /**
     * Initialize page manager
     */
    function init() {
        if (_initialized) return;
        _initialized = true;

        // Get UI elements (could be multiple with same IDs in different panels)
        const getElements = (id) => document.querySelectorAll(`#${id}`);

        prevBtn = getElements('prevPageBtn');
        nextBtn = getElements('nextPageBtn');
        addBtn = getElements('addPageBtn');
        deleteBtn = getElements('deletePageBtn');
        currentPageSpan = getElements('currentPage');
        totalPagesSpan = getElements('totalPages');

        // Initialize first page
        pages.set(1, null);

        setupEventListeners();
        updateUI();

        console.log('Page Manager initialized');
    }

    /**
     * Set up event listeners
     */
    function setupEventListeners() {
        prevBtn.forEach(btn => btn.addEventListener('click', () => navigateToPreviousPage()));
        nextBtn.forEach(btn => btn.addEventListener('click', () => navigateToNextPage()));
        addBtn.forEach(btn => btn.addEventListener('click', () => addNewPage()));
        deleteBtn.forEach(btn => btn.addEventListener('click', () => deleteCurrentPage()));
    }

    /**
     * Navigate to previous page
     */
    function navigateToPreviousPage() {
        if (currentPageNumber > 1) {
            switchToPage(currentPageNumber - 1);
        }
    }

    /**
     * Navigate to next page
     */
    function navigateToNextPage() {
        if (currentPageNumber < totalPages) {
            switchToPage(currentPageNumber + 1);
        }
    }

    /**
     * Switch to a specific page
     */
    function switchToPage(pageNumber) {
        if (pageNumber < 1 || pageNumber > totalPages) {
            console.warn('Invalid page number:', pageNumber);
            return;
        }

        console.log(`Switching from page ${currentPageNumber} to ${pageNumber}`);

        // Save current page before switching
        saveCurrentPage();

        // Update current page number
        currentPageNumber = pageNumber;

        // Load new page
        loadPage(pageNumber);

        // Emit page change event
        if (window.SocketHandler) {
            window.SocketHandler.emitPageChange(pageNumber);
        }

        updateUI();
    }

    /**
     * Add a new page
     */
    function addNewPage() {
        if (totalPages >= MAX_PAGES) {
            if (window.Notifications) {
                Notifications.warning(`Maximum ${MAX_PAGES} pages allowed`);
            }
            return;
        }

        console.log('Adding new page');

        // Save current page
        saveCurrentPage();

        // Add new page
        totalPages++;
        const newPageNumber = totalPages;
        pages.set(newPageNumber, null);

        // Emit page add event
        if (window.SocketHandler) {
            window.SocketHandler.emitPageAdd(newPageNumber);
        }

        // Switch to new page
        currentPageNumber = newPageNumber;
        loadPage(newPageNumber);

        updateUI();

        if (window.Notifications) {
            Notifications.success(`Page ${newPageNumber} created`);
        }
    }

    /**
     * Delete current page
     */
    function deleteCurrentPage() {
        if (totalPages <= 1) {
            if (window.Notifications) {
                Notifications.warning('Cannot delete the only page');
            }
            return;
        }

        const pageToDelete = currentPageNumber;

        if (window.Notifications && window.Notifications.showConfirm) {
            Notifications.showConfirm(
                `Delete page ${pageToDelete}? This cannot be undone.`,
                () => {
                    performDeletePage(pageToDelete);
                }
            );
        } else {
            if (confirm(`Delete page ${pageToDelete}? This cannot be undone.`)) {
                performDeletePage(pageToDelete);
            }
        }
    }

    /**
     * Perform page deletion
     */
    function performDeletePage(pageNumber) {
        console.log('Deleting page:', pageNumber);

        // Remove page
        pages.delete(pageNumber);

        // Reorganize pages
        const newPages = new Map();
        let newPageNum = 1;
        pages.forEach((data, num) => {
            if (num !== pageNumber) {
                newPages.set(newPageNum, data);
                newPageNum++;
            }
        });
        pages = newPages;
        totalPages--;

        // Determine which page to show next
        let nextPage = currentPageNumber;
        if (currentPageNumber > totalPages) {
            nextPage = totalPages;
        }

        // Emit page delete event
        if (window.SocketHandler) {
            window.SocketHandler.emitPageDelete(pageNumber);
        }

        // Switch to next page
        currentPageNumber = nextPage;
        loadPage(currentPageNumber);

        updateUI();

        if (window.Notifications) {
            Notifications.success(`Page deleted`);
        }
    }

    /**
     * Save current page canvas data
     */
    function saveCurrentPage() {
        if (window.CanvasModule) {
            const canvasData = window.CanvasModule.getCanvasData();
            pages.set(currentPageNumber, canvasData);
            console.log(`Page ${currentPageNumber} saved`);
        }
    }

    /**
     * Load page canvas data
     */
    function loadPage(pageNumber) {
        if (window.CanvasModule) {
            const pageData = pages.get(pageNumber);
            if (pageData) {
                window.CanvasModule.loadCanvasData(pageData);
                console.log(`Page ${pageNumber} loaded`);
            } else {
                // Clear canvas for new page
                window.CanvasModule.clearLocal();
                console.log(`Page ${pageNumber} is empty, canvas cleared`);
            }
        }
    }

    /**
     * Update UI button states and indicators
     */
    function updateUI() {
        // Update page numbers
        currentPageSpan.forEach(span => span.textContent = currentPageNumber);
        totalPagesSpan.forEach(span => span.textContent = totalPages);

        // Update button states
        prevBtn.forEach(btn => btn.disabled = (currentPageNumber <= 1));
        nextBtn.forEach(btn => btn.disabled = (currentPageNumber >= totalPages));
        deleteBtn.forEach(btn => btn.disabled = (totalPages <= 1));
        addBtn.forEach(btn => btn.disabled = (totalPages >= MAX_PAGES));
    }

    /**
     * Sync pages from server
     */
    function syncPages(pagesData, pageNumber) {
        console.log('Syncing pages from server:', pagesData);
        pages = new Map(Object.entries(pagesData).map(([k, v]) => [parseInt(k), v]));
        totalPages = pages.size;
        currentPageNumber = pageNumber;
        loadPage(currentPageNumber);
        updateUI();
    }

    /**
     * Handle remote page change
     */
    function handleRemotePageChange(pageNumber) {
        console.log('Remote page change to:', pageNumber);
        saveCurrentPage();
        currentPageNumber = pageNumber;
        loadPage(pageNumber);
        updateUI();
    }

    /**
     * Handle remote page add
     */
    function handleRemotePageAdd(pageNumber) {
        console.log('Remote page add:', pageNumber);
        totalPages++;
        pages.set(pageNumber, null);
        updateUI();
    }

    /**
     * Handle remote page delete
     */
    function handleRemotePageDelete(pageNumber) {
        console.log('Remote page delete:', pageNumber);
        pages.delete(pageNumber);

        // Reorganize pages
        const newPages = new Map();
        let newPageNum = 1;
        pages.forEach((data, num) => {
            if (num !== pageNumber) {
                newPages.set(newPageNum, data);
                newPageNum++;
            }
        });
        pages = newPages;
        totalPages--;

        // Update current page if necessary
        if (currentPageNumber > totalPages) {
            currentPageNumber = totalPages;
            loadPage(currentPageNumber);
        }

        updateUI();
    }

    /**
     * Get all pages data
     */
    function getAllPages() {
        saveCurrentPage();
        const pagesObj = {};
        pages.forEach((data, num) => {
            pagesObj[num] = data;
        });
        return pagesObj;
    }

    /**
     * Get current page number
     */
    function getCurrentPage() {
        return currentPageNumber;
    }

    // Public API
    return {
        init,
        switchToPage,
        addNewPage,
        deleteCurrentPage,
        syncPages,
        handleRemotePageChange,
        handleRemotePageAdd,
        handleRemotePageDelete,
        getAllPages,
        getCurrentPage,
        saveCurrentPage,
        reset: () => {
            pages.clear();
            pages.set(1, null);
            currentPageNumber = 1;
            totalPages = 1;
            updateUI();
        }
    };
})();

// Make it globally available
window.PageManager = PageManager;
