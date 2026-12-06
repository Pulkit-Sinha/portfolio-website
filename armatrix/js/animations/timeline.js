// ========================================
// Timeline GSAP Scroll Animations Module
// ========================================

import { TIMELINE_SETTINGS } from '../config/constants.js';
import { isMobile, isPhone, isTouchDevice } from '../utils/device.js';

// Calculate dynamic scale factor based on viewport (dual-axis)
function calculateTimelineScale() {
    const vh = window.innerHeight;
    const vw = window.innerWidth;

    // === HEIGHT-BASED SCALE ===
    // Account for:
    // - Section padding: 3rem top + 2rem bottom = ~80px
    // - Title height: ~50-60px (with clamp(2.5rem, 5vw, 4rem))
    // - Title margin bottom: 1.5rem = ~24px
    // Total reserved: ~150px (reduced from 180px to allow more room for cards)
    const reservedHeightSpace = 150;
    const availableHeight = vh - reservedHeightSpace;

    // Full vertical extent of timeline content:
    // - Top cards start at: 0px (ABOVE_CARD_TOP)
    // - Bottom cards start at: 520px (BELOW_CARD_TOP)
    // - Bottom cards height: ~230px (more conservative - accounts for larger cards with more text)
    // - Extra buffer: 50px for safety
    // Total: 520 + 230 + 50 = 800px
    const baseHeight = 800;
    const heightScale = availableHeight / baseHeight;

    // === WIDTH-BASED SCALE ===
    // Ensure cards don't become too wide for viewport
    // Base card width: 320px (before damped scaling at 30%)
    // We don't want a single card to exceed 35% of viewport width
    const baseCardWidth = 320;
    const maxCardWidthRatio = 0.35; // Card shouldn't exceed 35% of viewport width
    const maxAllowedCardWidth = vw * maxCardWidthRatio;

    // Since cards scale at 30% dampening: actualCardWidth = baseCardWidth * (1 + (scale - 1) * 0.3)
    // Solving for scale when actualCardWidth = maxAllowedCardWidth:
    // maxAllowedCardWidth = baseCardWidth * (1 + (scale - 1) * 0.3)
    // maxAllowedCardWidth / baseCardWidth = 1 + (scale - 1) * 0.3
    // (maxAllowedCardWidth / baseCardWidth - 1) / 0.3 = scale - 1
    // scale = 1 + (maxAllowedCardWidth / baseCardWidth - 1) / 0.3
    const widthScale = 1 + (maxAllowedCardWidth / baseCardWidth - 1) / 0.3;

    // === USE MINIMUM OF BOTH + CLAMPING ===
    // Use the more conservative scale to prevent overflow in either dimension
    const rawScale = Math.min(heightScale, widthScale);

    // Clamp between 0.65 (small screens) and 1.4 (large screens)
    // Lower max from 2.0 to 1.4 to prevent oversized elements
    const minScale = 0.65;
    const maxScale = 1.4;
    const clampedScale = Math.max(minScale, Math.min(maxScale, rawScale));

    return clampedScale;
}

