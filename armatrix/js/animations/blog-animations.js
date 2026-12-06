/* ================================================================
   Blog Index Page — Animations
   Requires: GSAP + ScrollTrigger (loaded via CDN <script defer>)
   ================================================================ */

gsap.registerPlugin(ScrollTrigger);

function setupBlogAnimations() {
  // ── Hero Entrance ──
  gsap.to('.hero-title', { opacity: 1, filter: 'blur(0px)', duration: 1.5, delay: 0.2, ease: 'power2.out' });
  gsap.to('.hero-paragraph', { opacity: 1, y: 0, duration: 1.8, delay: 0.4, ease: 'power2.out' });

  var track = document.querySelector('.blogList-track');
  var axisLineFill = document.querySelector('.blogList-line-fill');
  var blogListRows = gsap.utils.toArray('.blogList-row');
  if (!track || blogListRows.length === 0) return;

  var isMobile = window.matchMedia('(max-width: 768px)').matches;

  if (isMobile) {
    // ── Mobile: line tip tracks 75vh — CSS var avoids any GSAP conflict ──
    var line = document.querySelector('.blogList-line');
    if (line) {
      line.style.setProperty('--fill-height', '0px');

      // Inject a style rule so the fill uses our var (overrides height:100% and any scaleY)
      if (!document.getElementById('blog-mobile-fill-style')) {
        var s = document.createElement('style');
        s.id = 'blog-mobile-fill-style';
        s.textContent = '.blogList-line-fill { height: var(--fill-height, 0px) !important; transform: none !important; }';
        document.head.appendChild(s);
      }

      ScrollTrigger.create({
        trigger: track,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: function() {
          var lineRect = line.getBoundingClientRect();
          var lineHeight = line.offsetHeight;
          var fillHeight = window.innerHeight * 0.75 - lineRect.top;
          fillHeight = Math.max(0, Math.min(fillHeight, lineHeight));
          line.style.setProperty('--fill-height', fillHeight + 'px');
        }
      });
    }
    setupMobileAnimations(blogListRows);
  } else {
    // ── Desktop: scrub fill on centered vertical line ──
    if (axisLineFill) {
      gsap.fromTo(axisLineFill,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: track,
            start: 'top 90%',
            end: 'bottom bottom',
            scrub: 1.5,
          }
        }
      );
    }
    setupDesktopAnimations(blogListRows);
  }

  // Show red endpoint dot when timeline fill reaches the bottom
  var endpoint = document.querySelector('.blogList-endpoint');
  if (endpoint) {
    ScrollTrigger.create({
      trigger: track,
      start: 'bottom 80%',
      onEnter: function() { endpoint.classList.add('visible'); },
      onLeaveBack: function() { endpoint.classList.remove('visible'); }
    });
  }
}

/* ═══════════════════════════════════════════════════════
   MOBILE — Left-Edge Timeline with Staggered Reveals
   ═══════════════════════════════════════════════════════ */
