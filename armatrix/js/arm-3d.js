// ==========================================
// 3D ARM SECTION — Scroll-driven Three.js experience
// FLOW: Hero (stable sleeping arm + "X reimagined" text) → Explainer cards → Original 6-card animation → Logo → Exit
// ==========================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import Lenis from 'lenis';

const gsap = window.gsap;
const ScrollTrigger = window.ScrollTrigger;
if (!gsap || !ScrollTrigger) console.error('[arm-3d] GSAP/ScrollTrigger missing');

// ==========================================
// LENIS SMOOTH SCROLL
// ==========================================
const _mob = window.matchMedia('(max-width: 768px)').matches;
const lenis = new Lenis({
  duration: _mob ? 0.8 : 1.0,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true,
  syncTouch: !_mob,
  touchMultiplier: 1.5,
  syncTouchLerp: 0.1,
});
window.__lenis = lenis;

// Guard against ScrollTrigger not yet available when this module evaluates
if (ScrollTrigger) lenis.on('scroll', ScrollTrigger.update);
if (gsap) {
  gsap.ticker.add((time) => { lenis.raf(time * 1000); });
  gsap.ticker.lagSmoothing(500, 33);
}

// ── Smart Navbar — one fixed navbar, hide on scroll-down, show on scroll-up ──
(function initSmartNavbar() {
  const navbar = document.querySelector('.navbar');
  if (!navbar) return;

  const threshold = window.innerHeight * 0.5;
  let lastY = 0;
  let hideTimer = null;
  let isHovered = false;
  let upFrames = 0;
  let hideLocked = false;

  navbar.addEventListener('mouseenter', () => { isHovered = true; clearTimeout(hideTimer); });
  navbar.addEventListener('mouseleave', () => { isHovered = false; startHideTimer(); });

  function startHideTimer() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (!isHovered && !navbar.classList.contains('navbar-hidden')) {
        doHide();
      }
    }, 1000);
  }

  function doHide() {
    navbar.classList.add('navbar-hidden');
    hideLocked = true;
    setTimeout(() => { hideLocked = false; }, 400);
  }

  function check() {
    const y = window.pageYOffset;
    if (y > threshold) {
      if (y < lastY - 1) {
        upFrames++;
        if (upFrames >= 6 && !hideLocked) {
          navbar.classList.remove('navbar-hidden');
          startHideTimer();
        }
      } else if (y > lastY + 1) {
        upFrames = 0;
        if (!navbar.classList.contains('navbar-hidden')) doHide();
        clearTimeout(hideTimer);
      }
    } else {
      // Near top — show navbar, clear timers
      navbar.classList.remove('navbar-hidden');
      clearTimeout(hideTimer);
      upFrames = 0;
      hideLocked = false;
    }
    lastY = y;
    requestAnimationFrame(check);
  }
  requestAnimationFrame(check);
})();

// Refresh ScrollTrigger after loading completes — body.loading uses position:fixed
// which gives ScrollTrigger wrong measurements. Refresh recalculates everything.
(function refreshAfterLoading() {
  const doRefresh = () => { if (ScrollTrigger) setTimeout(() => ScrollTrigger.refresh(), 200); };
  if (!document.documentElement.classList.contains('loading')) {
    doRefresh();
    return;
  }
  const obs = new MutationObserver(() => {
    if (!document.documentElement.classList.contains('loading')) {
      obs.disconnect();
      doRefresh();
    }
  });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  // Re-check: class may have been removed between the if-check above and obs.observe()
  if (!document.documentElement.classList.contains('loading')) {
    obs.disconnect();
    doRefresh();
  }
})();

// ==========================================
// STATE
// ==========================================
let scene, camera, renderer;
let modelGroup, robotModel, logoMesh;
let effectorGroup, effectorLabel;
let logoSpotLight, logoTarget;
let isRendering = false;
let armTipCrossSection = 1.0;
let robotModelInitialY = 0;
let currentEffectorIndex = -1;
const endEffectors = [];

// Mobile hotspot system state
let armBoxRef = null;
let mobileHotspotEls = [];
let mobileHotspotActive = false;
let mobileActiveHotspot = -1;
let mobileHotspotReturnTimer = null;
let mobileRestorePos = null;

// ==========================================
// DOM
// ==========================================
const section = document.getElementById('arm-3d-section');
const pinnedEl = document.getElementById('arm-3d-pinned');
const canvas = document.getElementById('arm-3d-canvas');
const isMobile = _mob;

if (section && pinnedEl && canvas) initScene();

// ==========================================
// INIT
// ==========================================
function initScene() {
  scene = new THREE.Scene();
  const sizes = { width: window.innerWidth, height: window.innerHeight };

  camera = new THREE.PerspectiveCamera(isMobile ? 65 : 45, sizes.width / sizes.height, 0.1, 100);
  camera.position.set(0.15, 0, 8.0);
  scene.add(camera);

  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: true, powerPreference: 'high-performance' });
  } catch(e) {
    console.warn('[arm-3d] WebGL context creation failed:', e);
    // Section height is guaranteed by CSS min-height; bail without crashing the module.
    return;
  }
  renderer.setSize(sizes.width, sizes.height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  scene.add(new THREE.AmbientLight(0xffffff, isMobile ? 7.0 : 6.0));
  const d1 = new THREE.DirectionalLight(0xffffff, 8.0); d1.position.set(5, 5, 5); scene.add(d1);
  const d2 = new THREE.DirectionalLight(0xffeedd, 4.0); d2.position.set(-5, -5, -2); scene.add(d2);

  if (!isMobile) {
    logoSpotLight = new THREE.SpotLight(0xffffff, 10);
    logoSpotLight.angle = 0.5; logoSpotLight.penumbra = 0.9; logoSpotLight.decay = 1.5; logoSpotLight.distance = 20;
    scene.add(logoSpotLight);
    logoTarget = new THREE.Object3D(); scene.add(logoTarget);
    logoSpotLight.target = logoTarget; logoSpotLight.position.set(2, 2, 8);
  }

  modelGroup = new THREE.Group(); scene.add(modelGroup);
  effectorGroup = new THREE.Group();
  effectorLabel = document.getElementById('arm-3d-effector-label');

  loadArmModel();

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt); rt = setTimeout(() => {
      sizes.width = window.innerWidth; sizes.height = window.innerHeight;
      camera.aspect = sizes.width / sizes.height; camera.updateProjectionMatrix();
      renderer.setSize(sizes.width, sizes.height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1 : 1.5));
    }, 100);
  });

  // Defer rendering until loading completes — no invisible GPU work during fluid phase
  if (!document.documentElement.classList.contains('loading')) {
    startRendering();
  } else {
    const renderObs = new MutationObserver(() => {
      if (!document.documentElement.classList.contains('loading')) {
        renderObs.disconnect();
        startRendering();
      }
    });
    renderObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
}