// Get scaled timeline settings
function getScaledSettings(scale, centerY = null, baseCenterY = null) {
    // Use the midpoint between cards as the base if provided, otherwise use original CENTER_Y
    const effectiveBaseCenterY = baseCenterY !== null ? baseCenterY : TIMELINE_SETTINGS.CENTER_Y;
    const scaledCenterY = effectiveBaseCenterY * scale;
    const actualCenterY = centerY !== null ? centerY : scaledCenterY;

    // Calculate offset if CENTER_Y was overridden
    const centerYOffset = centerY !== null ? (centerY - scaledCenterY) : 0;

    // Use moderate scaling for gaps - between no scaling and full scaling
    // This keeps connectors reasonable length as cards scale more conservatively
    const gapScale = 1.0 + (scale - 1.0) * 0.6;
    const aboveCardGap = (TIMELINE_SETTINGS.ABOVE_CARD_Y - TIMELINE_SETTINGS.ABOVE_CARD_TOP) * gapScale; // 140px with moderate scaling

    // For below cards, ensure minimum gap to prevent overlap on smaller screens
    const basebelowGap = (TIMELINE_SETTINGS.BELOW_CARD_Y - TIMELINE_SETTINGS.BELOW_CARD_TOP); // 30px
    const scaledBelowGap = basebelowGap * gapScale;
    const minBelowGap = 40; // Minimum 40px gap to prevent overlap
    const belowCardGap = Math.max(minBelowGap, scaledBelowGap);

    // Calculate card positions: scale the original position, then apply offset
    let aboveCardTop = (TIMELINE_SETTINGS.ABOVE_CARD_TOP * scale) + centerYOffset;
    const belowCardTop = (TIMELINE_SETTINGS.BELOW_CARD_TOP * scale) + centerYOffset;

    // Enforce minimum spacing for above cards
    const minTopSpacing = 40;
    aboveCardTop = Math.max(minTopSpacing, aboveCardTop);

    // Connector endpoints: card position + scaled gap
    const aboveCardY = aboveCardTop + aboveCardGap;
    const belowCardY = belowCardTop + belowCardGap;

    return {
        ...TIMELINE_SETTINGS,
        AMPLITUDE: TIMELINE_SETTINGS.AMPLITUDE * scale,
        CENTER_Y: actualCenterY,
        ABOVE_CARD_Y: aboveCardY,
        BELOW_CARD_Y: belowCardY,
        ABOVE_CARD_TOP: aboveCardTop,
        BELOW_CARD_TOP: belowCardTop
    };
}

