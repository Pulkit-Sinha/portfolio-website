// ========================================
// Fluid Simulation Optimization Module
// The fluid canvas is now inside #arm-3d-pinned.
// arm-3d.js handles the fade-out via the master timeline.
// This module provides a fallback stop when scrolled far past.
// ========================================

export function initFluidSimulationOptimization() {
    const armSection = document.getElementById('arm-3d-section');
    if (!armSection) return;

    ScrollTrigger.create({
        trigger: armSection,
        start: 'bottom top',
        end: 'bottom top',
        onLeave: () => {
            // Stop fluid simulation when scrolled far past the 3D section
            if (window.stopFluidSimulation) {
                window.stopFluidSimulation();
            }
        },
        onEnterBack: () => {
            // Resume fluid simulation when scrolling back
            if (window.startFluidSimulation) {
                window.startFluidSimulation();
            }
        }
    });
}
