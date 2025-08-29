# JavaScript Console Commands for ESPN Draft Debugging

## Quick Copy-Paste Commands

### Basic Selector Testing
```javascript
// Count elements with a selector
document.querySelectorAll('.playerinfo__playername').length

// Get text content of all matching elements
Array.from(document.querySelectorAll('.playerinfo__playername')).map(el => el.textContent)

// Get first element
document.querySelector('.playerinfo__playername').textContent
```

### Test All ESPN Selectors at Once
```javascript
['.playerinfo__playername', '.playerinfo__playerteam', '.playerinfo__playerpos', '.pick-message__container'].forEach(selector => {
    const count = document.querySelectorAll(selector).length;
    console.log(`${selector}: ${count} elements`);
});
```

### Find Elements by Text Content
```javascript
// Find elements containing specific text
Array.from(document.querySelectorAll('*')).filter(el =>
    el.textContent && el.textContent.includes('Bijan Robinson')
);

// Find all elements with player names (contains space)
Array.from(document.querySelectorAll('*')).filter(el =>
    el.textContent && el.textContent.trim().split(' ').length >= 2
);
```

### Inspect Element Structure
```javascript
// Get the outer HTML of the first draft pick
document.querySelector('.pick-message__container').outerHTML

// Get all classes of an element
document.querySelector('.pick-message__container').className

// Get all attributes of an element
Array.from(document.querySelector('.pick-message__container').attributes).map(attr => `${attr.name}="${attr.value}"`)
```

### Find Parent/Child Elements
```javascript
// Get parent element
document.querySelector('.playerinfo__playername').parentElement

// Get all child elements
Array.from(document.querySelector('.pick-message__container').children)

// Find sibling elements
document.querySelector('.playerinfo__playername').nextElementSibling
```

### Search for Patterns
```javascript
// Find all text containing team abbreviations
const teamPattern = /\b(Atl|Buf|Car|Chi|CIN|Cle|Dal|Den|Det|GB|Hou|Ind|Jax|KC|LAR|LAC|LV|Mia|Min|NE|NO|NYG|NYJ|Phi|Pit|SF|Sea|TB|Ten|Was|Wsh)\b/g;
const matches = document.body.textContent.match(teamPattern);
console.log(`Found ${matches ? matches.length : 0} team abbreviations`);

// Find all text containing positions
const posPattern = /\b(QB|RB|WR|TE|K|DEF)\b/g;
const posMatches = document.body.textContent.match(posPattern);
console.log(`Found ${posMatches ? posMatches.length : 0} positions`);
```

### Advanced: Find Working Selectors
```javascript
// Test multiple selector patterns
const patterns = [
    '.playerinfo__playername',
    '[class*="player"][class*="name"]',
    'span[class*="player"]',
    'div[class*="player"]',
    '[data-player-name]'
];

patterns.forEach(pattern => {
    const elements = document.querySelectorAll(pattern);
    if (elements.length > 0) {
        console.log(`✅ ${pattern}: ${elements.length} elements`);
        console.log(`   Sample: "${elements[0].textContent.trim()}"`);
    } else {
        console.log(`❌ ${pattern}: 0 elements`);
    }
});
```

### Create Custom Test Function
```javascript
function findPlayers() {
    // Try multiple strategies to find player names
    const strategies = [
        () => document.querySelectorAll('.playerinfo__playername'),
        () => document.querySelectorAll('[class*="player"][class*="name"]'),
        () => Array.from(document.querySelectorAll('span, div')).filter(el =>
            el.textContent &&
            el.textContent.trim().split(' ').length >= 2 &&
            el.textContent.length < 50 // Reasonable name length
        )
    ];

    for (let i = 0; i < strategies.length; i++) {
        try {
            const elements = strategies[i]();
            if (elements.length > 0) {
                console.log(`Strategy ${i+1} found ${elements.length} potential players:`);
                Array.from(elements).slice(0, 5).forEach((el, idx) => {
                    console.log(`  ${idx+1}. "${el.textContent.trim()}"`);
                });
                return elements;
            }
        } catch (e) {
            console.log(`Strategy ${i+1} failed: ${e.message}`);
        }
    }

    console.log('No players found with any strategy');
    return [];
}

// Usage:
findPlayers();
```

### Browser-Specific Shortcuts

**Chrome/Edge:**
- `$$('.selector')` - Same as `document.querySelectorAll()`
- `$0` - Currently selected element in inspector
- `inspect($('.selector'))` - Inspect element in dev tools

**Firefox:**
- `$$('.selector')` - Same as `document.querySelectorAll()`
- `$0` - Currently selected element in inspector

## Quick Reference

| Command | Purpose |
|---------|---------|
| `document.querySelector('.class')` | Find first element |
| `document.querySelectorAll('.class')` | Find all elements |
| `element.textContent` | Get text content |
| `element.className` | Get CSS classes |
| `element.outerHTML` | Get full HTML |
| `element.parentElement` | Get parent element |

## Pro Tips

1. **Use the Inspector**: Right-click any element → "Inspect" to see its HTML structure
2. **Test Selectors**: Use the dev tools selector tester (Ctrl+F in Elements panel)
3. **Check Network Tab**: See if the page loads data dynamically
4. **Try XPath**: `document.evaluate()` for complex selections
5. **Save Working Selectors**: Note down what works for future reference

## Example Workflow

1. **Open ESPN draft page**
2. **Open dev tools (F12)**
3. **Run the tester script** (browser_console_tester.js)
4. **Test individual selectors** using `testSelector('.selector')`
5. **Inspect elements** in the Elements panel
6. **Copy working selectors** to use in the Python code

This should help you quickly identify the right selectors for any ESPN page structure!
