const gsap = window.gsap;

const COLLAPSE_DURATION = 1.05;
const PAUSE_DURATION = 0.4;
const EXPAND_DURATION = 1.05;
const SPREAD = '150vmax';
const Z_INDEX = 10001;

let transitioning = false;

function getScrollTarget(targetEl) {
    const isFixed = getComputedStyle(targetEl).position === 'fixed';
    if (isFixed) return 0;
    const rect = targetEl.getBoundingClientRect();
    const absTop = rect.top + window.scrollY;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (absTop + rect.height >= maxScroll) return maxScroll;
    return Math.min(absTop, maxScroll);
}

function getTargetColor(scrollTarget) {
    return scrollTarget === 0 ? '#000000' : '#FFFFFF';
}

const blockInput = (e) => e.preventDefault();

export function irisTransitionTo(targetEl, clickEvent) {
    if (transitioning || !gsap) return;
    transitioning = true;

    const x = clickEvent.clientX;
    const y = clickEvent.clientY;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxDiameter = 2 * Math.ceil(Math.hypot(
        Math.max(x, vw - x),
        Math.max(y, vh - y)
    ));

    let cursorX = x;
    let cursorY = y;
    const onMove = (e) => { cursorX = e.clientX; cursorY = e.clientY; };
    window.addEventListener('mousemove', onMove);

    const ScrollTrigger = window.ScrollTrigger;
    const scrollTarget = getScrollTarget(targetEl);
    const targetColor = getTargetColor(scrollTarget);

    const frozenY = window.scrollY;
    if (window.__lenis) {
        window.__lenis.scrollTo(frozenY, { immediate: true });
        window.__lenis.stop();
    }
    if (window.__3dRender) window.__3dRender.stop();
    window.addEventListener('wheel', blockInput, { passive: false });
    window.addEventListener('touchmove', blockInput, { passive: false });

    const iris = document.createElement('div');
    Object.assign(iris.style, {
        position: 'fixed',
        zIndex: Z_INDEX,
        borderRadius: '50%',
        pointerEvents: 'none',
        background: 'transparent',
        transform: 'translate(-50%, -50%)',
        boxShadow: `0 0 0 ${SPREAD} ${targetColor}`,
        width: maxDiameter + 'px',
        height: maxDiameter + 'px',
        left: cursorX + 'px',
        top: cursorY + 'px',
    });
    document.body.appendChild(iris);

    const cursorCircle = document.querySelector('.loader-cursor-circle');
    const cursorSize = cursorCircle
        ? parseFloat(getComputedStyle(cursorCircle).width)
        : 0;
    if (cursorCircle) cursorCircle.style.zIndex = Z_INDEX + 1;

    const updatePosition = () => {
        iris.style.left = cursorX + 'px';
        iris.style.top = cursorY + 'px';
    };

    const tl = gsap.timeline();

    tl.to(iris, {
        width: cursorSize,
        height: cursorSize,
        duration: COLLAPSE_DURATION,
        ease: 'power2.in',
        onUpdate: updatePosition,
    });

    tl.call(() => {
        window.scrollTo({ top: scrollTarget, behavior: 'instant' });
        if (ScrollTrigger) ScrollTrigger.update();
        window.scrollTo({ top: scrollTarget, behavior: 'instant' });
        if (window.__3dRender) window.__3dRender.start();
    });

    tl.to({}, { duration: PAUSE_DURATION });

    tl.to(iris, {
        width: maxDiameter,
        height: maxDiameter,
        duration: EXPAND_DURATION,
        ease: 'power2.out',
        onUpdate: updatePosition,
        onComplete: () => {
            iris.remove();
            if (cursorCircle) cursorCircle.style.zIndex = '';
            window.removeEventListener('wheel', blockInput);
            window.removeEventListener('touchmove', blockInput);
            if (window.__lenis) {
                window.__lenis.start();
                window.__lenis.scrollTo(window.scrollY, { immediate: true });
            }
            window.removeEventListener('mousemove', onMove);
            transitioning = false;
        },
    });
}
