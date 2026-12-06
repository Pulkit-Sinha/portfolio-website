/* ================================================================
   Careers Page — Animations & Custom Cursor
   Requires: GSAP (+ ScrollTrigger for mobile timeline)
   ================================================================ */

function setupCareersAnimations() {
  var isMobile = window.matchMedia('(max-width: 768px)').matches;

  if (isMobile) {
    gsap.registerPlugin(ScrollTrigger);
    setupMobileCareersAnimations();
  } else {
    setupDesktopCareersAnimations();
  }
}

/* ═══════════════════════════════════════════════════════
   MOBILE — Left-Edge Timeline with Staggered Card Reveals
   ═══════════════════════════════════════════════════════ */
var careerScrollTriggers = [];

function setupMobileCareersAnimations() {
  var container = document.getElementById('job-listings-container');
  if (!container) return;

  // Job cards load asynchronously — watch for them
  var observer = new MutationObserver(function(mutations) {
    var hasAdded = mutations.some(function(m) { return m.addedNodes.length > 0; });
    if (!hasAdded) return;
    var cards = container.querySelectorAll('.career-listing');
    if (cards.length > 0) {
      initMobileCareerAnimations(container, cards);
    }
  });

  observer.observe(container, { childList: true });

  // Also check if cards are already present (fast cache hit)
  var existing = container.querySelectorAll('.career-listing');
  if (existing.length > 0) {
    initMobileCareerAnimations(container, existing);
  }
}

function initMobileCareerAnimations(container, cards) {
  // Kill stale ScrollTrigger instances (handles filter re-renders)
  careerScrollTriggers.forEach(function(st) { st.kill(); });
  careerScrollTriggers = [];

  // Create timeline line element (once)
  if (!container.querySelector('.careers-timeline')) {
    var timeline = document.createElement('div');
    timeline.className = 'careers-timeline';
    var fill = document.createElement('div');
    fill.className = 'careers-timeline-fill';
    timeline.appendChild(fill);
    container.appendChild(timeline);

    // Gradient fill grows downward as user scrolls
    gsap.fromTo(fill,
      { scaleY: 0 },
      {
        scaleY: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: container,
          start: 'top 80%',
          end: 'bottom 80%',
          scrub: 1.5,
        }
      }
    );
  }

  // Stop the line at the center of the last card's node
  requestAnimationFrame(function() {
    var timeline = container.querySelector('.careers-timeline');
    if (timeline && cards.length > 0) {
      var lastCard = cards[cards.length - 1];
      var lineHeight = lastCard.offsetTop + lastCard.offsetHeight / 2;
      timeline.style.height = lineHeight + 'px';
      timeline.style.bottom = 'auto';
    }
  });

  // Animate each card: slide from right + node glow
  cards.forEach(function(card) {
    gsap.set(card, { x: 40, opacity: 0 });

    var st = ScrollTrigger.create({
      trigger: card,
      start: 'top 88%',
      onEnter: function() {
        // Node glows first
        setTimeout(function() { card.classList.add('node-active'); }, 150);
        // Card slides in
        gsap.to(card, { x: 0, opacity: 1, duration: 0.8, delay: 0.1, ease: 'power3.out', overwrite: true });
      },
      onLeaveBack: function() {
        card.classList.remove('node-active');
        gsap.to(card, { x: 40, opacity: 0, duration: 0.5, ease: 'power2.in', overwrite: true });
      },
    });

    careerScrollTriggers.push(st);
  });
}

/* ═══════════════════════════════════════════════════════
   DESKTOP — Custom Cursor (unchanged from original)
   ═══════════════════════════════════════════════════════ */
function setupDesktopCareersAnimations() {
  var cursor = document.createElement('div');
  cursor.className = 'custom-cursor-dot';
  cursor.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>';
  document.body.appendChild(cursor);

  var xTo = gsap.quickTo(cursor, "x", { duration: 0.1, ease: "power3" });
  var yTo = gsap.quickTo(cursor, "y", { duration: 0.1, ease: "power3" });

  gsap.set(cursor, { opacity: 1, scale: 1 });

  window.addEventListener("mousemove", function(e) {
    xTo(e.clientX);
    yTo(e.clientY);
  });

  // Event delegation — works for dynamically added job listings
  document.body.addEventListener('mouseover', function(e) {
    var target = e.target.closest('a, button, img, .job-filter, .career-listing');
    if (target) {
      cursor.classList.add('show-icon');
      gsap.to(cursor, { scale: 3, duration: 0.3, ease: "power2.out" });
    }
  });

  document.body.addEventListener('mouseout', function(e) {
    var target = e.target.closest('a, button, img, .job-filter, .career-listing');
    if (target && !target.contains(e.relatedTarget)) {
      cursor.classList.remove('show-icon');
      gsap.to(cursor, { scale: 1, duration: 0.3, ease: "power2.in" });
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupCareersAnimations);
} else {
  setupCareersAnimations();
}