export function initTimeline(options = {}) {
    const { fadeToWhite = true, scrollBreak = true } = options;
    // Check if mobile on init
    function setupTimeline() {
        if (isMobile() || isTouchDevice()) {
            // On mobile, set up scroll-triggered animations for line growth and cards
            const timelineWrapper = document.querySelector('.timeline-wrapper');
            const timelineEvents = document.querySelectorAll('.timeline-event');
            const timelineSection = document.querySelector('.timeline-section');

            if (!timelineWrapper || !timelineEvents.length) return true;

            // Clear any inline styles from desktop
            timelineEvents.forEach(event => {
                event.style.width = '';
                event.style.left = '';
                event.style.top = '';
            });

            // Calculate total height needed for the line (from first to last dot)
            const firstDotOffset = 1.5; // rem - top position of first dot (line starting offset)
            const lastEventIndex = timelineEvents.length - 1;
            // Gap size depends on screen width (2.5rem on tablet, 2rem on phone)
            const remToPixels = parseFloat(getComputedStyle(document.documentElement).fontSize);
            const gapRem = isPhone() ? 2.0 : 2.5;
            const gapSize = gapRem * remToPixels;
            const totalLineHeight = (lastEventIndex * gapSize) + (firstDotOffset * remToPixels);
            const lineStartOffset = firstDotOffset * remToPixels; // Line starts at 1.5rem from wrapper top

            // Create endpoint circle element
            let endpointCircle = document.querySelector('.timeline-mobile-endpoint');
            if (!endpointCircle) {
                endpointCircle = document.createElement('div');
                endpointCircle.className = 'timeline-mobile-endpoint';
                timelineWrapper.appendChild(endpointCircle);
            }

            // Line grows continuously to keep endpoint fixed at 75vh
            ScrollTrigger.create({
                trigger: timelineSection,
                start: 'top bottom',
                end: 'bottom top',
                onUpdate: () => {
                    const viewportHeight = window.innerHeight;
                    const fixedPoint = viewportHeight * 0.75; // 75vh from top
                    const wrapperRect = timelineWrapper.getBoundingClientRect();

                    // Calculate line height to reach the fixed point (75vh)
                    // Line starts at lineStartOffset from wrapper top, so subtract it
                    let lineHeight = fixedPoint - wrapperRect.top - lineStartOffset;

                    // Don't let line go negative
                    lineHeight = Math.max(0, lineHeight);

                    // Check if last card has passed the threshold
                    const lastEventIndex = timelineEvents.length - 1;
                    const lastEvent = timelineEvents[lastEventIndex];
                    const lastEventRect = lastEvent.getBoundingClientRect();
                    const lastDotTop = lastEventRect.top + (1.5 * remToPixels);

                    // Once last card's dot passes 75vh, extend line to endpoint position
                    if (lastDotTop <= fixedPoint) {
                        // Extend line to bottom of last card + extra padding
                        const extensionAmount = 60;
                        // Calculate position from wrapper top, then subtract line start offset
                        const circlePositionFromWrapperTop = (lastEventRect.bottom - wrapperRect.top) + extensionAmount;
                        const extendedLineHeight = circlePositionFromWrapperTop - lineStartOffset;

                        // Line stops at the endpoint (circle center will be here)
                        lineHeight = extendedLineHeight;

                        // Position endpoint circle (from wrapper top)
                        endpointCircle.style.top = `${circlePositionFromWrapperTop}px`;
                        endpointCircle.classList.add('visible');

                        // Trigger white background when endpoint appears
                        document.body.classList.add('white-bg');
                    } else {
                        endpointCircle.classList.remove('visible');
                        document.body.classList.remove('white-bg');
                    }

                    // Update line height
                    timelineWrapper.style.setProperty('--line-height', `${lineHeight}px`);
                }
            });

            // Apply the CSS custom property to the ::before element
            // We'll do this via inline style that overrides the pseudo-element
            const existingStyle = document.getElementById('timeline-mobile-line-style');
            if (!existingStyle) {
                const style = document.createElement('style');
                style.id = 'timeline-mobile-line-style';
                style.textContent = `
                    @media (max-width: 768px), (hover: none) and (pointer: coarse) {
                        .timeline-wrapper::before {
                            height: var(--line-height, 0px) !important;
                        }
                    }
                `;
                document.head.appendChild(style);
            }

            // Create scroll-triggered animations for each event (circle + card)
            timelineEvents.forEach((event, index) => {
                // Calculate when this card should animate based on line growth
                // Each card animates when the line has grown to its position
                const cardProgress = index / lastEventIndex;
                const adjustedStart = `top ${85 - (cardProgress * 10)}%`;

                gsap.to(event, {
                    scrollTrigger: {
                        trigger: event,
                        start: adjustedStart,
                        toggleClass: 'animate-in',
                        once: true,
                        // markers: { startColor: "green", endColor: "red" } // Uncomment for debugging
                    }
                });
            });

            return true; // Return true to indicate mobile mode
        }
        return false; // Return false for desktop
    }

    // Initial setup
    if (setupTimeline()) {
        // Mobile/touch mode - listen for resize to handle orientation change
        let resizeTimeout;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(() => {
                // Kill existing ScrollTriggers before recreating
                ScrollTrigger.getAll().forEach(trigger => {
                    if (trigger.vars.trigger &&
                        (trigger.vars.trigger.classList?.contains('timeline-event') ||
                         trigger.vars.trigger.classList?.contains('timeline-section'))) {
                        trigger.kill();
                    }
                });
                setupTimeline();
            }, 150);
        });
        return; // Exit early, no horizontal scroll animations needed
    }

    // Desktop: Continue with horizontal scrolling timeline
    // Generate sine wave rectangles
    const waveDotsContainer = document.querySelector('.timeline-wave-dots');
    const connectingLine = document.querySelector('.timeline-connecting-line');
    const logoBox = document.querySelector('.timeline-logo-box');
    const timelineEvents = gsap.utils.toArray('.timeline-event');
    const timelineConnectors = gsap.utils.toArray('.timeline-connector');

    if (!waveDotsContainer || !logoBox) return;

    // Calculate scale once
    const scale = calculateTimelineScale();

    // Calculate logo box position and update margin-top to scale with viewport
    const logoBoxWidth = logoBox.offsetWidth;
    const logoBoxHeight = logoBox.offsetHeight;
    const logoBoxMarginLeft = 105;
    const logoBoxTotalWidth = logoBoxWidth + logoBoxMarginLeft;

    // Get wrapper reference
    const timelineWrapper = document.querySelector('.timeline-wrapper');

    // Update wrapper height first
    const scaledHeight = 800 * scale;
    timelineWrapper.style.minHeight = `${scaledHeight}px`;
    timelineWrapper.style.height = `${scaledHeight}px`;

    // Center logo box vertically in wrapper
    // Remove the fixed margin-top and let it center naturally
    logoBox.style.marginTop = '0';

    // Calculate CENTER_Y as the midpoint between ABOVE_CARD_Y and BELOW_CARD_Y
    // This centers the wave vertically between the two card zones
    // Use base values: (140 + 550) / 2 = 345
    const baseCenterY = (TIMELINE_SETTINGS.ABOVE_CARD_Y + TIMELINE_SETTINGS.BELOW_CARD_Y) / 2;

    // Now get the actual logo box position after layout
    const wrapperRect = timelineWrapper.getBoundingClientRect();
    const logoBoxRect = logoBox.getBoundingClientRect();
    const logoBoxRelativeTop = logoBoxRect.top - wrapperRect.top;
    const logoBoxCenterY = logoBoxRelativeTop + (logoBoxHeight / 2);

    // Adjust target to align with wrapper center where logo box is
    // The logo box is centered, so we use logoBoxCenterY as our target
    const scaledSettings = getScaledSettings(scale, logoBoxCenterY, baseCenterY);


    // Position SVG to start right after logo box
    const svg = document.querySelector('.timeline-wave-svg');
    const eventsContainer = document.querySelector('.timeline-events-container');
    if (svg) {
        svg.style.left = `${logoBoxTotalWidth}px`;
    }
    if (eventsContainer) {
        eventsContainer.style.left = `${logoBoxTotalWidth}px`;
    }

    // Scale card dimensions
    scaleTimelineCards(timelineEvents, scale);

    const waveDots = generateWaveRectangles(
        waveDotsContainer,
        connectingLine,
        timelineEvents,
        timelineConnectors,
        scaledSettings
    );

    setupTimelineScrollAnimation(waveDots, connectingLine, timelineEvents, timelineConnectors, scaledSettings, scale, { fadeToWhite, scrollBreak });
}

