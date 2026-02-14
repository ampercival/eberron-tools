document.addEventListener('DOMContentLoaded', () => {
    const titleFilter = document.getElementById('titleFilter');
    const levelFilter = document.getElementById('levelFilter');
    const locationFilter = document.getElementById('locationFilter');
    const editionFilter = document.getElementById('editionFilter');
    const storylineFilter = document.getElementById('storylineFilter');
    const writerFilter = document.getElementById('writerFilter');
    const adventureTable = document.getElementById('adventureTable');
    const adventureTableBody = adventureTable.querySelector('tbody');
    const adventureTableHeaders = adventureTable.querySelectorAll('th[data-column]');
    const resultsSummary = document.getElementById('resultsSummary');

    const state = {
        adventures: [],
        filtered: [],
        sort: { column: 'title', order: 'asc' },
        total: 0
    };

    fetch('data/adventures.json')
        .then(response => {
            if (!response.ok) {
                throw new Error(`Network response was not ok (${response.status})`);
            }
            return response.json();
        })
        .then(data => {
            state.adventures = Array.isArray(data?.adventures) ? data.adventures : [];
            state.total = state.adventures.length;

            if (!state.adventures.length) {
                renderEmptyState('No adventures found in the data set.');
                updateSummary(0, 0);
                return;
            }

            populateFilters(state.adventures);
            attachListeners();
            applyFiltersAndSort();
        })
        .catch(error => {
            console.error('Error loading adventures:', error);
            renderEmptyState('We could not load the adventure data. Please refresh and try again.');
            updateSummary(0, 0, 'Adventure data unavailable.');
        });

    function attachListeners() {
        [levelFilter, locationFilter, editionFilter, storylineFilter, writerFilter].forEach(select => {
            select.addEventListener('change', applyFiltersAndSort);
        });
        titleFilter.addEventListener('input', applyFiltersAndSort);

        adventureTableHeaders.forEach(header => {
            header.addEventListener('click', () => {
                const column = header.getAttribute('data-column');
                if (!column) {
                    return;
                }

                if (state.sort.column === column) {
                    state.sort.order = state.sort.order === 'asc' ? 'desc' : 'asc';
                } else {
                    state.sort.column = column;
                    state.sort.order = 'asc';
                }

                applyFiltersAndSort();
            });
        });
    }

    function applyFiltersAndSort() {
        state.filtered = sortData(filterData(state.adventures));
        displayTable(state.filtered);
        updateHeaderState();
        updateSummary(state.filtered.length, state.total);
    }

    function populateFilters(adventures) {
        const levels = new Set();
        const locations = new Set();
        const editions = new Set();
        const storylines = new Set();
        const writers = new Set();

        adventures.forEach(adventure => {
            levels.add(adventure.level);

            if (Array.isArray(adventure.location)) {
                adventure.location.forEach(location => locations.add(location));
            } else if (adventure.location) {
                locations.add(adventure.location);
            }

            if (adventure.edition) {
                editions.add(adventure.edition);
            }

            if (adventure.storyline) {
                storylines.add(adventure.storyline);
            }
            parseWriters(adventure.writer).forEach(writer => writers.add(writer));
        });

        addOptionsToFilter(levelFilter, levels);
        addOptionsToFilter(locationFilter, locations);
        addOptionsToFilter(editionFilter, editions);
        addOptionsToFilter(storylineFilter, storylines);
        addOptionsToFilter(writerFilter, writers);
    }

    function addOptionsToFilter(filterElement, optionsSet) {
        Array.from(optionsSet)
            .sort((a, b) => {
                if (typeof a === 'number' && typeof b === 'number') {
                    return a - b;
                }

                if (typeof a === 'number') {
                    return -1;
                }

                if (typeof b === 'number') {
                    return 1;
                }

                return String(a).localeCompare(String(b));
            })
            .forEach(option => filterElement.add(new Option(option, option)));
    }

    function filterData(adventures) {
        const titleValue = titleFilter.value.trim().toLowerCase();
        const levelValue = levelFilter.value;
        const locationValue = locationFilter.value;
        const editionValue = editionFilter.value;
        const storylineValue = storylineFilter.value;
        const writerValue = writerFilter.value;
        const normalisedWriter = writerValue === 'all' ? null : writerValue.toLowerCase();

        return adventures.filter(adventure => {
            const titleMatch = !titleValue || normaliseForSort(adventure.title).includes(titleValue);
            const levelMatch = levelValue === 'all' || adventure.level == levelValue;
            const locationMatch = locationValue === 'all' || (Array.isArray(adventure.location) ? adventure.location.includes(locationValue) : adventure.location === locationValue);
            const editionMatch = editionValue === 'all' || adventure.edition === editionValue;
            const storylineMatch = storylineValue === 'all' || adventure.storyline === storylineValue;
            const writerMatch = !normalisedWriter || parseWriters(adventure.writer).some(name => name.toLowerCase() === normalisedWriter);

            return titleMatch && levelMatch && locationMatch && editionMatch && storylineMatch && writerMatch;
        });
    }

    function sortData(adventures) {
        const { column, order } = state.sort;
        const multiplier = order === 'asc' ? 1 : -1;

        return adventures.slice().sort((a, b) => {
            if (column === 'level') {
                return multiplier * compareLevels(a.level, b.level);
            }

            const valueA = normaliseForSort(a[column]);
            const valueB = normaliseForSort(b[column]);
            return multiplier * valueA.localeCompare(valueB);
        });
    }

    function compareLevels(a, b) {
        const levelsOrder = {
            'Any Level': -10,
            'Unknown': -5
        };

        const valueA = Number.isNaN(Number(a)) ? (levelsOrder[a] ?? Number.MAX_SAFE_INTEGER) : Number(a);
        const valueB = Number.isNaN(Number(b)) ? (levelsOrder[b] ?? Number.MAX_SAFE_INTEGER) : Number(b);

        return valueA - valueB;
    }

    function normaliseForSort(value) {
        if (Array.isArray(value)) {
            return value.join(', ').toLowerCase();
        }

        return String(value ?? '').toLowerCase();
    }

    function displayTable(adventures) {
        adventureTableBody.innerHTML = '';

        if (!adventures.length) {
            const emptyRow = adventureTableBody.insertRow();
            emptyRow.className = 'data-table__empty';
            const emptyCell = emptyRow.insertCell(0);
            emptyCell.colSpan = adventureTableHeaders.length;
            emptyCell.textContent = 'No adventures match your current filters.';
            return;
        }

        adventures.forEach(adventure => {
            const row = adventureTableBody.insertRow();
            row.insertCell(0).textContent = adventure.title;
            row.insertCell(1).textContent = adventure.level;
            row.insertCell(2).textContent = Array.isArray(adventure.location) ? adventure.location.join(', ') : adventure.location;
            row.insertCell(3).textContent = adventure.edition;
            row.insertCell(4).textContent = adventure.writer;
            row.insertCell(5).textContent = adventure.storyline;
        });
    }

    function updateHeaderState() {
        adventureTableHeaders.forEach(header => {
            const column = header.getAttribute('data-column');
            if (column === state.sort.column) {
                header.setAttribute('data-order', state.sort.order);
                header.setAttribute('aria-sort', state.sort.order === 'asc' ? 'ascending' : 'descending');
            } else {
                header.setAttribute('data-order', 'asc');
                header.setAttribute('aria-sort', 'none');
            }
        });
    }

    function renderEmptyState(message) {
        adventureTableBody.innerHTML = '';
        const row = adventureTableBody.insertRow();
        row.className = 'data-table__empty';
        const cell = row.insertCell(0);
        cell.colSpan = adventureTableHeaders.length;
        cell.textContent = message;
    }

    function parseWriters(writer) {
        if (!writer) {
            return [];
        }

        if (Array.isArray(writer)) {
            return writer.flatMap(parseWriters);
        }

        return String(writer)
            .split(/(?:,|&|;|\/|\band\b)/i)
            .map(name => name.trim())
            .filter(Boolean);
    }

    function updateSummary(filteredCount, totalCount, fallbackMessage) {
        if (!resultsSummary) {
            return;
        }

        if (typeof fallbackMessage === 'string') {
            resultsSummary.textContent = fallbackMessage;
            return;
        }

        if (!totalCount) {
            resultsSummary.textContent = 'No adventures available.';
            return;
        }

        if (filteredCount === totalCount) {
            resultsSummary.textContent = `Showing all ${totalCount} adventures.`;
            return;
        }

        resultsSummary.textContent = `Showing ${filteredCount} of ${totalCount} adventures.`;
    }
});
