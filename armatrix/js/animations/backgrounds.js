// ========================================
// Background Transitions Module
// ========================================

import { COLORS } from '../config/constants.js';

export function initBackgroundTransitions() {
    setupContactBackgroundTransition();
}

function setupContactBackgroundTransition() {
    // Background transition now handled by timeline animation
    // Careers section trigger disabled to prevent conflicts
    // The timeline animation adds/removes white-bg class during its fade phase

    // Keep this as a fallback for setting background colors
    ScrollTrigger.create({
        trigger: '#careers',
        start: 'top bottom',
        end: 'top bottom',
        invalidateOnRefresh: true,
        refreshPriority: -1,
        onEnter: () => {
            setBackgroundColor(COLORS.WHITE);
            // Don't toggle white-bg class here - timeline handles it
        },
        onLeaveBack: () => {
            setBackgroundColor(COLORS.BLACK);
            // Don't toggle white-bg class here - timeline handles it
        }
    });
}

function setBackgroundColor(color) {
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
}