function scaleTimelineCards(timelineEvents, scale) {
    const baseCardWidth = 320; // Base width in pixels (~20rem)
    const basePadding = 19.2; // Base padding in pixels (1.2rem)
    const baseH3FontSize = 18; // Base font size for h3 in pixels
    const basePFontSize = 13.6; // Base font size for p in pixels (0.85rem)
    const baseIconSize = 32; // Base icon size in pixels (2rem)

    // Apply damping to card scale to prevent overlap
    // Cards scale more conservatively than the wave
    // Scale factor interpolation: 1.0 + (scale - 1.0) * 0.3
    // At scale 1.0: cardScale = 1.0
    // At scale 1.655: cardScale = 1.197
    // At scale 2.0: cardScale = 1.3
    const cardScale = 1.0 + (scale - 1.0) * 0.3;
    const minCardScale = 0.85; // Don't scale below 85%
    const maxCardScale = 1.25; // Cap at 125%
    const clampedCardScale = Math.max(minCardScale, Math.min(maxCardScale, cardScale));

    timelineEvents.forEach(event => {
        const content = event.querySelector('.timeline-event-content');
        const h3 = event.querySelector('h3');
        const p = event.querySelector('p');
        const icon = event.querySelector('.timeline-event-icon');

        // Scale card width
        event.style.width = `${baseCardWidth * clampedCardScale}px`;

        if (content) {
            // Scale padding
            content.style.padding = `${basePadding * clampedCardScale}px`;
        }

        if (h3) {
            // Scale heading font size
            h3.style.fontSize = `${baseH3FontSize * clampedCardScale}px`;
        }

        if (p) {
            // Scale paragraph font size
            p.style.fontSize = `${basePFontSize * clampedCardScale}px`;
        }

        if (icon) {
            // Scale icon size
            icon.style.width = `${baseIconSize * clampedCardScale}px`;
            icon.style.height = `${baseIconSize * clampedCardScale}px`;
        }
    });
}

