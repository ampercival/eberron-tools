const fs = require('fs');
const path = require('path');

const namechainsDir = path.join(__dirname, 'data', 'namechains');
const indexPath = path.join(__dirname, 'data', 'namechains-index.json');

console.log('Scanning namechains directory...');

try {
    const files = fs.readdirSync(namechainsDir);
    const groups = {
        "Five Nations": ["aundair", "breland", "cyre", "karrnath", "thrane"],
        "Greater Khorvaire": ["darguun", "mror holds", "lhazaar principalities", "shadow marches", "talenta plains"],
        "Beyond Khorvaire": ["aerenal", "inspired", "riedra", "adar", "syrkarn", "tashana tundra", "shedani"]
    };

    const customDisplayNames = {
        "shedani": "Shedani (Xen'drik drow)",
        "lhazaar principalities": "Lhazaar Principalities"
    };

    const index = {};
    let count = 0;

    // Initialize groups in the index
    for (const groupName of Object.keys(groups)) {
        index[groupName] = {};
    }

    files.forEach(file => {
        if (file.endsWith('.json')) {
            const id = file.replace('.json', '');

            // Determine display name
            let displayName = customDisplayNames[id];
            if (!displayName) {
                // Title case the display name
                displayName = id.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
            }

            // Find which group this ID belongs to
            let groupFound = false;
            for (const [groupName, ids] of Object.entries(groups)) {
                if (ids.includes(id)) {
                    index[groupName][id] = displayName;
                    groupFound = true;
                    break;
                }
            }

            // Fallback for unassigned files
            if (!groupFound) {
                if (!index["Other"]) index["Other"] = {};
                index["Other"][id] = displayName;
            }

            count++;
            console.log(` - Found: ${displayName}`);
        }
    });

    fs.writeFileSync(indexPath, JSON.stringify(index, null, 2));
    console.log(`\nSuccessfully updated namechains-index.json with ${count} regions!`);
} catch (error) {
    console.error('Error updating index:', error.message);
}
