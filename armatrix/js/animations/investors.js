// ========================================
// Investors Section - Parallax Scrolling Bands
// ========================================

import { isMobile, isTouchDevice } from '../utils/device.js';

export function initInvestorsAnimations() {
    const investorsSection = document.querySelector('.investors-section');

    if (!investorsSection) return;

    setupIconRotation();
    setupInvestorsAutoScroll();
}

// Rotate icons based on scroll position
function setupIconRotation() {
    const leftIcon = document.querySelector('.backed-by-band-top .backed-by-icon-left');
    const rightIcon = document.querySelector('.backed-by-band-top .backed-by-icon-right');

    if (!leftIcon || !rightIcon) return;

    // Rotate both icons in sync (same direction and speed)
    gsap.to([leftIcon, rightIcon], {
        rotation: 360,
        ease: 'none',
        scrollTrigger: {
            trigger: '.investors-section',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1,
            invalidateOnRefresh: true
        }
    });
}

// Constant auto-scroll for investor logos (right to left)
function setupInvestorsAutoScroll() {
    const investorsTrack = document.querySelector('.investors-scroll-track');
    const investorsContainer = document.querySelector('.investors-scroll-container');

    if (!investorsTrack || !investorsContainer) return;

    // Calculate the width of one set of investor cards
    const cards = investorsTrack.querySelectorAll('.investor-card');
    const singleSetWidth = Array.from(cards).slice(0, 9).reduce((total, card) => {
        const style = window.getComputedStyle(card);
        const width = card.offsetWidth;
        const marginRight = parseFloat(style.marginRight) || 0;
        const gap = 96; // 6rem gap
        return total + width + gap;
    }, 0);

    // Store current animation reference
    let currentAnimation = null;

    // Function to create the scroll animation
    const createScrollAnimation = () => {
        return gsap.to(investorsTrack, {
            x: `-=${singleSetWidth}`,
            duration: 30, // Adjust speed here (lower = faster)
            ease: 'none',
            repeat: -1,
            modifiers: {
                x: gsap.utils.unitize(x => {
                    const val = parseFloat(x);
                    return (val % singleSetWidth);
                })
            }
        });
    };

    // Start initial animation
    currentAnimation = createScrollAnimation();

    if (!isMobile() && !isTouchDevice()) {
        // Desktop only: Pause on hover
        investorsTrack.addEventListener('mouseenter', () => {
            if (currentAnimation) {
                gsap.to(currentAnimation, { timeScale: 0.2, duration: 0.5 });
            }
        });

        investorsTrack.addEventListener('mouseleave', () => {
            if (currentAnimation) {
                gsap.to(currentAnimation, { timeScale: 1, duration: 0.5 });
            }
        });
    } else {
        // Mobile only: Enable touch scrolling
        let startX = 0;
        let currentX = 0;
        let isDragging = false;
        let startTransform = 0;

        investorsContainer.addEventListener('touchstart', (e) => {
            isDragging = true;
            startX = e.touches[0].pageX;

            // Get current GSAP transform value
            startTransform = gsap.getProperty(investorsTrack, 'x');

            // Pause the auto-scroll animation
            if (currentAnimation) {
                currentAnimation.pause();
            }
        }, { passive: false });

        investorsContainer.addEventListener('touchmove', (e) => {
            if (!isDragging) return;

            e.preventDefault(); // Prevent default scroll behavior

            currentX = e.touches[0].pageX;
            const deltaX = currentX - startX;

            // Apply manual position with drag
            gsap.set(investorsTrack, { x: startTransform + deltaX });
        }, { passive: false });

        const endTouch = () => {
            if (!isDragging) return;
            isDragging = false;

            // Get final position
            const finalX = gsap.getProperty(investorsTrack, 'x');

            // Normalize position to loop correctly
            let normalizedX = finalX % singleSetWidth;
            if (normalizedX > 0) normalizedX -= singleSetWidth;

            // Kill old animation
            if (currentAnimation) {
                currentAnimation.kill();
            }

            // Set normalized position
            gsap.set(investorsTrack, { x: normalizedX });

            // Create and store new animation
            currentAnimation = createScrollAnimation();
        };

        investorsContainer.addEventListener('touchend', endTouch);
        investorsContainer.addEventListener('touchcancel', endTouch);
    }
}
