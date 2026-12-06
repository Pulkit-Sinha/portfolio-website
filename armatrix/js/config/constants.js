// ========================================
// Shared Constants and Configuration
// ========================================

export const LOADER_TIMINGS = {
    CURSOR_FADE_IN: 50,
    MOUSE_FOLLOW_START: 2000,
    WORD1_FADE_IN: 3000,      // 2000 + 1000
    WORD2_FADE_IN: 4000,      // 2000 + 2000
    NAVBAR_VISIBLE: 6400,     // 2000 + 4400
    CIRCULAR_MASK_START: 5400, // 2000 + 3400
    BLUR_START: 2000,         // same as MOUSE_FOLLOW_START
    SCROLL_INDICATOR: 10600   // 7400 + 2600 (adjusted to match original)
};

export const ANIMATION_EASING = {
    LAG: 0.2,
    CIRCULAR_MASK: '0.8s ease-out',
    FULL_SCREEN_MASK: '4s cubic-bezier(0.4, 0, 0.2, 1)'
};

export const BLUR_SETTINGS = {
    MAX_BLUR: 20,
    STEPS: 10,
    STEP_DURATION: 500,
    OPACITY_MIN: 0.7,
    CONTRAST_MAX: 1.1,
    BRIGHTNESS_MIN: 0.85
};

export const WORD_PAIRS = [
    ['access', 'revolutionized'],
    ['inspection', 'reimagined'],
    ['welding', 'reinvented'],
    ['painting', 'redefined']
];

export const WORD_CYCLING_TIMINGS = {
    WORD2_DELAY: 200,
    TEXT_CHANGE_DELAY: 700,
    WORD2_FADE_IN_DELAY: 1000,
    NEXT_CYCLE_DELAY: 4000,
    FIRST_CYCLE_START: 2000
};

export const SCROLL_SETTINGS = {
    MAX_SCROLL_MULTIPLIER: 0.925
};

export const TIMELINE_SETTINGS = {
    AMPLITUDE: 120,
    FREQUENCY: 0.006,
    CENTER_Y: 400,
    WAVE_LENGTH: 2630,
    WAVE_START_X: 0,
    RECT_LENGTH: 40,
    RECT_THICKNESS: 25,
    SPACING: 80,
    CARD_RECT_INDICES: [4, 7, 10, 13, 16, 19, 22, 25, 28],
    ABOVE_CARD_Y: 140,
    BELOW_CARD_Y: 550,
    ABOVE_CARD_TOP: 0,
    BELOW_CARD_TOP: 520,
    END_MULTIPLIER: 5.0,
    PATH_SEGMENTS: 200,
    RIGHT_MARGIN_VH: 25,
    RED_ZONE_START: 0.875
};

export const COLORS = {
    BLACK: '#000000',
    WHITE: '#FFFFFF'
};
