// ========================================
// Arm Description - Mobile (Interactive)
// ========================================

import { isMobile, isTouchDevice } from '../utils/device.js';

export function initArmCurlVideo() {
    if (!isMobile() && !isTouchDevice()) return;
    initMobileSwipeable();
}

// Mobile: Static image with swipeable text (3 dots)
function initMobileSwipeable() {
    const slides = document.querySelectorAll('.arm-mobile-text-slide');
    const dots = document.querySelectorAll('.arm-mobile-dot');
    const wrapper = document.querySelector('.arm-mobile-text-wrapper');

    if (!slides.length || !dots.length || !wrapper) return;

    let currentSlide = 0;
    let touchStartX = 0;
    let touchEndX = 0;

    function updateSlide(index) {
        currentSlide = Math.max(0, Math.min(index, slides.length - 1));

        // Update active states
        slides.forEach((slide, i) => {
            slide.classList.toggle('active', i === currentSlide);
        });
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === currentSlide);
        });

        // Translate wrapper
        wrapper.style.transform = `translateX(-${currentSlide * 100}%)`;
    }

    // Dot click handlers
    dots.forEach((dot, index) => {
        dot.addEventListener('click', () => updateSlide(index));
    });

    // Touch swipe handlers
    const container = document.querySelector('.arm-mobile-text-container');
    if (container) {
        container.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        });

        container.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            handleSwipe();
        });
    }

    function handleSwipe() {
        const swipeThreshold = 50;
        const diff = touchStartX - touchEndX;

        if (Math.abs(diff) > swipeThreshold) {
            if (diff > 0) {
                // Swiped left - go to next
                updateSlide(currentSlide + 1);
            } else {
                // Swiped right - go to previous
                updateSlide(currentSlide - 1);
            }
        }
    }
}

