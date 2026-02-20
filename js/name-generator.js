/**
 * Eberron Name Generator
 * Ported from TiddlyWiki widget to Vanilla JS
 */

// Extracted data fallback removed per user request. Name generation strictly relies on external JSON.

class NameGenerator {
    constructor() {
        this.form = document.getElementById('generator-form');
        this.resultsContainer = document.getElementById('results-container');
        this.resultsCount = document.getElementById('results-count');
        this.originSelect = document.getElementById('origin-select');
        this.dataCache = {};

        if (this.form) {
            this.form.addEventListener('submit', (e) => this.handleSubmit(e));
        }

        // Initialize the dropdown with available namechains
        this.initializeDropdown();
    }

    async initializeDropdown() {
        if (!this.originSelect) return;

        try {
            const response = await fetch('data/namechains-index.json');
            if (response.ok) {
                const index = await response.json();

                // Clear existing options except maybe a placeholder (though current HTML has none)
                this.originSelect.innerHTML = '';

                for (const [groupName, locations] of Object.entries(index)) {
                    // Create an optgroup for this geography/category
                    const optgroup = document.createElement('optgroup');
                    optgroup.label = groupName;

                    for (const [key, name] of Object.entries(locations)) {
                        const option = document.createElement('option');
                        option.value = key;
                        option.textContent = name;
                        optgroup.appendChild(option);
                    }

                    // Only append groups that actually have locations to avoid visual clutter
                    if (Object.keys(locations).length > 0) {
                        this.originSelect.appendChild(optgroup);
                    }
                }
            } else {
                console.warn('Could not load namechains index. Using existing HTML options.');
            }
        } catch (error) {
            console.error('Error fetching namechains index:', error);
        }
    }

    async handleSubmit(e) {
        e.preventDefault();
        const formData = new FormData(this.form);
        const origin = formData.get('origin');
        const count = parseInt(formData.get('count'), 10) || 5;
        const pairs = formData.get('pairs') === 'on';

        let data = this.dataCache[origin];
        if (!data) {
            try {
                const response = await fetch(`data/namechains/${origin}.json`);
                if (!response.ok) throw new Error(`Could not load data for ${origin}`);
                data = await response.json();

                // Pre-process for wildcard lists (consonant/vowel pools)
                this.generateWildcardLists(data);

                this.dataCache[origin] = data;
            } catch (err) {
                console.error(`External data load failed for ${origin}:`, err);
                this.resultsContainer.innerHTML = `<div class="error">Error loading data for <strong>${origin}</strong>.<br>Please ensure the relevant JSON file exists in <code>data/namechains/</code> and is formatted correctly.</div>`;
                return;
            }
        }

        // TiddlyWiki script gets fields from another tiddler, with these defaults if missing.
        // Since we only have the namechains JSON, we use the defaults.
        const originFields = {
            repeatedletters: "", // Some had "lnr", etc., but TW default is ""
            minlength: 4,
            medianlength: 6,
            maxlength: 10
        };

        const names = [];
        for (let i = 0; i < count; i++) {
            let name = this.generateSingleName(data, originFields);
            if (pairs) {
                let surname = this.generateSingleName(data, originFields);
                let attempts = 0;
                while (surname === name && attempts < 10) {
                    surname = this.generateSingleName(data, originFields);
                    attempts++;
                }
                name = `${name} ${surname}`;
            }
            names.push(name);
        }

        this.renderResults(names);
    }

    // --- Core Logic ported from TiddlyWiki ---

    generateSingleName(matrix, originFields) {
        let repeatedletters = originFields.repeatedletters || "";
        let maxlength = originFields.maxlength || 10;

        let name = "";
        let letter = ""; // Start empty
        let letterArray = [...(matrix[letter] || [])];

        let syllable = this.getRandom(letterArray);

        // Loop max 20 to prevent infinite loops
        for (let i = 0; i < 20; i++) {
            if (!syllable || syllable === "") break;

            let newlength = name.length + syllable.length;
            if (newlength > maxlength) break;

            letter = syllable.charAt(syllable.length - 1);
            letterArray = [...(matrix[letter] || [])];

            if (this.isVowel(letter)) {
                letterArray.push("*vowel");
            } else {
                letterArray.push("*consonant");
            }

            name += syllable;

            letterArray = this.reducedArray(letterArray, name, originFields);
            syllable = this.getRandom(letterArray);

            if (syllable === "*vowel") {
                letterArray = [...matrix["vowel"]];
                letterArray = this.reducedArray(letterArray, name, originFields);
                syllable = this.getRandom(letterArray);
            } else if (syllable === "*consonant") {
                letterArray = [...matrix["consonant"]];
                letterArray = this.reducedArray(letterArray, name, originFields);
                syllable = this.getRandom(letterArray);
            }
        }

        return this.cleanUp(name, repeatedletters);
    }

