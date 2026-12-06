import { initTimeline } from './animations/timeline.js';
import { initInvestorsAnimations } from './animations/investors.js';

function initSmartNavbar() {
    const navbar = document.querySelector('.fixed-navbar');
    if (!navbar) return;

    let lastY = 0;
    let ticking = false;

    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            const y = window.scrollY;
            if (y < 50) {
                navbar.classList.remove('navbar-hidden');
            } else if (y > lastY + 2) {
                navbar.classList.add('navbar-hidden');
            } else if (y < lastY - 2) {
                navbar.classList.remove('navbar-hidden');
            }
            lastY = y;
            ticking = false;
        });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
}

window.addEventListener('load', () => {
    gsap.registerPlugin(ScrollTrigger);
    initSmartNavbar();
    initInvestorsAnimations();
    initTimeline({ fadeToWhite: false, scrollBreak: false });
    ScrollTrigger.refresh();
});