function generateWaveRectangles(waveDotsContainer, connectingLine, timelineEvents, timelineConnectors, scaledSettings) {
    const { AMPLITUDE, FREQUENCY, CENTER_Y, WAVE_LENGTH, WAVE_START_X, RECT_LENGTH, RECT_THICKNESS,
            SPACING, CARD_RECT_INDICES, ABOVE_CARD_Y, BELOW_CARD_Y, ABOVE_CARD_TOP, BELOW_CARD_TOP } = scaledSettings;

    const waveDots = [];
    const numDots = Math.floor(WAVE_LENGTH / SPACING);

    // Calculate path for connecting line
    const lastDotX = WAVE_START_X + RECT_LENGTH/2 + ((numDots - 1) * SPACING);
    const pathLength = lastDotX - WAVE_START_X;
    const pathData = generateSineWavePath(WAVE_START_X, pathLength, AMPLITUDE, FREQUENCY, CENTER_Y);

    connectingLine.setAttribute('d', pathData);

    // Set up line for progressive drawing
    const lineLength = connectingLine.getTotalLength();
    connectingLine.style.strokeDasharray = lineLength;
    connectingLine.style.strokeDashoffset = lineLength;

    // Generate rectangles along the wave
    for (let i = 0; i < numDots; i++) {
        const x = WAVE_START_X + RECT_LENGTH/2 + (i * SPACING);
        const y = CENTER_Y - AMPLITUDE * Math.sin((x - WAVE_START_X) * FREQUENCY);
        const angle = calculateTangentAngle(x, WAVE_START_X, AMPLITUDE, FREQUENCY);

        const shape = createWaveShape(i, numDots, x, y, angle, RECT_LENGTH, RECT_THICKNESS, CARD_RECT_INDICES);
        waveDotsContainer.appendChild(shape);
        waveDots.push(shape);

        // Update connector lines and event cards
        updateEventPositions(i, x, y, CARD_RECT_INDICES, timelineConnectors, timelineEvents,
                           ABOVE_CARD_Y, BELOW_CARD_Y, ABOVE_CARD_TOP, BELOW_CARD_TOP);
    }

    return waveDots;
}

function generateSineWavePath(startX, pathLength, amplitude, frequency, centerY) {
    let pathData = '';
    const pathSegments = TIMELINE_SETTINGS.PATH_SEGMENTS;

    for (let i = 0; i <= pathSegments; i++) {
        const x = startX + (i / pathSegments) * pathLength;
        const y = centerY - amplitude * Math.sin((x - startX) * frequency);
        pathData += (i === 0 ? 'M' : 'L') + ` ${x} ${y} `;
    }

    return pathData;
}

function calculateTangentAngle(x, startX, amplitude, frequency) {
    const derivative = -amplitude * frequency * Math.cos((x - startX) * frequency);
    return Math.atan(derivative) * (180 / Math.PI);
}

function createWaveShape(index, totalDots, x, y, angle, rectLength, rectThickness, cardRectIndices) {
    let shape;

    if (index === totalDots - 1) {
        // Create a circle for the last dot
        shape = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        shape.setAttribute('cx', x);
        shape.setAttribute('cy', y);
        shape.setAttribute('r', 20);
        shape.classList.add('timeline-endpoint-circle');
    } else {
        // Create regular rectangle
        shape = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        shape.setAttribute('width', rectLength);
        shape.setAttribute('height', rectThickness);
        shape.setAttribute('rx', 4);
        shape.setAttribute('transform',
            `translate(${x - rectLength/2}, ${y - rectThickness/2}) rotate(${angle}, ${rectLength/2}, ${rectThickness/2})`);

        // Add class if this rectangle has a connector
        if (cardRectIndices && cardRectIndices.includes(index)) {
            shape.classList.add('with-connector');
        }
    }

    return shape;
}

function updateEventPositions(index, x, y, cardRectIndices, timelineConnectors, timelineEvents,
                              aboveCardY, belowCardY, aboveCardTop, belowCardTop) {
    if (!cardRectIndices.includes(index)) return;

    const cardIndex = cardRectIndices.indexOf(index);

    if (timelineConnectors[cardIndex]) {
        const isAbove = timelineEvents[cardIndex]?.classList.contains('timeline-above');
        const endY = isAbove ? aboveCardY : belowCardY;

        timelineConnectors[cardIndex].setAttribute('x1', x);
        timelineConnectors[cardIndex].setAttribute('y1', y);
        timelineConnectors[cardIndex].setAttribute('x2', x);
        timelineConnectors[cardIndex].setAttribute('y2', endY);
    }

    if (timelineEvents[cardIndex]) {
        const isAbove = timelineEvents[cardIndex].classList.contains('timeline-above');
        const topPos = isAbove ? aboveCardTop : belowCardTop;
        timelineEvents[cardIndex].style.left = `${x}px`;
        timelineEvents[cardIndex].style.top = `${topPos}px`;
    }
}