function startRendering() { if (!isRendering) { isRendering = true; tick(); } }
function stopRendering() { isRendering = false; }
window.__3dRender = { stop: stopRendering, start: startRendering };
function tick() {
  if (!isRendering || !renderer) return;
  // Skip rendering when canvas is invisible (opacity 0 during loading)
  const canvasOpacity = parseFloat(canvas.style.opacity);
  if (canvasOpacity === 0 || isNaN(canvasOpacity)) {
    requestAnimationFrame(tick);
    return;
  }
  if (!isMobile && logoMesh && logoTarget && logoSpotLight) {
    logoMesh.getWorldPosition(logoTarget.position);
    logoSpotLight.position.set(logoTarget.position.x + 5, logoTarget.position.y + 1, logoTarget.position.z + 2);
  }
  if (isMobile && mobileHotspotEls.length) updateHotspotPositions();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// ==========================================
// MODEL LOADING
// ==========================================
function loadArmModel() {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.183.0/examples/jsm/libs/draco/');
  loader.setDRACOLoader(draco);

  loader.load('/armatrix/assets/models/robotic_arm.glb', (gltf) => {
    robotModel = gltf.scene;
    const rem = [];
    robotModel.traverse((c) => {
      if (c.isMesh) {
        if (c.name.toLowerCase().includes('plane')) { rem.push(c); }
        else {
          c.castShadow = false; c.receiveShadow = false;
          if (c.material) {
            c.material.envMapIntensity = 3.0;
            if (c.name === 'Body1013') {
              logoMesh = c; c.material = c.material.clone();
              c.material.emissive = new THREE.Color(0xffffff); c.material.emissiveIntensity = 2.0; c.material.toneMapped = false;
            } else if (c.material.emissiveIntensity > 0 || (c.material.emissive && c.material.emissive.r + c.material.emissive.g + c.material.emissive.b > 0)) {
              c.material = c.material.clone(); c.material.emissive = new THREE.Color(0x000000); c.material.emissiveIntensity = 0;
            }
            if (isMobile && c.material.isMeshStandardMaterial) { c.material.flatShading = false; c.material.precision = 'mediump'; }
          }
        }
      }
    });
    rem.forEach(m => { m.removeFromParent(); if (m.geometry) m.geometry.dispose(); if (Array.isArray(m.material)) m.material.forEach(x => x.dispose()); else if (m.material) m.material.dispose(); });

    const box = new THREE.Box3().setFromObject(robotModel);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const sc = 7.0 / Math.max(size.x, size.y, size.z);
    robotModel.scale.set(sc, sc, sc);
    robotModel.position.set(-center.x * sc, -center.y * sc, -center.z * sc);
    robotModelInitialY = robotModel.position.y;
    modelGroup.add(robotModel);

    const armBox = new THREE.Box3().setFromObject(robotModel);
    armBoxRef = armBox;
    armTipCrossSection = Math.min(armBox.getSize(new THREE.Vector3()).y, armBox.getSize(new THREE.Vector3()).z);
    effectorGroup.position.set(armBox.max.x, 0, 0);
    modelGroup.add(effectorGroup);
    // ── SLEEPING POSITION: horizontal, flipped so box is on right, arm extends left ──
    modelGroup.rotation.set(0, Math.PI, 0);
    modelGroup.position.set(isMobile ? 0.3 : 0, isMobile ? -1.3 : -1.2, 0);
    modelGroup.scale.set(isMobile ? 0.52 : 1, isMobile ? 0.52 : 1, isMobile ? 0.52 : 1);

    // Pre-compile shaders while canvas is still hidden — avoids first-frame jitter
    const warmup = renderer.compileAsync
      ? renderer.compileAsync(scene, camera)
      : Promise.resolve(renderer.compile(scene, camera));
    warmup.then(() => renderer.render(scene, camera));

    // Load effectors immediately — needed for time-based auto-cycling on hero
    loadEndEffectors(loader);
    // Free DRACO decoder memory after models are loaded
    setTimeout(() => draco.dispose(), 5000);

    setupScrollAnimations();

    // On standalone pages (no landing spacer), canvas must be visible immediately
    if (!document.querySelector('.landing-spacer')) {
      canvas.style.opacity = '1';
    }

    // Show scroll indicator once model is loaded AND full-screen animation is done
    const si = document.querySelector('.scroll-indicator');
    if (si) {
      if (!document.documentElement.classList.contains('loading')) {
        si.classList.add('visible');
      } else {
        const siObs = new MutationObserver(() => {
          if (!document.documentElement.classList.contains('loading')) {
            siObs.disconnect();
            si.classList.add('visible');
          }
        });
        siObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      }
    }

    // Start effector cycling after loading animation completes (homepage only)
    if (document.querySelector('.landing-spacer')) {
      function beginAutoCycle() {
        setTimeout(() => startEffectorAutoCycling(), 800);
      }
      if (!document.documentElement.classList.contains('loading')) {
        beginAutoCycle();
      } else {
        const acObs = new MutationObserver(() => {
          if (!document.documentElement.classList.contains('loading')) {
            acObs.disconnect();
            beginAutoCycle();
          }
        });
        acObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      }
    }
  }, undefined, (err) => {
    console.warn('[arm-3d] Load failed:', err);
    setupScrollAnimations();
  });
}

// ==========================================
// EFFECTOR LOADING (unchanged)
// ==========================================
const effPaths = [
  { path: '/armatrix/assets/models/little_robot_ball.glb', label: 'Visual Inspection' },
  { path: '/armatrix/assets/models/end-effector-painting_2.glb', label: 'Painting' },
  { path: '/armatrix/assets/models/end-effector-welding_2.glb', label: 'Welding' },
];
const EFF_SCALE = [0.10, 0.30, 0.35], EFF_NUDGE = [-0.05, -0.05, 0];
const effColors = [
  { body: { color: 0x2a4a5a, metalness: 0.6, roughness: 0.35 }, accent: { color: 0x55d5ff, metalness: 0.8, roughness: 0.15 } },
  { body: { color: 0x8B7530, metalness: 0.7, roughness: 0.25 }, accent: { color: 0xD4A843, metalness: 0.8, roughness: 0.15 } },
  { body: { color: 0x3a1515, metalness: 0.6, roughness: 0.35 }, accent: { color: 0x5a2020, metalness: 0.7, roughness: 0.25 } },
];

function loadEndEffectors(loader) {
  effPaths.forEach(({ path, label }, i) => {
    loader.load(path, (gltf) => {
      const eff = gltf.scene; const scheme = effColors[i]; let mi = 0;
      eff.traverse((c) => {
        if (c.isMesh) {
          c.castShadow = false; c.receiveShadow = false;
          if (i === 0) { if (c.material) { if (Array.isArray(c.material)) c.material.forEach(m => { m.envMapIntensity = 2.0; }); else c.material.envMapIntensity = 2.0; } }
          else { const isA = mi % 3 === 0; const m = isA ? scheme.accent : scheme.body; c.material = new THREE.MeshStandardMaterial({ color: m.color, metalness: m.metalness, roughness: m.roughness, envMapIntensity: 2.0 }); }
          mi++;
        }
      });
      const bx = new THREE.Box3().setFromObject(eff); const ct = bx.getCenter(new THREE.Vector3()); const sz = bx.getSize(new THREE.Vector3());
      const cs = Math.max(sz.y, sz.z); const s = (armTipCrossSection * EFF_SCALE[i]) / cs; eff.scale.set(s, s, s);
      const w = new THREE.Group(); w.add(eff);
      if (i === 1) { eff.rotation.y = Math.PI; eff.position.set(bx.max.x * s - 0.03, -ct.y * s, ct.z * s); }
      else if (i === 2) { eff.rotation.y = Math.PI; eff.position.set(bx.max.x * s - 0.06, -ct.y * s - 0.025, ct.z * s); }
      else { eff.position.set(-bx.min.x * s + (EFF_NUDGE[i] || 0), -ct.y * s, -ct.z * s); }
      w.visible = false;
      endEffectors[i] = { wrapper: w, label, restX: 0 };
      effectorGroup.add(w);
      // Pre-compile effector shaders to avoid jitter on first swap
      w.visible = true;
      if (renderer.compileAsync) renderer.compileAsync(scene, camera).then(() => { w.visible = false; });
      else { renderer.compile(scene, camera); w.visible = false; }
    });
  });
}

// ==========================================
// EFFECTOR SHOW/HIDE
// ==========================================
function hideAllEffectorsInstantly() {
  endEffectors.forEach((e, i) => {
    if (e) { gsap.killTweensOf(e.wrapper.scale); e.wrapper.visible = false; e.wrapper.scale.set(1, 1, 1); }
    const c = document.getElementById(`a3d-effector-${i}`);
    if (c) { gsap.set(c, { opacity: 0, x: 0, "--a3d-bar": "0%" }); c.classList.remove('a3d-active', 'a3d-inactive'); }
  });
  if (effectorLabel) { gsap.set(effectorLabel, { opacity: 0 }); }
  currentEffectorIndex = -1;
}

function setCardState(selector, state) {
  const el = document.querySelector(selector);
  if (!el) return;
  el.classList.remove('a3d-active', 'a3d-inactive');
  if (state === 'active') el.classList.add('a3d-active');
  else if (state === 'inactive') el.classList.add('a3d-inactive');
}

function addBidiState(timeline, time, selector, fwd, rev) {
  timeline.to({}, {
    duration: 0.001,
    onComplete: () => setCardState(selector, fwd),
    onReverseComplete: () => setCardState(selector, rev)
  }, time);
}

// Instant effector swap — show new FIRST, then hide others (no black frame)
function showEffector(index) {
  if (index < 0 || !endEffectors[index] || index === currentEffectorIndex) return;
  // Show new effector first
  endEffectors[index].wrapper.visible = true;
  endEffectors[index].wrapper.scale.set(1, 1, 1);
  // Then hide all others
  endEffectors.forEach((e, i) => {
    if (e && i !== index) {
      gsap.killTweensOf(e.wrapper.scale);
      e.wrapper.visible = false;
      e.wrapper.scale.set(1, 1, 1);
    }
  });
  currentEffectorIndex = index;
}

// Swap 3D model only — cards handled by timeline (for desktop scroll effector cycling)
function swapEffectorModel(index) {
  if (index < 0 || !endEffectors[index] || index === currentEffectorIndex) return;
  endEffectors[index].wrapper.visible = true;
  endEffectors[index].wrapper.scale.set(1, 1, 1);
  endEffectors.forEach((e, i) => {
    if (e && i !== index) { e.wrapper.visible = false; }
  });
  if (effectorLabel && endEffectors[index]) {
    effectorLabel.textContent = endEffectors[index].label;
  }
  currentEffectorIndex = index;
}

// Show effector WITH info card (legacy — used by mobile hotspot effector cycle)
function showEffectorWithCard(index) {
  if (index < 0 || !endEffectors[index] || index === currentEffectorIndex) return;
  hideAllEffectorsInstantly();
  const { wrapper: next, label } = endEffectors[index];
  next.visible = true; next.scale.set(1, 1, 1);
  const card = document.getElementById(`a3d-effector-${index}`);
  if (card) { gsap.set(card, { opacity: 1, x: 0, "--a3d-bar": "85%" }); }
  if (effectorLabel) { effectorLabel.textContent = label; gsap.set(effectorLabel, { opacity: 1 }); }
  currentEffectorIndex = index;
}

// ==========================================
// EFFECTOR AUTO-CYCLING (landing phase)
// Synced to wordCycling.js via window.onWordCycleChange callback
// Word pair index → effector: 0=access(no change), 1=inspection(0), 2=welding(2), 3=painting(1)
// ==========================================
let autoCycleActive = false;
const WORD_TO_EFFECTOR = [null, 0, 2, 1]; // maps WORD_PAIRS index → effector index

function startEffectorAutoCycling() {
  if (autoCycleActive) return;
  autoCycleActive = true;

  // Fade in the 3D canvas
  gsap.to(canvas, { opacity: 1, duration: 1.5, ease: 'power2.out', overwrite: true });

  // Make fluid semi-transparent so the arm model shows through
  const fluidEl = document.getElementById('fluid-canvas');
  if (fluidEl) gsap.to(fluidEl, { opacity: 0.35, duration: 1.5, ease: 'power2.out' });

  // Show inspection effector, retry until loaded
  showEffector(0);
  const effRetry = setInterval(() => {
    if (!autoCycleActive) { clearInterval(effRetry); return; }
    if (endEffectors[0]) { showEffector(0); clearInterval(effRetry); }
  }, 100);

  // Listen to word cycling changes for sync
  window.onWordCycleChange = (wordIndex) => {
    if (!autoCycleActive) return;
    const effIdx = WORD_TO_EFFECTOR[wordIndex];
    if (effIdx !== null && endEffectors[effIdx]) showEffector(effIdx);

  };
}

function stopEffectorAutoCycling() {
  if (!autoCycleActive) return;
  autoCycleActive = false;
  window.onWordCycleChange = null;
  hideAllEffectorsInstantly();
}

// ==========================================
// HEADING FILL
// ==========================================
function animateHeadingFill(tl, startTime, duration) {
  const lines = document.querySelectorAll('.a3d-intro .arm-intro-heading-line');
  if (!lines.length) return;
  const proxy = { progress: 0 };
  tl.to(proxy, { progress: 1, duration, ease: 'none', onUpdate: () => {
    lines.forEach((line, i) => {
      const s = i * (1 / (lines.length + 0.5));
      const e = (i + 1.5) * (1 / (lines.length + 0.5));
      const p = Math.max(0, Math.min(1, (proxy.progress - s) / (e - s)));
      line.style.setProperty('--fill-progress', `${p * 100}%`);
    });
  }}, startTime);
}

// ==========================================
// IMAGE CARD POSITIONING
// ==========================================
function positionIntroImageCards() {
  const cards = document.querySelectorAll('.a3d-intro .arm-intro-image-card');
  const imgs = document.querySelectorAll('.a3d-intro .arm-intro-image');
  if (!cards.length || !imgs.length) return;
  const vw = window.innerWidth, vh = window.innerHeight;

  if (isMobile) {
    // Mobile: explicit card width + fill full remaining height — no blank gaps
    const leftPad  = Math.round(vw * 0.05);
    const cardW    = Math.round(vw * 0.90);           // explicit card width
    const topStart = Math.round(vh * 0.33);           // start just below description
    const gapH     = Math.round(vh * 0.014);          // tight gap between cards
    const cardH    = Math.max(90, Math.floor((vh * 0.97 - topStart - 2 * gapH) / 3));
    const imgMaxH  = Math.max(60, cardH - 28);
    const imgMaxW  = cardW - 28;                      // image fills card minus padding
    imgs.forEach(img => {
      img.style.maxWidth  = `${imgMaxW}px`;
      img.style.maxHeight = `${imgMaxH}px`;
      img.style.width     = 'auto';
      img.style.height    = 'auto';
    });
    cards.forEach((card, i) => {
      card.style.width  = `${cardW}px`;               // explicit width so card fills 90vw
      card.style.left   = `${leftPad}px`;
      card.style.right  = 'auto';
      card.style.bottom = 'auto';
      card.style.top    = `${topStart + i * (cardH + gapH)}px`;
    });
  } else {
    // Desktop: 3-across bottom row — use 85% to account for Windows scrollbar
    const usable = vw * 0.85, pad = vw * 0.05, gap = vw * 0.02;
    const cw = (usable - pad - gap * 2) / 3;
    imgs.forEach(img => {
      img.style.maxWidth  = `${cw - 16}px`;
      img.style.maxHeight = `${vh * 0.45}px`;
      img.style.width     = 'auto';
      img.style.height    = 'auto';
    });
    [pad, pad + cw + gap, pad + cw * 2 + gap * 2].forEach((x, i) => {
      if (cards[i]) cards[i].style.left = `${x}px`;
    });
  }
}

// ==========================================
// MASTER SCROLL TIMELINE
// Hero text + effector cycling is TIME-BASED (auto-cycling above).
// Scroll drives everything from explanation cards onward.
// ==========================================
function setupScrollAnimations() {
  // Position intro cards for both mobile and desktop
  positionIntroImageCards();
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(positionIntroImageCards, 150); })

  // ── SHARED: spacer snap + masked-video z-index (both mobile & desktop) ──
  const spacerShared = document.querySelector('.landing-spacer');
  if (spacerShared) {
    const spacerTL = gsap.timeline({
      scrollTrigger: {
        trigger: spacerShared,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.3,
      }
    });
    spacerTL.to('.landing-section', { opacity: 0, duration: 0.7, ease: 'power2.in' }, 0);
    spacerTL.to(canvas, { opacity: 0, duration: 0.5 }, 0);
  }

  // Canvas z-index drops on leave so it doesn't show over investors/use-cases

  // ── SHARED: scroll indicator fade-out when arm starts moving ──
  // Non-scrubbed, callback-based — does not interfere with the loader's CSS transition
  // tl time 0.3 ≈ 30vh past the arm section start (0.3/7.7 * 800vh ≈ 31vh, close enough for both mobile & desktop)
  // Hide scroll indicator permanently on first scroll
  const scrollIndicatorShared = document.querySelector('.scroll-indicator');
  if (scrollIndicatorShared) {
    const hideOnScroll = () => {
      if (window.scrollY > 10) {
        scrollIndicatorShared.classList.remove('visible');
        window.removeEventListener('scroll', hideOnScroll);
      }
    };
    window.addEventListener('scroll', hideOnScroll, { passive: true });
  }

  // ── MOBILE: shortened scroll (hero + intro) → hotspot interaction ──
  if (isMobile) { setupMobileScrollAndHotspots(); window.dispatchEvent(new CustomEvent('arm3d:scrollReady')); return; }

  // ── PRE-ENTRY: begin arm transition during spacer's second half ──
  // Fires when arm-3d section top reaches 50% of viewport (still in spacer zone).
  // By the time the main pin timeline starts (section top top), the arm is repositioned
  // and the intro heading is visible — no dead zone.
  const preEntryTL = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      start: 'top 50%',
      end: 'top top',
      scrub: 0.3,
      onEnter: () => { stopEffectorAutoCycling(); },
      onLeaveBack: () => { setTimeout(() => startEffectorAutoCycling(), 100); },
    }
  });
  preEntryTL.to(canvas, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0);
  if (logoSpotLight) preEntryTL.to(logoSpotLight, { intensity: 0, duration: 0.4 }, 0);
  if (logoMesh) preEntryTL.to(logoMesh.material, { emissiveIntensity: 0, duration: 0.4 }, 0);
  preEntryTL.to(modelGroup.scale, { x: 0.7, y: 0.7, z: 0.7, duration: 0.6, ease: 'power2.inOut' }, 0);
  preEntryTL.to(modelGroup.position, { x: 5.5, y: 3.5, z: 1, duration: 0.6, ease: 'power2.inOut' }, 0);
  preEntryTL.to(modelGroup.rotation, { x: 0, y: Math.PI, z: -0.55, duration: 0.6, ease: 'power2.inOut' }, 0);
  preEntryTL.to(camera.position, { z: 8, duration: 0.6, ease: 'power2.inOut' }, 0);
  preEntryTL.to('#a3d-intro', { opacity: 1, duration: 0.3, ease: 'power2.out' }, 0.5);
  animateHeadingFill(preEntryTL, 0.5, 0.5);

  /*
   * Timeline structure (7.7 units):
   * Landing hero + text cycling = TIME-BASED (not in this timeline)
   * PRE-ENTRY (separate ST above): arm repositions, intro + heading appear during spacer
   *
   * 0.0 → 1.35  EXPLAINER: image cards + glow + arm drift (intro already visible)
   * 1.35 → 1.9  TRANSITION: intro fades, bg shifts, arm to spec position
   * 1.9 → 3.0   SPEC CARDS 01-03 + model movements
   * 3.0 → 4.5   CARDS 04-05 + wire details + pan
   * 4.5 → 5.7   EFFECTOR ZOOM + CYCLING HOLD
   * 5.7 → 7.0   REVEAL + LOGO GLOW
   * 7.0 → 7.7   EXIT
   */

  // Full cleanup of all animated state
  function resetAllState() {
    hideAllEffectorsInstantly();
    shownEffectorCard = -1;
    document.querySelectorAll('.a3d-card, .a3d-effector-card, .a3d-reveal-card').forEach(el => {
      gsap.set(el, { opacity: 0, y: 0, x: 0, scale: 1, "--a3d-bar": "0%" });
      el.classList.remove('a3d-active', 'a3d-inactive');
    });
    gsap.set('#a3d-intro', { opacity: 0 });
    if (pinnedEl) {
      pinnedEl.style.background = 'rgb(0,0,0)';
      pinnedEl.style.setProperty('--bg-texture-opacity', '0');
    }
    document.querySelectorAll('.a3d-intro .arm-intro-heading-line').forEach(line => {
      line.style.setProperty('--fill-progress', '0%');
    });
    document.querySelectorAll('.a3d-intro .arm-intro-image-card').forEach(card => gsap.set(card, { opacity: 0, y: 0 }));
    document.querySelectorAll('.a3d-intro .arm-intro-gradient-glow').forEach(glow => gsap.set(glow, { opacity: 0 }));
    if (logoSpotLight) logoSpotLight.intensity = 10;
    if (logoMesh && logoMesh.material) logoMesh.material.emissiveIntensity = 2.0;
    document.querySelectorAll('.a3d-reveal-accent').forEach(el => gsap.set(el, { scaleX: 0 }));
    document.querySelectorAll('.a3d-reveal-index').forEach(el => gsap.set(el, { opacity: 0 }));
  }

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: isMobile ? '+=1010%' : '+=1330%',
      pin: pinnedEl,
      anticipatePin: 1,
      fastScrollEnd: true,
      scrub: isMobile ? 0.5 : 0.6,
      snap: isMobile ? {
        snapTo: [0, 0.055, 0.16, 0.38, 0.50, 0.60, 0.70, 0.82, 0.91, 1],
        duration: { min: 0.2, max: 0.6 },
        delay: 0.1,
        ease: 'power1.inOut',
      } : {
        snapTo: [0, 0.045, 0.159, 0.227, 0.318, 0.432, 0.538, 0.629, 0.742, 0.785, 0.890, 1],
        duration: { min: 0.2, max: 0.6 },
        delay: 0.1,
        ease: 'power1.inOut',
      },
      onUpdate: (self) => {
        // Kill auto-cycling on first scroll — fires early so timeline controls hero fade
        if (autoCycleActive && self.progress > 0.005 && self.direction === 1) {
          stopEffectorAutoCycling();
        }
        // Fast restore canvas + fade out video when scrolling back from video phase
        if (self.direction === -1) {
          const totalDur = isMobile ? 10.55 : 13.2;
          const videoFadeStart = isMobile ? 8.6 : 11.75;
          const canvasThreshold = isMobile ? 9.0 : 12.15;
          const t = self.animation ? self.animation.time() : self.progress * totalDur;
          if (t < canvasThreshold && parseFloat(canvas.style.opacity) < 1) {
            gsap.set(canvas, { opacity: 1 });
          }
          const rv = document.getElementById('a3d-reveal-video');
          if (rv) {
            if (t < videoFadeStart) {
              if (parseFloat(rv.style.opacity) > 0) {
                gsap.set(rv, { opacity: 0 });
                if (!rv.paused) rv.pause();
              }
            } else if (t < canvasThreshold) {
              rv.style.opacity = Math.min(1, (t - videoFadeStart) / 0.4);
            }
          }
        }
        onScrollUpdate(self);
      },
      onEnterBack: () => {
        startRendering();
        canvas.style.zIndex = '2';
        gsap.set(canvas, { opacity: 1 });
        const rv = document.getElementById('a3d-reveal-video');
        if (rv && rv.parentElement === document.body) {
          if (rv._fadeST) {
            rv._fadeST.scrollTrigger && rv._fadeST.scrollTrigger.kill();
            rv._fadeST.kill();
            rv._fadeST = null;
          }
          pinnedEl.appendChild(rv);
          gsap.set(rv, { position: 'absolute', width: '100%', height: '100%', zIndex: 0, opacity: 1, overwrite: true });
        }
      },
      onLeave: () => {
        stopRendering();
        canvas.style.zIndex = '0';
        const rv = document.getElementById('a3d-reveal-video');
        if (rv) {
          document.body.appendChild(rv);
          gsap.set(rv, { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: 3, opacity: 1, overwrite: true });
          const fadeTarget = document.querySelector('.use-cases-section');
          if (fadeTarget) {
            rv._fadeST = gsap.to(rv, {
              opacity: 0,
              ease: 'power2.in',
              scrollTrigger: {
                trigger: fadeTarget,
                start: 'top bottom',
                end: 'top 50%',
                scrub: 0.3,
                onLeave: () => rv.pause(),
                onEnterBack: () => rv.play().catch(() => {}),
              }
            });
          }
        }
      },
      onLeaveBack: () => {
        const rv = document.getElementById('a3d-reveal-video');
        if (rv) { gsap.set(rv, { opacity: 0 }); if (!rv.paused) rv.pause(); }

        hideAllEffectorsInstantly();
        shownEffectorCard = -1;
        document.querySelectorAll('.a3d-card, .a3d-effector-card, .a3d-reveal-card').forEach(el => {
          gsap.set(el, { opacity: 0, y: 0, x: 0, scale: 1, "--a3d-bar": "0%" });
          el.classList.remove('a3d-active', 'a3d-inactive');
        });
        if (pinnedEl) {
          pinnedEl.style.background = 'rgb(0,0,0)';
          pinnedEl.style.setProperty('--bg-texture-opacity', '0');
        }
        document.querySelectorAll('.a3d-intro .arm-intro-image-card').forEach(card => gsap.set(card, { opacity: 0, y: 0 }));
        document.querySelectorAll('.a3d-intro .arm-intro-gradient-glow').forEach(glow => gsap.set(glow, { opacity: 0 }));
        document.querySelectorAll('.a3d-reveal-accent').forEach(el => gsap.set(el, { scaleX: 0 }));
        document.querySelectorAll('.a3d-reveal-index').forEach(el => gsap.set(el, { opacity: 0 }));

        autoCycleActive = false;
        setTimeout(() => startEffectorAutoCycling(), 100);
      },
    }
  });

  // ═══════════════════════════════════════
  // EXPLAINER CARDS (0.0 → 1.35)
  // Intro + heading already visible from pre-entry. This phase adds cards, glows, arm drift.
  // ═══════════════════════════════════════
  // Arm drifts downward — stays in upper area above the stacked cards
  tl.to(modelGroup.position, { x: 5.5, y: 1.0, z: 1, duration: 0.8, ease: 'none' }, 0.0);

  const introCards = document.querySelectorAll('.a3d-intro .arm-intro-image-card');
  introCards.forEach((card, i) => {
    const t = 0.1 + i * 0.06;
    tl.set(card, { opacity: 0, y: 30 }, t - 0.01);
    tl.to(card, { opacity: 1, y: 0, duration: 0.12, ease: 'power2.out' }, t);
  });
  const glows = document.querySelectorAll('.a3d-intro .arm-intro-gradient-glow');
  if (glows.length >= 3) {
    tl.to(glows[0], { opacity: 1, duration: 0.05 }, 0.3);
    tl.to(glows[0], { opacity: 0, duration: 0.05 }, 0.38);
    tl.to(glows[1], { opacity: 1, duration: 0.05 }, 0.43);
    tl.to(glows[1], { opacity: 0, duration: 0.05 }, 0.51);
    tl.to(glows[2], { opacity: 1, duration: 0.05 }, 0.56);
    tl.to(glows[2], { opacity: 0, duration: 0.05 }, 0.64);
  }

  // Fade out intro
  tl.to('#a3d-intro', { opacity: 0, duration: 0.15, ease: 'power2.in' }, 1.35);

  // ═══════════════════════════════════════
  // TRANSITION → SPEC CARDS (1.35 → 1.9)
  // ═══════════════════════════════════════
  const bgColorProxy = { r: 0, g: 0, b: 0 };
  tl.to(bgColorProxy, {
    r: 14, g: 12, b: 10, duration: 0.55, ease: 'power2.inOut',
    onUpdate: () => { if (pinnedEl) pinnedEl.style.background = `rgb(${Math.round(bgColorProxy.r)},${Math.round(bgColorProxy.g)},${Math.round(bgColorProxy.b)})`; }
  }, 1.35);
  const bgTexProxy = { o: 0 };
  tl.to(bgTexProxy, {
    o: 1, duration: 0.55, ease: 'power2.inOut',
    onUpdate: () => { if (pinnedEl) pinnedEl.style.setProperty('--bg-texture-opacity', bgTexProxy.o); }
  }, 1.35);

  tl.to(modelGroup.scale, { x: 1, y: 1, z: 1, duration: 0.55, ease: 'power2.inOut' }, 1.35);
  tl.to(modelGroup.position, { x: 1.8, y: -0.5, z: 3, duration: 0.55, ease: 'power2.inOut' }, 1.35);
  tl.to(modelGroup.rotation, { x: -0.1, y: Math.PI, z: -0.3, duration: 0.55, ease: 'power2.inOut' }, 1.35);

  // ═══════════════════════════════════════
  // SECTION 1: DIMENSIONS (1.9 → 3.8)
  // Cards 01+02 with active/inactive states
  // ═══════════════════════════════════════

  // Card 01 fades in
  tl.set('#a3d-card-01', { opacity: 0, y: 60, scale: 0.96, "--a3d-bar": "0%" }, 1.89);
  tl.to('#a3d-card-01', { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'power2.out' }, 1.9);
  tl.to('#a3d-card-01', { "--a3d-bar": "85%", duration: 0.15 }, 2.0);
  addBidiState(tl, 2.1, '#a3d-card-01', 'active', null);

  // Card 01 → inactive, card 02 enters
  addBidiState(tl, 2.8, '#a3d-card-01', 'inactive', 'active');
  tl.set('#a3d-card-02', { opacity: 0, y: 60, scale: 0.96, "--a3d-bar": "0%" }, 2.89);
  tl.to('#a3d-card-02', { opacity: 1, y: 0, scale: 1, duration: 0.15, ease: 'power2.out' }, 2.9);
  tl.to('#a3d-card-02', { "--a3d-bar": "85%", duration: 0.15 }, 3.0);
  addBidiState(tl, 3.0, '#a3d-card-02', 'active', null);

  // Card 02 → inactive
  addBidiState(tl, 3.4, '#a3d-card-02', 'inactive', 'active');

  // Both fade out
  tl.to('#a3d-card-01', { opacity: 0, y: -30, scale: 0.97, duration: 0.15, ease: 'power2.in' }, 3.6);
  tl.to('#a3d-card-02', { opacity: 0, y: -30, scale: 0.97, duration: 0.15, ease: 'power2.in' }, 3.6);
  tl.to({}, { duration: 0.001,
    onComplete: () => { setCardState('#a3d-card-01', null); setCardState('#a3d-card-02', null); },
    onReverseComplete: () => { setCardState('#a3d-card-01', 'inactive'); setCardState('#a3d-card-02', 'inactive'); }
  }, 3.8);

  // ═══════════════════════════════════════
  // SECTION 2: AI NAVIGATION (3.8 → 5.3)
  // ═══════════════════════════════════════

  // Model slide diagonal — logo reveal
  tl.to(modelGroup.position, { x: -1.5, y: -1.3, z: 3.0, duration: 0.45, ease: 'power2.out' }, 3.6);
  tl.to(camera.position, { z: 7.0, duration: 0.45, ease: 'power2.out' }, 3.6);

  // Card 03 fades in
  tl.set('#a3d-card-03', { opacity: 0, y: 60, scale: 0.96, "--a3d-bar": "0%" }, 4.04);
  tl.to('#a3d-card-03', { opacity: 1, y: 0, scale: 1, duration: 0.15, ease: 'power2.out' }, 4.05);
  tl.to('#a3d-card-03', { "--a3d-bar": "85%", duration: 0.15 }, 4.15);
  addBidiState(tl, 4.2, '#a3d-card-03', 'active', null);

  // Logo lights
  if (logoSpotLight) tl.to(logoSpotLight, { intensity: 15, duration: 0.35, ease: 'power2.out' }, 4.2);
  if (logoMesh) tl.to(logoMesh.material, { emissiveIntensity: 3.5, duration: 0.35, ease: 'power2.out' }, 4.2);

  // Card 03 → inactive
  addBidiState(tl, 4.8, '#a3d-card-03', 'inactive', 'active');

  // Card 03 fades out
  tl.to('#a3d-card-03', { opacity: 0, y: -30, scale: 0.97, duration: 0.15, ease: 'power2.in' }, 5.1);
  addBidiState(tl, 5.3, '#a3d-card-03', null, 'inactive');

  // ═══════════════════════════════════════
  // SECTION 3: EXTERNAL ACTUATOR (5.3 → 6.9)
  // ═══════════════════════════════════════

  // Fast exit left
  tl.to(modelGroup.position, { x: -8, y: -1.3, z: 3.0, duration: 0.25, ease: 'power2.in' }, 5.1);
  tl.to(camera.position, { z: 7.2, duration: 0.25, ease: 'power1.inOut' }, 5.1);
  if (logoSpotLight) tl.to(logoSpotLight, { intensity: 10, duration: 0.2, ease: 'power1.in' }, 5.1);

  // Off-screen reposition
  tl.set(modelGroup.rotation, { x: 0, y: 0, z: 0 }, 5.35);
  tl.set(modelGroup.position, { x: -5, y: -0.5, z: 0 }, 5.35);

  // Slide in to wire close-up
  tl.to(modelGroup.position, { x: 0.0, y: -0.5, z: 0, duration: 0.25, ease: 'power2.out' }, 5.35);
  tl.to(camera.position, { z: 2.0, duration: 0.25, ease: 'power2.inOut' }, 5.35);

  // Card 04 fades in
  tl.set('#a3d-card-04', { opacity: 0, y: 60, scale: 0.96, "--a3d-bar": "0%" }, 5.54);
  tl.to('#a3d-card-04', { opacity: 1, y: 0, scale: 1, duration: 0.15, ease: 'power2.out' }, 5.55);
  tl.to('#a3d-card-04', { "--a3d-bar": "85%", duration: 0.15 }, 5.65);
  addBidiState(tl, 5.7, '#a3d-card-04', 'active', null);

  // Slow spin during card 04
  tl.to(modelGroup.rotation, { x: Math.PI * 2, duration: 1.0, ease: 'none' }, 5.55);
  tl.set(modelGroup.rotation, { x: 0 }, 6.56);

  // Card 04 → inactive
  addBidiState(tl, 6.3, '#a3d-card-04', 'inactive', 'active');

  // Card 04 fades out + pan from wires to tip
  tl.to('#a3d-card-04', { opacity: 0, y: -30, scale: 0.97, duration: 0.2, ease: 'power2.in' }, 6.6);
  tl.to(modelGroup.position, { x: -2.5, y: -0.5, z: 0, duration: 0.55, ease: 'power1.inOut' }, 6.5);
  addBidiState(tl, 6.9, '#a3d-card-04', null, 'inactive');

  // ═══════════════════════════════════════
  // SECTION 4: END EFFECTORS (6.9 → 9.0)
  // Card 05 + 3 effector cards accumulate
  // ═══════════════════════════════════════

  // Camera pulls back to show arm tip
  tl.to(camera.position, { z: 5, duration: 0.3, ease: 'power2.inOut' }, 6.9);

  // Card 05 fades in at right
  tl.set('#a3d-card-05', { opacity: 0, y: 60, scale: 0.96, "--a3d-bar": "0%", x: 0 }, 6.89);
  tl.to('#a3d-card-05', { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'power2.out' }, 6.9);
  tl.to('#a3d-card-05', { "--a3d-bar": "85%", duration: 0.15 }, 7.0);
  addBidiState(tl, 7.1, '#a3d-card-05', 'active', null);

  // Card 05 → inactive, shifts left one slot
  addBidiState(tl, 7.4, '#a3d-card-05', 'inactive', 'active');
  tl.to('#a3d-card-05', { x: -270, duration: 0.3, ease: 'power2.inOut' }, 7.4);

  // Effector 0 (Inspection Camera) fades in + 3D model swap
  tl.call(() => swapEffectorModel(0), null, 7.5);
  tl.set('#a3d-effector-0', { opacity: 0, y: 40, scale: 0.96, "--a3d-bar": "0%", x: 0 }, 7.49);
  tl.to('#a3d-effector-0', { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'power2.out' }, 7.5);
  tl.to('#a3d-effector-0', { "--a3d-bar": "85%", duration: 0.15 }, 7.6);
  addBidiState(tl, 7.6, '#a3d-effector-0', 'active', null);

  // Effector 1 (Spray Nozzle): all shift left, effector 0 becomes inactive
  addBidiState(tl, 7.9, '#a3d-effector-0', 'inactive', 'active');
  tl.call(() => swapEffectorModel(1), null, 7.9);
  tl.to('#a3d-card-05', { x: -540, duration: 0.3, ease: 'power2.inOut' }, 7.9);
  tl.to('#a3d-effector-0', { x: -270, duration: 0.3, ease: 'power2.inOut' }, 7.9);
  tl.set('#a3d-effector-1', { opacity: 0, y: 40, scale: 0.96, "--a3d-bar": "0%", x: 0 }, 7.89);
  tl.to('#a3d-effector-1', { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'power2.out' }, 7.9);
  tl.to('#a3d-effector-1', { "--a3d-bar": "85%", duration: 0.15 }, 8.0);
  addBidiState(tl, 8.0, '#a3d-effector-1', 'active', null);

  // Effector 2 (Welding Torch): all shift left, effector 1 becomes inactive
  addBidiState(tl, 8.3, '#a3d-effector-1', 'inactive', 'active');
  tl.call(() => swapEffectorModel(2), null, 8.3);
  tl.to('#a3d-card-05', { x: -810, duration: 0.3, ease: 'power2.inOut' }, 8.3);
  tl.to('#a3d-effector-0', { x: -540, duration: 0.3, ease: 'power2.inOut' }, 8.3);
  tl.to('#a3d-effector-1', { x: -270, duration: 0.3, ease: 'power2.inOut' }, 8.3);
  tl.set('#a3d-effector-2', { opacity: 0, y: 40, scale: 0.96, "--a3d-bar": "0%", x: 0 }, 8.29);
  tl.to('#a3d-effector-2', { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'power2.out' }, 8.3);
  tl.to('#a3d-effector-2', { "--a3d-bar": "85%", duration: 0.15 }, 8.4);
  addBidiState(tl, 8.4, '#a3d-effector-2', 'active', null);

  // All become inactive
  addBidiState(tl, 8.7, '#a3d-effector-0', 'inactive', 'inactive');
  addBidiState(tl, 8.7, '#a3d-effector-1', 'inactive', 'inactive');
  addBidiState(tl, 8.7, '#a3d-effector-2', 'inactive', 'active');

  // All 4 fade out together
  tl.to('#a3d-card-05', { opacity: 0, y: -20, duration: 0.15, ease: 'power2.in' }, 8.8);
  tl.to('#a3d-effector-0', { opacity: 0, y: -20, duration: 0.15, ease: 'power2.in' }, 8.8);
  tl.to('#a3d-effector-1', { opacity: 0, y: -20, duration: 0.15, ease: 'power2.in' }, 8.8);
  tl.to('#a3d-effector-2', { opacity: 0, y: -20, duration: 0.15, ease: 'power2.in' }, 8.8);
  tl.to({}, { duration: 0.001,
    onComplete: () => {
      setCardState('#a3d-card-05', null);
      setCardState('#a3d-effector-0', null);
      setCardState('#a3d-effector-1', null);
      setCardState('#a3d-effector-2', null);
      hideAllEffectorsInstantly();
    },
    onReverseComplete: () => {
      setCardState('#a3d-card-05', 'inactive');
      setCardState('#a3d-effector-0', 'inactive');
      setCardState('#a3d-effector-1', 'inactive');
      setCardState('#a3d-effector-2', 'inactive');
    }
  }, 9.0);

  // ═══════════════════════════════════════
  // SECTION 5: REVEAL + LOGO GLOW (9.0 → 10.45)
  // ═══════════════════════════════════════

  tl.to(modelGroup.rotation, { x: 0, y: Math.PI, z: 0, duration: 0.8, ease: 'power2.inOut' }, 9.0);
  tl.to(modelGroup.position, { x: 0.3, y: -0.3, z: 0, duration: 0.8, ease: 'power2.inOut' }, 9.0);
  tl.to(camera.position, { z: 9, duration: 0.8, ease: 'power2.inOut' }, 9.0);

  // Reveal cards with active/inactive flash
  const revCards = document.querySelectorAll('.a3d-reveal-card');
  const revEnt = [{ x: -60, y: 30 }, { x: 60, y: 30 }, { x: -50, y: 0 }, { x: 50, y: 0 }, { x: 0, y: 60 }];
  revCards.forEach((card, i) => {
    const e = revEnt[i] || { x: 0, y: 40 };
    const acc = card.querySelector('.a3d-reveal-accent');
    const idx = card.querySelector('.a3d-reveal-index');
    const posClass = card.classList.contains('a3d-pos-5') ? '.a3d-reveal-card.a3d-pos-5' : `.a3d-reveal-card.a3d-pos-${i + 1}`;
    const st = 9.8 + i * 0.06;
    tl.set(card, { opacity: 0, x: e.x, y: e.y, scale: 0.88 }, st - 0.01);
    if (acc) tl.set(acc, { scaleX: 0, transformOrigin: 'left center' }, st - 0.01);
    if (idx) tl.set(idx, { opacity: 0 }, st - 0.01);
    tl.to(card, { opacity: 1, x: 0, y: 0, scale: 1, duration: 0.2, ease: 'power3.out' }, st);
    if (acc) tl.to(acc, { scaleX: 1, duration: 0.1, ease: 'power2.out' }, st + 0.08);
    if (idx) tl.to(idx, { opacity: 0.7, duration: 0.08 }, st + 0.1);
    addBidiState(tl, st + 0.01, posClass, 'active', null);
    addBidiState(tl, st + 0.07, posClass, 'inactive', 'active');
  });

  // Logo glow max
  if (logoSpotLight) tl.to(logoSpotLight, { intensity: 20, duration: 0.3, ease: 'power2.out' }, 10.1);
  if (logoMesh) tl.to(logoMesh.material, { emissiveIntensity: 5, duration: 0.3, ease: 'power2.out' }, 10.1);

  // Fade reveal cards
  revCards.forEach(card => tl.to(card, { opacity: 0, scale: 0.94, y: -25, duration: 0.12, ease: 'power2.in' }, 10.45));
  tl.to({}, { duration: 0.001,
    onComplete: () => document.querySelectorAll('.a3d-reveal-card').forEach(el => el.classList.remove('a3d-active', 'a3d-inactive')),
    onReverseComplete: () => document.querySelectorAll('.a3d-reveal-card').forEach(el => { el.classList.remove('a3d-active'); el.classList.add('a3d-inactive'); })
  }, 10.6);

  // ═══════════════════════════════════════
  // LOGO ZOOM → VIDEO REVEAL (10.45 → 13.2)
  // ═══════════════════════════════════════

  tl.to(modelGroup.position, { x: 0, y: 0, z: 5, duration: 1.7, ease: 'expo.in' }, 10.45);
  tl.to(modelGroup.rotation, { x: 0, y: Math.PI, z: 0, duration: 0.8, ease: 'sine.inOut' }, 10.45);
  tl.to(modelGroup.scale, { x: 15, y: 15, z: 15, duration: 1.7, ease: 'expo.in' }, 10.45);
  tl.to(camera.position, { z: 1.5, duration: 1.7, ease: 'expo.in' }, 10.45);

  if (logoSpotLight) tl.to(logoSpotLight, { intensity: 0, duration: 1.0, ease: 'power2.in' }, 10.45);
  if (logoMesh) tl.to(logoMesh.material, { emissiveIntensity: 25, duration: 1.7, ease: 'expo.in' }, 10.45);

  const revealVideo = document.getElementById('a3d-reveal-video');
  if (revealVideo) {
    revealVideo.load();
    tl.call(() => {
      revealVideo.currentTime = 0;
      revealVideo.play().catch(() => {});
    }, null, 11.15);
    tl.set(revealVideo, { scale: 3.5, transformOrigin: 'center center' }, 11.7);
    tl.to(revealVideo, { opacity: 1, duration: 0.4, ease: 'power1.out' }, 11.75);
    tl.to(revealVideo, { scale: 1, duration: 0.8, ease: 'power2.out' }, 11.75);
  }
  tl.to(canvas, { opacity: 0, duration: 0.3, ease: 'power2.in' }, 11.85);

  // Video holds full screen (12.25 → 13.2)
  tl.to({}, { duration: 0.95 }, 12.25);

  window.dispatchEvent(new CustomEvent('arm3d:scrollReady'));
}

