// ========================================
// Masked Video Animation with GSAP ScrollTrigger
// ========================================

import { isPhone } from '../utils/device.js';

export function initMaskedVideo() {
    const isMobile = window.isMobile() || window.isTouchDevice();
    const maskedVideoSection = document.querySelector('#masked-video-section');
    const maskedVideo = document.querySelector('.masked-video');
    const unmaskedVideo = document.querySelector('.unmasked-video');
    // const muteBtn = document.querySelector('.video-mute-btn'); // Commented out - no audio in video

    if (!maskedVideoSection || !maskedVideo || !unmaskedVideo) return;

    // Lazy load videos when section approaches viewport (saves ~12MB on initial load)
    const lazyLoadObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                maskedVideo.load();
                unmaskedVideo.load();
                lazyLoadObserver.disconnect();
            }
        });
    }, { rootMargin: '200% 0px' }); // Start loading when within 2 viewports
    lazyLoadObserver.observe(maskedVideoSection);

    // Switch to portrait video on mobile for both videos
    if (isMobile) {
        const maskedSource = maskedVideo.querySelector('source');
        const unmaskedSource = unmaskedVideo.querySelector('source');
        if (maskedSource) {
            maskedSource.src = 'assets/videos/mask-video/portrait_video.mp4';
            maskedVideo.load();
        }
        if (unmaskedSource) {
            unmaskedSource.src = 'assets/videos/mask-video/portrait_video.mp4';
            unmaskedVideo.load();
        }
    }

    // Track if user has manually unmuted - always starts muted on both desktop and mobile
    // let isManuallyMuted = true; // Commented out - no audio in video

    // Handle mute button click
    // Commented out - no audio in video
    // if (muteBtn) {
    //     muteBtn.addEventListener('click', (e) => {
    //         e.stopPropagation();
    //         isManuallyMuted = maskedVideo.muted ? false : true;
    //         maskedVideo.muted = !maskedVideo.muted;
    //         muteBtn.classList.toggle('muted', maskedVideo.muted);
    //     });

    //     // Set initial button state
    //     muteBtn.classList.toggle('muted', maskedVideo.muted);
    // }

    // Start video playback with muted audio initially for both videos
    maskedVideo.muted = true;
    // maskedVideo.volume = 0; // Commented out - no audio in video
    // Unmasked video always stays muted - we only play audio from masked video
    unmaskedVideo.muted = true;
    // unmaskedVideo.volume = 0; // Commented out - no audio in video

    // Initial play attempt for both videos with iOS Safari fix
    const playVideos = () => {
        maskedVideo.play().catch(() => {});
        unmaskedVideo.play().catch(() => {});
    };

    playVideos();

    // iOS Safari fix: Force play on user interaction and scroll
    if (isMobile) {
        // Try on touch
        const enablePlayOnTouch = () => {
            playVideos();
            document.removeEventListener('touchstart', enablePlayOnTouch);
        };
        document.addEventListener('touchstart', enablePlayOnTouch, { once: true });

        // Also use IntersectionObserver
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    playVideos();
                }
            });
        }, { threshold: 0.3 });

        observer.observe(maskedVideo);
    }

    // Sync unmasked video with masked video
    const syncVideos = () => {
        if (Math.abs(unmaskedVideo.currentTime - maskedVideo.currentTime) > 0.3) {
            unmaskedVideo.currentTime = maskedVideo.currentTime;
        }
    };
    maskedVideo.addEventListener('timeupdate', syncVideos);

    // Set section height based on video aspect ratio on mobile
    const setMobileSectionHeight = () => {
        if (isMobile && maskedVideo.videoWidth && maskedVideo.videoHeight) {
            const aspectRatio = maskedVideo.videoHeight / maskedVideo.videoWidth;
            const videoHeight = window.innerWidth * aspectRatio;
            const videoHeightVh = (videoHeight / window.innerHeight) * 100;

            maskedVideoSection.style.height = `${videoHeightVh}vh`;
            const videoMaskWrapper = document.querySelector('.video-mask-wrapper');
            if (videoMaskWrapper) {
                videoMaskWrapper.style.height = `${videoHeightVh}vh`;
            }
        }
    };

    // Set height once metadata is loaded
    if (maskedVideo.readyState >= 1) {
        setMobileSectionHeight();
    } else {
        maskedVideo.addEventListener('loadedmetadata', setMobileSectionHeight, { once: true });
    }

    // Update on window resize for mobile
    if (isMobile) {
        window.addEventListener('resize', setMobileSectionHeight);
    }

    // Helper function to safely play both videos
    const safePlayVideo = () => {
        if (maskedVideo.paused) {
            // Always ensure video is muted on play attempt to comply with autoplay policy
            // const wasMuted = maskedVideo.muted; // Commented out - no audio in video
            maskedVideo.muted = true;

            maskedVideo.play()
                .then(() => {
                    // Play succeeded - restore mute state only if user manually unmuted
                    // Commented out - no audio in video
                    // if (!isManuallyMuted && maskedVideo.volume > 0) {
                    //     maskedVideo.muted = wasMuted;
                    // }
                })
                .catch((error) => {
                    // Retry muted after a short delay
                    setTimeout(() => {
                        if (maskedVideo.paused) {
                            maskedVideo.muted = true;
                            maskedVideo.play().catch(() => {});
                        }
                    }, 100);
                });
        }
        // Also play unmasked video
        if (unmaskedVideo.paused) {
            unmaskedVideo.muted = true;
            unmaskedVideo.play().catch(() => {});
        }
    };

    // Create ScrollTrigger timeline
    const maskTimeline = gsap.timeline({
        scrollTrigger: {
            trigger: '#masked-video-section',
            start: 'center center',
            end: '+=100%',
            scrub: 1.5,
            pin: true,
            anticipatePin: 1,
            snap: {
                snapTo: (value, self) => {
                    // Always snap forward to full video when scrolling down
                    if (self.direction > 0 || value > 0.15) return 1;
                    return 0;
                },
                duration: { min: 0.2, max: 0.5 },
                delay: 0.02,
                ease: 'power2.inOut'
            },
            // markers: true, // Uncomment for debugging
            onUpdate: () => {
                // Ensure video continues playing during scroll (only if already playing)
                if (!maskedVideo.paused) {
                    // Video is already playing, no action needed
                } else {
                    // Video got paused, try to resume
                    safePlayVideo();
                }

                // Manage audio mute state based on volume and user preference
                // Commented out - no audio in video
                // if (!isManuallyMuted && !maskedVideo.paused) {
                //     // Unmute/mute based on volume to allow smooth fading
                //     if (maskedVideo.volume > 0 && maskedVideo.muted) {
                //         maskedVideo.muted = false;
                //         if (muteBtn) muteBtn.classList.remove('muted');
                //     } else if (maskedVideo.volume === 0 && !maskedVideo.muted) {
                //         maskedVideo.muted = true;
                //         if (muteBtn) muteBtn.classList.add('muted');
                //     }
                // } else if (maskedVideo.volume === 0 && !maskedVideo.muted) {
                //     // Always mute when volume reaches 0
                //     maskedVideo.muted = true;
                //     if (muteBtn) muteBtn.classList.add('muted');
                // }
            }
        }
    });

    // Animate mask-size directly to reveal more of the fixed-size video
    const isTablet = window.isTouchDevice() && !isPhone();

    // Calculate initial mask size
    let initialSizeVw;
    if (isPhone()) {
        initialSizeVw = 80;
    } else if (isTablet) {
        initialSizeVw = 70;
    } else {
        initialSizeVw = 15;
    }

    // Calculate final mask size to fully reveal video
    // The logo mask's opaque region covers ~80% of width and ~55% of height of the mask image.
    // To make the opaque region cover the entire viewport, the mask image must be large enough
    // so that (mask_width * 0.80) >= viewport_width AND (mask_height * 0.55) >= viewport_height.
    // Using viewport aspect ratio to find the constraining dimension:
    const vpAspect = window.innerHeight / window.innerWidth;

    // Width constraint: mask needs to be at least 125vw to cover viewport width
    const widthConstraint = 100 / 0.80;  // 125vw

    // Height constraint: mask needs to be large enough so the 55% opaque region covers viewport height
    const heightConstraint = (vpAspect * 100) / 0.55;

    // Take the larger constraint
    const minRequired = Math.max(widthConstraint, heightConstraint);

    // Apply safety margin for off-center positioning (48% 45%)
    // Desktop needs much more zoom, mobile has fade-out as backup
    const multiplier = isMobile ? 2.5 : 100;
    const cap = isMobile ? 500 : 20000;
    const finalSizeVw = Math.min(minRequired * multiplier, cap);

    // Set initial state - video and mask will both animate
    // Keep mask-position at 48% 45% (logo's opaque region center) to prevent shifting
    // Use vw units for better mobile support
    gsap.set('.masked-video', {
        maskSize: initialSizeVw + 'vw',
        webkitMaskSize: initialSizeVw + 'vw',
        maskPosition: '48% 45%',
        webkitMaskPosition: '48% 45%',
        scale: 1,
    });

    // Set glow size to match mask size for perfect alignment
    gsap.set('.video-logo-glow', {
        backgroundSize: initialSizeVw + 'vw',
    });

    // Animate mask-size and scale to fill viewport on desktop only
    // Desktop: pan mask-position to land on an opaque region of the logo
    // (logo is a thin outline — (48%, 45%) is transparent, causing section bg to bleed through at max zoom)
    maskTimeline.to('.masked-video',
        {
            maskSize: finalSizeVw + 'vw',
            webkitMaskSize: finalSizeVw + 'vw',
            maskPosition: isMobile ? '48% 45%' : '45% 55%',
            webkitMaskPosition: isMobile ? '48% 45%' : '45% 55%',
            scale: isMobile ? 1 : 1.05, // Only scale on desktop
            duration: 1,
            ease: 'power1.inOut'
        },
    0);

    // Fade out the glow as mask expands
    maskTimeline.to('.video-logo-glow', {
        opacity: 0,
        duration: 0.6,
        ease: 'power1.out'
    }, 0);

    // On mobile: fade out the masked video and fade in the unmasked video
    if (isMobile) {
        maskTimeline.to('.masked-video', {
            opacity: 0,
            duration: 0.5,
            ease: 'power1.inOut'
        }, 0.5); // Start fading at 50% of animation

        maskTimeline.to('.unmasked-video', {
            opacity: 1,
            duration: 0.5,
            ease: 'power1.inOut'
        }, 0.5); // Fade in simultaneously
    }

    // Fade in audio as logo starts zooming
    // Commented out - no audio in video
    // maskTimeline.to(maskedVideo, {
    //     volume: 1,
    //     duration: 0.7,
    //     ease: 'power1.inOut'
    // }, 0);

    // Add a separate ScrollTrigger to pause/play both videos based on visibility
    ScrollTrigger.create({
        trigger: '#masked-video-section',
        start: 'top bottom',
        end: 'bottom top',
        onEnter: () => safePlayVideo(),
        onEnterBack: () => safePlayVideo(),
        onLeave: () => {
            maskedVideo.pause();
            unmaskedVideo.pause();
        },
        onLeaveBack: () => {
            maskedVideo.pause();
            unmaskedVideo.pause();
        }
    });

    // Create separate timeline for audio fade out when video is less than 50vh visible
    // Start fading when only 50vh of video is visible, complete when only 10vh visible
    // Commented out - no audio in video
    // const audioFadeOutTimeline = gsap.timeline({
    //     scrollTrigger: {
    //         trigger: '#masked-video-section',
    //         start: 'bottom 50vh',
    //         end: 'bottom 10vh',
    //         scrub: 1.5,
    //         onUpdate: (self) => {
    //             // On mobile, explicitly force mute when scrolling past
    //             if (isMobile && self.progress > 0.5) {
    //                 if (!maskedVideo.muted) {
    //                     maskedVideo.muted = true;
    //                     if (muteBtn) muteBtn.classList.add('muted');
    //                 }
    //             }

    //             // Manage mute state during fade out
    //             if (!isManuallyMuted && !maskedVideo.paused) {
    //                 if (maskedVideo.volume > 0 && maskedVideo.muted) {
    //                     maskedVideo.muted = false;
    //                     if (muteBtn) muteBtn.classList.remove('muted');
    //                 } else if (maskedVideo.volume === 0 && !maskedVideo.muted) {
    //                     maskedVideo.muted = true;
    //                     if (muteBtn) muteBtn.classList.add('muted');
    //                 }
    //             } else if (maskedVideo.volume === 0 && !maskedVideo.muted) {
    //                 // Always mute when volume reaches 0
    //                 maskedVideo.muted = true;
    //                 if (muteBtn) muteBtn.classList.add('muted');
    //             }
    //         },
    //         onLeave: () => {
    //             // Force mute when completely past the section (mobile safety)
    //             if (isMobile) {
    //                 maskedVideo.muted = true;
    //                 maskedVideo.volume = 0;
    //                 if (muteBtn) muteBtn.classList.add('muted');
    //             }
    //         }
    //     }
    // });

    // audioFadeOutTimeline.to(maskedVideo, {
    //     volume: 0,
    //     duration: 1,
    //     ease: 'power1.out'
    // });
}
