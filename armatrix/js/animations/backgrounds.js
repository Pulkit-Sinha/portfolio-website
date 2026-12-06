// ========================================
// Background Transitions Module
// ========================================

import { COLORS } from '../config/constants.js';

export function initBackgroundTransitions() {
    setupContactBackgroundTransition();
}

function setupContactBackgroundTransition() {
    ScrollTrigger.create({
        trigger: '.use-cases-section',
        start: 'top bottom',
        end: 'top bottom',
        invalidateOnRefresh: true,
        refreshPriority: -1,
        onEnter: () => {
            setBackgroundColor(COLORS.WHITE);
            document.body.classList.add('white-bg');
        },
        onLeaveBack: () => {
            setBackgroundColor(COLORS.BLACK);
            document.body.classList.remove('white-bg');
        }
    });
}

function setBackgroundColor(color) {
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
}
