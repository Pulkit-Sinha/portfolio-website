// ========================================
// Navigation and Smooth Scroll Module
// ========================================

import { irisTransitionTo } from '../animations/iris-transition.js';

function sectionCoversViewport(element, threshold = 0.6) {
    const rect = element.getBoundingClientRect();
    const vh = window.innerHeight;
    const visibleTop = Math.max(rect.top, 0);
    const visibleBottom = Math.min(rect.bottom, vh);
    const visibleHeight = Math.max(visibleBottom - visibleTop, 0);
    return visibleHeight / vh >= threshold;
}

export function initNavigation() {
    // Logo click — scroll to top unless landing section already dominates viewport
    const logo = document.querySelector('.navbar-logo');
    const landingSection = document.querySelector('.landing-section');
    if (logo && landingSection) {
        logo.style.cursor = 'pointer';
        logo.addEventListener('click', (e) => {
            if (window.scrollY < window.innerHeight * 0.4) return;
            irisTransitionTo(landingSection, e);
        });
    }

    // Nav links — scroll to target unless it already dominates viewport
    const navLinks = document.querySelectorAll('.nav-scroll-link');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();

            const targetId = link.getAttribute('href').substring(1);
            const targetSection = document.getElementById(targetId);

            if (targetSection && !sectionCoversViewport(targetSection)) {
                closeMobileMenu();
                irisTransitionTo(targetSection, e);
            } else {
                closeMobileMenu();
            }
        });
    });

    // Prevent hash from appearing in URL if user navigates back/forward
    window.addEventListener('hashchange', () => {
        history.replaceState(null, null, window.location.pathname + window.location.search);
    });

    // Initialize mobile menu toggle
    initMobileMenu();

    // Smart navbar is handled by arm-3d.js via Lenis scroll events
}

// ========================================
// Mobile Menu Toggle
// ========================================
function initMobileMenu() {
    const menuButton = document.querySelector('.mobile-menu-button');
    const menuOverlay = document.querySelector('.mobile-menu-overlay');
    const menuLinks = document.querySelectorAll('.mobile-menu-link');

    if (!menuButton || !menuOverlay) return;

    // Toggle menu on button click
    menuButton.addEventListener('click', () => {
        const isActive = menuButton.classList.contains('active');

        if (isActive) {
            closeMobileMenu();
        } else {
            openMobileMenu();
        }
    });

    // Close menu when clicking on a link
    menuLinks.forEach(link => {
        link.addEventListener('click', () => {
            closeMobileMenu();
        });
    });

    // Close menu when clicking outside
    menuOverlay.addEventListener('click', (e) => {
        if (e.target === menuOverlay) {
            closeMobileMenu();
        }
    });
}

function openMobileMenu() {
    const menuButton = document.querySelector('.mobile-menu-button');
    const menuOverlay = document.querySelector('.mobile-menu-overlay');

    menuButton?.classList.add('active');
    menuOverlay?.classList.add('active');
    document.body.style.overflow = 'hidden'; // Prevent scrolling when menu is open
}

function closeMobileMenu() {
    const menuButton = document.querySelector('.mobile-menu-button');
    const menuOverlay = document.querySelector('.mobile-menu-overlay');

    menuButton?.classList.remove('active');
    menuOverlay?.classList.remove('active');
    document.body.style.overflow = ''; // Restore scrolling
}
