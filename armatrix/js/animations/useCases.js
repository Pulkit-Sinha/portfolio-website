// ========================================
// Use Cases Section - Horizontal Scroll (desktop) / Vertical (mobile)
// ========================================

export function initUseCases() {
    const section = document.querySelector('.use-cases-section');
    if (!section) return;

    const wrapper = section.querySelector('.use-cases-wrapper');
    const items = gsap.utils.toArray('.use-case-item');
    if (!wrapper || items.length === 0) return;

    const isMobile = window.matchMedia('(max-width: 768px)').matches;

    // Lazy load + play videos when scrolled into view
    items.forEach((item) => {
        const video = item.querySelector('video');
        if (!video) return;
        let videoLoaded = false;
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    if (!videoLoaded) { video.load(); videoLoaded = true; }
                    video.play().catch(() => {});
                } else {
                    video.pause();
                }
            });
        }, { threshold: 0.1, rootMargin: '100% 0px' });
        observer.observe(video);
    });

    if (isMobile) {
        initMobileVertical(section, items);
    } else {
        initDesktopHorizontal(section, wrapper, items);
    }
}

// ── DESKTOP: all cards visible in one viewport, reveal on scroll ──
function initDesktopHorizontal(section, wrapper, items) {
    // Card + video reveal
    items.forEach((item) => {
        const card = item.querySelector('.use-case-card');
        const video = card?.querySelector('.card__video');

        if (card) {
            gsap.from(card, {
                opacity: 0,
                scale: 0.88,
                y: 40,
                scrollTrigger: {
                    trigger: section,
                    start: 'top 80%',
                    end: 'top 30%',
                    scrub: 1,
                }
            });
        }

        if (video) {
            gsap.fromTo(video, {
                scale: 1.15,
                yPercent: 5,
            }, {
                yPercent: -5,
                scrollTrigger: {
                    trigger: section,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: true,
                }
            });
        }
    });

    // Heading parallax: all start from center, rise to card top sequentially
    // INSPECTION arrives first, then PAINTING, then WELDING — all done by section top = viewport top
    const headingTl = gsap.timeline({
        scrollTrigger: {
            trigger: section,
            start: 'top 40%',
            end: 'top top',
            scrub: true,
        }
    });

    items.forEach((item, index) => {
        const number = item.querySelector('.use-case-num');
        if (!number) return;

        const startAt = index * 0.12;
        const duration = 0.55 + index * 0.2;
        headingTl.fromTo(number, {
            top: '60%',
            opacity: 0,
        }, {
            top: '15%',
            opacity: 1,
            duration: duration,
            ease: 'power1.out',
        }, startAt);
    });
}

// ── MOBILE: original vertical parallax ──
function initMobileVertical(section, items) {
    items.forEach((item) => {
        const card = item.querySelector('.use-case-card');
        const number = item.querySelector('.use-case-num');
        if (!number || !card) return;

        const titleSpeed = parseFloat(number.getAttribute('data-speed')) || 0;

        gsap.from(number, {
            y: (1 - titleSpeed),
            scrollTrigger: { trigger: item, start: 'top bottom', end: 'bottom top', scrub: 1.9 }
        });

        gsap.from(card, {
            opacity: 0, scale: 0.95,
            scrollTrigger: { trigger: item, start: 'top 80%', end: 'top 50%', scrub: 1 }
        });

        gsap.from(number, {
            opacity: 0,
            scrollTrigger: { trigger: item, start: 'top bottom', end: 'top 80%', scrub: 0.5 }
        });
    });
}