function setupTimelineScrollAnimation(waveDots, connectingLine, timelineEvents, timelineConnectors, scaledSettings, scale, { fadeToWhite = true, scrollBreak = true } = {}) {
    const timelineSection = document.querySelector('.timeline-section');
    const timelineWrapper = document.querySelector('.timeline-wrapper');

    const { WAVE_LENGTH, END_MULTIPLIER } = scaledSettings;

    // Calculate scrolling parameters - wave takes 80% of viewport before horizontal scroll
    const viewportWidth = window.innerWidth;
    const centerPosition = viewportWidth * 0.8;

    // The endpoint circle is at WAVE_LENGTH position
    // We want to scroll so the endpoint reaches 80% of viewport width
    const totalHorizontalScroll = WAVE_LENGTH - centerPosition;
    const visibleWaveAtTarget = WAVE_LENGTH - totalHorizontalScroll;

    // Extend wrapper width to ensure right edge extends beyond viewport
    // Add extra viewport width as padding to ensure wrapper extends past screen edge
    const extendedWrapperWidth = WAVE_LENGTH + viewportWidth + 500; // +500 for safety margin
    timelineWrapper.style.width = `${extendedWrapperWidth}px`;

    // Also extend the SVG and events container
    const svg = document.querySelector('.timeline-wave-svg');
    const eventsContainer = document.querySelector('.timeline-events-container');
    const scaledSvgHeight = 800 * scale;
    if (svg) {
        svg.style.width = `${extendedWrapperWidth}px`;
        svg.style.height = `${scaledSvgHeight}px`;
        svg.setAttribute('viewBox', `0 0 ${extendedWrapperWidth} ${scaledSvgHeight}`);
    }
    if (eventsContainer) eventsContainer.style.width = `${extendedWrapperWidth}px`;

    const phase1Proportion = visibleWaveAtTarget / WAVE_LENGTH;
    const phase2Proportion = totalHorizontalScroll / WAVE_LENGTH;

    const scaledPhase1 = phase1Proportion;
    const scaledPhase2 = phase2Proportion;

    // Fade-to-white parameters (computed early for ScrollTrigger callbacks)
    const fadeToWhiteDuration = 0.1;
    const fadeStartTime = scaledPhase1 + scaledPhase2;
    const fadeThreshold = fadeStartTime / (fadeStartTime + fadeToWhiteDuration);

    const toggleWhiteBg = fadeToWhite ? (progress) => {
        if (progress >= fadeThreshold) {
            document.body.classList.add('white-bg');
        } else {
            document.body.classList.remove('white-bg');
        }
    } : () => {};

    gsap.set(timelineWrapper, { x: 0 });

    // Scroll break: absorbs momentum when the timeline pin releases,
    // then nudges the viewport down to hint at content below
    let scrollBreakActive = false;
    let scrollBreakTimeout = null;
    const nudgeProxy = { y: 0 };

    const blockScroll = (e) => {
        if (scrollBreakActive) e.preventDefault();
    };

    const cleanupScrollBreak = () => {
        scrollBreakActive = false;
        clearTimeout(scrollBreakTimeout);
        gsap.killTweensOf(nudgeProxy);
        window.removeEventListener('wheel', blockScroll);
        window.removeEventListener('touchmove', blockScroll);
    };

    const tl = gsap.timeline({
        scrollTrigger: {
            trigger: timelineSection,
            start: 'top top',
            end: `+=${WAVE_LENGTH * END_MULTIPLIER * TIMELINE_SETTINGS.RED_ZONE_START * 0.5}`,
            scrub: 0.3,
            pin: timelineSection,
            pinSpacing: true,
            anticipatePin: 1,
            onUpdate: (self) => toggleWhiteBg(self.progress),
            onRefresh: (self) => toggleWhiteBg(self.progress),
            onLeave: (self) => {
                if (!scrollBreak) return;
                window.scrollTo(0, self.end);
                scrollBreakActive = true;
                window.addEventListener('wheel', blockScroll, { passive: false });
                window.addEventListener('touchmove', blockScroll, { passive: false });

                scrollBreakTimeout = setTimeout(() => {
                    const nudgeDistance = window.innerHeight * 0.3;
                    const startY = window.scrollY;
                    const maxY = document.documentElement.scrollHeight - window.innerHeight;
                    const targetY = Math.min(startY + nudgeDistance, maxY);

                    nudgeProxy.y = startY;
                    gsap.to(nudgeProxy, {
                        y: targetY,
                        duration: 0.8,
                        ease: 'power2.out',
                        onUpdate: () => window.scrollTo(0, nudgeProxy.y),
                        onComplete: cleanupScrollBreak
                    });
                }, 200);
            },
            onEnterBack: cleanupScrollBreak,
            id: 'timeline-scroll'
        }
    });

    // Phase 1: Wave animation (dots appearing) - wrapper stays at x: 0
    tl.to(timelineWrapper, {
        x: 0,
        ease: 'none',
        duration: scaledPhase1
    }, 0);

    // Phase 2: Horizontal scroll
    tl.to(timelineWrapper, {
        x: -totalHorizontalScroll,
        ease: 'none',
        duration: scaledPhase2
    }, scaledPhase1);

    if (fadeToWhite) {
        tl.to(timelineWrapper, {
            x: -totalHorizontalScroll,
            ease: 'none',
            duration: fadeToWhiteDuration
        }, fadeStartTime);
    }

    // Animate wave dots and cards
    animateWaveElements(tl, waveDots, connectingLine, timelineEvents, timelineConnectors);

    if (fadeToWhite) {
        requestAnimationFrame(() => {
            const st = ScrollTrigger.getById('timeline-scroll');
            if (st && st.progress >= fadeThreshold) {
                document.body.classList.add('white-bg');
            }
        });
    }

    // Recalculate pin positions after all assets finish loading
    if (document.readyState === 'complete') {
        ScrollTrigger.refresh();
    } else {
        window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
    }
}

