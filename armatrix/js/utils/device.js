// ========================================
// Device Detection Utilities
// ========================================

/**
 * Check if the current device is mobile (max-width: 768px)
 * @returns {boolean} True if device is mobile
 */
export function isMobile() {
    return window.matchMedia('(max-width: 768px)').matches;
}

/**
 * Check if the current device is a phone (max-width: 480px)
 * @returns {boolean} True if device is a phone
 */
export function isPhone() {
    return window.matchMedia('(max-width: 480px)').matches;
}

/**
 * Check if the current device is a touch-only device (tablet or phone)
 * Uses hover/pointer media queries to detect touch devices regardless of screen size
 * @returns {boolean} True if device has no hover and uses a coarse pointer (touch)
 */
export function isTouchDevice() {
    return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
}
