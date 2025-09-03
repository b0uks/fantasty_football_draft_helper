// Fantasy Football Draft Tracker - Content Script
// Runs on ESPN fantasy pages to collect drafted players

class ESPNContentScript {
    constructor() {
        this.draftedPlayers = []; // Changed from Set to Array to preserve order
        this.observer = null;
        this.isRunning = false;
        this.extensionInvalidated = false; // Track if extension context is invalidated

        this.init();
    }

    // Check if extension context is still valid
    checkExtensionContext() {
        try {
            return !!(chrome && chrome.runtime && chrome.storage && chrome.storage.local && chrome.tabs);
        } catch (error) {
            console.warn('[Draft Tracker] Error checking extension context:', error);
            return false;
        }
    }

    // Try to restore data from localStorage when extension reconnects
    async tryRestoreFromLocalStorage() {
        try {
            const localData = localStorage.getItem('espn_drafted_players');
            if (localData) {
                const parsedData = JSON.parse(localData);
                if (Array.isArray(parsedData) && parsedData.length > 0) {
                    console.log(`[Draft Tracker] Restoring ${parsedData.length} players from localStorage`);
                    this.draftedPlayers = parsedData;

                    // Try to save back to chrome storage if available
                    if (this.checkExtensionContext()) {
                        try {
                            await chrome.storage.local.set({
                                draftedPlayers: this.draftedPlayers,
                                lastUpdated: new Date().toISOString()
                            });
                            console.log('[Draft Tracker] Successfully restored data to chrome storage');
                        } catch (storageError) {
                            console.warn('[Draft Tracker] Could not save restored data to chrome storage:', storageError);
                        }
                    }
                }
            }
        } catch (error) {
            console.warn('[Draft Tracker] Error restoring from localStorage:', error);
        }
    }