// ==========================================
// MOBILE HOTSPOT INTERACTION
// Shortened scroll timeline (hero + intro cards) followed by
// interactive hotspot view with 4 tappable points on the arm.
// Each hotspot shows the EXISTING spec/effector cards.
// ==========================================
const HOTSPOT_DATA = [
  {
    id: 'effector',
    tag: 'MODULARITY',
    xFrac: 0.85, yOff: 0,
    cards: [],
    cycleEffectors: true,
    // Zoomed into arm tip where effectors attach
    arm: { px: 0.15, py: 4.0, pz: 0, rx: 0, rz: -Math.PI / 2, s: 1.4, cz: 4.0 },
  },
  {
    id: 'dims',
    tag: 'DIMENSIONS',
    xFrac: 0.45, yOff: 0,
    cards: ['#a3d-card-01', '#a3d-card-02'],
    // Zoom showing arm body length
    arm: { px: 0.8, py: -0.3, pz: 2, rx: -0.05, rz: -0.15, s: 1.0, cz: 5.5 },
  },
  {
    id: 'actuation',
    tag: 'ACTUATION',
    xFrac: 0.10, yOff: 0,
    cards: ['#a3d-card-04'],
    // Vertical close-up of arm pipe — starts at bottom, pans to top
    arm: { px: 0.15, py: -1.2, pz: 0, rx: 0, rz: -Math.PI / 2, s: 1.5, cz: 4.0 },
    panDown: true,
  },
  {
    id: 'nav',
    tag: 'INTELLIGENCE',
    xFrac: -0.25, yOff: 0,
    cards: ['#a3d-card-03'],
    // Box centered on screen — logo lights up
    arm: { px: 0.15, py: -1.5, pz: 0, rx: 0, rz: -Math.PI / 2, s: 1.15, cz: 5.0 },
    logoLight: true,
  },
];