function animateWaveElements(tl, waveDots, connectingLine, timelineEvents, timelineConnectors) {
    const numDots = waveDots.length;
    const lineLength = connectingLine.getTotalLength();
    const cardRectIndices = TIMELINE_SETTINGS.CARD_RECT_INDICES;

    // Wave animations span the full timeline duration (0-1.0)
    const scrollPhaseEnd = 1.0;

    waveDots.forEach((dot, i) => {
        const progress = i / numDots;
        const startTime = progress * scrollPhaseEnd;

        // Animate rectangle appearing
        tl.to(dot, {
            opacity: 1,
            duration: 0.02 * scrollPhaseEnd,
            ease: 'power2.out'
        }, startTime);

        // Animate connecting line
        const lineProgress = (i + 1) / numDots;
        const targetOffset = lineLength * (1 - lineProgress);
        tl.to(connectingLine, {
            strokeDashoffset: targetOffset,
            duration: 0.01 * scrollPhaseEnd,
            ease: 'none'
        }, startTime + 0.01 * scrollPhaseEnd);

        // Animate associated card
        const cardIndex = cardRectIndices.indexOf(i);
        if (cardIndex !== -1 && timelineConnectors[cardIndex] && timelineEvents[cardIndex]) {
            animateCard(tl, timelineConnectors[cardIndex], timelineEvents[cardIndex], startTime, scrollPhaseEnd);
        }
    });
}

function animateCard(tl, connector, event, startTime, scrollPhaseEnd) {
    const isAbove = event.classList.contains('timeline-above');

    // Animate connector line
    tl.to(connector, {
        opacity: 1,
        duration: 0.03 * scrollPhaseEnd,
        ease: 'power2.out'
    }, startTime + 0.015 * scrollPhaseEnd);

    // Animate event card
    tl.fromTo(event,
        {
            opacity: 0,
            y: isAbove ? -20 : 20
        },
        {
            opacity: 1,
            y: 0,
            duration: 0.04 * scrollPhaseEnd,
            ease: 'power3.out',
            onStart: () => {
                // Remove 'appeared' class when animation starts (also when reversing)
                event.classList.remove('appeared');
            },
            onReverseComplete: () => {
                // Remove 'appeared' class when scrolling back
                event.classList.remove('appeared');
            },
            onComplete: () => {
                // Remove 'appeared' class first to ensure clean state
                event.classList.remove('appeared');
                // Add 'appeared' class after a brief delay to transition from gradient to dark
                setTimeout(() => {
                    event.classList.add('appeared');
                }, 500);
            }
        },
        startTime + 0.025 * scrollPhaseEnd
    );
}
