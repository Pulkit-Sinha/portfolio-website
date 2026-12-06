// ========================================
// Word Cycling Animation Module
// ========================================

import { WORD_PAIRS, WORD_CYCLING_TIMINGS } from '../config/constants.js';

let cyclingActive = false;

export function startWordCycling() {
    const word1 = document.querySelector('.word-1');
    const word2 = document.querySelector('.word-2');

    let currentIndex = 0; // Start with the first pair (access revolutionized)
    cyclingActive = true;

    function cycleWords() {
        if (!cyclingActive) return;

        // Fade out word 1
        word1.classList.remove('fade-in');
        word1.classList.add('fade-out');

        // Fade out word 2 after delay
        setTimeout(() => {
            if (!cyclingActive) return;
            word2.classList.remove('fade-in');
            word2.classList.add('fade-out');
        }, WORD_CYCLING_TIMINGS.WORD2_DELAY);

        // Wait, then change text and fade in
        setTimeout(() => {
            if (!cyclingActive) return;

            // Move to next pair — skip index 0 (access/revolutionized) after first cycle
            currentIndex = currentIndex + 1;
            if (currentIndex >= WORD_PAIRS.length) currentIndex = 1;

            // Update text content
            word1.textContent = WORD_PAIRS[currentIndex][0];
            word2.textContent = WORD_PAIRS[currentIndex][1];

            // Notify listeners (e.g. 3D effector sync)
            if (window.onWordCycleChange) window.onWordCycleChange(currentIndex);

            // Remove fade-out classes
            word1.classList.remove('fade-out');
            word2.classList.remove('fade-out');

            // Fade in word 1
            word1.classList.add('fade-in');

            // Fade in word 2 after delay
            setTimeout(() => {
                if (!cyclingActive) return;
                word2.classList.add('fade-in');
            }, WORD_CYCLING_TIMINGS.WORD2_FADE_IN_DELAY);

            // Schedule next cycle
            setTimeout(cycleWords, WORD_CYCLING_TIMINGS.NEXT_CYCLE_DELAY);
        }, WORD_CYCLING_TIMINGS.TEXT_CHANGE_DELAY);
    }

    // Start the first cycle after a brief delay
    setTimeout(cycleWords, WORD_CYCLING_TIMINGS.FIRST_CYCLE_START);
}

// Expose globally so arm-3d.js can stop cycling when scroll begins
window.stopWordCycling = function() { cyclingActive = false; };
