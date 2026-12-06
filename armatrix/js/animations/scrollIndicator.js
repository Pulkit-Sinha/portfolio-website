// ========================================
// Scroll Indicator Animation Module
// ========================================

import { SCROLL_SETTINGS } from '../config/constants.js';

let scrollTimeout;
let lastScrollY = 0;
let scrollDirection = 'down';
let rafPending = false;

// Cached DOM references (initialized once)
let scrollText, scrollSquareLeft, scrollSquareRight, scrollWaveSvg;
let scrollWavePathLeft, scrollWavePathRight, scrollIndicator;
let cachedLeftSquareCenter = 0, cachedRightSquareCenter = 0;

function cachePositions() {
    if (scrollSquareLeft && scrollSquareRight) {
        const leftRect = scrollSquareLeft.getBoundingClientRect();
        const rightRect = scrollSquareRight.getBoundingClientRect();
        cachedLeftSquareCenter = leftRect.left + leftRect.width / 2;
        cachedRightSquareCenter = rightRect.left + rightRect.width / 2;
    }
}

export function initScrollIndicator() {
    // Cache all DOM references once
    scrollText = document.querySelector('.scroll-text');
    scrollSquareLeft = document.querySelector('.scroll-square-left');
    scrollSquareRight = document.querySelector('.scroll-square-right');
    scrollWaveSvg = document.querySelector('.scroll-wave-svg');
    scrollWavePathLeft = document.querySelector('.scroll-wave-path-left');
    scrollWavePathRight = document.querySelector('.scroll-wave-path-right');
    scrollIndicator = document.querySelector('.scroll-indicator');

    cachePositions();
    window.addEventListener('resize', cachePositions);
    window.addEventListener('scroll', handleScroll, { passive: true });
}

function handleScroll() {
    // RAF throttle — only process once per frame
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(processScroll);
}

function processScroll() {
    rafPending = false;

    const scrollY = window.scrollY;
    const maxScroll = window.innerHeight * SCROLL_SETTINGS.MAX_SCROLL_MULTIPLIER;
    const scrollProgress = Math.min(scrollY / maxScroll, 1);

    // Determine scroll direction
    if (scrollY > lastScrollY) {
        scrollDirection = 'down';
    } else if (scrollY < lastScrollY) {
        scrollDirection = 'up';
    }
    lastScrollY = scrollY;

    if (scrollText) {
        // Fill text from left to right (0% to 100%)
        const fillPercent = scrollProgress * 100;
        scrollText.style.setProperty('--fill-progress', `${fillPercent}%`);
    }

    if (scrollSquareLeft && scrollSquareRight) {
        // Add glow while scrolling
        scrollSquareLeft.classList.add('scrolling');
        scrollSquareRight.classList.add('scrolling');

        // Clear existing timeout
        clearTimeout(scrollTimeout);

        // Remove glow after scrolling stops (150ms delay)
        scrollTimeout = setTimeout(() => {
            scrollSquareLeft.classList.remove('scrolling');
            scrollSquareRight.classList.remove('scrolling');
        }, 150);
    }

    // Sine wave animation
    if (scrollWaveSvg && scrollWavePathLeft && scrollWavePathRight) {
        // Wave appears immediately when scrolling starts
        if (scrollProgress > 0.01) {
            scrollWaveSvg.style.opacity = 1;

            if (cachedLeftSquareCenter && cachedRightSquareCenter) {
                // Wave parameters
                const amplitude = 20;
                const frequency = 0.03;
                const points = 50; // Reduced from 150 for performance
                const centerY = 100;

                // Calculate wave length based on scroll progress
                const maxLengthLeft = cachedLeftSquareCenter;
                const maxLengthRight = window.innerWidth - cachedRightSquareCenter;
                const waveLengthLeft = maxLengthLeft * scrollProgress;
                const waveLengthRight = maxLengthRight * scrollProgress;

                // Create left wave (grows leftward from left square)
                let leftPathData = '';
                for (let i = 0; i <= points; i++) {
                    const progress = i / points;
                    const x = cachedLeftSquareCenter - (waveLengthLeft * progress);
                    const offsetX = waveLengthLeft * progress;
                    const y = centerY - Math.sin(offsetX * frequency) * amplitude;

                    if (i === 0) {
                        leftPathData += `M ${x} ${y}`;
                    } else {
                        leftPathData += ` L ${x} ${y}`;
                    }
                }
                scrollWavePathLeft.setAttribute('d', leftPathData);

                // Create right wave (grows rightward from right square)
                let rightPathData = '';
                for (let i = 0; i <= points; i++) {
                    const progress = i / points;
                    const x = cachedRightSquareCenter + (waveLengthRight * progress);
                    const offsetX = waveLengthRight * progress;
                    const y = centerY - Math.sin(offsetX * frequency) * amplitude;

                    if (i === 0) {
                        rightPathData += `M ${x} ${y}`;
                    } else {
                        rightPathData += ` L ${x} ${y}`;
                    }
                }
                scrollWavePathRight.setAttribute('d', rightPathData);

                // Adjust glow based on scroll direction and progress
                const glowIntensity = Math.min(scrollProgress * 2, 1);
                const glowSize = scrollDirection === 'down' ? 10 + (glowIntensity * 15) : 8;
                const glowFilter = `drop-shadow(0 0 ${glowSize}px rgba(255, 255, 255, ${0.6 + glowIntensity * 0.4}))`;
                scrollWavePathLeft.style.filter = glowFilter;
                scrollWavePathRight.style.filter = glowFilter;
            }
        } else {
            scrollWaveSvg.style.opacity = 0;
        }
    }
}
