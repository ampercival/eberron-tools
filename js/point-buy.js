document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('generator-form');
    const resultsContainer = document.getElementById('results-container');

    // Default points table for 5e
    const POINTS_TABLE = {
        3: -9, // Extended lower bound (homebrew-ish but needed for logic sometimes)
        4: -6,
        5: -4,
        6: -2,
        7: -1,
        8: 0,
        9: 1,
        10: 2,
        11: 3,
        12: 4,
        13: 5,
        14: 7,
        15: 9,
        16: 12,
        17: 15,
        18: 19
    };

    // Calculate cost for a single score
    function getCost(score) {
        // Standard 5e scale
        if (score < 8) return 0; // Should handle lower if needed, but standard PB stops at 8
        if (score === 8) return 0;
        if (score === 9) return 1;
        if (score === 10) return 2;
        if (score === 11) return 3;
        if (score === 12) return 4;
        if (score === 13) return 5;
        if (score === 14) return 7;
        if (score === 15) return 9;
        if (score === 16) return 12; // Extended
        if (score === 17) return 15; // Extended
        if (score === 18) return 19; // Extended
        return 0;
    }

    // Calculate cost to go from score -> score + 1
    function getIncrementalCost(currentScore) {
        const nextScore = currentScore + 1;
        return getCost(nextScore) - getCost(currentScore);
    }

    function generateArray(pointPool, minScore, maxScore) {
        // 1. Initialize with min scores
        let array = Array(6).fill(minScore);

        // Calculate initial cost
        let currentCost = array.reduce((acc, score) => acc + getCost(score), 0);
        let remainingPool = pointPool - currentCost;

        if (remainingPool < 0) {
            console.error("Impossible configuration: Min scores exceed point pool.");
            return null;
        }

        // 2. Constructively add points until pool is empty
        // Optimized approach: Randomly pick an index, try to upgrade it.
        // To avoid infinite loops in tight constraints, we track attempts or available moves.

        let attempts = 0;
        const maxAttempts = 1000; // Safety break

        while (remainingPool > 0 && attempts < maxAttempts) {
            // Find all indices that CAN be incremented (score < max && cost <= remaining)
            const validIndices = [];
            for (let i = 0; i < 6; i++) {
                if (array[i] < maxScore) {
                    const cost = getIncrementalCost(array[i]);
                    if (cost <= remainingPool) {
                        validIndices.push(i);
                    }
                }
            }

            if (validIndices.length === 0) {
                // Cannot spend remaining points. 
                // This might happen if we have 1 point left but cheapest upgrade costs 2.
                // In a strict point buy, this array is "invalid" for the exact pool.
                // We restart to try again.
                return null;
            }

            // Pick a random valid index to upgrade
            const idx = validIndices[Math.floor(Math.random() * validIndices.length)];
            const cost = getIncrementalCost(array[idx]);

            array[idx]++;
            remainingPool -= cost;
            attempts++;
        }

        if (remainingPool > 0) return null; // Failed to spend all points

        // 3. Shuffle array for randomness (Fisher-Yates)
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }

        return array;
    }

    function generateValidArrays(count, pool, min, max) {
        const arrays = [];
        let failures = 0;

        while (arrays.length < count && failures < 1000) {
            const arr = generateArray(pool, min, max);
            if (arr) {
                // Sort for display consistency? User might prefer sorted or random.
                // Let's keep them random as "rolled" arrays, but maybe we sort purely for checking uniqueness?
                // The python script sorted them. Let's provide them sorted descending for readability.
                arr.sort((a, b) => b - a);

                // Add if unique
                const isUnique = !arrays.some(existing => existing.join(',') === arr.join(','));
                if (isUnique) {
                    arrays.push(arr);
                    failures = 0;
                } else {
                    failures++;
                }
            } else {
                failures++;
            }
        }
        return arrays;
    }

    function renderArrays(arrays) {
        resultsContainer.innerHTML = '';

        if (arrays.length === 0) {
            resultsContainer.innerHTML = `
                <div class="empty-state">
                    <h3>No valid arrays found</h3>
                    <p>Try adjusting your constraints (e.g., increase max score or point pool).</p>
                </div>`;
            return;
        }

        const grid = document.createElement('div');
        grid.className = 'result-grid';

        arrays.forEach((arr, index) => {
            const card = document.createElement('div');
            card.className = 'stat-array-card';

            // Create a block for each stat
            const statBlocks = arr.map(score => `
                <div class="stat-block">
                    <span class="stat-value">${score}</span>
                    <span class="stat-label">${getModifier(score)}</span>
                </div>
            `).join('');

            card.innerHTML = statBlocks;
            grid.appendChild(card);
        });

        resultsContainer.appendChild(grid);
    }

    function getModifier(score) {
        const mod = Math.floor((score - 10) / 2);
        return mod >= 0 ? `+${mod}` : mod;
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        const pool = parseInt(document.getElementById('point-pool').value, 10);
        const min = parseInt(document.getElementById('min-score').value, 10);
        const max = parseInt(document.getElementById('max-score').value, 10);
        const count = parseInt(document.getElementById('num-arrays').value, 10);

        const arrays = generateValidArrays(count, pool, min, max);
        renderArrays(arrays);
    });
});
