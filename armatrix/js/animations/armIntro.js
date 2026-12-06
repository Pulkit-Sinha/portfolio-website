// ========================================
// Arm Intro Section - Static 3 Images with Dynamic Positioning
// ========================================

import { isMobile, isTouchDevice } from '../utils/device.js';

export function initArmIntro() {
    const section = document.querySelector('.arm-intro-section');
    const headingLines = document.querySelectorAll('.arm-intro-heading-line');

    if (!section || headingLines.length === 0) return;

    // Check if mobile or touch device (tablets)
    if (isMobile() || isTouchDevice()) {
        initMobileArmIntro(section, headingLines);
        return;
    }

    // Animate heading fill with smooth scrub via proxy tween
    initHeadingFill(section, headingLines, 'center 40%');

    // Position static images
    positionStaticImages();

    // Recalculate positions on window resize with debouncing
    let resizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            positionStaticImages();
        }, 150); // Debounce resize events
    });

    // Create gradient glow animation for cards
    initCardGlowAnimation(section);
}

function initCardGlowAnimation(section) {
    const imageCards = document.querySelectorAll('.arm-intro-image-card');
    const gradientGlows = document.querySelectorAll('.arm-intro-gradient-glow');

    if (imageCards.length === 0 || gradientGlows.length === 0) return;

    // Create timeline for sequential gradient background fill with overlapping transitions
    const glowTimeline = gsap.timeline({
        scrollTrigger: {
            trigger: section,
            start: 'center 60%', // Start earlier in the scroll
            end: 'bottom 30%', // End before section fully exits
            scrub: 1,
        }
    });

    // Overlapping gradient transitions: Card 1 -> Card 2 -> Card 3
    // Each card fades in, then fades out as next card fades in

    // Card 1: fade in quickly
    glowTimeline.to(gradientGlows[0], {
        opacity: 1,
        duration: 0.1,
        ease: 'power2.out'
    }, 0);

    // Card 1: fade out (overlaps with Card 2 fade in)
    glowTimeline.to(gradientGlows[0], {
        opacity: 0,
        duration: 0.1,
        ease: 'power2.in'
    }, 0.15);

    // Card 2: fade in (starts while Card 1 fades out)
    glowTimeline.to(gradientGlows[1], {
        opacity: 1,
        duration: 0.1,
        ease: 'power2.out'
    }, 0.2);

    // Card 2: fade out (overlaps with Card 3 fade in)
    glowTimeline.to(gradientGlows[1], {
        opacity: 0,
        duration: 0.1,
        ease: 'power2.in'
    }, 0.35);

    // Card 3: fade in (starts while Card 2 fades out)
    glowTimeline.to(gradientGlows[2], {
        opacity: 1,
        duration: 0.1,
        ease: 'power2.out'
    }, 0.4);

    // Card 3: fade out
    glowTimeline.to(gradientGlows[2], {
        opacity: 0,
        duration: 0.1,
        ease: 'power2.in'
    }, 0.6);
}

function adjustHeadingFontSize(availableHeightPx) {
    const heading = document.querySelector('.arm-intro-heading');
    const labelLine = document.querySelector('.arm-intro-label-line');
    if (!heading || !labelLine) return;

    // Clear any previously set inline sizes to read fresh CSS-computed values
    heading.style.fontSize = '';
    labelLine.style.fontSize = '';

    const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const cssHeadingFontSize = parseFloat(getComputedStyle(heading).fontSize);
    const cssLabelFontSize = parseFloat(getComputedStyle(labelLine).fontSize);

    // heading height ≈ headingFont × (labelRatio + 3) × lineHeight + labelMarginBottom
    // (1 label line + 3 heading lines, label ratio = cssLabel/cssHeading)
    const lineHeight = 1.2;
    const labelMarginBottom = 2 * rootFontSize; // 2rem in px
    const labelRatio = cssLabelFontSize / cssHeadingFontSize;
    const heightFactor = (labelRatio + 3) * lineHeight;

    const targetHeadingFontSize = (availableHeightPx - labelMarginBottom) / heightFactor;

    // Only reduce vs the CSS clamp value — never increase
    if (targetHeadingFontSize >= cssHeadingFontSize) return;

    const minHeadingFontSize = 2.5 * rootFontSize; // 2.5rem
    const clampedHeadingFontSize = Math.max(minHeadingFontSize, targetHeadingFontSize);

    const minLabelFontSize = 2 * rootFontSize; // 2rem
    const clampedLabelFontSize = Math.max(minLabelFontSize, clampedHeadingFontSize * labelRatio);

    heading.style.fontSize = `${clampedHeadingFontSize}px`;
    labelLine.style.fontSize = `${clampedLabelFontSize}px`;
}