function setupMobileScrollAndHotspots() {
  if (!armBoxRef) return;

  // Resting state — arm stretches bottom-left to top-right diagonally
  mobileRestorePos = {
    px: 0.15, py: 0, pz: 0,
    sx: 0.82, sy: 0.82, sz: 0.82,
    cx: 0.15, cy: 0, cz: 8.0,
  };

  // Create hotspot dot elements (start hidden, timeline reveals them)
  createHotspotElements();

  // Hide desktop-only cards + effector overlays
  document.querySelectorAll('.a3d-card, .a3d-effector-card, .a3d-reveal-card').forEach(el => {
    gsap.set(el, { opacity: 0, y: 0, scale: 1, "--a3d-bar": "0%" });
  });
  if (effectorLabel) gsap.set(effectorLabel, { opacity: 0 });

  // ── PRE-ENTRY: begin arm transition during spacer's second half ──
  const preEntryTL = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      start: 'top 50%',
      end: 'top top',
      scrub: 0.3,
      onEnter: () => { stopEffectorAutoCycling(); },
      onLeaveBack: () => { setTimeout(() => startEffectorAutoCycling(), 100); },
    }
  });
  preEntryTL.to(canvas, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0);
  if (logoSpotLight) preEntryTL.to(logoSpotLight, { intensity: 0, duration: 0.4 }, 0);
  if (logoMesh) preEntryTL.to(logoMesh.material, { emissiveIntensity: 0, duration: 0.4 }, 0);
  preEntryTL.to(modelGroup.scale, { x: 0.7, y: 0.7, z: 0.7, duration: 0.6, ease: 'power2.inOut' }, 0);
  preEntryTL.to(modelGroup.position, { x: 3.0, y: 3.0, z: 1, duration: 0.6, ease: 'power2.inOut' }, 0);
  preEntryTL.to(modelGroup.rotation, { x: 0, y: Math.PI, z: -0.55, duration: 0.6, ease: 'power2.inOut' }, 0);
  preEntryTL.to(camera.position, { z: 8, duration: 0.6, ease: 'power2.inOut' }, 0);
  preEntryTL.to('#a3d-intro', { opacity: 1, duration: 0.3, ease: 'power2.out' }, 0.5);
  animateHeadingFill(preEntryTL, 0.5, 0.5);

  // ── Full cleanup ──
  function resetAllState() {
    returnFromHotspot(true);
    hideAllEffectorsInstantly();
    gsap.set('#a3d-intro', { opacity: 0 });
    document.querySelectorAll('.a3d-intro .arm-intro-heading-line').forEach(line => {
      line.style.setProperty('--fill-progress', '0%');
    });
    document.querySelectorAll('.a3d-intro .arm-intro-image-card').forEach(c => gsap.set(c, { opacity: 0, y: 0 }));
    document.querySelectorAll('.a3d-intro .arm-intro-gradient-glow').forEach(g => gsap.set(g, { opacity: 0 }));
    document.querySelectorAll('.a3d-card, .a3d-effector-card, .a3d-reveal-card').forEach(el => {
      gsap.set(el, { opacity: 0, y: 0, scale: 1, "--a3d-bar": "0%" });
    });
    mobileHotspotEls.forEach(el => gsap.set(el, { opacity: 0, scale: 0 }));
    if (pinnedEl) {
      pinnedEl.style.background = 'rgb(0,0,0)';
      pinnedEl.style.setProperty('--bg-texture-opacity', '0');
    }
  }

  /*
   * Mobile Timeline (6.2 units):
   * PRE-ENTRY (separate ST above): arm repositions, intro + heading appear during spacer
   *
   * 0.0 → 1.05  INTRO CARDS (cards + glows, arm drift — intro already visible)
   * 1.05 → 1.7  TRANSITION to centered diagonal hotspot position
   * 1.7 → 2.0   HOTSPOT DOTS APPEAR
   * 2.0 → 3.2   HOLD (interactive — user taps hotspots)
   * 3.0 → 6.2   ARM FLIP → LOGO ZOOM → VIDEO REVEAL
   */
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: '+=660%',
      pin: pinnedEl,
      anticipatePin: 1,
      fastScrollEnd: true,
      scrub: 0.4,
      onUpdate: (self) => {
        if (autoCycleActive && self.progress > 0.005 && self.direction === 1) {
          stopEffectorAutoCycling();

        }
        onMobileScrollUpdate(self);
      },
      onEnterBack: () => {
        startRendering();
        canvas.style.zIndex = '2';
        const rv = document.getElementById('a3d-reveal-video');
        if (rv && rv.parentElement === document.body) {
          if (rv._fadeST) {
            rv._fadeST.scrollTrigger && rv._fadeST.scrollTrigger.kill();
            rv._fadeST.kill();
            rv._fadeST = null;
          }
          pinnedEl.appendChild(rv);
          gsap.set(rv, { position: 'absolute', width: '100%', height: '100%', zIndex: 0, opacity: 1, overwrite: true });
        }
        mobileHotspotEls.forEach(el => gsap.set(el, { opacity: 1, scale: 1 }));
        mobileHotspotsVisible = true;
      },
      onLeave: () => {
        stopRendering();
        gsap.set(canvas, { opacity: 0 });
        canvas.style.zIndex = '0';
        mobileHotspotEls.forEach(el => gsap.set(el, { opacity: 0, scale: 0 }));
        if (tapHintEl) gsap.set(tapHintEl, { opacity: 0 });
        mobileHotspotsVisible = false;
        const rv = document.getElementById('a3d-reveal-video');
        if (rv) {
          document.body.appendChild(rv);
          gsap.set(rv, { position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: 3, opacity: 1, overwrite: true });
          const fadeTarget = document.querySelector('.use-cases-section');
          if (fadeTarget) {
            rv._fadeST = gsap.to(rv, {
              opacity: 0,
              ease: 'power2.in',
              scrollTrigger: {
                trigger: fadeTarget,
                start: 'top bottom',
                end: 'top 40%',
                scrub: 0.3,
                onLeave: () => rv.pause(),
                onEnterBack: () => rv.play().catch(() => {}),
              }
            });
          }
        }
      },
      onLeaveBack: () => {
        const rv = document.getElementById('a3d-reveal-video');
        if (rv) { gsap.set(rv, { opacity: 0 }); if (!rv.paused) rv.pause(); }

        hideAllEffectorsInstantly();
        document.querySelectorAll('.a3d-card, .a3d-effector-card, .a3d-reveal-card').forEach(el => {
          gsap.set(el, { opacity: 0, y: 0, scale: 1, "--a3d-bar": "0%" });
        });
        if (pinnedEl) {
          pinnedEl.style.background = 'rgb(0,0,0)';
          pinnedEl.style.setProperty('--bg-texture-opacity', '0');
        }
        document.querySelectorAll('.a3d-intro .arm-intro-image-card').forEach(c => gsap.set(c, { opacity: 0, y: 0 }));
        document.querySelectorAll('.a3d-intro .arm-intro-gradient-glow').forEach(g => gsap.set(g, { opacity: 0 }));

        mobileHotspotEls.forEach(el => gsap.set(el, { opacity: 0, scale: 0 }));
        if (tapHintEl) gsap.set(tapHintEl, { opacity: 0 });
        mobileHotspotsVisible = false;

        autoCycleActive = false;
        setTimeout(() => startEffectorAutoCycling(), 100);
      },
    }
  });

  // ═══════════════════════════════════════
  // EXPLAINER CARDS (0.0 → 1.05)
  // Intro + heading already visible from pre-entry. This phase adds cards, glows, arm drift.
  // ═══════════════════════════════════════
  tl.to(modelGroup.position, { x: 3.0, y: -1.0, z: 1, duration: 0.8, ease: 'none' }, 0.0);

  const introCards = document.querySelectorAll('.a3d-intro .arm-intro-image-card');
  introCards.forEach((card, i) => {
    const t = 0.1 + i * 0.06;
    tl.set(card, { opacity: 0, y: 30 }, t - 0.01);
    tl.to(card, { opacity: 1, y: 0, duration: 0.12, ease: 'power2.out' }, t);
  });
  const glows = document.querySelectorAll('.a3d-intro .arm-intro-gradient-glow');
  if (glows.length >= 3) {
    tl.to(glows[0], { opacity: 1, duration: 0.05 }, 0.3);
    tl.to(glows[0], { opacity: 0, duration: 0.05 }, 0.38);
    tl.to(glows[1], { opacity: 1, duration: 0.05 }, 0.43);
    tl.to(glows[1], { opacity: 0, duration: 0.05 }, 0.51);
    tl.to(glows[2], { opacity: 1, duration: 0.05 }, 0.56);
    tl.to(glows[2], { opacity: 0, duration: 0.05 }, 0.64);
  }

  // ═══════════════════════════════════════
  // TRANSITION → HOTSPOT VIEW (1.05 → 1.7)
  // ═══════════════════════════════════════
  tl.to('#a3d-intro', { opacity: 0, duration: 0.15, ease: 'power2.in' }, 1.05);

  // Arm moves to vertical center position
  tl.to(modelGroup.scale, { x: 0.82, y: 0.82, z: 0.82, duration: 0.5, ease: 'power2.inOut' }, 1.2);
  tl.to(modelGroup.position, { x: 0.15, y: 0, z: 0, duration: 0.5, ease: 'power2.inOut' }, 1.2);
  tl.to(modelGroup.rotation, { x: 0, y: Math.PI, z: -Math.PI / 2, duration: 0.5, ease: 'power2.inOut' }, 1.2);
  tl.to(camera.position, { z: 8.0, duration: 0.5, ease: 'power2.inOut' }, 1.2);

  // ═══════════════════════════════════════
  // HOTSPOT DOTS APPEAR (1.7 → 2.0)
  // ═══════════════════════════════════════
  mobileHotspotEls.forEach((el, i) => {
    tl.set(el, { opacity: 0, scale: 0 }, 1.69);
    tl.to(el, { opacity: 1, scale: 1, duration: 0.06, ease: 'power2.out' }, 1.7 + i * 0.04);
  });

  // Turn logo light on for hotspot phase
  if (logoSpotLight) tl.to(logoSpotLight, { intensity: 10, duration: 0.3 }, 1.5);
  if (logoMesh) tl.to(logoMesh.material, { emissiveIntensity: 2, duration: 0.3 }, 1.5);

  // ═══════════════════════════════════════
  // HOLD for interaction (2.0 → 3.2)
  // ═══════════════════════════════════════
  tl.to({}, { duration: 1.2 }, 2.0);

  // ═══════════════════════════════════════
  // ARM FLIP → LOGO ZOOM → VIDEO REVEAL (3.0 → 6.2)
  // ═══════════════════════════════════════

  // Hide dots + hint permanently
  if (tapHintEl) {
    tl.to(tapHintEl, { opacity: 0, duration: 0.1 }, 3.0);
    tl.call(() => { if (tapHintEl) tapHintEl.style.display = 'none'; }, null, 3.1);
  }
  mobileHotspotEls.forEach(el => {
    tl.to(el, { opacity: 0, scale: 0, duration: 0.2 }, 3.0);
  });

  // Step 1: Arm flips 180° — box moves to bottom center (3.0 → 3.7)
  tl.to(modelGroup.rotation, { x: 0, y: Math.PI, z: Math.PI / 2, duration: 0.7, ease: 'sine.inOut' }, 3.0);
  tl.to(modelGroup.position, { x: 0.15, y: -0.3, z: 0, duration: 0.7, ease: 'sine.inOut' }, 3.0);

  // Step 2: Focus on logo — slight zoom, center box, glow starts (3.7 → 4.2)
  tl.to(modelGroup.position, { x: 0, y: -0.5, z: 1, duration: 0.5, ease: 'sine.inOut' }, 3.7);
  tl.to(modelGroup.scale, { x: 1.0, y: 1.0, z: 1.0, duration: 0.5, ease: 'sine.inOut' }, 3.7);
  tl.to(camera.position, { z: 5.5, duration: 0.5, ease: 'sine.inOut' }, 3.7);
  if (logoSpotLight) tl.to(logoSpotLight, { intensity: 3, duration: 0.5, ease: 'sine.inOut' }, 3.7);
  if (logoMesh) tl.to(logoMesh.material, { emissiveIntensity: 5, duration: 0.5, ease: 'sine.inOut' }, 3.7);

  // Step 3: Continuous zoom into logo — smooth power curve (4.2 → 5.2)
  tl.to(modelGroup.position, { x: 0, y: 0, z: 4, duration: 1.0, ease: 'power3.in' }, 4.2);
  tl.to(modelGroup.scale, { x: 8, y: 8, z: 8, duration: 1.0, ease: 'power3.in' }, 4.2);
  tl.to(camera.position, { z: 2, duration: 1.0, ease: 'power3.in' }, 4.2);
  if (logoSpotLight) tl.to(logoSpotLight, { intensity: 0, duration: 0.6, ease: 'power2.in' }, 4.2);
  if (logoMesh) tl.to(logoMesh.material, { emissiveIntensity: 20, duration: 1.0, ease: 'power3.in' }, 4.2);

  // Step 4: Video crossfade — overlap so no black gap (5.2 → 5.7)
  const revealVideoMobile = document.getElementById('a3d-reveal-video');
  if (revealVideoMobile) {
    const src = revealVideoMobile.querySelector('source');
    if (src) src.src = '/armatrix/assets/videos/mask-video/portrait_video.mp4';
    revealVideoMobile.addEventListener('loadeddata', function() {
      this.currentTime = 1;
    }, { once: true });
    revealVideoMobile.load();
    tl.set(revealVideoMobile, { visibility: 'hidden' }, 0);
    tl.call(() => {
      revealVideoMobile.style.visibility = 'visible';
      const startPlay = () => revealVideoMobile.play().catch(() => {});
      if (Math.abs(revealVideoMobile.currentTime - 1) < 0.05) {
        startPlay();
      } else {
        revealVideoMobile.addEventListener('seeked', startPlay, { once: true });
        revealVideoMobile.currentTime = 1;
      }
    }, null, 4.9);
    tl.to(revealVideoMobile, { opacity: 1, duration: 0.3, ease: 'power1.out' }, 5.0);
  }
  tl.to(canvas, { opacity: 0, duration: 0.2, ease: 'power2.in' }, 5.0);

  // Step 5: Video holds full screen (5.7 → 6.2)
  tl.to({}, { duration: 0.5 }, 5.7);

}

