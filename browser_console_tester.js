// ESPN Draft Selector Tester - Browser Console Script
// Copy and paste this entire script into your browser's developer console (F12)
// when you're on an ESPN fantasy football draft page
//
// Quick Commands (after running this script):
// testSelector('.playerinfo__playername')  // Test player names
// testSelector('.playerinfo__playerteam')   // Test teams
// testSelector('.playerinfo__playerpos')    // Test positions
//
// Or use the individual commands below

(function() {
    console.log('🚀 ESPN Draft Selector Tester Loaded!');
    console.log('=====================================');

    // Test current ESPN selectors
    const espnSelectors = [
        '.playerinfo__playername',
        '.playerinfo__playerteam',
        '.pick-message__container',
        '.pick-info',
        '.jsx-553213854', // Main container class
    ];

    console.log('📊 TESTING ESPN SELECTORS:');
    console.log('==========================');

    espnSelectors.forEach(selector => {
        try {
            const elements = document.querySelectorAll(selector);
            const count = elements.length;
            console.log(`${selector}: ${count} elements`);

            if (count > 0) {
                // Show sample content
                const sample = elements[0].textContent.trim();
                console.log(`  └─ Sample: "${sample.substring(0, 50)}${sample.length > 50 ? '...' : ''}"`);

                // Show attributes if any
                if (elements[0].attributes.length > 0) {
                    const attrs = Array.from(elements[0].attributes)
                        .filter(attr => attr.name !== 'class')
                        .map(attr => `${attr.name}="${attr.value}"`)
                        .slice(0, 3); // Show first 3 attributes
                    if (attrs.length > 0) {
                        console.log(`     Attrs: ${attrs.join(', ')}`);
                    }
                }
            }
        } catch (e) {
            console.log(`${selector}: ERROR - ${e.message}`);
        }
    });

    // Test for any elements with player-related classes
    console.log('\n🔍 SEARCHING FOR PLAYER ELEMENTS:');
    console.log('=================================');

    const playerSelectors = [
        '*[class*="player"]',
        '*[class*="draft"]',
        '*[class*="pick"]',
        'span, div',
    ];

    playerSelectors.forEach(selector => {
        try {
            const elements = document.querySelectorAll(selector);
            const playerElements = Array.from(elements).filter(el =>
                el.textContent &&
                el.textContent.trim().length > 0 &&
                (el.textContent.toLowerCase().includes(' ') || // Contains spaces (likely names)
                 /\b(QB|RB|WR|TE|K|DEF)\b/.test(el.textContent.toUpperCase())) // Contains positions
            );

            if (playerElements.length > 0) {
                console.log(`${selector}: Found ${playerElements.length} potential player elements`);
                playerElements.slice(0, 3).forEach((el, i) => {
                    const text = el.textContent.trim();
                    const classes = el.className;
                    console.log(`  ${i+1}. "${text.substring(0, 40)}${text.length > 40 ? '...' : ''}"`);
                    console.log(`     Classes: ${classes}`);
                });
            }
        } catch (e) {
            // Ignore errors for complex selectors
        }
    });

    // Test for draft-related text patterns
    console.log('\n🎯 SEARCHING FOR DRAFT PATTERNS:');
    console.log('================================');

    const draftPatterns = [
        /R\d+,\s*P\d+/g,  // Round 1, Pick 1
        /\b(QB|RB|WR|TE|K|DEF)\b/g,  // Positions
        /\b(Atl|Buf|Car|Chi|CIN|Cle|Dal|Den|Det|GB|Hou|Ind|Jax|KC|LAR|LAC|LV|Mia|Min|NE|NO|NYG|NYJ|Phi|Pit|SF|Sea|TB|Ten|Was|Wsh)\b/g,  // Teams
    ];

    const allText = document.body.textContent;
    draftPatterns.forEach((pattern, i) => {
        const matches = allText.match(pattern);
        if (matches) {
            console.log(`Pattern ${i+1}: Found ${matches.length} matches`);
            console.log(`  Sample: ${matches.slice(0, 3).join(', ')}`);
        }
    });

    // Provide summary and recommendations
    console.log('\n📋 SUMMARY & RECOMMENDATIONS:');
    console.log('=============================');

    const playerNameElements = document.querySelectorAll('.playerinfo__playername');
    const teamElements = document.querySelectorAll('.playerinfo__playerteam');
    const posElements = document.querySelectorAll('.playerinfo__playerpos');

    if (playerNameElements.length > 0) {
        console.log('✅ ESPN selectors are working!');
        console.log(`   Found ${playerNameElements.length} player names`);
        console.log('   The draft watcher should work correctly on this page.');
    } else {
        console.log('❌ ESPN selectors not found!');
        console.log('   Try these alternatives:');

        // Suggest alternative selectors based on what we found
        const alternatives = [];
        if (document.querySelectorAll('*[class*="player"]').length > 0) {
            alternatives.push('Look for elements with "player" in class name');
        }
        if (document.querySelectorAll('span, div').length > 0) {
            alternatives.push('Check span and div elements for player names');
        }
        if (document.querySelectorAll('[data-player-name]').length > 0) {
            alternatives.push('Look for data-player-name attributes');
        }

        alternatives.forEach(alt => console.log(`   • ${alt}`));
    }

    console.log('\n💡 NEXT STEPS:');
    console.log('1. If selectors work: Type "ready" in the terminal');
    console.log('2. If not working: Try different selectors or navigate to draft page');
    console.log('3. Save page HTML: Use "html debug.html" command');

    // Make testSelector function globally available
    window.testSelector = function(selector) {
        const elements = document.querySelectorAll(selector);
        console.log(`Selector "${selector}": ${elements.length} elements found`);

        elements.forEach((el, i) => {
            if (i < 10) {
                console.log(`  ${i+1}. "${el.textContent.trim()}"`);
                if (el.className) {
                    console.log(`     Classes: ${el.className}`);
                }
            }
        });

        return elements;
    };

    console.log('\n🔧 You can now use: testSelector(".your-selector")');

})();