function positionStaticImages() {
    const imageCards = document.querySelectorAll('.arm-intro-image-card');
    const images = document.querySelectorAll('.arm-intro-image');

    if (imageCards.length === 0 || images.length === 0) return;

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Calculate available space
    const sidePadding = viewportWidth * 0.05; // 5vw on each side
    const gapBetweenCards = viewportWidth * 0.02; // 2vw gap between cards
    const cardPadding = 12; // 0.75rem padding inside each card (0.75rem * 16px)
    const borderWidth = 4; // 2px border on each side

    // Available width for all 3 cards
    const availableWidth = viewportWidth - (sidePadding * 2) - (gapBetweenCards * 2);

    // Width for each card (divide equally among 3)
    const cardWidth = availableWidth / 3;

    // Calculate max image dimensions (account for padding and border)
    const maxImageWidth = cardWidth - cardPadding - borderWidth;
    const maxImageHeight = viewportHeight * 0.5; // 50vh max height

    // Set image sizes
    images.forEach(image => {
        image.style.maxWidth = `${maxImageWidth}px`;
        image.style.maxHeight = `${maxImageHeight}px`;
        image.style.width = 'auto';
        image.style.height = 'auto';
    });

    // Adjust heading font size so text and images overlap by at most 5vh
    // Card vertical overhead: 2×0.75rem clip padding + 2×2px border = 28px
    const cardVerticalOverhead = 28;
    const cardTotalHeight = maxImageHeight + cardVerticalOverhead;
    // text top = 5vh, image top = 95vh - cardTotalHeight
    // max 5vh overlap → text bottom ≤ imageTop + 5vh = 100vh - cardTotalHeight
    // available text height = (100vh - cardTotalHeight) - 5vh = 95vh - cardTotalHeight
    const availableTextHeight = viewportHeight * 0.95 - cardTotalHeight;
    adjustHeadingFontSize(availableTextHeight);

    // Calculate positions after sizing
    // Position 1 (left): Frame 1 with 5vw padding from left
    const pos1 = sidePadding;

    // Position 2 (center): Frame 2 after first card + gap
    const pos2 = sidePadding + cardWidth + gapBetweenCards;

    // Position 3 (right): Frame 3 after second card + gap
    const pos3 = sidePadding + (cardWidth * 2) + (gapBetweenCards * 2);

    const positions = [pos1, pos2, pos3];

    // Apply positions to each card
    imageCards.forEach((card, index) => {
        card.style.left = `${positions[index]}px`;
    });
}

// ========================================
// Shared heading fill animation (proxy tween so scrub actually smooths)
// ========================================
function initHeadingFill(section, headingLines, triggerEnd) {
    const proxy = { progress: 0 };
    const linesCount = headingLines.length;
    const overlapFactor = 0.5;
    const delayPhase = 0.2;

    gsap.to(proxy, {
        progress: 1,
        ease: 'none',
        onUpdate: () => {
            const adjustedProgress = Math.max(0, (proxy.progress - delayPhase) / (1 - delayPhase));
            headingLines.forEach((line, index) => {
                const lineStartProgress = index * (1 / (linesCount + overlapFactor));
                const lineEndProgress = (index + 1 + overlapFactor) * (1 / (linesCount + overlapFactor));
                const lineProgress = Math.max(0, Math.min(1,
                    (adjustedProgress - lineStartProgress) / (lineEndProgress - lineStartProgress)
                ));
                line.style.setProperty('--fill-progress', `${lineProgress * 100}%`);
            });
        },
        scrollTrigger: {
            trigger: section,
            start: 'top 90%',
            end: triggerEnd,
            scrub: 2,
            invalidateOnRefresh: true,
        }
    });
}

