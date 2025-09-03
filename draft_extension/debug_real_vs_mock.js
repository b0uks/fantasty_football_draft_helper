// Debug script to compare real draft vs mock draft detection
// Run this on both mock draft and real draft pages

console.log('🔍 [DEBUG] Real vs Mock Draft Analysis');
console.log('=======================================');

// Check if we're on a draft page
const url = window.location.href;
const isDraftPage = url.includes('draft');
const isMockDraft = url.includes('mock') || url.includes('simulated');
const isRealDraft = isDraftPage && !isMockDraft;

console.log('📄 [DEBUG] Page Type Analysis:');
console.log('   - URL:', url);
console.log('   - Is draft page:', isDraftPage);
console.log('   - Appears to be mock draft:', isMockDraft);
console.log('   - Appears to be real draft:', isRealDraft);

// Analyze draft containers
console.log('📦 [DEBUG] Draft Container Analysis:');
const draftContainers = document.querySelectorAll('li[class*="pick-message"]');
const pickMessageContainers = document.querySelectorAll('.pick-message__container');
const allPickElements = document.querySelectorAll('[class*="pick"]');

console.log('   - Draft containers (li[class*="pick-message"]):', draftContainers.length);
console.log('   - Pick message containers (.pick-message__container):', pickMessageContainers.length);
console.log('   - All pick-related elements:', allPickElements.length);

// Analyze player elements
console.log('🏃 [DEBUG] Player Element Analysis:');
const playerElements = document.querySelectorAll('.playerinfo__playername');
console.log('   - Total player elements (.playerinfo__playername):', playerElements.length);

// Sample first few player elements and their containers
console.log('📋 [DEBUG] Sample Player Analysis:');
playerElements.forEach((element, index) => {
    if (index >= 5) return; // Only check first 5

    const playerName = element.textContent.trim();
    const parentContainer = element.closest('li, tr, div');

    if (parentContainer) {
        const containerText = parentContainer.textContent || '';
        const containerHTML = parentContainer.innerHTML || '';
        const containerClasses = parentContainer.className || '';

        // Test detection logic
        const hasDraftIndicators = containerText.includes('R1,') ||
                                 containerText.includes('R2,') ||
                                 containerText.includes('R3,') ||
                                 containerText.includes('Round') ||
                                 containerText.includes('Pick') ||
                                 containerHTML.includes('pick-info');

        const hasClassIndicators = containerClasses.includes('pick-message__container') ||
                                 containerClasses.includes('pick-message') ||
                                 containerClasses.includes('draft-result');

        const hasDraftIndicatorsComplete = hasDraftIndicators || hasClassIndicators;

        const isAvailablePlayer = containerText.includes('QUEUE') ||
                                containerText.includes('Add to Queue') ||
                                containerClasses.includes('queue') ||
                                containerClasses.includes('available') ||
                                containerHTML.includes('queue-item');

        console.log(`   Player ${index + 1}: "${playerName}"`);
        console.log(`     - Container tag: ${parentContainer.tagName}`);
        console.log(`     - Container classes: "${containerClasses}"`);
        console.log(`     - Has draft indicators: ${hasDraftIndicators}`);
        console.log(`     - Has class indicators: ${hasClassIndicators}`);
        console.log(`     - Combined draft indicators: ${hasDraftIndicatorsComplete}`);
        console.log(`     - Is available player: ${isAvailablePlayer}`);
        console.log(`     - Text contains "R1,": ${containerText.includes('R1,')}`);
        console.log(`     - HTML contains "pick-info": ${containerHTML.includes('pick-info')}`);
        console.log(`     - Text snippet: "${containerText.substring(0, 80)}..."`);
        console.log('');
    } else {
        console.log(`   Player ${index + 1}: "${playerName}" - NO PARENT CONTAINER`);
    }
});

// Check for differences that might explain mock vs real draft behavior
console.log('🔍 [DEBUG] Potential Issues to Check:');

// Check if the page structure is loaded
const pageLoadedIndicators = [
    document.querySelectorAll('.pick-message__container').length > 0,
    document.querySelectorAll('li[class*="pick-message"]').length > 0,
    document.querySelectorAll('.playerinfo__playername').length > 0,
    document.readyState === 'complete'
];

console.log('   - Page fully loaded:', document.readyState === 'complete');
console.log('   - Has pick containers:', document.querySelectorAll('.pick-message__container').length > 0);
console.log('   - Has draft list items:', document.querySelectorAll('li[class*="pick-message"]').length > 0);
console.log('   - Has player names:', document.querySelectorAll('.playerinfo__playername').length > 0);

// Check timing - maybe real drafts load differently
console.log('⏰ [DEBUG] Timing Analysis:');
console.log('   - DOM ready state:', document.readyState);
console.log('   - Body exists:', !!document.body);
console.log('   - Body children:', document.body ? document.body.children.length : 0);

// Check if there are any dynamic loading issues
console.log('🔄 [DEBUG] Dynamic Loading Check:');
const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
            mutation.addedNodes.forEach((node) => {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    const pickContainers = node.querySelectorAll ? node.querySelectorAll('.pick-message__container') : [];
                    if (pickContainers.length > 0) {
                        console.log('   📦 Found dynamically added pick containers:', pickContainers.length);
                    }
                }
            });
        }
    });
});

// Observe for a short time
observer.observe(document.body, { childList: true, subtree: true });
setTimeout(() => {
    observer.disconnect();
    console.log('   ⏹️ Stopped observing for dynamic content');
}, 3000);

// Recommendations
console.log('💡 [DEBUG] Recommendations:');
if (!isDraftPage) {
    console.log('   ⚠️ This doesn\'t appear to be a draft page');
    console.log('   📝 Make sure you\'re on the actual draft page');
} else if (playerElements.length === 0) {
    console.log('   ⚠️ No player elements found');
    console.log('   📝 The page might not be fully loaded or the structure changed');
} else if (draftContainers.length === 0 && pickMessageContainers.length === 0) {
    console.log('   ⚠️ No draft containers found');
    console.log('   📝 The page structure might be different between mock and real drafts');
} else {
    console.log('   ✅ Found both players and draft containers');
    console.log('   🔍 Check the sample analysis above for detection issues');
}

console.log('\n🎯 [NEXT STEPS]');
console.log('1. Compare results between mock and real draft pages');
console.log('2. Look for differences in container classes or structure');
console.log('3. Check if real drafts load content differently (SPA vs full page)');
console.log('4. Verify the detection logic matches the actual HTML structure');
