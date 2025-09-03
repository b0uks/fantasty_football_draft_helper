// Fantasy Football Draft Tracker - Popup Script

class DraftTracker {
    constructor() {
        this.draftedPlayers = [];
        this.depthCharts = {};
        this.rankingLists = {};
        this.currentRankingList = '';
        this.currentTab = 'drafted';

        this.init();
    }

    async init() {
        await this.loadData();
        this.bindEvents();
        this.renderCurrentTab();
        this.updateDraftedCount();
        
        // Check if content script is available on ESPN page
        await this.checkContentScriptConnection();
    }

    async checkContentScriptConnection() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (tab && tab.url.includes('fantasy.espn.com')) {
                console.log('[Draft Tracker] Checking content script connection...');
                
                // First check if content script is already working
                const isWorking = await this.testContentScriptConnection(tab.id);
                
                if (!isWorking) {
                    console.log('[Draft Tracker] ⚠️ Content script not available, auto-injecting...');
                    await this.injectContentScript(tab.id);
                } else {
                    console.log('[Draft Tracker] ✅ Content script is already connected');
                }
            }
        } catch (error) {
            console.log('[Draft Tracker] Error checking content script:', error);
        }
    }

    async testContentScriptConnection(tabId) {
        try {
            const response = await chrome.tabs.sendMessage(tabId, { action: 'getDraftedPlayers' });
            return true;
        } catch (error) {
            return false;
        }
    }

    async injectContentScript(tabId) {
        try {
            // Check if scripting API is available
            if (!chrome.scripting || !chrome.scripting.executeScript) {
                console.error('[Draft Tracker] chrome.scripting API not available');
                return false;
            }

            // Inject content script
            await chrome.scripting.executeScript({
                target: { tabId: tabId },
                files: ['content.js']
            });

            console.log('[Draft Tracker] ✅ Content script injected, waiting for initialization...');

            // Wait for content script to initialize
            await new Promise(resolve => setTimeout(resolve, 2000));

            // Test connection after injection
            const isWorking = await this.testContentScriptConnection(tabId);

            if (isWorking) {
                console.log('[Draft Tracker] ✅ Content script is now responsive');
            } else {
                console.log('[Draft Tracker] ⚠️ Content script injected but not responding');
            }

            return isWorking;
        } catch (injectError) {
            console.error('[Draft Tracker] ❌ Failed to inject content script:', injectError);

            // Handle extension context invalidated error
            if (injectError.message && injectError.message.includes('Extension context invalidated')) {
                console.warn('[Draft Tracker] Extension context invalidated during content script injection');
                alert('Extension was reloaded. Please refresh the page and try again.');
                return false;
            }

            return false;
        }
    }

    async loadData() {
        try {
            // Load all data from storage
            const result = await chrome.storage.local.get(['draftedPlayers', 'depthCharts', 'rankingLists', 'depthChartVersion']);
            this.draftedPlayers = result.draftedPlayers || [];
            this.rankingLists = result.rankingLists || {};

            // Check if we need to clear old depth charts (force refresh for skill positions only)
            const currentVersion = '2.0_skill_positions_only';
            if (result.depthChartVersion !== currentVersion) {
                console.log('[Draft Tracker] Clearing old depth charts, loading skill positions only...');
                await chrome.storage.local.remove(['depthCharts', 'depthChartVersion']);
                await this.loadDepthCharts();
                await chrome.storage.local.set({ depthChartVersion: currentVersion });
            } else if (result.depthCharts && Object.keys(result.depthCharts).length > 0) {
                this.depthCharts = result.depthCharts;
                this.updateDraftedStatus();
            } else {
                await this.loadDepthCharts();
                await chrome.storage.local.set({ depthChartVersion: currentVersion });
            }

            // Populate selectors
            this.populateTeamSelector();
            this.populateRankingSelector();
        } catch (error) {
            console.error('Error loading data:', error);
        }
    }

    async loadDepthCharts() {
        try {
            // Try to fetch depth charts from the extension's data
            const response = await fetch(chrome.runtime.getURL('data/depth_charts.json'));
            if (response.ok) {
                this.depthCharts = await response.json();
                this.updateDraftedStatus();
                await chrome.storage.local.set({ depthCharts: this.depthCharts });
                
                // Count total players and positions for verification
                let totalPlayers = 0;
                const positionCounts = {};
                Object.values(this.depthCharts).forEach(teamData => {
                    if (Array.isArray(teamData)) {
                        teamData.forEach(player => {
                            totalPlayers++;
                            positionCounts[player.position] = (positionCounts[player.position] || 0) + 1;
                        });
                    }
                });
                
                console.log(`[Draft Tracker] Loaded skill-position depth charts for ${Object.keys(this.depthCharts).length} teams`);
                console.log(`[Draft Tracker] Total players: ${totalPlayers}, Positions: ${Object.keys(positionCounts).join(', ')}`);
            }
        } catch (error) {
            console.error('Error loading depth charts:', error);
            this.depthCharts = {};
        }
    }

    checkForNonSkillPositions(depthCharts) {
        const skillPositions = new Set(['QB', 'RB', 'WR', 'TE']);
        
        for (const teamData of Object.values(depthCharts)) {
            if (Array.isArray(teamData)) {
                for (const player of teamData) {
                    if (!skillPositions.has(player.position)) {
                        return true; // Found non-skill position
                    }
                }
            }
        }
        return false; // All positions are skill positions
    }

    updateDraftedStatus() {
        // Mark players as drafted based on our drafted players list
        const draftedSet = new Set(this.draftedPlayers.map(name => name.toLowerCase()));
        
        Object.keys(this.depthCharts).forEach(teamKey => {
            if (Array.isArray(this.depthCharts[teamKey])) {
                this.depthCharts[teamKey].forEach(player => {
                    const playerNameLower = player.player.toLowerCase();
                    player.drafted = draftedSet.has(playerNameLower);
                });
            }
        });
        
        console.log(`[Draft Tracker] Updated drafted status for ${this.draftedPlayers.length} drafted players`);
    }

    populateTeamSelector() {
        const teamSelect = document.getElementById('team-select');
        if (!teamSelect || Object.keys(this.depthCharts).length === 0) return;

        // Clear existing options except "All Teams"
        teamSelect.innerHTML = '<option value="">All Teams</option>';

        // Add team options
        const teamNames = Object.keys(this.depthCharts).map(key => {
            const players = this.depthCharts[key];
            return players.length > 0 ? players[0].team : '';
        }).filter(Boolean).sort();

        teamNames.forEach(teamName => {
            const option = document.createElement('option');
            option.value = teamName;
            option.textContent = teamName;
            teamSelect.appendChild(option);
        });

        console.log(`[Draft Tracker] Populated team selector with ${teamNames.length} teams`);
    }

    bindEvents() {
        // Tab switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });

        // Drafted players search
        document.getElementById('drafted-search').addEventListener('input', (e) => {
            this.searchDraftedPlayers(e.target.value);
        });

        document.getElementById('clear-search').addEventListener('click', () => {
            document.getElementById('drafted-search').value = '';
            this.searchDraftedPlayers('');
        });

        // Drafted players controls
        document.getElementById('refresh-drafted').addEventListener('click', () => {
            this.refreshDraftedPlayers();
        });

        document.getElementById('clear-drafted').addEventListener('click', () => {
            this.clearDraftedPlayers();
        });

        document.getElementById('export-drafted').addEventListener('click', () => {
            this.exportDraftedPlayers();
        });

        // Depth chart filters
        document.getElementById('team-select').addEventListener('change', () => {
            this.renderDepthCharts();
        });

        document.getElementById('position-filter').addEventListener('change', () => {
            this.renderDepthCharts();
        });

        document.getElementById('show-drafted').addEventListener('change', () => {
            this.renderDepthCharts();
        });

        document.getElementById('show-available').addEventListener('change', () => {
            this.renderDepthCharts();
        });

        // Search functionality
        document.getElementById('player-search').addEventListener('input', (e) => {
            this.searchPlayers(e.target.value);
        });

        document.getElementById('search-btn').addEventListener('click', () => {
            const query = document.getElementById('player-search').value;
            this.searchPlayers(query);
        });

        // Rankings functionality
        const rankingListSelect = document.getElementById('ranking-list-select');
        console.log('[Draft Tracker] Ranking list select element:', rankingListSelect);
        if (rankingListSelect) {
            rankingListSelect.addEventListener('change', (e) => {
                this.selectRankingList(e.target.value);
            });
        }

        const addRankingListBtn = document.getElementById('add-ranking-list');
        console.log('[Draft Tracker] Add ranking list button:', addRankingListBtn);
        if (addRankingListBtn) {
            addRankingListBtn.addEventListener('click', () => {
                this.createNewRankingList();
            });
        }

        const importCsvBtn = document.getElementById('import-csv');
        console.log('[Draft Tracker] Import CSV button:', importCsvBtn);
        if (importCsvBtn) {
            importCsvBtn.addEventListener('click', () => {
                console.log('[Draft Tracker] Import CSV button clicked');
                this.showImportModal();
            });
        } else {
            console.error('[Draft Tracker] Could not find import-csv button');
            alert('ERROR: Could not find Import CSV button!');
        }

        document.getElementById('export-rankings').addEventListener('click', () => {
            this.exportRankings();
        });

        document.getElementById('save-ranking-list').addEventListener('click', () => {
            this.saveCurrentRankingList();
        });

        document.getElementById('delete-ranking-list').addEventListener('click', () => {
            this.deleteCurrentRankingList();
        });

        document.getElementById('ranking-position-filter').addEventListener('change', () => {
            this.renderRankings();
        });

        document.getElementById('ranking-team-filter').addEventListener('change', () => {
            this.renderRankings();
        });

        // Recommendations functionality
        const recRankingList = document.getElementById('rec-ranking-list');
        if (recRankingList) {
            recRankingList.addEventListener('change', () => {
                this.renderRecommendations();
            });
        }

        const recPositionFilter = document.getElementById('rec-position-filter');
        if (recPositionFilter) {
            recPositionFilter.addEventListener('change', () => {
                this.renderRecommendations();
            });
        }

        const refreshRecBtn = document.getElementById('refresh-recommendations');
        if (refreshRecBtn) {
            refreshRecBtn.addEventListener('click', () => {
                this.renderRecommendations();
            });
        }

        // Settings
        document.getElementById('settings-btn').addEventListener('click', () => {
            this.openSettings();
        });
    }

    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Update tab content
        document.querySelectorAll('.tab-pane').forEach(pane => {
            pane.classList.toggle('active', pane.id === `${tabName}-tab`);
        });

        this.currentTab = tabName;
        this.renderCurrentTab();
    }

    renderCurrentTab() {
        switch (this.currentTab) {
            case 'drafted':
                this.renderDraftedPlayers();
                break;
            case 'depth':
                this.renderDepthCharts();
                break;
            case 'rankings':
                this.renderRankings();
                break;
            case 'recommendations':
                this.renderRecommendations();
                break;
            case 'search':
                this.renderSearchResults();
                break;
        }
    }

    renderDraftedPlayers(searchQuery = '') {
        const container = document.getElementById('drafted-list');

        if (this.draftedPlayers.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>No drafted players yet.</p>
                    <p>Navigate to your ESPN draft page to start tracking.</p>
                </div>
            `;
            return;
        }

        // Filter players based on search query
        let filteredPlayers = this.draftedPlayers;
        if (searchQuery.trim()) {
            const searchTerm = searchQuery.toLowerCase();
            filteredPlayers = this.draftedPlayers.filter(player =>
                player.toLowerCase().includes(searchTerm)
            );
        }

        if (filteredPlayers.length === 0 && searchQuery.trim()) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>No drafted players found matching "${searchQuery}".</p>
                    <p>Total drafted players: ${this.draftedPlayers.length}</p>
                </div>
            `;
            return;
        }

        // Players are already in draft order from content script - no need to sort alphabetically
        
        container.innerHTML = `
            ${searchQuery.trim() ? `<div class="search-results-header">
                <p><strong>${filteredPlayers.length}</strong> of <strong>${this.draftedPlayers.length}</strong> drafted players</p>
            </div>` : ''}
            ${filteredPlayers.map((player, index) => `
                <div class="player-item">
                    <span class="player-number">#${index + 1}</span>
                    <span class="player-name">${this.highlightSearch(player, searchQuery)}</span>
                </div>
            `).join('')}
        `;
    }

    highlightSearch(text, searchQuery) {
        if (!searchQuery.trim()) return text;
        
        const regex = new RegExp(`(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        return text.replace(regex, '<mark>$1</mark>');
    }

    searchDraftedPlayers(query) {
        this.renderDraftedPlayers(query);
    }

    renderDepthCharts() {
        const container = document.getElementById('depth-list');
        const teamFilter = document.getElementById('team-select').value;
        const positionFilter = document.getElementById('position-filter').value;
        const showDrafted = document.getElementById('show-drafted').checked;
        const showAvailable = document.getElementById('show-available').checked;

        if (Object.keys(this.depthCharts).length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>No depth charts loaded.</p>
                    <p>Please ensure depth chart data is available.</p>
                </div>
            `;
            return;
        }

        let allPlayers = [];

        // Flatten depth charts into array of players
        Object.values(this.depthCharts).forEach(teamData => {
            if (Array.isArray(teamData)) {
                allPlayers.push(...teamData);
            }
        });

        // Apply filters
        let filteredPlayers = allPlayers.filter(player => {
            // Team filter
            if (teamFilter && player.team !== teamFilter) return false;
            
            // Position filter - simplified for skill positions only
            if (positionFilter) {
                const pos = player.position.toUpperCase();
                const filter = positionFilter.toUpperCase();
                
                // Exact position match for skill positions (QB, RB, WR, TE)
                if (pos !== filter) return false;
            }
            
            // Drafted status filters
            if (!showDrafted && player.drafted) return false;
            if (!showAvailable && !player.drafted) return false;
            
            return true;
        });

        if (filteredPlayers.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>No players match the current filters.</p>
                </div>
            `;
            return;
        }

        // Group by team
        const playersByTeam = filteredPlayers.reduce((acc, player) => {
            if (!acc[player.team]) acc[player.team] = [];
            acc[player.team].push(player);
            return acc;
        }, {});

        container.innerHTML = Object.entries(playersByTeam)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([team, players]) => `
                <div class="team-section">
                    <h3>${team}</h3>
                    ${players
                        .sort((a, b) => {
                            if (a.position !== b.position) return a.position.localeCompare(b.position);
                            return a.rank - b.rank;
                        })
                        .map(player => `
                            <div class="depth-item">
                                <span class="rank-badge">#${player.rank}</span>
                                <span class="player-name">${player.player}</span>
                                <span class="player-position">${player.position}</span>
                                <span class="player-status ${player.drafted ? 'status-drafted' : 'status-available'}">
                                    ${player.drafted ? 'Drafted' : 'Available'}
                                </span>
                            </div>
                        `).join('')
                    }
                </div>
            `).join('');
    }

    renderSearchResults(query = '') {
        const container = document.getElementById('search-results');

        if (!query.trim()) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>Enter a player name to search.</p>
                </div>
            `;
            return;
        }

        let allPlayers = [];

        // Flatten depth charts into array of players
        Object.values(this.depthCharts).forEach(teamData => {
            if (Array.isArray(teamData)) {
                allPlayers.push(...teamData);
            }
        });

        const searchTerm = query.toLowerCase();
        const results = allPlayers
            .filter(player =>
                player.player.toLowerCase().includes(searchTerm) ||
                player.team.toLowerCase().includes(searchTerm) ||
                player.position.toLowerCase().includes(searchTerm)
            )
            .sort((a, b) => a.player.localeCompare(b.player))
            .slice(0, 50); // Limit results

        if (results.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>No players found matching "${query}".</p>
                </div>
            `;
            return;
        }

        container.innerHTML = results.map(player => `
            <div class="depth-item">
                <span class="player-name">${player.player}</span>
                <span class="player-position">${player.position}</span>
                <span class="player-team">${player.team}</span>
                <span class="player-status ${player.drafted ? 'status-drafted' : 'status-available'}">
                    ${player.drafted ? 'Drafted' : 'Available'}
                </span>
            </div>
        `).join('');
    }

    async refreshDraftedPlayers() {
        try {
            // Get current tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

            if (tab && tab.url.includes('fantasy.espn.com')) {
                // Test if content script is available
                let isConnected = await this.testContentScriptConnection(tab.id);
                
                if (!isConnected) {
                    console.log('[Draft Tracker] Content script not available, injecting...');
                    isConnected = await this.injectContentScript(tab.id);
                    
                    if (!isConnected) {
                        alert('Could not connect to the draft page. Please refresh the ESPN page and try again.');
                        return;
                    }
                }
                
                try {
                    // Send refresh message to content script
                    console.log('[Draft Tracker] Sending refresh message to content script...');
                    const response = await chrome.tabs.sendMessage(tab.id, { action: 'refreshDrafted' });
                    console.log('[Draft Tracker] Content script response:', response);
                } catch (messageError) {
                    console.error('[Draft Tracker] Error sending message:', messageError);
                    alert('Error communicating with draft page. Please refresh the ESPN page and try again.');
                    return;
                }
                
                // Reload data and update drafted status
                await this.loadData();
                this.updateDraftedStatus();
                await chrome.storage.local.set({ depthCharts: this.depthCharts });
                
                this.renderCurrentTab();
                this.updateDraftedCount();
                
                console.log(`[Draft Tracker] Refreshed: ${this.draftedPlayers.length} drafted players`);
            } else {
                alert('Please navigate to your ESPN fantasy draft page first.');
            }
        } catch (error) {
            console.error('Error refreshing drafted players:', error);
            alert('Error connecting to draft page. Please refresh the ESPN page and try again.');
        }
    }

    async clearDraftedPlayers() {
        if (confirm('Are you sure you want to clear all drafted players?')) {
            this.draftedPlayers = [];
            await chrome.storage.local.set({ draftedPlayers: [] });
            
            // Reset all players in depth charts to not drafted
            Object.keys(this.depthCharts).forEach(teamKey => {
                if (Array.isArray(this.depthCharts[teamKey])) {
                    this.depthCharts[teamKey].forEach(player => {
                        player.drafted = false;
                    });
                }
            });
            
            await chrome.storage.local.set({ depthCharts: this.depthCharts });
            this.renderCurrentTab();
            this.updateDraftedCount();
            
            console.log('[Draft Tracker] Cleared all drafted players and reset depth charts');
        }
    }

    exportDraftedPlayers() {
        if (this.draftedPlayers.length === 0) {
            alert('No drafted players to export.');
            return;
        }

        const csv = ['Player'].concat(this.draftedPlayers).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `drafted_players_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    searchPlayers(query) {
        this.renderSearchResults(query);
    }

    updateDraftedCount() {
        document.getElementById('drafted-count').textContent = this.draftedPlayers.length;
    }

    // Ranking Management Methods
    populateRankingSelector() {
        const rankingSelect = document.getElementById('ranking-list-select');
        const recRankingSelect = document.getElementById('rec-ranking-list');

        // Update both ranking selectors
        [rankingSelect, recRankingSelect].forEach(select => {
            if (!select) return;

            // Clear existing options except "Select Ranking List"
            select.innerHTML = '<option value="">Select Ranking List</option>';

            // Add ranking list options
            Object.keys(this.rankingLists).forEach(listId => {
                const rankingList = this.rankingLists[listId];
                const option = document.createElement('option');
                option.value = listId;
                option.textContent = rankingList.name || `List ${listId}`;
                select.appendChild(option);
            });
        });

        // Populate ranking team filter
        this.populateRankingTeamFilter();
    }

    populateRankingTeamFilter() {
        const teamSelect = document.getElementById('ranking-team-filter');
        if (!teamSelect || Object.keys(this.depthCharts).length === 0) return;

        // Clear existing options except "All Teams"
        teamSelect.innerHTML = '<option value="">All Teams</option>';

        // Add team options (same as depth charts)
        const teamNames = Object.keys(this.depthCharts).map(key => {
            const players = this.depthCharts[key];
            return players.length > 0 ? players[0].team : '';
        }).filter(Boolean).sort();

        teamNames.forEach(teamName => {
            const option = document.createElement('option');
            option.value = teamName;
            option.textContent = teamName;
            teamSelect.appendChild(option);
        });
    }

    selectRankingList(listId) {
        this.currentRankingList = listId;
        const rankingControls = document.querySelector('.ranking-controls');
        
        if (listId) {
            rankingControls.style.display = 'block';
            const rankingList = this.rankingLists[listId];
            document.getElementById('ranking-list-name').value = rankingList?.name || '';
        } else {
            rankingControls.style.display = 'none';
        }
        
        this.renderRankings();
    }

    createNewRankingList() {
        const listId = 'list_' + Date.now();
        const name = prompt('Enter name for the new ranking list:');
        
        if (name) {
            this.rankingLists[listId] = {
                name: name,
                created: new Date().toISOString(),
                rankings: {}
            };
            
            this.populateRankingSelector();
            document.getElementById('ranking-list-select').value = listId;
            this.selectRankingList(listId);
            this.saveRankingLists();
        }
    }

    async saveCurrentRankingList() {
        if (!this.currentRankingList) return;
        
        const name = document.getElementById('ranking-list-name').value.trim();
        if (!name) {
            alert('Please enter a name for the ranking list.');
            return;
        }
        
        this.rankingLists[this.currentRankingList].name = name;
        await this.saveRankingLists();
        this.populateRankingSelector();
        document.getElementById('ranking-list-select').value = this.currentRankingList;
    }

    async deleteCurrentRankingList() {
        if (!this.currentRankingList) return;
        
        const rankingList = this.rankingLists[this.currentRankingList];
        if (confirm(`Are you sure you want to delete "${rankingList.name}"?`)) {
            delete this.rankingLists[this.currentRankingList];
            await this.saveRankingLists();
            this.currentRankingList = '';
            this.populateRankingSelector();
            this.selectRankingList('');
        }
    }

    renderRankings() {
        const container = document.getElementById('rankings-list');
        
        if (!this.currentRankingList) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>Select or create a ranking list to get started.</p>
                </div>
            `;
            return;
        }

        const rankingList = this.rankingLists[this.currentRankingList];
        const positionFilter = document.getElementById('ranking-position-filter')?.value || '';
        const teamFilter = document.getElementById('ranking-team-filter')?.value || '';

        // Get all players from depth charts
        let allPlayers = [];
        Object.values(this.depthCharts).forEach(teamData => {
            if (Array.isArray(teamData)) {
                allPlayers.push(...teamData);
            }
        });

        // Apply filters
        let filteredPlayers = allPlayers.filter(player => {
            if (positionFilter && player.position !== positionFilter) return false;
            if (teamFilter && player.team !== teamFilter) return false;
            return true;
        });

        // Sort by custom ranking, then by depth chart rank
        filteredPlayers.sort((a, b) => {
            const aRank = rankingList.rankings[this.getPlayerKey(a)] || 999;
            const bRank = rankingList.rankings[this.getPlayerKey(b)] || 999;
            
            if (aRank !== bRank) return aRank - bRank;
            return a.rank - b.rank; // Fallback to depth chart rank
        });

        if (filteredPlayers.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>No players match the current filters.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filteredPlayers.map((player, index) => {
            const playerKey = this.getPlayerKey(player);
            const customRank = rankingList.rankings[playerKey];
            const hasCustomRank = customRank !== undefined;
            
            return `
                <div class="ranking-item" data-player-key="${playerKey}">
                    <div class="ranking-number ${hasCustomRank ? '' : 'unranked'}">${hasCustomRank ? customRank : '—'}</div>
                    <div class="ranking-player">
                        <span class="ranking-player-name">${player.player}</span>
                        <span class="player-position">${player.position}</span>
                        <span class="player-team">${player.team}</span>
                        <span class="player-status ${player.drafted ? 'status-drafted' : 'status-available'}">
                            ${player.drafted ? 'Drafted' : 'Available'}
                        </span>
                    </div>
                    <div class="ranking-actions">
                        <button class="btn btn-sm btn-primary rank-player-btn" data-player-key="${playerKey}" data-suggested-rank="${index + 1}">📍 Rank</button>
                        ${hasCustomRank ? `<button class="btn btn-sm btn-secondary remove-rank-btn" data-player-key="${playerKey}">✕</button>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        // Add event listeners for ranking buttons (avoid inline handlers due to CSP)
        container.querySelectorAll('.rank-player-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const playerKey = e.target.getAttribute('data-player-key');
                const suggestedRank = e.target.getAttribute('data-suggested-rank');
                this.setPlayerRank(playerKey, suggestedRank);
            });
        });

        container.querySelectorAll('.remove-rank-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const playerKey = e.target.getAttribute('data-player-key');
                this.removePlayerRank(playerKey);
            });
        });
    }

    getPlayerKey(player) {
        return `${player.team}|${player.player}`.toLowerCase().replace(/\s+/g, '_');
    }

    async setPlayerRank(playerKey, suggestedRank) {
        if (!this.currentRankingList) return;
        
        const rank = prompt(`Enter rank for this player:`, suggestedRank);
        if (rank && !isNaN(rank)) {
            const rankNum = parseInt(rank);
            this.rankingLists[this.currentRankingList].rankings[playerKey] = rankNum;
            await this.saveRankingLists();
            this.renderRankings();
        }
    }

    async removePlayerRank(playerKey) {
        if (!this.currentRankingList) return;
        
        delete this.rankingLists[this.currentRankingList].rankings[playerKey];
        await this.saveRankingLists();
        this.renderRankings();
    }

    showImportModal() {
        console.log('[Draft Tracker] Creating import modal...');
        
        // Check if modal already exists and remove it
        const existingModal = document.querySelector('.modal-overlay');
        if (existingModal) {
            console.log('[Draft Tracker] Removing existing modal');
            existingModal.remove();
        }
        
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <h3>Import CSV Rankings</h3>
                <p><strong>Flexible Formats Supported:</strong></p>
                <ul style="margin: 8px 0; padding-left: 20px; font-size: 12px;">
                    <li><strong>One per line:</strong> Patrick Mahomes<br>Josh Allen<br>Lamar Jackson</li>
                    <li><strong>With teams:</strong> Patrick Mahomes, Chiefs<br>Josh Allen, Bills</li>
                    <li><strong>Comma separated:</strong> Patrick Mahomes, Josh Allen, Lamar Jackson</li>
                </ul>
                <textarea id="csv-input" placeholder="Patrick Mahomes
Josh Allen
Lamar Jackson
Dak Prescott
Joe Burrow
Tua Tagovailoa"></textarea>
                <div style="font-size: 11px; color: #666; margin-top: 8px;">
                    💡 Players will be ranked in the order you list them (1st = rank 1, 2nd = rank 2, etc.)
                </div>
                <div class="modal-actions">
                    <button id="modal-cancel-btn" class="btn btn-secondary">Cancel</button>
                    <button id="modal-import-btn" class="btn btn-primary">Import</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        console.log('[Draft Tracker] Modal added to DOM');
        
        // Add event listeners to modal buttons (no inline handlers)
        const cancelBtn = document.getElementById('modal-cancel-btn');
        const importBtn = document.getElementById('modal-import-btn');
        
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                console.log('[Draft Tracker] Cancel button clicked');
                modal.remove();
            });
        }
        
        if (importBtn) {
            importBtn.addEventListener('click', () => {
                console.log('[Draft Tracker] Import button clicked');
                this.importCSV();
            });
        }
        
        // Focus the textarea
        setTimeout(() => {
            const textarea = document.getElementById('csv-input');
            if (textarea) {
                textarea.focus();
                console.log('[Draft Tracker] Textarea focused');
            } else {
                console.error('[Draft Tracker] Could not find csv-input textarea');
            }
        }, 100);
    }

    async importCSV() {
        console.log('[Draft Tracker] importCSV() function called');
        
        const csvInput = document.getElementById('csv-input');
        console.log('[Draft Tracker] CSV input element:', csvInput);
        
        if (!csvInput) {
            console.error('[Draft Tracker] Could not find csv-input element');
            alert('Error: Could not find input field. Please try again.');
            return;
        }
        
        const csvText = csvInput.value.trim();
        console.log('[Draft Tracker] CSV text length:', csvText.length);
        
        if (!csvText) {
            console.log('[Draft Tracker] No CSV text entered');
            alert('Please enter some player names to import.');
            return;
        }

        if (!this.currentRankingList) {
            console.log('[Draft Tracker] No ranking list selected');
            alert('Please create a ranking list first!\n\n1. Click "➕ New List"\n2. Enter a name (e.g., "My Rankings")\n3. Then try importing again');
            return;
        }

        console.log('[Draft Tracker] Starting CSV import...');
        console.log('[Draft Tracker] Current ranking list:', this.currentRankingList);
        console.log('[Draft Tracker] Raw CSV text:', csvText);

        // More flexible parsing - handle both newlines and commas as separators
        let playerEntries = [];
        
        // First try splitting by newlines
        const lines = csvText.split(/\r?\n/).map(line => line.trim()).filter(line => line);
        
        if (lines.length > 1) {
            // Multiple lines - each line is a player entry
            playerEntries = lines.map(line => {
                // Each line might have player name and optional team separated by comma
                const parts = line.split(',').map(s => s.trim());
                return { playerName: parts[0], teamName: parts[1] || '' };
            });
        } else {
            // Single line - assume comma-separated player names
            const parts = csvText.split(',').map(s => s.trim()).filter(s => s);
            playerEntries = parts.map(playerName => ({ playerName, teamName: '' }));
        }

        console.log('[Draft Tracker] Parsed entries:', playerEntries);

        const rankingList = this.rankingLists[this.currentRankingList];
        let importedCount = 0;
        let notFoundPlayers = [];

        let notFoundEntries = [];
        let autoMatchedCount = 0;

        playerEntries.forEach((entry, index) => {
            if (!entry.playerName) return;

            // Find matching player in depth charts
            const foundPlayer = this.findPlayerInDepthCharts(entry.playerName, entry.teamName);
            if (foundPlayer) {
                const playerKey = this.getPlayerKey(foundPlayer);
                rankingList.rankings[playerKey] = index + 1;
                importedCount++;
                autoMatchedCount++;
                console.log(`[Draft Tracker] Imported #${index + 1}: ${foundPlayer.player} (${foundPlayer.team})`);
            } else {
                notFoundEntries.push({ ...entry, rank: index + 1 });
                console.log(`[Draft Tracker] Could not find: ${entry.playerName} ${entry.teamName ? '(' + entry.teamName + ')' : ''}`);
            }
        });

        await this.saveRankingLists();
        this.renderRankings();
        
        // Close modal
        document.querySelector('.modal-overlay').remove();
        
        if (notFoundEntries.length > 0) {
            // Show summary before manual matching
            const summaryMessage = `✅ Auto-imported ${autoMatchedCount} players!\n\n` +
                                  `🔍 ${notFoundEntries.length} players need manual review:\n` +
                                  notFoundEntries.slice(0, 5).map(e => `• ${e.playerName}`).join('\n') +
                                  (notFoundEntries.length > 5 ? `\n• ... and ${notFoundEntries.length - 5} more` : '');
            
            console.log(`[Draft Tracker] Import summary: ${autoMatchedCount} auto-matched, ${notFoundEntries.length} need manual review`);
            
            // Show manual matching interface
            this.showManualMatchingModal(notFoundEntries, rankingList, summaryMessage);
        } else {
            alert(`🎉 Successfully auto-imported all ${importedCount} players!\n\nSmart matching found perfect matches for everyone.`);
        }
    }

    findPlayerInDepthCharts(playerName, teamName = '') {
        const searchName = playerName.toLowerCase().trim();
        const searchTeam = teamName.toLowerCase().trim();

        // Clean up the search name (remove common suffixes, normalize spaces)
        const cleanSearchName = searchName
            .replace(/\s+/g, ' ')
            .replace(/\b(jr\.?|sr\.?|iii|ii|iv|v)\b/gi, '')
            .replace(/^d\.j\./i, 'dj')  // Handle D.J. -> DJ
            .replace(/\bd\.j\.\s/gi, 'dj ')  // Handle D.J. Moore -> DJ Moore
            .trim();

        console.log(`[Draft Tracker] Searching for: "${searchName}" (cleaned: "${cleanSearchName}") team: "${searchTeam}"`);

        let matches = [];

        for (const teamData of Object.values(this.depthCharts)) {
            if (Array.isArray(teamData)) {
                for (const player of teamData) {
                    const playerNameLower = player.player.toLowerCase();
                    const teamNameLower = player.team.toLowerCase();
                    
                    // Calculate match score
                    const score = this.calculateMatchScore(cleanSearchName, playerNameLower, searchTeam, teamNameLower);
                    
                    if (score > 0.3) { // Only consider meaningful matches
                        matches.push({ player, score });
                    }
                }
            }
        }

        // Sort matches by score (descending)
        matches.sort((a, b) => b.score - a.score);

        if (matches.length === 0) {
            console.log(`[Draft Tracker] No matches found for: "${searchName}"`);
            return null;
        }

        const bestMatch = matches[0];
        const secondBestScore = matches.length > 1 ? matches[1].score : 0;

        // Perfect match - return immediately
        if (bestMatch.score >= 1.0) {
            console.log(`[Draft Tracker] Perfect match: "${bestMatch.player.player}" (${bestMatch.player.team}) for search "${searchName}"`);
            return bestMatch.player;
        }

        // Auto-match criteria:
        // 1. Best match >= 0.8 score, OR
        // 2. Best match >= 0.6 AND there's a significant gap (0.3+) between 1st and 2nd best
        const scoreGap = bestMatch.score - secondBestScore;
        const shouldAutoMatch = bestMatch.score >= 0.8 || 
                               (bestMatch.score >= 0.6 && scoreGap >= 0.15);

        if (shouldAutoMatch) {
            console.log(`[Draft Tracker] Auto-match: "${bestMatch.player.player}" (${bestMatch.player.team}) for search "${searchName}" - Score: ${bestMatch.score.toFixed(2)}, Gap: ${scoreGap.toFixed(2)}`);
            return bestMatch.player;
        }

        // Good match but not confident enough for auto-match
        if (bestMatch.score >= 0.5) {
            console.log(`[Draft Tracker] Potential match (manual review needed): "${bestMatch.player.player}" (${bestMatch.player.team}) for search "${searchName}" - Score: ${bestMatch.score.toFixed(2)}, Gap: ${scoreGap.toFixed(2)}`);
            return null; // Will go to manual matching
        }

        console.log(`[Draft Tracker] No good match found for: "${searchName}" (best score: ${bestMatch.score.toFixed(2)})`);
        return null;
    }

    calculateMatchScore(searchName, playerName, searchTeam, teamName) {
        let score = 0;
        
        // Exact match gets highest score
        if (playerName === searchName) return 1.0;
        
        // Fuzzy string similarity
        const stringSimilarity = this.calculateStringSimilarity(searchName, playerName);
        score += stringSimilarity * 0.7;
        
        // Word-based matching
        const wordsMatch = this.matchPlayerWords(searchName, playerName);
        if (wordsMatch) score += 0.3;
        
        // Team bonus if specified and matches
        if (searchTeam && teamName.includes(searchTeam)) {
            score += 0.1;
        }
        
        return Math.min(score, 1.0);
    }

    calculateStringSimilarity(str1, str2) {
        // Levenshtein distance based similarity
        const matrix = [];
        const len1 = str1.length;
        const len2 = str2.length;

        // Create matrix
        for (let i = 0; i <= len2; i++) {
            matrix[i] = [i];
        }
        for (let j = 0; j <= len1; j++) {
            matrix[0][j] = j;
        }

        // Calculate distances
        for (let i = 1; i <= len2; i++) {
            for (let j = 1; j <= len1; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }

        const maxLen = Math.max(len1, len2);
        return maxLen === 0 ? 1 : (maxLen - matrix[len2][len1]) / maxLen;
    }

    matchPlayerWords(searchName, playerName) {
        // Split names into words and try to match first and last names
        const searchWords = searchName.split(' ').filter(w => w.length > 1);
        const playerWords = playerName.split(' ').filter(w => w.length > 1);
        
        if (searchWords.length === 0 || playerWords.length === 0) return false;
        
        // Check if we have a first and last name match
        if (searchWords.length >= 2 && playerWords.length >= 2) {
            const searchFirst = searchWords[0];
            const searchLast = searchWords[searchWords.length - 1];
            const playerFirst = playerWords[0];
            const playerLast = playerWords[playerWords.length - 1];
            
            return (searchFirst === playerFirst && searchLast === playerLast);
        }
        
        // For single word searches, try to match any word
        return searchWords.some(searchWord => 
            playerWords.some(playerWord => 
                searchWord === playerWord || 
                searchWord.includes(playerWord) || 
                playerWord.includes(searchWord)
            )
        );
    }

    exportRankings() {
        if (!this.currentRankingList) {
            alert('Please select a ranking list to export.');
            return;
        }

        const rankingList = this.rankingLists[this.currentRankingList];
        const rankings = [];

        Object.entries(rankingList.rankings).forEach(([playerKey, rank]) => {
            const [teamKey, playerName] = playerKey.split('|');
            rankings.push({ rank, playerName: playerName.replace(/_/g, ' '), playerKey });
        });

        rankings.sort((a, b) => a.rank - b.rank);

        const csv = ['Rank,Player,Team,Position'].concat(
            rankings.map(r => {
                const player = this.findPlayerByKey(r.playerKey);
                return `${r.rank},${r.playerName},${player?.team || ''},${player?.position || ''}`;
            })
        ).join('\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${rankingList.name.replace(/[^a-zA-Z0-9]/g, '_')}_rankings.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    findPlayerByKey(playerKey) {
        const [teamKey, playerName] = playerKey.split('|');
        for (const teamData of Object.values(this.depthCharts)) {
            if (Array.isArray(teamData)) {
                for (const player of teamData) {
                    if (this.getPlayerKey(player) === playerKey) {
                        return player;
                    }
                }
            }
        }
        return null;
    }

    showManualMatchingModal(notFoundEntries, rankingList, summaryMessage = '') {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal" style="max-width: 700px;">
                <h3>Manual Player Matching</h3>
                ${summaryMessage ? `<div style="background: #f0fdf4; border: 1px solid #dcfce7; padding: 12px; border-radius: 6px; margin-bottom: 16px; white-space: pre-line; font-size: 13px;">${summaryMessage}</div>` : ''}
                <p>Please help match the remaining players:</p>
                <div id="manual-matching-list" style="max-height: 400px; overflow-y: auto;">
                    ${notFoundEntries.map((entry, index) => `
                        <div class="manual-match-item" data-index="${index}" style="border: 1px solid #e5e7eb; margin: 8px 0; padding: 12px; border-radius: 6px;">
                            <div style="font-weight: 600; margin-bottom: 8px;">
                                #${entry.rank}: ${entry.playerName} ${entry.teamName ? '(' + entry.teamName + ')' : ''}
                            </div>
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <select class="form-control player-match-select" data-search-name="${entry.playerName}" style="flex: 1;">
                                    <option value="">Select a player...</option>
                                    ${this.getSuggestedMatches(entry.playerName).map(suggestion => 
                                        `<option value="${this.getPlayerKey(suggestion.player)}">${suggestion.player.player} (${suggestion.player.team}) - ${suggestion.score.toFixed(2)} match</option>`
                                    ).join('')}
                                </select>
                                <button class="btn btn-sm btn-secondary skip-player-btn" data-index="${index}">Skip</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <div class="modal-actions">
                    <button id="manual-match-cancel" class="btn btn-secondary">Cancel</button>
                    <button id="manual-match-apply" class="btn btn-primary">Apply Matches</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Add event listeners
        const cancelBtn = document.getElementById('manual-match-cancel');
        const applyBtn = document.getElementById('manual-match-apply');
        
        cancelBtn.addEventListener('click', () => {
            modal.remove();
        });
        
        applyBtn.addEventListener('click', () => {
            this.applyManualMatches(notFoundEntries, rankingList);
            modal.remove();
        });
        
        // Skip button handlers
        modal.querySelectorAll('.skip-player-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = e.target.getAttribute('data-index');
                const matchItem = modal.querySelector(`[data-index="${index}"]`);
                matchItem.style.opacity = '0.5';
                matchItem.querySelector('.player-match-select').disabled = true;
                e.target.textContent = 'Skipped';
                e.target.disabled = true;
            });
        });
    }

    getSuggestedMatches(playerName) {
        const suggestions = [];
        const searchName = playerName.toLowerCase().trim()
            .replace(/\s+/g, ' ')
            .replace(/\b(jr\.?|sr\.?|iii|ii|iv|v)\b/gi, '')
            .replace(/^d\.j\./i, 'dj')
            .replace(/\bd\.j\.\s/gi, 'dj ')
            .trim();

        for (const teamData of Object.values(this.depthCharts)) {
            if (Array.isArray(teamData)) {
                for (const player of teamData) {
                    const score = this.calculateMatchScore(searchName, player.player.toLowerCase(), '', player.team.toLowerCase());
                    if (score > 0.3) { // Lower threshold for suggestions
                        suggestions.push({ player, score });
                    }
                }
            }
        }

        return suggestions.sort((a, b) => b.score - a.score).slice(0, 5); // Top 5 suggestions
    }

    applyManualMatches(notFoundEntries, rankingList) {
        let appliedCount = 0;
        
        document.querySelectorAll('.manual-match-item').forEach((item, index) => {
            const select = item.querySelector('.player-match-select');
            const playerKey = select.value;
            
            if (playerKey && !select.disabled) {
                const entry = notFoundEntries[index];
                rankingList.rankings[playerKey] = entry.rank;
                appliedCount++;
            }
        });
        
        this.saveRankingLists();
        this.renderRankings();
        
        alert(`✅ Applied ${appliedCount} manual matches!\nSkipped ${notFoundEntries.length - appliedCount} players.`);
    }

    async saveRankingLists() {
        try {
            await chrome.storage.local.set({ rankingLists: this.rankingLists });
            console.log('[Draft Tracker] Saved ranking lists');
        } catch (error) {
            console.error('[Draft Tracker] Error saving ranking lists:', error);
        }
    }

    // Recommendations System
    renderRecommendations() {
        const selectedRankingList = document.getElementById('rec-ranking-list')?.value;
        const positionFilter = document.getElementById('rec-position-filter')?.value;

        if (!selectedRankingList) {
            document.getElementById('best-available').innerHTML = `
                <div class="empty-state">
                    <p>Select a ranking list to see recommendations.</p>
                </div>
            `;
            document.getElementById('position-needs').innerHTML = `
                <div class="empty-state">
                    <p>Select a ranking list to see recommendations.</p>
                </div>
            `;
            document.getElementById('sleepers-value').innerHTML = `
                <div class="empty-state">
                    <p>Select a ranking list to see recommendations.</p>
                </div>
            `;
            document.getElementById('woke-list').innerHTML = `
                <div class="empty-state">
                    <p>Select a ranking list to see recommendations.</p>
                </div>
            `;
            return;
        }

        const rankingList = this.rankingLists[selectedRankingList];
        if (!rankingList) return;

        // Generate recommendations
        const bestAvailable = this.getBestAvailablePlayers(rankingList, positionFilter);
        const positionNeeds = this.getPositionNeeds(rankingList);
        const sleepersValue = this.getSleepersAndValue(rankingList, positionFilter);
        const getWoke = this.getWokePlayers(rankingList, positionFilter);

        // Render each section
        this.renderRecommendationSection('best-available', bestAvailable, 'Best Available');
        this.renderRecommendationSection('position-needs', positionNeeds, 'Position Needs');
        this.renderRecommendationSection('sleepers-value', sleepersValue, 'Sleepers & Value');
        this.renderRecommendationSection('woke-list', getWoke, 'Get Woke');
    }

    getBestAvailablePlayers(rankingList, positionFilter = '') {
        let allPlayers = [];
        
        // Get all players from depth charts with their rankings
        Object.values(this.depthCharts).forEach(teamData => {
            if (Array.isArray(teamData)) {
                teamData.forEach(player => {
                    if (player.drafted) return; // Skip drafted players
                    if (positionFilter && player.position !== positionFilter) return;
                    
                    const playerKey = this.getPlayerKey(player);
                    const rank = rankingList.rankings[playerKey];
                    
                    if (rank) {
                        allPlayers.push({
                            ...player,
                            customRank: rank,
                            reason: `Ranked #${rank}`
                        });
                    }
                });
            }
        });

        return allPlayers
            .sort((a, b) => a.customRank - b.customRank)
            .slice(0, 10)
            .map(player => ({
                ...player,
                priority: player.customRank <= 20 ? 'high' : player.customRank <= 50 ? 'medium' : 'low'
            }));
    }

    getPositionNeeds(rankingList) {
        // Analyze drafted players by position
        const draftedByPosition = { QB: 0, RB: 0, WR: 0, TE: 0 };
        const draftedSet = new Set(this.draftedPlayers.map(name => name.toLowerCase()));

        // Count drafted players by position
        Object.values(this.depthCharts).forEach(teamData => {
            if (Array.isArray(teamData)) {
                teamData.forEach(player => {
                    if (draftedSet.has(player.player.toLowerCase())) {
                        draftedByPosition[player.position] = (draftedByPosition[player.position] || 0) + 1;
                    }
                });
            }
        });

        // Determine position needs (simple heuristic)
        const needs = [];
        const positionTargets = { QB: 2, RB: 4, WR: 5, TE: 2 }; // Typical fantasy roster

        Object.entries(positionTargets).forEach(([position, target]) => {
            const drafted = draftedByPosition[position] || 0;
            if (drafted < target) {
                const priority = drafted === 0 ? 'high' : drafted < target / 2 ? 'medium' : 'low';
                
                // Get best available at this position
                let bestAtPosition = [];
                Object.values(this.depthCharts).forEach(teamData => {
                    if (Array.isArray(teamData)) {
                        teamData.forEach(player => {
                            if (player.position === position && !player.drafted) {
                                const playerKey = this.getPlayerKey(player);
                                const rank = rankingList.rankings[playerKey];
                                if (rank) {
                                    bestAtPosition.push({
                                        ...player,
                                        customRank: rank,
                                        priority,
                                        reason: `Need ${position} (${drafted}/${target})`
                                    });
                                }
                            }
                        });
                    }
                });

                bestAtPosition.sort((a, b) => a.customRank - b.customRank);
                needs.push(...bestAtPosition.slice(0, 3)); // Top 3 per position
            }
        });

        return needs.sort((a, b) => a.customRank - b.customRank).slice(0, 8);
    }

    getSleepersAndValue(rankingList, positionFilter = '') {
        let sleepers = [];

        // Find players ranked highly but on lower depth chart tiers
        Object.values(this.depthCharts).forEach(teamData => {
            if (Array.isArray(teamData)) {
                teamData.forEach(player => {
                    if (player.drafted) return;
                    if (positionFilter && player.position !== positionFilter) return;
                    
                    const playerKey = this.getPlayerKey(player);
                    const rank = rankingList.rankings[playerKey];
                    
                    // Sleeper criteria: ranked well in your system but 2nd/3rd string
                    if (rank && rank <= 100 && player.rank >= 2) {
                        sleepers.push({
                            ...player,
                            customRank: rank,
                            priority: rank <= 50 ? 'medium' : 'low',
                            reason: `Sleeper (#${rank} rank, ${player.rank}${this.getOrdinalSuffix(player.rank)} string)`
                        });
                    }
                });
            }
        });

        return sleepers
            .sort((a, b) => a.customRank - b.customRank)
            .slice(0, 8);
    }

    getWokePlayers(rankingList, positionFilter = '') {
        let wokeFinds = [];

        // Find players ranked poorly in your system but high on depth chart (starters)
        Object.values(this.depthCharts).forEach(teamData => {
            if (Array.isArray(teamData)) {
                teamData.forEach(player => {
                    if (player.drafted) return;
                    if (positionFilter && player.position !== positionFilter) return;
                    
                    const playerKey = this.getPlayerKey(player);
                    const rank = rankingList.rankings[playerKey];
                    
                    // Woke criteria: ranked poorly (or unranked) but starter/high on depth chart
                    if (player.rank === 1) { // Starter
                        if (!rank || rank > 150) { // Unranked or ranked very low
                            wokeFinds.push({
                                ...player,
                                customRank: rank || 999,
                                priority: !rank ? 'high' : (rank > 200 ? 'high' : 'medium'),
                                reason: rank ? 
                                    `Undervalued starter (#${rank} rank, 1st string)` : 
                                    `Unranked starter (1st string)`
                            });
                        }
                    } else if (player.rank === 2) { // Backup but still relevant
                        if (!rank || rank > 200) {
                            wokeFinds.push({
                                ...player,
                                customRank: rank || 999,
                                priority: 'low',
                                reason: rank ? 
                                    `Deep sleeper (#${rank} rank, 2nd string)` : 
                                    `Unranked backup (2nd string)`
                            });
                        }
                    }
                });
            }
        });

        return wokeFinds
            .sort((a, b) => {
                // Sort by priority first, then by depth chart position
                const priorityOrder = { 'high': 0, 'medium': 1, 'low': 2 };
                if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
                    return priorityOrder[a.priority] - priorityOrder[b.priority];
                }
                return a.rank - b.rank; // Starters first
            })
            .slice(0, 8);
    }

    getOrdinalSuffix(num) {
        const mod = num % 10;
        const tens = num % 100;
        if (tens >= 11 && tens <= 13) return 'th';
        if (mod === 1) return 'st';
        if (mod === 2) return 'nd';
        if (mod === 3) return 'rd';
        return 'th';
    }

    renderRecommendationSection(containerId, players, sectionTitle) {
        const container = document.getElementById(containerId);
        if (!container) return;

        if (players.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>No ${sectionTitle.toLowerCase()} found.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = players.map(player => `
            <div class="rec-item priority-${player.priority || 'low'}">
                <div class="rec-rank">${player.customRank}</div>
                <div class="rec-player-info">
                    <div class="rec-player-name">${player.player}</div>
                    <div class="rec-player-details">${player.position} • ${player.team} • Depth: ${player.rank}</div>
                </div>
                <div class="rec-reason">${player.reason}</div>
            </div>
        `).join('');
    }

    openSettings() {
        // For now, just show an alert. Could expand to a settings page later.
        alert('Settings panel coming soon!');
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log('[Draft Tracker] DOM loaded, initializing...');
    window.draftTracker = new DraftTracker();
    console.log('[Draft Tracker] DraftTracker instance created');
});