// Mobile scroll update handler
let mobileHotspotsVisible = false;

function onMobileScrollUpdate(self) {
  if (autoCycleActive) return;
  const tl = self.animation;
  const time = tl ? tl.time() : self.progress * 6.6;

  // Hide effectors + tap hint during intro phase
  if (time < 1.7 && !mobileHotspotActive) {
    if (currentEffectorIndex !== -1) hideAllEffectorsInstantly();
    endEffectors.forEach(e => { if (e && e.wrapper.visible) { e.wrapper.visible = false; } });
    if (tapHintEl && parseFloat(tapHintEl.style.opacity) > 0) gsap.set(tapHintEl, { opacity: 0 });
  }

  // Track hotspot visibility for pointer-events
  if (time >= 1.7 && !mobileHotspotsVisible) {
    mobileHotspotsVisible = true;
    // Show tap hint only once ever in the session
    if (!tapHintShown && tapHintEl) {
      tapHintShown = true;
      gsap.to(tapHintEl, { opacity: 1, duration: 0.5, delay: 0.3 });
    }
  } else if (time < 1.6 && mobileHotspotsVisible) {
    mobileHotspotsVisible = false;
    returnFromHotspot(true);
    // Hide tap hint
    if (tapHintEl) gsap.set(tapHintEl, { opacity: 0 });
    // Force-hide all hotspot dots
    mobileHotspotEls.forEach(el => gsap.set(el, { opacity: 0, scale: 0 }));
  }

  // Fast restore canvas + fade out video when scrolling back from video phase
  if (self.direction === -1) {
    if (time < 5.2 && parseFloat(canvas.style.opacity) < 1) {
      gsap.set(canvas, { opacity: 1 });
    }
    const rv = document.getElementById('a3d-reveal-video');
    if (rv) {
      if (time < 5.0) {
        if (parseFloat(rv.style.opacity) > 0) {
          gsap.set(rv, { opacity: 0 });
          if (!rv.paused) rv.pause();
        }
      } else if (time < 5.3) {
        rv.style.opacity = Math.min(1, (time - 5.0) / 0.3);
      }
    }
  }
}