    reducedArray(array, name, originFields) {
        let minlength = originFields.minlength || 4;
        let medianlength = originFields.medianlength || 6;
        let maxlength = originFields.maxlength || 10;

        let reduced = [...array];

        if (name.length < minlength) {
            reduced = reduced.filter(s => s !== "");
        } else {
            reduced = reduced.filter(s => !s.includes("'"));

            if (name.length < medianlength) {
                // Chance to stop increases as we get closer to median
                reduced = reduced.filter(s => (s !== "" || Math.random() < ((name.length - minlength + 1) / (medianlength - minlength + 1))));
            } else {
                if (name.length >= medianlength) {
                    let newEnds = [];
                    for (const syl of reduced) {
                        if (syl === "" && Math.random() < ((name.length - medianlength + 1) / (maxlength - medianlength + 1))) {
                            newEnds.push("", "", "", "");
                        }
                    }
                    reduced = reduced.concat(newEnds);
                }
            }
        }

        // Avoid names with 3x use of the same consonant in a row
        let lastLetter = name.charAt(name.length - 1);
        if (this.isVowel(lastLetter)) {
            let repeatedConsonant = "@";
            let lastConsonant = "@";
            let foundVowel = false;

            for (let i = name.length - 1; i >= 0; i--) {
                const char = name[i];
                if (this.isVowel(char)) {
                    foundVowel = true;
                } else {
                    if (lastConsonant === char && foundVowel) {
                        repeatedConsonant = char;
                        reduced = reduced.filter(s => !s.startsWith(repeatedConsonant));
                        break;
                    } else if (lastConsonant !== "@" && lastConsonant !== char) {
                        break;
                    }
                    foundVowel = false;
                    lastConsonant = char;
                }
            }
        }

        return reduced;
    }

    generateWildcardLists(data) {
        let consonantList = [];
        let vowelList = [];
        for (const key in data) {
            if (data.hasOwnProperty(key)) {
                if (key === "vowel" || key === "consonant" || key === "") continue;

                if (this.isVowel(key)) {
                    vowelList = vowelList.concat(data[key]);
                } else {
                    consonantList = consonantList.concat(data[key]);
                }
            }
        }
        data.consonant = consonantList;
        data.vowel = vowelList;
    }

    cleanUp(name, repeatedletters = "") {
        if (name.charAt(name.length - 1) === "'") {
            name = name.slice(0, -1);
        }
        if (name.charAt(name.length - 2) === "'") {
            name = name.slice(0, -2) + name.charAt(name.length - 1);
        }

        let newName = "";
        let array = [...name];
        for (let i = 0; i < array.length; i++) {
            const value = array[i];
            const accumulator = newName;

            if (value === array[i + 1] && !repeatedletters.includes(value)) continue;
            if (i + 2 < array.length && value === array[i + 1] && value === array[i + 2]) continue;
            if (value === "'" && accumulator.includes("'")) continue;

            if (accumulator.length === 0) {
                newName += value.toUpperCase();
                continue;
            }

            newName += value;
        }

        return newName;
    }

    isVowel(c) {
        return ("aeiouyAEIOUY".indexOf(c) != -1);
    }

    getRandom(array) {
        if (!array || array.length === 0) return "";
        return array[Math.floor(Math.random() * array.length)];
    }

    renderResults(names) {
        this.resultsContainer.innerHTML = '';
        if (names.length === 0) return;

        this.resultsCount.textContent = `Forged ${names.length} identities`;

        const fragment = document.createDocumentFragment();

        names.forEach((name, index) => {
            const card = document.createElement('div');
            card.className = 'name-card';
            card.innerHTML = `<span class="name-value">${name}</span>`;

            card.style.opacity = '0';
            card.style.transform = 'translateY(10px)';
            card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';

            fragment.appendChild(card);

            setTimeout(() => {
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, 50 + (index * 30));
        });

        this.resultsContainer.appendChild(fragment);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new NameGenerator();
});
