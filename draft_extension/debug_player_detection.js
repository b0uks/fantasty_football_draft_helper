// Debug script to test player detection logic
// Run this in the Chrome DevTools console on ESPN fantasy page

console.log('🔍 [DEBUG] Player Detection Analysis');
console.log('=====================================');

// Check if content script is loaded
if (typeof window.draftTracker === 'undefined') {
    console.error('❌ [DEBUG] Content script not loaded');
    return;
}

const tracker = window.draftTracker;

console.log('📊 [DEBUG] Current State:');
console.log('   - Drafted Players:', tracker.getDraftedPlayers().length);
console.log('   - Current URL:', window.location.href);

// Test page type detection
const url = window.location.href;
const isLikelyDraftPage = url.includes('draft') || url.includes('pick') ||
                        document.querySelectorAll('li[class*="pick-message"]').length > 0 ||
                        document.querySelectorAll('.pick-message__container').length > 0;

console.log('🎯 [DEBUG] Page Analysis:');
console.log('   - URL contains "draft":', url.includes('draft'));
console.log('   - URL contains "pick":', url.includes('pick'));
console.log('   - Draft containers found:', document.querySelectorAll('li[class*="pick-message"]').length);
console.log('   - Pick containers found:', document.querySelectorAll('.pick-message__container').length);
console.log('   - Is likely draft page:', isLikelyDraftPage);

// Analyze player elements on the page
console.log('🏃 [DEBUG] Player Elements Analysis:');
const playerElements = document.querySelectorAll('.playerinfo__playername');
console.log('   - Total .playerinfo__playername elements:', playerElements.length);

// Analyze first 10 player elements
playerElements.forEach((element, index) => {
    if (index >= 10) return; // Only check first 10

    const playerName = tracker.normalizePlayerName ? tracker.normalizePlayerName(element.textContent) : element.textContent.trim();
    const parentContainer = element.closest('li, tr, div');

    if (parentContainer) {
        const containerText = parentContainer.textContent || '';
        const containerHTML = parentContainer.innerHTML || '';
        const containerClasses = parentContainer.className || '';

        // Test the new detection logic
        const hasClassIndicators = containerClasses.includes('pick-message__container') ||
                                 containerClasses.includes('pick-message') ||
                                 containerClasses.includes('draft-result') ||
                                 containerClasses.includes('draft-pick');

        const hasRoundPickPattern = /\bR\d+,\s*P\d+\b/.test(containerText) ||
                                  /\bRound\s+\d+,\s*Pick\s+\d+\b/i.test(containerText) ||
                                  /\bR\d+P\d+\b/.test(containerText);

        const hasDraftAttributes = containerHTML.includes('data-pick') ||
                                 containerHTML.includes('data-round') ||
                                 containerHTML.includes('draft-pick');

        const hasDraftIndicatorsComplete = hasClassIndicators &&
                                         (hasRoundPickPattern || hasDraftAttributes);

        const isAvailablePlayer = containerText.includes('QUEUE') ||
                                containerText.includes('Add to Queue') ||
                                containerText.includes('Available') ||
                                containerText.includes('Roster') ||
                                containerClasses.includes('queue') ||
                                containerClasses.includes('available') ||
                                containerClasses.includes('roster') ||
                                containerClasses.includes('team-roster') ||
                                containerHTML.includes('queue-item') ||
                                containerHTML.includes('roster-item');

        const isExcludedName = tracker.isExcludedName ? tracker.isExcludedName(playerName) : false;

        console.log(`   Player ${index + 1}: "${playerName}"`);
        console.log(`     - Container classes: "${containerClasses.substring(0, 50)}..."`);
        console.log(`     - Has class indicators: ${hasClassIndicators}`);
        console.log(`     - Has round/pick pattern: ${hasRoundPickPattern}`);
        console.log(`     - Has draft attributes: ${hasDraftAttributes}`);
        console.log(`     - Combined draft indicators: ${hasDraftIndicatorsComplete}`);
        console.log(`     - Is available/roster player: ${isAvailablePlayer}`);
        console.log(`     - Is excluded name: ${isExcludedName}`);
        console.log(`     - WOULD BE ACCEPTED: ${hasDraftIndicatorsComplete && !isAvailablePlayer && !isExcludedName}`);
        console.log('');
    }
});

// Test draft container analysis
console.log('📦 [DEBUG] Draft Container Analysis:');
const draftPicks = document.querySelectorAll('li[class*="pick-message__container"], .pick-message__container, li[class*="pick-message"]');
console.log('   - Draft pick containers found:', draftPicks.length);

if (draftPicks.length > 0) {
    console.log('   - First container classes:', draftPicks[0].className);
    console.log('   - First container text (first 100 chars):', draftPicks[0].textContent.substring(0, 100));
}

// Recommendations
console.log('💡 [DEBUG] Analysis Summary:');
if (!isLikelyDraftPage) {
    console.log('   ⚠️ This page is NOT detected as a draft page');
    console.log('   📝 Player detection will be skipped to prevent false positives');
    console.log('   🔍 If this IS a draft page, the detection logic may need adjustment');
} else {
    console.log('   ✅ This page is detected as a draft page');
    console.log('   🔍 Check the player analysis above to see detection results');
}

if (playerElements.length === 0) {
    console.log('   ⚠️ No player elements found on this page');
    console.log('   📝 This could indicate the page structure has changed');
} else if (draftPicks.length === 0) {
    console.log('   ⚠️ Player elements found but no draft containers detected');
    console.log('   📝 This suggests players are from team rosters/search results, not draft picks');
} else {
    console.log('   ✅ Both player elements and draft containers found');
    console.log('   📝 Check individual player analysis for detection accuracy');
}

console.log('\n🔧 [TROUBLESHOOTING]');
console.log('1. If players are being incorrectly detected:');
console.log('   - Check if the page contains actual draft picks vs team rosters');
console.log('   - Look at the "WOULD BE ACCEPTED" status for each player');
console.log('2. If legitimate draft picks are being missed:');
console.log('   - The detection criteria may be too strict');
console.log('   - Check if draft containers have the expected class names');
console.log('3. To enable fallback detection for testing:');
console.log('   - Uncomment the SIMPLE FALLBACK and LAST RESORT sections in content.js');
console.log('   - This will help identify if the primary detection is working');
