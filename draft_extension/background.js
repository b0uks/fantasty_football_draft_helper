// Fantasy Football Draft Tracker - Background Service Worker

class DraftTrackerBackground {
    constructor() {
        this.init();
    }

    init() {
        // Handle extension installation
        chrome.runtime.onInstalled.addListener((details) => {
            if (details.reason === 'install') {
                this.initializeStorage();
                this.createContextMenu();
            }
        });

        // Handle messages from content scripts and popup
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            this.handleMessage(request, sender, sendResponse);
            return true; // Keep message channel open for async responses
        });

        // Handle extension icon clicks
        chrome.action.onClicked.addListener((tab) => {
            this.handleIconClick(tab);
        });

        console.log('[Draft Tracker] Background service worker initialized');
    }

    updateBadge(count) {
        try {
            if (count > 0) {
                chrome.action.setBadgeText({ text: count.toString() });
                chrome.action.setBadgeBackgroundColor({ color: '#4CAF50' }); // Green
            } else {
                chrome.action.setBadgeText({ text: '' });
            }
        } catch (error) {
            console.error('[Draft Tracker] Error updating badge:', error);
        }
    }

    async initializeStorage() {
        try {
            const result = await chrome.storage.local.get(['draftedPlayers', 'depthCharts', 'settings']);

            // Initialize with empty arrays/objects if not exists
            const data = {
                draftedPlayers: result.draftedPlayers || [],
                depthCharts: result.depthCharts || {},
                settings: result.settings || {
                    autoRefresh: true,
                    refreshInterval: 30,
                    notifications: true,
                    leagueId: null
                }
            };

            await chrome.storage.local.set(data);
            console.log('[Draft Tracker] Storage initialized');
        } catch (error) {
            console.error('[Draft Tracker] Error initializing storage:', error);
        }
    }

    createContextMenu() {
        try {
            chrome.contextMenus.create({
                id: 'refresh-drafted',
                title: 'Refresh Drafted Players',
                contexts: ['page'],
                documentUrlPatterns: ['https://fantasy.espn.com/*']
            });

            chrome.contextMenus.create({
                id: 'clear-drafted',
                title: 'Clear Drafted Players',
                contexts: ['page']
            });

            chrome.contextMenus.onClicked.addListener((info, tab) => {
                this.handleContextMenuClick(info, tab);
            });
        } catch (error) {
            console.error('[Draft Tracker] Error creating context menu:', error);
        }
    }

    async handleMessage(request, sender, sendResponse) {
        try {
            switch (request.action) {
                case 'getDraftedPlayers':
                    const result = await chrome.storage.local.get(['draftedPlayers']);
                    sendResponse({ players: result.draftedPlayers || [] });
                    break;

                case 'saveDraftedPlayers':
                    await chrome.storage.local.set({
                        draftedPlayers: request.players,
                        lastUpdated: new Date().toISOString()
                    });
                    sendResponse({ success: true });
                    break;

                case 'newPlayersDetected':
                    console.log(`[Draft Tracker] Background: ${request.count} new players detected!`);
                    // Could notify popup here if it's open, show badge, etc.
                    this.updateBadge(request.total);
                    sendResponse({ success: true });
                    break;

                case 'depthChartsUpdated':
                    console.log(`[Draft Tracker] Background: ${request.markedCount} players marked as drafted in depth charts`);
                    // Update badge with total drafted count
                    this.updateBadge(request.totalDrafted);
                    sendResponse({ success: true });
                    break;

                case 'getDepthCharts':
                    const depthResult = await chrome.storage.local.get(['depthCharts']);
                    sendResponse({ depthCharts: depthResult.depthCharts || {} });
                    break;

                case 'saveDepthCharts':
                    await chrome.storage.local.set({ depthCharts: request.depthCharts });
                    sendResponse({ success: true });
                    break;

                case 'getSettings':
                    const settingsResult = await chrome.storage.local.get(['settings']);
                    sendResponse({ settings: settingsResult.settings || {} });
                    break;

                case 'saveSettings':
                    await chrome.storage.local.set({ settings: request.settings });
                    sendResponse({ success: true });
                    break;

                case 'exportData':
                    const exportData = await this.getExportData();
                    sendResponse({ data: exportData });
                    break;

                case 'importData':
                    await this.importData(request.data);
                    sendResponse({ success: true });
                    break;

                default:
                    sendResponse({ error: 'Unknown action' });
            }
        } catch (error) {
            console.error('[Draft Tracker] Error handling message:', error);
            sendResponse({ error: error.message });
        }
    }

    handleIconClick(tab) {
        // Open popup when icon is clicked
        chrome.action.openPopup();
    }

    async handleContextMenuClick(info, tab) {
        switch (info.menuItemId) {
            case 'refresh-drafted':
                if (tab && tab.url.includes('fantasy.espn.com')) {
                    await chrome.tabs.sendMessage(tab.id, { action: 'refreshDrafted' });
                    this.showNotification('Drafted players refreshed!');
                }
                break;

            case 'clear-drafted':
                const confirmed = await this.confirmAction('Clear all drafted players?');
                if (confirmed) {
                    await chrome.storage.local.set({ draftedPlayers: [] });
                    this.showNotification('Drafted players cleared!');
                }
                break;
        }
    }

    async confirmAction(message) {
        // For now, just return true. In a real extension, you'd show a confirmation dialog
        return true;
    }

    showNotification(message) {
        try {
            chrome.notifications.create({
                type: 'basic',
                iconUrl: 'icons/icon128.png',
                title: 'Draft Tracker',
                message: message
            });
        } catch (error) {
            console.error('[Draft Tracker] Error showing notification:', error);
        }
    }

    async getExportData() {
        const data = await chrome.storage.local.get([
            'draftedPlayers',
            'depthCharts',
            'settings',
            'lastUpdated'
        ]);

        return {
            version: '1.0',
            exportedAt: new Date().toISOString(),
            data: data
        };
    }

    async importData(importData) {
        try {
            if (importData.version && importData.data) {
                await chrome.storage.local.set(importData.data);
                console.log('[Draft Tracker] Data imported successfully');
            } else {
                throw new Error('Invalid import data format');
            }
        } catch (error) {
            console.error('[Draft Tracker] Error importing data:', error);
            throw error;
        }
    }

    // Utility method to update depth charts with drafted status
    async updateDepthChartsWithDrafted() {
        try {
            const [draftedResult, depthResult] = await Promise.all([
                chrome.storage.local.get(['draftedPlayers']),
                chrome.storage.local.get(['depthCharts'])
            ]);

            const draftedPlayers = new Set(draftedResult.draftedPlayers || []);
            const depthCharts = depthResult.depthCharts || {};

            // Update drafted status in depth charts
            Object.keys(depthCharts).forEach(teamKey => {
                if (Array.isArray(depthCharts[teamKey])) {
                    depthCharts[teamKey].forEach(player => {
                        player.drafted = draftedPlayers.has(player.player);
                    });
                }
            });

            await chrome.storage.local.set({ depthCharts });
            console.log('[Draft Tracker] Depth charts updated with drafted status');
        } catch (error) {
            console.error('[Draft Tracker] Error updating depth charts:', error);
        }
    }
}

// Initialize background script
new DraftTrackerBackground();
