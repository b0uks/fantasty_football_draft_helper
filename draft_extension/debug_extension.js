// Debug script for Fantasy Football Draft Tracker extension
// Run this in the Chrome DevTools console on the ESPN fantasy page

console.log('🔍 [DEBUG] Starting extension debugging...');

// Check if extension is loaded
console.log('📦 [DEBUG] Checking extension background script...');
if (chrome && chrome.runtime) {
    console.log('✅ [DEBUG] chrome.runtime is available');

    if (chrome.runtime.getManifest) {
        const manifest = chrome.runtime.getManifest();
        console.log('📋 [DEBUG] Extension manifest:', manifest);
    }

    if (chrome.runtime.id) {
        console.log('🆔 [DEBUG] Extension ID:', chrome.runtime.id);
    }

    // Test background script connection
    chrome.runtime.sendMessage({ action: 'ping' }, (response) => {
        if (chrome.runtime.lastError) {
            console.error('❌ [DEBUG] Background script error:', chrome.runtime.lastError);
        } else {
            console.log('✅ [DEBUG] Background script response:', response);
        }
    });
} else {
    console.error('❌ [DEBUG] chrome.runtime is not available');
}

// Check if content script is loaded
console.log('📜 [DEBUG] Checking content script...');
if (window.draftTracker) {
    console.log('✅ [DEBUG] Content script is loaded');
    console.log('📊 [DEBUG] Current drafted players:', window.draftTracker.getDraftedPlayers());

    // Test content script methods
    window.draftTracker.debugPlayerDetection();
} else {
    console.error('❌ [DEBUG] Content script is not loaded or window.draftTracker is undefined');

    // Manual content script injection test
    console.log('🔧 [DEBUG] Attempting manual content script injection...');

    if (chrome && chrome.runtime) {
        // Try to inject content script
        chrome.scripting.executeScript({
            target: { tabId: window.location.href.includes('fantasy.espn.com') ? null : undefined },
            files: ['content.js']
        }).then(() => {
            console.log('✅ [DEBUG] Content script injected successfully');
        }).catch((error) => {
            console.error('❌ [DEBUG] Failed to inject content script:', error);
        });
    }
}

// Check for common issues
console.log('🔍 [DEBUG] Checking for common issues...');

// Check if we're on the right page
if (!window.location.href.includes('fantasy.espn.com')) {
    console.warn('⚠️ [DEBUG] Not on ESPN fantasy page. Extension only works on https://fantasy.espn.com/*');
}

// Check for draft elements
const draftSelectors = [
    '.playerinfo__playername',
    '.pick-message__container',
    '[class*="draft"]',
    '[class*="pick"]'
];

console.log('🎯 [DEBUG] Checking for draft page elements:');
draftSelectors.forEach(selector => {
    const elements = document.querySelectorAll(selector);
    console.log(`   ${selector}: ${elements.length} elements found`);
    if (elements.length > 0 && elements.length < 10) {
        elements.forEach((el, i) => {
            console.log(`     ${i + 1}: "${el.textContent?.trim()}"`);
        });
    }
});

// Check extension permissions
console.log('🔐 [DEBUG] Checking permissions...');
if (chrome && chrome.permissions) {
    chrome.permissions.getAll((permissions) => {
        console.log('📋 [DEBUG] Current permissions:', permissions);
    });
}

// Test storage access
console.log('💾 [DEBUG] Testing storage access...');
if (chrome && chrome.storage) {
    chrome.storage.local.get(null, (result) => {
        console.log('📦 [DEBUG] Storage contents:', result);
    });
} else {
    console.error('❌ [DEBUG] chrome.storage is not available');
}

console.log('🏁 [DEBUG] Extension debugging complete. Check console for any error messages above.');
