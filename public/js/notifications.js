/**
 * Notification System
 * Custom toast notifications and confirmation dialogs
 */

const Notifications = (function () {
    let container;

    /**
     * Initialize notification system
     */
    function init() {
        container = document.getElementById('notificationContainer');
        if (!container) {
            console.error('Notification container not found');
        }
    }

    /**
     * Show a toast notification
     * @param {string} message - Message to display
     * @param {string} type - Type: 'info', 'success', 'warning', 'error'
     * @param {number} duration - Duration in ms (0 = don't auto-close)
     */
    function showToast(message, type = 'info', duration = 4000) {
        if (!container) init();

        const toast = document.createElement('div');
        toast.className = `notification toast toast-${type}`;

        // Icon based on type
        const icons = {
            info: '&#9432;',      // ℹ
            success: '&#10004;',  // ✓
            warning: '&#9888;',   // ⚠
            error: '&#10008;'     // ✕
        };

        toast.innerHTML = `
            <div class="toast-icon">${icons[type] || icons.info}</div>
            <div class="toast-message">${message}</div>
            <button class="toast-close" onclick="this.parentElement.remove()">×</button>
        `;

        container.appendChild(toast);

        // Trigger animation
        setTimeout(() => toast.classList.add('show'), 10);

        // Auto-remove after duration
        if (duration > 0) {
            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => toast.remove(), 300);
            }, duration);
        }

        return toast;
    }

    /**
     * Show a confirmation dialog
     * @param {string} message - Confirmation message
     * @param {function} onConfirm - Callback when confirmed
     * @param {function} onCancel - Callback when cancelled
     */
    function showConfirm(message, onConfirm, onCancel) {
        if (!container) init();

        const modal = document.createElement('div');
        modal.className = 'notification-overlay';

        modal.innerHTML = `
            <div class="notification-modal">
                <div class="modal-icon">⚠️</div>
                <div class="modal-message">${message}</div>
                <div class="modal-buttons">
                    <button class="modal-btn modal-btn-cancel">Cancel</button>
                    <button class="modal-btn modal-btn-confirm">Confirm</button>
                </div>
            </div>
        `;

        const cancelBtn = modal.querySelector('.modal-btn-cancel');
        const confirmBtn = modal.querySelector('.modal-btn-confirm');

        const closeModal = () => {
            modal.classList.remove('show');
            setTimeout(() => modal.remove(), 300);
        };

        cancelBtn.addEventListener('click', () => {
            closeModal();
            if (onCancel) onCancel();
        });

        confirmBtn.addEventListener('click', () => {
            closeModal();
            if (onConfirm) onConfirm();
        });

        // Click outside to cancel
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeModal();
                if (onCancel) onCancel();
            }
        });

        document.body.appendChild(modal);

        // Trigger animation
        setTimeout(() => modal.classList.add('show'), 10);
    }

    // Public API
    return {
        init,
        showToast,
        showConfirm,
        info: (msg, duration) => showToast(msg, 'info', duration),
        success: (msg, duration) => showToast(msg, 'success', duration),
        warning: (msg, duration) => showToast(msg, 'warning', duration),
        error: (msg, duration) => showToast(msg, 'error', duration)
    };
})();

// Make it globally available
window.Notifications = Notifications;