let countdownEl = null;
let tapHintEl = null;
let tapHintShown = false;

function createHotspotElements() {
  if (!pinnedEl || !armBoxRef) return;

  // Create countdown label
  countdownEl = document.createElement('div');
  countdownEl.className = 'a3d-hotspot-countdown';
  countdownEl.style.opacity = '0';
  pinnedEl.appendChild(countdownEl);

  // Create "tap to explore" hint
  tapHintEl = document.createElement('div');
  tapHintEl.className = 'a3d-tap-hint';
  tapHintEl.innerHTML = '<span class="a3d-tap-hint-dot"></span> tap to explore';
  tapHintEl.style.opacity = '0';
  pinnedEl.appendChild(tapHintEl);

  HOTSPOT_DATA.forEach((data, i) => {
    const el = document.createElement('div');
    el.className = 'a3d-hotspot';
    el.dataset.hotspot = i;
    el.style.opacity = '0';

    for (let r = 0; r < 2; r++) {
      const ring = document.createElement('div');
      ring.className = 'a3d-hotspot-ring';
      el.appendChild(ring);
    }

    pinnedEl.appendChild(el);
    mobileHotspotEls.push(el);

    el.addEventListener('touchstart', function (e) {
      if (!mobileHotspotsVisible) return;
      e.preventDefault();
      e.stopPropagation();
      onHotspotTap(i);
    }, { passive: false });

    el.addEventListener('click', function (e) {
      if (!mobileHotspotsVisible) return;
      e.stopPropagation();
      onHotspotTap(i);
    });
  });

  // Tap outside → return
  pinnedEl.addEventListener('touchstart', function (e) {
    if (mobileActiveHotspot === -1) return;
    if (!e.target.closest('.a3d-hotspot') && !e.target.closest('.a3d-card') && !e.target.closest('.a3d-effector-card')) {
      returnFromHotspot();
    }
  }, { passive: true });
}