    // Show user-friendly warning when extension context is invalidated
    showExtensionInvalidatedWarning() {
        // Create a visible warning on the page
        const warningDiv = document.createElement('div');
        warningDiv.id = 'draft-tracker-extension-warning';
        warningDiv.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            background: #ff6b6b;
            color: white;
            padding: 12px 16px;
            border-radius: 6px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            z-index: 10000;
            font-family: Arial, sans-serif;
            font-size: 14px;
            max-width: 300px;
            cursor: pointer;
        `;

        warningDiv.innerHTML = `
            <strong>⚠️ Draft Tracker Extension</strong><br>
            Extension was reloaded and needs restart.<br>
            <small style="opacity: 0.9;">Click to dismiss • Refresh page to reconnect</small>
        `;

        // Remove any existing warning
        const existingWarning = document.getElementById('draft-tracker-extension-warning');
        if (existingWarning) {
            existingWarning.remove();
        }

        // Add click to dismiss
        warningDiv.onclick = () => warningDiv.remove();

        // Auto-remove after 10 seconds
        setTimeout(() => {
            if (warningDiv.parentNode) {
                warningDiv.remove();
            }
        }, 10000);

        document.body.appendChild(warningDiv);

        console.warn('[Draft Tracker] Extension context invalidated - showing user warning');
    }

    init() {
        // Listen for messages from popup/background
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            console.log('[Draft Tracker] Received message:', request);

            // Check if extension context is still valid
            if (!this.checkExtensionContext()) {
                if (!this.extensionInvalidated) {
                    console.warn('[Draft Tracker] Message received but extension context invalidated');
                    this.extensionInvalidated = true;
                    this.showExtensionInvalidatedWarning();
                }
                sendResponse({ error: 'Extension context invalidated' });
                return true;
            }

            try {
                switch (request.action) {
                    case 'refreshDrafted':
                        console.log('[Draft Tracker] Refreshing drafted players...');
                        this.collectDraftedPlayers();
                        sendResponse({ success: true, playerCount: this.draftedPlayers.length });
                        break;
                    case 'getDraftedPlayers':
                        const players = this.draftedPlayers;
                        console.log(`[Draft Tracker] Sending ${players.length} players to popup`);
                        sendResponse({ players: players });
                        break;
                    case 'startTracking':
                        console.log('[Draft Tracker] Starting tracking...');
                        this.startTracking();
                        sendResponse({ success: true });
                        break;
                    case 'stopTracking':
                        console.log('[Draft Tracker] Stopping tracking...');
                        this.stopTracking();
                        sendResponse({ success: true });
                        break;
                    default:
                        console.log('[Draft Tracker] Unknown action:', request.action);
                        sendResponse({ error: 'Unknown action' });
                }
            } catch (error) {
                console.error('[Draft Tracker] Error handling message:', error);
                sendResponse({ error: error.message });
            }
            
            return true; // Keep the message channel open for async responses
        });

        // Auto-start if we're on a draft page
        if (this.isDraftPage()) {
            // Try to restore data from localStorage before starting tracking
            this.tryRestoreFromLocalStorage().then(() => {
                this.startTracking();
            });
        }

        // Listen for page navigation
        this.observePageChanges();
    }

    isDraftPage() {
        const url = window.location.href;
        const hasESPN = url.includes('fantasy.espn.com');
        const hasDraft = url.includes('draft');
        const hasElements = this.hasDraftElements();
        
        console.log(`[Draft Tracker] Page check - ESPN: ${hasESPN}, Draft: ${hasDraft}, Elements: ${hasElements}, URL: ${url}`);
        
        return hasESPN && (hasDraft || hasElements);
    }

    hasDraftElements() {
        // Check for common draft page elements
        return document.querySelector('.playerinfo__playername') ||
               document.querySelector('.player__name') ||
               document.querySelector('[class*="playerName"]') ||
               document.querySelector('.draftTable__playerName');
    }

    startTracking() {
        if (this.isRunning) return;

        this.isRunning = true;
        console.log('[Draft Tracker] Starting player tracking...');

        // Initial collection
        this.collectDraftedPlayers();

        // Start mutation observer
        this.startObserver();

        // Periodic refresh (every 30 seconds)
        this.refreshInterval = setInterval(() => {
            this.collectDraftedPlayers();
        }, 30000);
    }

    stopTracking() {
        this.isRunning = false;
        console.log('[Draft Tracker] Stopping player tracking...');

        if (this.observer) {
            this.observer.disconnect();
            this.observer = null;
        }

        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
            this.refreshInterval = null;
        }
    }

    startObserver() {
        if (this.observer) return;

        this.observer = new MutationObserver((mutations) => {
            let hasRelevantChanges = false;

            mutations.forEach(mutation => {
                if (mutation.type === 'childList' || mutation.type === 'characterData') {
                    // Check if new draft pick elements were added
                    mutation.addedNodes?.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            // Check for new pick-message__container elements (actual draft picks)
                            const isDraftPick = (node.matches && node.matches('[class*="pick-message__container"]')) ||
                                              (node.querySelector && node.querySelector('[class*="pick-message__container"]')) ||
                                              (node.className && typeof node.className === 'string' && node.className.includes('pick-message__container'));
                            
                            // Check for new player name elements inside draft picks
                            const hasPlayerInDraftPick = node.querySelector && node.querySelector('[class*="pick-message__container"] .playerinfo__playername');
                            
                            // Check for general player elements but be more selective
                            const generalPlayerSelectors = [
                                '.playerinfo__playername',
                                '.athlete-name',
                                '.PlayerCard__name'
                            ];

                            const hasGeneralPlayer = generalPlayerSelectors.some(selector => {
                                try {
                                    return (node.matches && node.matches(selector)) ||
                                           (node.querySelector && node.querySelector(selector));
                                } catch (e) {
                                    return false;
                                }
                            });

                            if (isDraftPick || hasPlayerInDraftPick || hasGeneralPlayer) {
                                hasRelevantChanges = true;
                                console.log('[Draft Tracker] Detected new draft content:', {
                                    isDraftPick,
                                    hasPlayerInDraftPick,
                                    hasGeneralPlayer,
                                    nodeClass: node.className || 'undefined'
                                });
                            }
                        }
                    });

                    // Also check if existing text changed (for dynamic content)
                    if (mutation.type === 'characterData' && mutation.target.parentNode) {
                        const parent = mutation.target.parentNode;
                        if (parent.className && typeof parent.className === 'string' && (
                            parent.className.includes('player') ||
                            parent.className.includes('name') ||
                            parent.className.includes('athlete')
                        )) {
                            hasRelevantChanges = true;
                        }
                    }
                }
            });

            if (hasRelevantChanges) {
                // Debounce the collection to avoid excessive calls (faster for draft picks)
                clearTimeout(this.collectTimeout);
                this.collectTimeout = setTimeout(() => {
                    console.log('[Draft Tracker] Detected relevant DOM changes, rescanning...');
                    this.collectDraftedPlayers();
                }, 500); // Reduced from 1500ms to 500ms for faster pick detection
            }
        });

        this.observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['class', 'data-player-name']
        });
    }

    observePageChanges() {
        // Watch for navigation changes (SPA routing)
        let currentUrl = window.location.href;

        const urlObserver = new MutationObserver(() => {
            if (window.location.href !== currentUrl) {
                currentUrl = window.location.href;

                if (this.isDraftPage()) {
                    this.startTracking();
                } else {
                    this.stopTracking();
                }
            }
        });

        urlObserver.observe(document.querySelector('head') || document.body, {
            childList: true,
            subtree: true
        });
    }

    collectDraftedPlayers() {
        if (!this.isRunning) return;

        // Check extension context (only show warning once)
        const contextValid = this.checkExtensionContext();
        if (!contextValid && !this.extensionInvalidated) {
            console.warn('[Draft Tracker] Extension context invalidated - switching to fallback mode');
            this.extensionInvalidated = true;
            this.showExtensionInvalidatedWarning();
        } else if (contextValid && this.extensionInvalidated) {
            // Context has been restored!
            console.log('[Draft Tracker] Extension context restored! Switching back to chrome.storage');
            this.extensionInvalidated = false;
            // Try to sync data back to chrome.storage
            this.tryRestoreFromLocalStorage();
        }

        // Log collection start (less verbose in fallback mode)
        if (!this.extensionInvalidated) {
            console.log('[Draft Tracker] Starting player collection...');
        } else {
            console.log('[Draft Tracker] Starting player collection (fallback mode)...');
        }

        let found = 0;
        const newPlayers = []; // Changed from Set to Array to preserve order

        // SAFETY CHECK: Only proceed if we're on a page that looks like it has draft data
        const url = window.location.href;
        const isLikelyDraftPage = url.includes('draft') || url.includes('pick') ||
                                document.querySelectorAll('li[class*="pick-message"]').length > 0 ||
                                document.querySelectorAll('.pick-message__container').length > 0;

        if (!isLikelyDraftPage) {
            console.log('[Draft Tracker] Not on a draft page, skipping collection to prevent false positives');
            // Still save current state but don't add new players
            this.saveToStorage();
            return;
        }

        // METHOD: Collect all draft picks in order they appear in the DOM
        console.log('[Draft Tracker] Collecting draft picks in order...');

        // Get all draft pick containers in document order
        const draftPicks = document.querySelectorAll('li[class*="pick-message__container"], .pick-message__container, li[class*="pick-message"]');
        console.log(`[Draft Tracker] Found ${draftPicks.length} draft pick containers`);

        let foundInResults = false;

        // Process each draft pick in document order
        draftPicks.forEach((pickContainer, pickIndex) => {
            const playerElements = pickContainer.querySelectorAll('.playerinfo__playername');

            playerElements.forEach(element => {
                const playerName = this.normalizePlayerName(element.textContent);

                if (playerName && !this.isExcludedName(playerName)) {
                    // Check if this player is already in our drafted list
                    const alreadyDrafted = this.draftedPlayers.includes(playerName);

                    if (!alreadyDrafted) {
                        found++;
                        foundInResults = true;
                        console.log(`[Draft Tracker] ✅ DRAFTED PLAYER #${this.draftedPlayers.length + newPlayers.length + 1}: ${playerName} (pick ${pickIndex + 1})`);
                    }

