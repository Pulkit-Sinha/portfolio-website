/* ================================================================
   Interactive Ambient Gold Dust Particles (Ultra-Lightweight Canvas)
   ================================================================ */

document.addEventListener("DOMContentLoaded", () => {
    // 1. Create and inject canvas
    let canvas = document.getElementById('ambient-particles');
    // For hot reloads, if it already exists, remove it
    if (canvas) {
        canvas.remove();
    }
    canvas = document.createElement('canvas');
    canvas.id = 'ambient-particles';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d', { alpha: true });
    
    // 2. Fullscreen resize handling
    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    // 3. Mouse Tracking for interactivity
    const mouse = { x: -1000, y: -1000, radius: 200 };
    window.addEventListener('mousemove', (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
    });
    // Move interaction off-screen when out of window
    window.addEventListener('mouseout', () => {
        mouse.x = -1000;
        mouse.y = -1000;
    });
    
    // 4. Generate Particles meeting strict constraints
    const particles = [];
    const particleCount = Math.min(window.innerWidth / 15, 80); 
    
    for(let i = 0; i < particleCount; i++) {
        // Constraints: Size 1px-3px, Opacity 0.05-0.25, No Fast Movement
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 2 + 1, // 1px to 3px
            speedY: Math.random() * -0.15 - 0.02,    // Extremely slow upward drift
            speedX: Math.random() * 0.1 - 0.05,      // Extremely slow horizontal drift
            baseOpacity: Math.random() * 0.2 + 0.05, // 0.05 to 0.25
            pulseSpeed: Math.random() * 0.01 + 0.002, // Ultra-slow twinkle phase
            angle: Math.random() * Math.PI * 2,
            vx: 0, // Interactive velocity
            vy: 0  // Interactive velocity
        });
    }
    
    // 5. Animation Loop
    function animate() {
        requestAnimationFrame(animate);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        particles.forEach(p => {
            // Interactive Fluid Mouse Repulsion
            const dx = mouse.x - p.x;
            const dy = mouse.y - p.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            // If mouse is near, apply an extremely gentle push
            if (distance < mouse.radius) {
                const force = (mouse.radius - distance) / mouse.radius;
                p.vx -= (dx / distance) * force * 0.02; // Tiny repulsive multiplier to prevent fast movement
                p.vy -= (dy / distance) * force * 0.02;
            }
            
            // Friction slowly absorbs the push so they drift back to normal
            p.vx *= 0.94;
            p.vy *= 0.94;

            // Update physical positions
            p.x += p.speedX + p.vx;
            p.y += p.speedY + p.vy;

            // Opacity math (smooth sine wave twinkle)
            p.angle += p.pulseSpeed;
            const currentOpacity = p.baseOpacity + Math.sin(p.angle) * 0.05;
            // Strictly clamp opacity between 0.05 and 0.25 per constraints
            const finalOpacity = Math.max(0.05, Math.min(0.25, currentOpacity));
            
            // Smooth Endless Looping Offscreen
            if (p.y < -50) p.y = canvas.height + 50;
            if (p.x < -50) p.x = canvas.width + 50;
            if (p.x > canvas.width + 50) p.x = -50;
            if (p.y > canvas.height + 50) p.y = -50;
            
            // Draw (Using Armatrix Amber/Gold to strictly avoid bright white)
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 200, 100, ${finalOpacity})`; 
            ctx.fill();
        });
    }
    
    // Boot Engine
    animate();
});
