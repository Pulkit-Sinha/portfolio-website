// ========================================
// Loading Animation Module
// ========================================

import { LOADER_TIMINGS, ANIMATION_EASING, BLUR_SETTINGS } from '../config/constants.js';

export function initLoader(startWordCycling) {
    const loader = document.getElementById('loader');
    const cursorCircle = document.querySelector('.loader-cursor-circle');
    const canvas = document.getElementById('fluid-canvas');

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let circleX = window.innerWidth / 2;
    let circleY = window.innerHeight / 2;
    let shouldFollowMouse = false;

    cursorCircle.style.transform = `translate3d(${circleX}px, ${circleY}px, 0) translate(-50%, -50%)`;

    // Track mouse position - persist across entire site
    const handleMouseMove = (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
    };

    if (!window.isMobile() && !window.isTouchDevice()) {
        document.addEventListener('mousemove', handleMouseMove);
    }

    // Smooth lag animation - desktop only (no cursor on mobile/touch)
    function animateCircle() {
        if (!shouldFollowMouse) return; // Stop RAF loop when not following
        circleX += (mouseX - circleX) * ANIMATION_EASING.LAG;
        circleY += (mouseY - circleY) * ANIMATION_EASING.LAG;

        cursorCircle.style.transform = `translate3d(${circleX}px, ${circleY}px, 0) translate(-50%, -50%)`;

        requestAnimationFrame(animateCircle);
    }

    // Phase 1: Fade in cursor circle
    setTimeout(() => {
        cursorCircle.classList.add('fade-in');
    }, LOADER_TIMINGS.CURSOR_FADE_IN);

    // Phase 2: Start following mouse + expand circular reveal
    setTimeout(() => {
        shouldFollowMouse = true;
        // Start cursor animation loop now that shouldFollowMouse is true
        if (!window.isMobile() && !window.isTouchDevice()) animateCircle();

        // Expand circular mask to reveal fluid
        canvas.style.clipPath = 'circle(450px at center)';
        canvas.style.transition = ANIMATION_EASING.CIRCULAR_MASK;

        // Start blur immediately at Phase 2 (T+2s)
        loader.classList.add('background');
        applyBlurEffect(canvas);

        // Phase 3: Text animations
        const word1 = document.querySelector('.word-1');
        const word2 = document.querySelector('.word-2');

        setTimeout(() => {
            word1.classList.add('fade-in');
        }, 1000);

        setTimeout(() => {
            word2.classList.add('fade-in');
        }, 2000);

        // Show navbar and enable scrolling
        setTimeout(() => {
            const navbar = document.querySelector('.navbar');
            navbar.classList.add('visible');

            // Enable scrolling when navbar appears
            document.documentElement.classList.remove('loading');
            document.body.classList.remove('loading');

            // Start cycling words after navbar appears
            startWordCycling();
        }, 4400);

        // Phase 4: Expand circular mask to full screen
        setTimeout(() => {
            // Calculate screen diagonal to ensure full coverage
            const screenDiagonal = Math.sqrt(
                Math.pow(window.innerWidth, 2) + Math.pow(window.innerHeight, 2)
            );

            // Expand clip-path to cover entire screen
            canvas.style.clipPath = `circle(${screenDiagonal}px at center)`;
            canvas.style.transition = ANIMATION_EASING.FULL_SCREEN_MASK;

            // Show scroll indicator — triggered when loading class is removed (not time-based)
        }, 3400);
    }, LOADER_TIMINGS.MOUSE_FOLLOW_START);
}

function applyBlurEffect(canvas) {
    let blurStep = 0;
    const blurInterval = setInterval(() => {
        blurStep++;
        const currentBlur = (blurStep / BLUR_SETTINGS.STEPS) * BLUR_SETTINGS.MAX_BLUR;
        const currentOpacity = 1 - (blurStep / BLUR_SETTINGS.STEPS) * (1 - BLUR_SETTINGS.OPACITY_MIN);
        const currentContrast = 1 + (blurStep / BLUR_SETTINGS.STEPS) * (BLUR_SETTINGS.CONTRAST_MAX - 1);
        const currentBrightness = 1 - (blurStep / BLUR_SETTINGS.STEPS) * (1 - BLUR_SETTINGS.BRIGHTNESS_MIN);

        canvas.style.filter = `blur(${currentBlur}px) contrast(${currentContrast}) brightness(${currentBrightness})`;
        canvas.style.opacity = currentOpacity;

        if (blurStep >= BLUR_SETTINGS.STEPS) {
            clearInterval(blurInterval);
            canvas.classList.add('blurred');
        }
    }, BLUR_SETTINGS.STEP_DURATION);
}
