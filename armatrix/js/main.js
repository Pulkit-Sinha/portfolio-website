// ========================================
// Main Entry Point - Orchestrates All Modules
// ========================================

import { initLoader } from './animations/loader.js';
import { startWordCycling } from './animations/wordCycling.js';
import { initScrollIndicator } from './animations/scrollIndicator.js';
import { initNavigation } from './utils/navigation.js';
import { initTimeline } from './animations/timeline.js';
import { initInvestorsAnimations } from './animations/investors.js';
import { initBackgroundTransitions } from './animations/backgrounds.js';
import { initFluidSimulationOptimization } from './animations/fluidSimulation.js';
import { initMaskedVideo } from './animations/maskedVideo.js';
import { initArmCurlVideo } from './animations/armCurlVideo.js';
import { initUseCases } from './animations/useCases.js';
// armIntro is now integrated into arm-3d.js master timeline

// ========================================
// Initialize on DOMContentLoaded
// ========================================
window.addEventListener('DOMContentLoaded', () => {
    // Always start at the top on page load/refresh
    window.scrollTo(0, 0);

    // Clear any hash from URL without adding to browser history
    if (window.location.hash) {
        history.replaceState(null, null, window.location.pathname + window.location.search);
    }

    // Load fluid simulation immediately (canvas is full screen)
    const script = document.createElement('script');
    script.src = 'fluid/fluid-simulation.js';
    document.body.appendChild(script);

    // Start loading animation (passes startWordCycling callback)
    initLoader(startWordCycling);

    // Initialize scroll indicator
    initScrollIndicator();

    // Initialize navigation
    initNavigation();
});

// ========================================
// Initialize GSAP Animations on Load
// ========================================
window.addEventListener('load', () => {
    // Register ScrollTrigger plugin
    gsap.registerPlugin(ScrollTrigger);

    // Initialize all GSAP-based animations
    // armIntro is now handled by arm-3d.js master timeline
    // maskedVideo removed — video reveal is now part of arm-3d logo zoom
    initArmCurlVideo();
    initUseCases();
    initTimeline();
    // initInvestorsAnimations() is called below via arm3d:scrollReady
    initBackgroundTransitions();
    initFluidSimulationOptimization();

    // Refresh ScrollTrigger after all animations are established
    ScrollTrigger.refresh();
});

// ========================================
// Investors: init AFTER arm section pin is created
// arm-3d.js dispatches arm3d:scrollReady at the end of setupScrollAnimations().
// Creating the investors trigger before the arm pin exists gives GSAP wrong
// start/end positions that ScrollTrigger.refresh() cannot correct.
// ========================================
let _investorsInitialized = false;
window.addEventListener('arm3d:scrollReady', () => {
    if (_investorsInitialized) return;
    _investorsInitialized = true;
    initInvestorsAnimations();
}, { once: true });