// ========================================
// Mobile Arm Intro - Original horizontal swipe with dots
// ========================================
function initMobileArmIntro(section, headingLines) {
    const imagesWrapper = document.querySelector('.arm-intro-images-wrapper');
    const imageContainers = document.querySelectorAll('.arm-intro-image-container');
    const images = document.querySelectorAll('.arm-intro-image');

    if (!imagesWrapper || imageContainers.length === 0) return;

    // Animate heading fill with smooth scrub via proxy tween
    initHeadingFill(section, headingLines, 'center 40%');

    // Create dots container
    const dotsContainer = document.createElement('div');
    dotsContainer.className = 'arm-intro-dots';
    dotsContainer.innerHTML = `
        <span class="arm-intro-dot active" data-index="0"></span>
        <span class="arm-intro-dot" data-index="1"></span>
        <span class="arm-intro-dot" data-index="2"></span>
    `;
    section.appendChild(dotsContainer);

    let currentIndex = 0;
    let startX = 0;
    let currentX = 0;
    let isDragging = false;

    // Set initial positions for all images
    gsap.set(images[0], { yPercent: 0 });
    gsap.set(images[1], { yPercent: 0 });
    gsap.set(images[2], { yPercent: 0 });

    // Set z-index
    gsap.set(imageContainers[0], { zIndex: 3 });
    gsap.set(imageContainers[1], { zIndex: 2 });
    gsap.set(imageContainers[2], { zIndex: 1 });

    // Set initial opacity
    gsap.set(imageContainers[1], { opacity: 0 });
    gsap.set(imageContainers[2], { opacity: 0 });

    // Position wrapper at center
    imagesWrapper.style.position = 'relative';
    imagesWrapper.style.left = '50%';
    imagesWrapper.style.transform = 'translateX(-50%)';
    gsap.set(imagesWrapper, { x: 0 });

    function updateDots() {
        const dots = document.querySelectorAll('.arm-intro-dot');
        dots.forEach((dot, index) => {
            dot.classList.toggle('active', index === currentIndex);
        });
    }

    function showFrame(index) {
        // Fade out all frames
        imageContainers.forEach(container => {
            gsap.to(container, { opacity: 0, duration: 0.3, ease: 'power2.inOut' });
        });

        // Fade in target frame
        gsap.to(imageContainers[index], {
            opacity: 1,
            duration: 0.3,
            ease: 'power2.inOut',
            onStart: () => {
                gsap.set(imageContainers[index], { zIndex: 3 });
            }
        });

        currentIndex = index;
        updateDots();
    }

    // Touch events
    imagesWrapper.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        isDragging = true;
    });

    imagesWrapper.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        currentX = e.touches[0].clientX;
        const diff = currentX - startX;

        // Add some resistance and update transform
        const dragOffset = diff * 0.3;
        imagesWrapper.style.transform = `translateX(calc(-50% + ${dragOffset}px))`;
    });

    imagesWrapper.addEventListener('touchend', (e) => {
        if (!isDragging) return;
        isDragging = false;

        const diff = currentX - startX;
        const threshold = 50;

        // Reset position
        gsap.to(imagesWrapper, {
            duration: 0.3,
            ease: 'power2.out',
            onUpdate: function() {
                imagesWrapper.style.transform = 'translateX(-50%)';
            }
        });

        // Determine swipe direction
        if (Math.abs(diff) > threshold) {
            if (diff > 0 && currentIndex > 0) {
                // Swipe right - previous
                showFrame(currentIndex - 1);
            } else if (diff < 0 && currentIndex < 2) {
                // Swipe left - next
                showFrame(currentIndex + 1);
            }
        }

        currentX = 0;
        startX = 0;
    });

    // Dot click handlers
    const dots = document.querySelectorAll('.arm-intro-dot');
    dots.forEach((dot, index) => {
        dot.addEventListener('click', () => {
            showFrame(index);
        });
    });

    // Show first frame
    showFrame(0);
}