function hotspotToScreen(localX, localY) {
  const pos = new THREE.Vector3(localX, localY, 0);
  modelGroup.updateWorldMatrix(true, false);
  modelGroup.localToWorld(pos);
  pos.project(camera);
  return {
    x: (pos.x + 1) * 0.5 * window.innerWidth,
    y: -(pos.y - 1) * 0.5 * window.innerHeight,
  };
}

function updateHotspotPositions() {
  if (!armBoxRef || !mobileHotspotsVisible) return;

  HOTSPOT_DATA.forEach((data, i) => {
    const el = mobileHotspotEls[i];
    if (!el) return;

    let x, y;
    const localX = data.xFrac >= 0
      ? armBoxRef.max.x * data.xFrac
      : armBoxRef.min.x * Math.abs(data.xFrac);
    ({ x, y } = hotspotToScreen(localX, data.yOff || 0));
    el.style.left = x + 'px';
    el.style.top = y + 'px';
  });
}

// Active hotspot timeline — killed on new tap or scroll away
let mobileHotspotTl = null;

function killHotspotTl() {
  if (mobileHotspotTl) { mobileHotspotTl.kill(); mobileHotspotTl = null; }
}

function cleanAllCards() {
  document.querySelectorAll('.a3d-card, .a3d-effector-card').forEach(el => {
    gsap.killTweensOf(el);
    gsap.set(el, { opacity: 0, y: 0, scale: 1, "--a3d-bar": "0%" });
  });
  hideAllEffectorsInstantly();
}