                    // Add to new players if not already there
                    if (!newPlayers.includes(playerName)) {
                        newPlayers.push(playerName);
                    }
                }
            });
        });
        
        // If no results found in specific containers, be more careful about general search
        if (!foundInResults) {
            console.log('[Draft Tracker] No players found in draft results containers, checking for round/pick indicators...');
            
            const allPlayerElements = document.querySelectorAll('.playerinfo__playername');
            console.log(`[Draft Tracker] Found ${allPlayerElements.length} total playerinfo__playername elements for careful filtering`);
            
            allPlayerElements.forEach((element, index) => {
                const playerName = this.normalizePlayerName(element.textContent);
                const parentContainer = element.closest('li, tr, div');

                if (parentContainer) {
                    const containerText = parentContainer.textContent || '';
                    const containerHTML = parentContainer.innerHTML || '';
                    const containerClasses = parentContainer.className || '';

                    // Look for indicators that this is a DRAFTED player
                    const hasDraftIndicators = containerText.includes('R1,') ||     // Round 1, Pick X
                                             containerText.includes('R2,') ||     // Round 2, Pick X
                                             containerText.includes('R3,') ||     // etc.
                                             containerText.includes('Round') ||
                                             containerText.includes('Pick') ||
                                             containerHTML.includes('pick-info');

                    const hasClassIndicators = containerClasses.includes('pick-message__container') ||
                                             containerClasses.includes('pick-message') ||
                                             containerClasses.includes('draft-result');

                    const hasDraftIndicatorsComplete = hasDraftIndicators || hasClassIndicators;

                    // Skip if it's clearly available players
                    const isAvailablePlayer = containerText.includes('QUEUE') ||
                                            containerText.includes('Add to Queue') ||
                                            containerClasses.includes('queue') ||
                                            containerClasses.includes('available') ||
                                            containerHTML.includes('queue-item');

                    // DEBUG: Log more details for first few players
                    if (index < 3) {
                        console.log(`[Draft Tracker] Player ${index + 1} DEBUG:`, {
                            playerName,
                            containerTag: parentContainer.tagName,
                            containerClasses,
                            hasDraftIndicators,
                            hasClassIndicators,
                            hasDraftIndicatorsComplete,
                            isAvailablePlayer,
                            containerTextSnippet: containerText.substring(0, 100) + '...',
                            hasPickInfo: containerHTML.includes('pick-info'),
                            hasRoundPattern: /\bR\d+/.test(containerText)
                        });
                    }

                    console.log(`[Draft Tracker] Player ${index + 1}: "${playerName}" - Draft: ${hasDraftIndicatorsComplete}, Available: ${isAvailablePlayer}`);

                    if (hasDraftIndicatorsComplete && !isAvailablePlayer && playerName && !this.isExcludedName(playerName)) {
                        if (!this.draftedPlayers.includes(playerName)) {
                            found++;
                            console.log(`[Draft Tracker] ✅ DRAFTED PLAYER (indicators): ${playerName}`);
                        }
                        if (!newPlayers.includes(playerName)) {
                            newPlayers.push(playerName);
                        }
                    }
                } else {
                    console.log(`[Draft Tracker] Player ${index + 1}: "${playerName}" - NO PARENT CONTAINER FOUND`);
                }
            });
        }

        // ALTERNATIVE METHOD: Look for the specific draft list structure you showed
        if (newPlayers.length === 0) {
            console.log('[Draft Tracker] Trying specific draft list structure...');
            
            // Target the specific structure from your HTML: <ul class="jsx-..."><li class="...pick-message__container">
            const draftListItems = document.querySelectorAll('ul li.pick-message__container .playerinfo__playername, ul li[class*="pick"] .playerinfo__playername');
            console.log(`[Draft Tracker] Found ${draftListItems.length} players in draft list structure`);
            
            draftListItems.forEach(element => {
                const playerName = this.normalizePlayerName(element.textContent);
                
                if (playerName && !this.isExcludedName(playerName)) {
                    if (!this.draftedPlayers.includes(playerName)) {
                        found++;
                        console.log(`[Draft Tracker] Found DRAFTED player from list structure: ${playerName}`);
                    }
                    if (!newPlayers.includes(playerName)) {
                        newPlayers.push(playerName);
                    }
                }
            });
        }

        // SIMPLE FALLBACK: If still no players, just get ALL playerinfo__playername (as you requested)
        if (newPlayers.length === 0) {
            console.log('[Draft Tracker] No players found, using simple fallback - getting ALL players...');

            const simpleElements = document.querySelectorAll('.playerinfo__playername');
            console.log(`[Draft Tracker] Simple fallback found ${simpleElements.length} elements`);

            simpleElements.forEach(element => {
                const playerName = this.normalizePlayerName(element.textContent);
                if (playerName && !this.isExcludedName(playerName)) {
                    if (!this.draftedPlayers.includes(playerName)) {
                        found++;
                        console.log(`[Draft Tracker] 🔥 FALLBACK adding: ${playerName}`);
                    }
                    if (!newPlayers.includes(playerName)) {
                        newPlayers.push(playerName);
                    }
                }
            });
        }

        // LAST RESORT: Try other selectors
        if (newPlayers.length === 0) {
            console.log('[Draft Tracker] Still no players, trying other selectors...');

            const fallbackSelectors = [
                '.player__name',
                '.player-name',
                '.athlete-name',
                '.PlayerCard__name',
                '.draft-player-name',
                '[data-player-name]',
                '.draftTable__playerName'
            ];

            fallbackSelectors.forEach((selector, index) => {
                try {
                    const elements = document.querySelectorAll(selector);
                    console.log(`[Draft Tracker] Fallback selector ${index + 1} "${selector}": ${elements.length} elements`);

                    elements.forEach(element => {
                        const playerName = this.normalizePlayerName(element.textContent);

                        if (playerName && !this.isExcludedName(playerName)) {
                            if (!this.draftedPlayers.includes(playerName)) {
                                found++;
                                console.log(`[Draft Tracker] Found new player (fallback): ${playerName} (selector: ${selector})`);
                            }
                            if (!newPlayers.includes(playerName)) {
                                newPlayers.push(playerName);
                            }
                        }
                    });
                } catch (error) {
                    console.warn(`[Draft Tracker] Error with fallback selector "${selector}":`, error);
                }
            });
        }

        // Update our tracked players
        const previousCount = this.draftedPlayers.length;
        this.draftedPlayers = newPlayers;

        // Save to extension storage
        this.saveToStorage();

        console.log(`[Draft Tracker] Scan complete: +${found} new → ${this.draftedPlayers.length} total players`);
        
        if (this.draftedPlayers.length > 0) {
            console.log(`[Draft Tracker] Current players:`, this.draftedPlayers);
        }

        // Notify popup if new players were found
        if (found > 0) {
            console.log(`[Draft Tracker] 🚨 NEW DRAFT PICKS DETECTED! ${found} new players`);
            
            // Try to notify popup about new picks
            if (!this.extensionInvalidated && chrome && chrome.runtime && chrome.runtime.sendMessage) {
                try {
                    chrome.runtime.sendMessage({
                        action: 'newPlayersDetected',
                        count: found,
                        total: this.draftedPlayers.length,
                        newPlayers: this.draftedPlayers.slice(-found) // Last 'found' players
                    });
                } catch (error) {
                    if (error.message && error.message.includes('Extension context invalidated')) {
                        console.warn('[Draft Tracker] Extension context invalidated - cannot notify popup');
                        this.extensionInvalidated = true;
                    } else {
                        console.log('[Draft Tracker] Could not notify popup:', error);
                    }
                }
            } else {
                console.log('[Draft Tracker] Skipping popup notification (extension context invalidated)');
            }
        }
    }

    findPlayersByPattern(playersSet) {
        // Look for text patterns that might indicate player names
        const textNodes = this.getTextNodes(document.body);
        const playerNamePattern = /^[A-Z][a-z]+\s+[A-Z][a-z]+(\s+[A-Z][a-z]*)*$/; // First Last or First Middle Last
        
        textNodes.forEach(node => {
            const text = node.textContent.trim();
            if (playerNamePattern.test(text) && text.length > 4 && text.length < 50) {
                if (!this.isExcludedName(text)) {
                    const normalized = this.normalizePlayerName(text);
                    if (normalized && !playersSet.has(normalized)) {
                        console.log(`[Draft Tracker] Found player by pattern: ${normalized}`);
                        playersSet.add(normalized);
                    }
                }
            }
        });
    }

    getTextNodes(element) {
        const textNodes = [];
        const walker = document.createTreeWalker(
            element,
            NodeFilter.SHOW_TEXT,
            null,
            false
        );
        
        let node;
        while (node = walker.nextNode()) {
            if (node.textContent.trim() && node.parentNode.tagName !== 'SCRIPT' && node.parentNode.tagName !== 'STYLE') {
                textNodes.push(node);
            }
        }
        return textNodes;
    }

    normalizePlayerName(name) {
        if (!name) return '';

        return name
            .replace(/\s+/g, ' ')  // Normalize whitespace
            .trim()
            .replace(/^(Round|Pick|Team|Bye|Pos)$/i, '')  // Remove headers
            .replace(/\([^)]*\)/g, '')  // Remove parentheses content
            .replace(/[^\w\s\-\.\']/g, '')  // Keep only letters, spaces, hyphens, dots, apostrophes
            .trim();
    }

    isExcludedName(name) {
        if (!name) return true;

        const excluded = [
            'Round', 'Pick', 'Team', 'Bye', 'Pos', 'Position',
            'Player', 'Name', 'Status', 'Rank', 'Points', 'Projected',
            'Draft', 'ESPN', 'Fantasy', 'Football', 'Add', 'Remove',
            'Available', 'Roster', 'Waiver', 'Trade', 'League',
            'Schedule', 'Standings', 'Scoring', 'Settings', 'News',
            'Stats', 'Research', 'More', 'Less', 'View', 'Show',
            'Hide', 'Sort', 'Filter', 'Search', 'All', 'None',
            'Today', 'Week', 'Season', 'Game', 'Time', 'Date',
            'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
            // Team names (common problematic ones)
            'Cardinals', 'Falcons', 'Ravens', 'Bills', 'Panthers', 'Bears', 'Bengals',
            'Browns', 'Cowboys', 'Broncos', 'Lions', 'Packers', 'Texans', 'Colts',
            'Jaguars', 'Chiefs', 'Raiders', 'Chargers', 'Rams', 'Dolphins', 'Vikings',
            'Patriots', 'Saints', 'Giants', 'Jets', 'Eagles', 'Steelers', 'Commanders',
            'Washington Commanders', 'San Francisco', 'Seattle', 'Tampa Bay', 'Titans',
            // Common website text
            'Privacy Rights', 'California Privacy', 'Terms of Service', 'Cookie Policy',
            'Too Many Cooks', 'In The Kitchen', 'Contact Us', 'Help Center',
            'Sign In', 'Sign Out', 'Log In', 'Register', 'Subscribe',
            'Advertisement', 'Sponsored', 'Premium', 'Upgrade', 'Pro',
            // Draft-specific text
            'Auto Pick', 'Manual Pick', 'Time Remaining', 'On The Clock',
            'Draft Board', 'My Team', 'Other Teams', 'Available Players',
            'Trade Proposals', 'Waiver Claims', 'Free Agents',
            // Common phrases
            'Get Started', 'Learn More', 'See All', 'View Details',
            'Click Here', 'Read More', 'Show More', 'Load More'
        ];

        const nameLower = name.toLowerCase();

        // Check exclusion list (exact matches or contains)
        if (excluded.some(excluded => 
            nameLower === excluded.toLowerCase() || 
            nameLower.includes(excluded.toLowerCase())
        )) {
            return true;
        }

        // Too short or too long
        if (name.length < 3 || name.length > 40) {
            return true;
        }

        // Just numbers or special characters
        if (/^\d+$/.test(name) || /^[\W_]+$/.test(name)) {
            return true;
        }

        // Contains too many non-alphabetic characters (likely not a name)
        const alphaChars = (name.match(/[a-zA-Z]/g) || []).length;
        const totalChars = name.length;
        if (alphaChars / totalChars < 0.6) { // Less than 60% letters
            return true;
        }

        // Contains common website/UI text patterns
        const uiPatterns = [
            /\b(click|tap|press|select|choose)\b/i,
            /\b(page|site|website|link|url)\b/i,
            /\b(copyright|©|®|™)\b/i,
            /\b(inc|llc|corp|company)\b/i,
            /\b(rights|reserved|policy)\b/i,
            /\b(version|update|new|latest)\b/i
        ];

        if (uiPatterns.some(pattern => pattern.test(name))) {
            return true;
        }

        // Must look like an actual person's name (First Last or First Middle Last)
        const nameParts = name.trim().split(/\s+/);
        if (nameParts.length < 2) {
            return true; // Names should have at least first and last
        }

        // Each part should start with a capital letter (typical of names)
        const hasProperCapitalization = nameParts.every(part => 
            part.length > 0 && /^[A-Z]/.test(part)
        );
        
        if (!hasProperCapitalization) {
            return true;
        }

        // Check for very common non-name patterns
        if (/\b(and|or|the|in|on|at|to|for|with|by)\b/i.test(name)) {
            return true;
        }

        // Common UI text patterns
        if (/^(click|select|choose|enter|submit|cancel|close|open|save|edit|delete|update)$/i.test(name)) {
            return true;
        }

        // ESPN-specific UI elements
        if (/^(auto|manual|snake|linear|live|offline|online)$/i.test(name)) {
            return true;
        }

        return false;
    }

    async saveToStorage() {
        // Check if extension context is still valid
        const contextValid = this.checkExtensionContext();

        if (!contextValid) {
            if (!this.extensionInvalidated) {
                console.warn('[Draft Tracker] Extension context invalidated - falling back to localStorage only');
                this.extensionInvalidated = true;
                this.showExtensionInvalidatedWarning();
            }
            // Fall back to localStorage only (quiet operation)
            try {
                localStorage.setItem('espn_drafted_players', JSON.stringify(this.draftedPlayers));
                // Only log occasionally to reduce noise
                if (Math.random() < 0.1) { // Log ~10% of the time
                    console.log('[Draft Tracker] Saved to localStorage (fallback mode)');
                }
            } catch (localError) {
                console.error('[Draft Tracker] Failed to save to localStorage:', localError);
            }
            return;
        }

        try {
            console.log('[Draft Tracker] Attempting to save to chrome.storage...');
            await chrome.storage.local.set({
                draftedPlayers: this.draftedPlayers,
                lastUpdated: new Date().toISOString()
            });
            console.log('[Draft Tracker] Successfully saved to chrome.storage');

            // Also save to localStorage as backup for the page
            localStorage.setItem('espn_drafted_players', JSON.stringify(this.draftedPlayers));
        } catch (error) {
            console.error('[Draft Tracker] Error saving to storage:', error);

            // Check if context became invalid during the call
            const contextStillValid = this.checkExtensionContext();

            // Handle extension context invalidated error specifically
            if (error.message && error.message.includes('Extension context invalidated')) {
                if (!this.extensionInvalidated) {
                    console.warn('[Draft Tracker] Extension context invalidated during save operation - switching to localStorage mode');
                    this.extensionInvalidated = true;
                    this.showExtensionInvalidatedWarning();
                }

                // Try to save to localStorage as fallback
                try {
                    localStorage.setItem('espn_drafted_players', JSON.stringify(this.draftedPlayers));
                    console.log('[Draft Tracker] Saved to localStorage after context invalidation');
                } catch (localError) {
                    console.error('[Draft Tracker] Failed to save to localStorage after context invalidation:', localError);
                }
            } else if (!contextStillValid) {
                // Context became invalid but error message doesn't match
                if (!this.extensionInvalidated) {
                    console.warn('[Draft Tracker] Extension context lost during save - switching to localStorage mode');
                    this.extensionInvalidated = true;
                    this.showExtensionInvalidatedWarning();
                }

                try {
                    localStorage.setItem('espn_drafted_players', JSON.stringify(this.draftedPlayers));
                    console.log('[Draft Tracker] Saved to localStorage after context loss');
                } catch (localError) {
                    console.error('[Draft Tracker] Failed to save to localStorage after context loss:', localError);
                }
            } else {
                // For other errors, still try localStorage as fallback
                console.warn('[Draft Tracker] Chrome storage failed with unknown error - falling back to localStorage');
                try {
                    localStorage.setItem('espn_drafted_players', JSON.stringify(this.draftedPlayers));
                    console.log('[Draft Tracker] Saved to localStorage as fallback for other error');
                } catch (localError) {
                    console.error('[Draft Tracker] Failed to save to localStorage for other error:', localError);
                }
            }
        }
    }

    // Utility method to get current drafted players
    getDraftedPlayers() {
        return this.draftedPlayers;
    }

    // Debug helper method - call from console
    debugPlayerDetection() {
        console.log('[Draft Tracker] DEBUG: Starting comprehensive page scan...');
        console.log('[Draft Tracker] Current URL:', window.location.href);
        console.log('[Draft Tracker] Is draft page?', this.isDraftPage());
        console.log('[Draft Tracker] Is running?', this.isRunning);
        
        // Test all selectors
        const selectors = [
            '.playerinfo__playername',
            '.player__name',
            '.player-name',
            '.draftTable__playerName',
            '[class*="playerName"]',
            '[class*="PlayerName"]',
            '.player-column__athlete',
            '.athlete-name',
            '.PlayerCard__name',
            'tr td:nth-child(2)',
            '.player a',
            'a[href*="player"]'
        ];

        selectors.forEach((selector, index) => {
            try {
                const elements = document.querySelectorAll(selector);
                console.log(`[Draft Tracker] DEBUG Selector ${index + 1}: "${selector}" found ${elements.length} elements`);
                if (elements.length > 0 && elements.length < 20) { // Don't spam if too many
                    elements.forEach((el, i) => {
                        console.log(`  ${i + 1}: "${el.textContent?.trim()}" (tag: ${el.tagName})`);
                    });
                }
            } catch (error) {
                console.warn(`[Draft Tracker] DEBUG Error with selector "${selector}":`, error);
            }
        });

        // Force a collection run
        this.collectDraftedPlayers();
        
        console.log('[Draft Tracker] DEBUG: Current tracked players:', this.draftedPlayers);
        return {
            url: window.location.href,
            isDraftPage: this.isDraftPage(),
            isRunning: this.isRunning,
            playerCount: this.draftedPlayers.length,
            players: this.draftedPlayers
        };
    }
}

// Initialize content script
const contentScript = new ESPNContentScript();

// Export for debugging
window.draftTracker = contentScript;
