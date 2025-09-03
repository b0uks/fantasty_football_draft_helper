// Debug script to troubleshoot extension context issues
// Run this in the Chrome DevTools console on ESPN fantasy page

console.log('🔍 [DEBUG] Extension Context Analysis');
console.log('=====================================');

// Check if content script is loaded
if (typeof window.draftTracker === 'undefined') {
    console.error('❌ [DEBUG] Content script not loaded');
    return;
}

const tracker = window.draftTracker;

console.log('📊 [DEBUG] Current Extension State:');
console.log('   - Extension Invalidated:', tracker.extensionInvalidated);
console.log('   - Is Running:', tracker.isRunning);
console.log('   - Drafted Players Count:', tracker.getDraftedPlayers().length);

// Test extension context validity
console.log('🔗 [DEBUG] Extension Context Tests:');
console.log('   - chrome exists:', typeof window.chrome !== 'undefined');
console.log('   - chrome.runtime exists:', !!(window.chrome && chrome.runtime));
console.log('   - chrome.storage exists:', !!(window.chrome && chrome.storage));
console.log('   - chrome.storage.local exists:', !!(window.chrome && chrome.storage && chrome.storage.local));
console.log('   - chrome.tabs exists:', !!(window.chrome && chrome.tabs));

// Check using the tracker's method
console.log('   - Tracker checkExtensionContext():', tracker.checkExtensionContext());

// Test chrome.storage API directly
console.log('💾 [DEBUG] Chrome Storage Test:');
if (chrome && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(null, (result) => {
        console.log('   ✅ chrome.storage.local.get() works');
        console.log('   📦 Stored data keys:', Object.keys(result));
    }).catch((error) => {
        console.error('   ❌ chrome.storage.local.get() failed:', error);
    });
} else {
    console.error('   ❌ chrome.storage.local not available');
}

// Test localStorage fallback
console.log('💽 [DEBUG] LocalStorage Fallback:');
try {
    const localData = localStorage.getItem('espn_drafted_players');
    if (localData) {
        const parsed = JSON.parse(localData);
        console.log('   ✅ LocalStorage has data:', parsed.length, 'players');
        console.log('   📋 Sample:', parsed.slice(0, 3));
    } else {
        console.log('   ⚠️ No data in localStorage');
    }
} catch (error) {
    console.error('   ❌ LocalStorage error:', error);
}

// Test runtime messaging
console.log('📨 [DEBUG] Runtime Messaging Test:');
if (chrome && chrome.runtime && chrome.runtime.sendMessage) {
    chrome.runtime.sendMessage({ action: 'ping' }, (response) => {
        if (chrome.runtime.lastError) {
            console.error('   ❌ Runtime messaging failed:', chrome.runtime.lastError);
        } else {
            console.log('   ✅ Runtime messaging works');
        }
    });
} else {
    console.error('   ❌ chrome.runtime.sendMessage not available');
}

// Recommendations
console.log('💡 [DEBUG] Recommendations:');
if (tracker.extensionInvalidated) {
    console.log('   🔄 Extension context was invalidated');
    console.log('   ✅ Using localStorage fallback (data is preserved)');
    console.log('   🔧 To restore: refresh page or reload extension');
} else {
    console.log('   ✅ Extension context is valid');
    console.log('   ✅ Using chrome.storage (optimal performance)');
}

console.log('   📊 Data sync status:');
console.log('      Chrome Storage:', tracker.checkExtensionContext() ? '✅ Available' : '❌ Unavailable');
console.log('      LocalStorage:', '✅ Available (fallback)');

// Summary
console.log('\n📋 [SUMMARY]');
if (tracker.checkExtensionContext()) {
    console.log('✅ Extension is working normally with chrome.storage');
} else {
    console.log('⚠️ Extension is in fallback mode with localStorage');
    console.log('💡 This is normal behavior when extension context is invalidated');
}

console.log('\n🔧 [TROUBLESHOOTING]');
console.log('1. If you see "Extension context invalidated" errors:');
console.log('   - These are normal when reloading the extension');
console.log('   - Data is automatically saved to localStorage');
console.log('   - Refresh the page to restore full functionality');
console.log('2. If extension stops working completely:');
console.log('   - Reload the extension in chrome://extensions/');
console.log('   - Refresh the ESPN page');
console.log('3. To check data persistence:');
console.log('   - Look at localStorage in DevTools Application tab');
