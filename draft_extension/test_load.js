// Test script to check if extension loads properly
// Run this in Chrome DevTools console

console.log('🧪 [TEST] Testing extension loading...');

// Test 1: Check if we're on a supported page
const isSupportedPage = window.location.href.includes('fantasy.espn.com');
console.log(`📄 [TEST 1] On supported page: ${isSupportedPage ? '✅ YES' : '❌ NO'}`);

// Test 2: Check if chrome APIs are available
const chromeAvailable = typeof chrome !== 'undefined';
console.log(`🌐 [TEST 2] Chrome APIs available: ${chromeAvailable ? '✅ YES' : '❌ NO'}`);

// Test 3: Check if runtime is available
const runtimeAvailable = chromeAvailable && chrome.runtime;
console.log(`⚙️ [TEST 3] Runtime API available: ${runtimeAvailable ? '✅ YES' : '❌ NO'}`);

// Test 4: Check if storage is available
const storageAvailable = chromeAvailable && chrome.storage && chrome.storage.local;
console.log(`💾 [TEST 4] Storage API available: ${storageAvailable ? '✅ YES' : '❌ NO'}`);

// Test 5: Check if scripting is available
const scriptingAvailable = chromeAvailable && chrome.scripting;
console.log(`💉 [TEST 5] Scripting API available: ${scriptingAvailable ? '✅ YES' : '❌ NO'}`);

// Test 6: Check if tabs API is available
const tabsAvailable = chromeAvailable && chrome.tabs;
console.log(`📑 [TEST 6] Tabs API available: ${tabsAvailable ? '✅ YES' : '❌ NO'}`);

// Test 7: Check if contextMenus is available
const contextMenusAvailable = chromeAvailable && chrome.contextMenus;
console.log(`📋 [TEST 7] ContextMenus API available: ${contextMenusAvailable ? '✅ YES' : '❌ NO'}`);

// Test 8: Check manifest
let manifestVersion = 'Unknown';
if (runtimeAvailable && chrome.runtime.getManifest) {
    const manifest = chrome.runtime.getManifest();
    manifestVersion = manifest.version || 'Unknown';
}
console.log(`📋 [TEST 8] Manifest version: ${manifestVersion}`);

// Test 9: Check extension ID
let extensionId = 'Unknown';
if (runtimeAvailable && chrome.runtime.id) {
    extensionId = chrome.runtime.id;
}
console.log(`🆔 [TEST 9] Extension ID: ${extensionId}`);

// Test 10: Check if content script loaded
const contentScriptLoaded = typeof window.draftTracker !== 'undefined';
console.log(`📜 [TEST 10] Content script loaded: ${contentScriptLoaded ? '✅ YES' : '❌ NO'}`);

if (contentScriptLoaded) {
    console.log(`📊 [TEST 10a] Drafted players count: ${window.draftTracker.getDraftedPlayers().length}`);
}

// Summary
console.log('\n📊 [SUMMARY] Extension Loading Test Results:');
const passedTests = [
    isSupportedPage,
    chromeAvailable,
    runtimeAvailable,
    storageAvailable,
    scriptingAvailable,
    tabsAvailable,
    contextMenusAvailable,
    manifestVersion !== 'Unknown',
    extensionId !== 'Unknown',
    contentScriptLoaded
].filter(Boolean).length;

console.log(`✅ Passed: ${passedTests}/10 tests`);

if (passedTests < 10) {
    console.log('\n❌ [ISSUES FOUND]:');
    if (!isSupportedPage) console.log('  - Not on ESPN fantasy page');
    if (!chromeAvailable) console.log('  - Chrome APIs not available');
    if (!runtimeAvailable) console.log('  - Runtime API not available');
    if (!storageAvailable) console.log('  - Storage API not available');
    if (!scriptingAvailable) console.log('  - Scripting API not available');
    if (!tabsAvailable) console.log('  - Tabs API not available');
    if (!contextMenusAvailable) console.log('  - ContextMenus API not available');
    if (manifestVersion === 'Unknown') console.log('  - Cannot read manifest');
    if (extensionId === 'Unknown') console.log('  - Cannot get extension ID');
    if (!contentScriptLoaded) console.log('  - Content script not loaded');
}

console.log('\n💡 [NEXT STEPS]:');
if (!contentScriptLoaded) {
    console.log('  1. Check Chrome DevTools Console for content script errors');
    console.log('  2. Verify manifest.json permissions are correct');
    console.log('  3. Try reloading the extension in chrome://extensions/');
    console.log('  4. Check if content script file exists and is valid');
}
if (passedTests === 10) {
    console.log('  🎉 Extension appears to be loading correctly!');
}