function setupMobileAnimations(blogListRows) {

  blogListRows.forEach(function(row) {
    var imageCard = row.querySelector('.blogList-item');
    var textContext = row.querySelector('.blogList-context');

    // Create timeline node dot
    var node = document.createElement('span');
    node.className = 'blogList-node';
    row.appendChild(node);

    // GSAP controls all transforms — start invisible
    gsap.set(node, { scale: 0, opacity: 0 });
    if (imageCard) gsap.set(imageCard, { x: 50, opacity: 0 });
    if (textContext) gsap.set(textContext, { y: -15, opacity: 0 });

    // Scroll-triggered staggered entrance
    ScrollTrigger.create({
      trigger: row,
      start: 'top 85%',
      onEnter: function() {
        // 1. Node pops in with spring
        gsap.to(node, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(1.7)', overwrite: true });
        setTimeout(function() { node.classList.add('is-active'); }, 250);

        // 2. Context text fades in
        if (textContext) {
          gsap.to(textContext, { y: 0, opacity: 1, duration: 0.8, delay: 0.15, ease: 'power2.out', overwrite: true });
        }

        // 3. Card slides from right
        if (imageCard) {
          gsap.to(imageCard, { x: 0, opacity: 1, duration: 1.0, delay: 0.25, ease: 'power3.out', overwrite: true });
        }
      },
      onLeaveBack: function() {
        // Reverse everything
        node.classList.remove('is-active');
        gsap.to(node, { scale: 0, opacity: 0, duration: 0.3, ease: 'power2.in', overwrite: true });
        if (textContext) gsap.to(textContext, { y: -15, opacity: 0, duration: 0.5, ease: 'power2.in', overwrite: true });
        if (imageCard) gsap.to(imageCard, { x: 50, opacity: 0, duration: 0.6, ease: 'power2.in', overwrite: true });
      },
    });

    // Image parallax on scroll (scale gives headroom so edges don't reveal)
    if (imageCard) {
      var img = imageCard.querySelector('.sharp-image');
      if (img) {
        gsap.set(img, { scale: 1.15 });
        gsap.fromTo(img,
          { y: 15 },
          {
            y: -15,
            ease: 'none',
            scrollTrigger: {
              trigger: imageCard,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            }
          }
        );
      }
    }
  });

  // Position nodes at each card's vertical center
  positionTimelineNodes();
  window.addEventListener('load', positionTimelineNodes);
  window.addEventListener('resize', positionTimelineNodes);
}

function positionTimelineNodes() {
  var line = document.querySelector('.blogList-line');
  var lastNodeCenterFromTrack = 0;

  document.querySelectorAll('.blogList-row').forEach(function(row) {
    var node = row.querySelector('.blogList-node');
    var card = row.querySelector('.blogList-item');
    if (node && card) {
      // Position node relative to its own row
      var centerInRow = card.offsetTop + card.offsetHeight / 2;
      node.style.top = centerInRow + 'px';
      // Track the node's position in the line's coordinate space (track top = 0)
      lastNodeCenterFromTrack = row.offsetTop + centerInRow;
    }
  });

  if (line && lastNodeCenterFromTrack > 0) {
    line.style.height = (lastNodeCenterFromTrack + 5) + 'px';
    line.style.bottom = 'auto';
  }
}

/* ═══════════════════════════════════════════════════════
   DESKTOP — Zig-Zag Slide + Custom Cursor
   ═══════════════════════════════════════════════════════ */
function setupDesktopAnimations(blogListRows) {

  blogListRows.forEach(function(row) {
    var isLeft = row.classList.contains('left-card');
    var imageCard = row.querySelector('.blogList-item');
    var textContext = row.querySelector('.blogList-context');

    var imgXOffset = isLeft ? -50 : 50;
    var txtXOffset = isLeft ? 50 : -50;

    if (imageCard) gsap.set(imageCard, { x: imgXOffset, y: 40, opacity: 0 });
    if (textContext) gsap.set(textContext, { x: txtXOffset, y: 40, opacity: 0 });

    ScrollTrigger.create({
      trigger: row,
      start: 'top 85%',
      onEnter: function() {
        if (imageCard) gsap.to(imageCard, { x: 0, y: 0, opacity: 1, duration: 1.5, ease: 'power2.out', overwrite: true });
        if (textContext) gsap.to(textContext, { x: 0, y: 0, opacity: 1, duration: 1.5, delay: 0.1, ease: 'power2.out', overwrite: true });
      },
      onLeaveBack: function() {
        if (imageCard) gsap.to(imageCard, { x: imgXOffset, y: 40, opacity: 0, duration: 1.0, ease: 'power2.in', overwrite: true });
        if (textContext) gsap.to(textContext, { x: txtXOffset, y: 40, opacity: 0, duration: 1.0, ease: 'power2.in', overwrite: true });
      },
    });
  });

  /* ── Custom cursor (desktop only) ── */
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

  var hoverElements = document.querySelectorAll('a, button, img, .blogList-item');
  hoverElements.forEach(function(el) {
    el.addEventListener('mouseenter', function() {
      cursor.classList.add('show-icon');
      gsap.to(cursor, { scale: 3, duration: 0.3, ease: "power2.out" });
    });
    el.addEventListener('mouseleave', function() {
      cursor.classList.remove('show-icon');
      gsap.to(cursor, { scale: 1, duration: 0.3, ease: "power2.in" });
    });
  });
}

document.addEventListener('DOMContentLoaded', setupBlogAnimations);