function onHotspotTap(index) {
  if (mobileActiveHotspot === index) { returnFromHotspot(); return; }

  // Hide tap hint permanently on first interaction
  if (tapHintEl && parseFloat(tapHintEl.style.opacity) > 0) {
    gsap.to(tapHintEl, { opacity: 0, duration: 0.3 });
    setTimeout(() => { if (tapHintEl) tapHintEl.style.display = 'none'; }, 400);
  }

  // Kill any running hotspot animation
  killHotspotTl();
  cleanAllCards();
  if (mobileActiveHotspot !== -1) returnFromHotspot(true);

  mobileActiveHotspot = index;
  mobileHotspotActive = true;

  const data = HOTSPOT_DATA[index];
  const a = data.arm;
  const r = mobileRestorePos;

  // Pause scroll during hotspot animation
  lenis.stop();

  // Hide ALL dots when a hotspot is tapped — arm moves away from dot positions
  mobileHotspotEls.forEach(el => {
    gsap.to(el, { opacity: 0, scale: 0, duration: 0.2, ease: 'power2.out' });
  });

  // Build a single GSAP timeline: zoom in → show cards → hold → hide cards → zoom out → restore dots
  const tl = gsap.timeline({
    onComplete: () => {
      mobileActiveHotspot = -1;
      mobileHotspotActive = false;
      mobileHotspotTl = null;
      // Resume scroll
      lenis.start();
      // Restore dots
      mobileHotspotEls.forEach(el => {
        gsap.to(el, { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' });
        el.querySelectorAll('.a3d-hotspot-ring').forEach(ring => { ring.style.animationPlayState = 'running'; });
      });
    }
  });
  mobileHotspotTl = tl;

  // ── ZOOM IN (0 → 0.45s) ──
  tl.to(modelGroup.position, { x: a.px, y: a.py, z: a.pz, duration: 0.45, ease: 'power3.inOut' }, 0);
  tl.to(modelGroup.rotation, { x: a.rx, y: Math.PI, z: a.rz, duration: 0.45, ease: 'power3.inOut' }, 0);
  tl.to(modelGroup.scale, { x: a.s, y: a.s, z: a.s, duration: 0.45, ease: 'power3.inOut' }, 0);
  tl.to(camera.position, { z: a.cz, duration: 0.45, ease: 'power3.inOut' }, 0);

  // Logo light for INTELLIGENCE hotspot — off first, then on
  if (data.logoLight) {
    if (logoSpotLight) { tl.set(logoSpotLight, { intensity: 0 }, 0); tl.to(logoSpotLight, { intensity: 15, duration: 0.4, ease: 'power2.out' }, 0.4); }
    if (logoMesh) { tl.set(logoMesh.material, { emissiveIntensity: 0 }, 0); tl.to(logoMesh.material, { emissiveIntensity: 4, duration: 0.4, ease: 'power2.out' }, 0.4); }
  }

  // Pan down smoothly + 360° spin for actuation hotspot
  if (data.panDown) {
    tl.to(modelGroup.position, { y: 0.8, duration: 4.0, ease: 'power1.inOut' }, 0.5);
    tl.to(modelGroup.rotation, { y: Math.PI + Math.PI * 2, duration: 4.0, ease: 'none' }, 0.5);
  }

  if (data.cycleEffectors) {
    // ── EFFECTOR CYCLING (0.35 → 2.75s) ──
    [0, 1, 2].forEach((effIdx, i) => {
      const t = 0.5 + i * 3.0;
      // Swap 3D model
      tl.call(() => showEffector(effIdx), null, t);
      // Card in
      tl.set('#a3d-effector-' + effIdx, { opacity: 0, y: 35, scale: 0.97, "--a3d-bar": "0%" }, t);
      tl.to('#a3d-effector-' + effIdx, { opacity: 1, y: 0, scale: 1, duration: 0.25, ease: 'power2.out' }, t + 0.05);
      tl.to('#a3d-effector-' + effIdx, { "--a3d-bar": "85%", duration: 0.2 }, t + 0.15);
      // Card out (before next, or at end)
      const outT = t + 2.7;
      tl.to('#a3d-effector-' + effIdx, { opacity: 0, y: -15, duration: 0.15, ease: 'power2.in' }, outT);
    });
    // Hide effectors after cycle
    tl.call(() => hideAllEffectorsInstantly(), null, 9.5);
  } else {
    // ── SPEC CARDS (0.3 → cards shown for ~1.5s) ──
    data.cards.forEach((sel, ci) => {
      const cardIn = 0.3 + ci * 0.12;
      tl.set(sel, { opacity: 0, y: 40, scale: 0.97, "--a3d-bar": "0%" }, cardIn);
      tl.to(sel, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'power2.out' }, cardIn + 0.05);
      tl.to(sel, { "--a3d-bar": "85%", duration: 0.2 }, cardIn + 0.2);
    });
    // Cards out — timed to holdDuration
    const outStart = (data.id === 'actuation' ? 4.5 : 2.5);
    data.cards.forEach((sel) => {
      tl.to(sel, { opacity: 0, y: -15, duration: 0.15, ease: 'power2.in' }, outStart);
    });
  }

  // ── RING LOADER ──
  // Duration per hotspot: effector=10, dims=3, actuation=5, intelligence=3
  const holdDuration = data.cycleEffectors ? 10.0
    : data.id === 'actuation' ? 5.0
    : 3.0;

  if (countdownEl) {
    // Show ring loader SVG
    const ringSize = 28;
    const ringR = 10;
    const ringCirc = 2 * Math.PI * ringR;
    countdownEl.innerHTML = `<svg width="${ringSize}" height="${ringSize}" viewBox="0 0 ${ringSize} ${ringSize}">
      <circle cx="${ringSize/2}" cy="${ringSize/2}" r="${ringR}" fill="none" stroke="rgba(255,200,100,0.2)" stroke-width="2.5"/>
      <circle class="a3d-ring-progress" cx="${ringSize/2}" cy="${ringSize/2}" r="${ringR}" fill="none" stroke="rgba(255,200,100,0.9)" stroke-width="2.5"
        stroke-dasharray="${ringCirc}" stroke-dashoffset="${ringCirc}" stroke-linecap="round" transform="rotate(-90 ${ringSize/2} ${ringSize/2})"/>
    </svg>`;
    tl.set(countdownEl, { opacity: 1 }, 0.3);
    const progressCircle = countdownEl.querySelector('.a3d-ring-progress');
    if (progressCircle) {
      tl.to(progressCircle, { strokeDashoffset: 0, duration: holdDuration - 0.5, ease: 'none' }, 0.3);
    }
    tl.to(countdownEl, { opacity: 0, duration: 0.2 }, holdDuration - 0.2);
  }

  // ── ZOOM OUT / RETURN ──
  const returnStart = holdDuration;
  tl.to(modelGroup.position, { x: r.px, y: r.py, z: r.pz, duration: 0.5, ease: 'power3.inOut' }, returnStart);
  tl.to(modelGroup.rotation, { x: 0, y: Math.PI, z: -Math.PI / 2, duration: 0.5, ease: 'power3.inOut' }, returnStart);
  tl.to(modelGroup.scale, { x: r.sx, y: r.sy, z: r.sz, duration: 0.5, ease: 'power3.inOut' }, returnStart);
  tl.to(camera.position, { z: r.cz, duration: 0.5, ease: 'power3.inOut' }, returnStart);
}

function returnFromHotspot(immediate) {
  killHotspotTl();
  cleanAllCards();
  lenis.start();

  if (countdownEl) gsap.set(countdownEl, { opacity: 0 });

  mobileActiveHotspot = -1;
  mobileHotspotActive = false;

  // Restore dots
  mobileHotspotEls.forEach(el => {
    if (immediate) gsap.set(el, { opacity: 1, scale: 1 });
    else gsap.to(el, { opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out' });
    el.querySelectorAll('.a3d-hotspot-ring').forEach(ring => { ring.style.animationPlayState = 'running'; });
  });

  // Arm back to diagonal resting
  const r = mobileRestorePos;
  const dur = immediate ? 0 : 0.45;
  gsap.to(modelGroup.scale, { x: r.sx, y: r.sy, z: r.sz, duration: dur, ease: 'power3.inOut' });
  gsap.to(modelGroup.position, { x: r.px, y: r.py, z: r.pz, duration: dur, ease: 'power3.inOut' });
  gsap.to(modelGroup.rotation, { x: 0, y: Math.PI, z: -Math.PI / 2, duration: dur, ease: 'power3.inOut' });
  gsap.to(camera.position, { z: r.cz, duration: dur, ease: 'power3.inOut' });
}

// ==========================================
// SCROLL → EFFECTOR CYCLING + LIFECYCLE
// Effector swaps during scroll phases only (hero cycling is time-based)
// ==========================================
let shownEffectorCard = -1; // tracks which effector CARD is currently animated in

// Animate an effector card in (time-based, not timeline — avoids killTweensOf conflict)
function showEffectorCardSmooth(index) {
  if (index === shownEffectorCard) return;
  // Fade out previous card
  if (shownEffectorCard >= 0) {
    const prev = document.getElementById('a3d-effector-' + shownEffectorCard);
    if (prev) gsap.to(prev, { opacity: 0, y: -20, duration: 0.25, ease: 'power2.in', overwrite: true });
  }
  shownEffectorCard = index;
  // Swap 3D model (show-first-then-hide)
  swapEffectorModel(index);
  // Fade in new card
  const card = document.getElementById('a3d-effector-' + index);
  if (card) {
    gsap.set(card, { y: 40, scale: 0.96, "--a3d-bar": "0%" });
    gsap.to(card, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'power2.out', overwrite: true });
    gsap.to(card, { "--a3d-bar": "85%", duration: 0.2, delay: 0.15, overwrite: false });
  }
  // Label
  if (effectorLabel && endEffectors[index]) {
    effectorLabel.textContent = endEffectors[index].label;
    gsap.to(effectorLabel, { opacity: 1, duration: 0.2, overwrite: true });
  }
}

function hideEffectorCards() {
  if (shownEffectorCard < 0) return;
  hideAllEffectorsInstantly();
  shownEffectorCard = -1;
}

function onScrollUpdate(self) {
  if (autoCycleActive) return;

  const totalDur = isMobile ? 10.55 : 13.2;
  const tl = self.animation;
  const time = tl ? tl.time() : self.progress * totalDur;

  if (isMobile) {
    if (time < 5.1) {
      if (currentEffectorIndex !== -1 || shownEffectorCard !== -1) hideEffectorCards();
      endEffectors.forEach(e => { if (e && e.wrapper.visible) e.wrapper.visible = false; });
      currentEffectorIndex = -1;
    }
    else if (time >= 5.1 && time < 5.5) { showEffectorCardSmooth(0); }
    else if (time >= 5.5 && time < 5.85) { showEffectorCardSmooth(1); }
    else if (time >= 5.85 && time < 6.3) { showEffectorCardSmooth(2); }
    else if (time >= 6.3 && time < 7.3) {
      if (shownEffectorCard >= 0) hideEffectorCards();
      if (time >= 6.5 && endEffectors[0] && !endEffectors[0].wrapper.visible) {
        endEffectors[0].wrapper.visible = true;
        endEffectors[0].wrapper.scale.set(1, 1, 1);
      }
    }
    else if (time >= 7.3) {
      if (shownEffectorCard >= 0 || currentEffectorIndex >= 0) hideEffectorCards();
      endEffectors.forEach(e => { if (e && e.wrapper.visible) e.wrapper.visible = false; });
    }
    return;
  }

  // Desktop: effector 3D models handled by tl.call(swapEffectorModel)
  // Only need to ensure models are hidden outside their section
  if (time < 7.5) {
    if (currentEffectorIndex !== -1) {
      endEffectors.forEach(e => { if (e && e.wrapper.visible) e.wrapper.visible = false; });
      currentEffectorIndex = -1;
    }
  }
  else if (time >= 9.0 && time < 10.45) {
    if (time >= 9.5 && endEffectors[0] && !endEffectors[0].wrapper.visible) {
      endEffectors[0].wrapper.visible = true;
      endEffectors[0].wrapper.scale.set(1, 1, 1);
    }
  }
  else if (time >= 10.45) {
    endEffectors.forEach(e => { if (e && e.wrapper.visible) e.wrapper.visible = false; });
  }
}
