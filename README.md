# Fantasy Football Draft Assistant

A command-line tool to help with fantasy football drafts by managing NFL depth charts.

## Features

- View all available players by team and/or position
- Mark players as drafted during your draft
- View drafted players and draft statistics
- Save/load draft state
- Interactive CLI interface

## Quick Start

1. Make sure you have the team depth chart data (JSON files in `team_depth_charts/` directory)
2. Run the program:
   ```bash
   python3 fantasy_draft.py
   ```

## Available Commands

### Getting Started
- `help` or `h` or `?` - Show all available commands
- `teams` - Show all available teams
- `positions` - Show all available positions

### Viewing Players
- `show` - Show all available players
- `show <team>` - Show players from a specific team (e.g., `show chiefs`)
- `show <team> <position>` - Show players from a team and position (e.g., `show chiefs qb`)
- `show <position>` - Show all players at a position (e.g., `show qb`)

### Drafting Players
- `draft <player_name>` - Mark a player as drafted (e.g., `draft patrick mahomes`)
- `undraft <player_name>` - Unmark a player as drafted
- `drafted` - Show all currently drafted players

### Other Commands
- `find <player_name>` - Find a player by name (partial matches supported)
- `save` - Save all changes to the depth chart files
- `stats` - Show draft statistics and progress
- `screenshot` - Take a screenshot of the current browser page
- `quit` or `q` or `exit` - Exit the program

## Examples

```bash
# Start the program
python3 fantasy_draft.py

# Show all Chiefs players
fantasy-draft> show chiefs

# Show all quarterbacks
fantasy-draft> show qb

# Find Patrick Mahomes
fantasy-draft> find mahomes

# Draft Patrick Mahomes
fantasy-draft> draft patrick mahomes

# Show drafted players
fantasy-draft> drafted

# Save your changes
fantasy-draft> save

# Show draft statistics
fantasy-draft> stats

# Exit
fantasy-draft> quit
```

## Data Structure

The program reads from JSON files in the `team_depth_charts/` directory. Each file contains player data with:
- `team`: Team name
- `position`: Player position (QB, RB, WR, TE, etc.)
- `player`: Player name
- `rank`: Depth chart position
- `drafted`: Draft status (boolean)

## Tips

- Player names support partial matching (e.g., "mahomes" will find "Patrick Mahomes")
- Changes are made in memory until you run `save`
- Use `stats` to track your draft progress
- All commands are case-insensitive

## ESPN Draft Watcher (Browser-Based)

Automatically monitor ESPN fantasy football draft pages using Selenium browser automation!

### Features

- **Browser Automation** - Opens Chrome browser for user interaction
- **User-Guided Setup** - You login and navigate to your draft page
- **Real-time Monitoring** - Automatically detects new drafts from the live page
- **Smart Player Matching** - Matches scraped names to your player database
- **Configurable Settings** - Customize polling intervals and behavior
- **Auto-save** - Automatically save changes to JSON files
- **Notifications** - Get notified when players are auto-drafted
- **Manual Control** - Start/stop monitoring anytime

### Setup

1. **Install Selenium Dependencies:**
   ```bash
   source venv/bin/activate
   pip install --index-url https://pypi.org/simple selenium webdriver-manager
   ```

2. **Start Browser Monitoring:**
   ```bash
   watch
   ```

3. **Follow Setup Instructions:**
   - Browser opens ESPN Fantasy Football page
   - Login to your ESPN account
   - Navigate to your league's draft page
   - Type 'ready' in terminal when positioned correctly

### Commands

| Command | Description |
|---------|-------------|
| `config browser <chrome/firefox>` | Choose browser (default: firefox) |
| `browsers` | Check available browsers and drivers |
| `config interval <seconds>` | Set polling interval (default: 15s) |
| `config autosave <on/off>` | Enable/disable auto-saving |
| `config notifications <on/off>` | Enable/disable draft notifications |
| `config headless <on/off>` | Show/hide browser window |
| `debug_watch` | Start monitoring with detailed debug output |
| `debug` | Analyze current page for draft elements (auto screenshot) |
| `screenshot [filename]` | Take screenshot of current page |
| `inject_tracker` | Inject JavaScript draft tracker script |
| `get_drafted` | Retrieve drafted players from JS tracker |
| `html [filename]` | Save current page HTML for inspection |

**Tip:** Use `python3 view_screenshots.py` to manage your screenshots after taking them.

### Screenshot Debugging

Screenshots are automatically saved to the `screenshots/` directory with timestamps:

- **`debug` command** - Automatically takes a screenshot when analyzing the page
- **`screenshot` command** - Manually take screenshots with custom names
- **Automatic naming** - Screenshots include page title and timestamp
- **Easy management** - Use `python3 view_screenshots.py` to view, delete, and organize screenshots

## JavaScript-Based Draft Tracking (Recommended)

For the most reliable draft monitoring, use the JavaScript-based approach:

### Step 1: Start Browser Session
```bash
fantasy-draft> watch
# Browser opens, navigate to your ESPN draft page
```

### Step 2: Inject JavaScript Tracker
```bash
fantasy-draft> inject_tracker
```
This injects a sophisticated JavaScript tracker that:
- ✅ Runs in your actual browser session (no session issues)
- ✅ Uses MutationObserver for real-time monitoring
- ✅ Provides a floating UI panel in your browser
- ✅ Automatically detects new drafted players
- ✅ Allows export to CSV

### Step 3: Monitor Draft Progress
```bash
fantasy-draft> get_drafted
```
This retrieves all drafted players from the JavaScript tracker and automatically marks them as drafted in your system.

### JavaScript Tracker Features
- **Real-time monitoring** - Detects players as they're drafted
- **Browser UI panel** - Shows count of captured players
- **CSV export** - Download drafted players list
- **No session issues** - Runs in your actual browser context
- **Automatic deduplication** - Prevents duplicate entries

### Advantages Over Selenium Scraping
- ✅ **No session disconnections** - Uses your real browser session
- ✅ **Real-time updates** - MutationObserver catches changes instantly
- ✅ **No selector maintenance** - Works with any ESPN page structure changes
- ✅ **Visual feedback** - See the tracker working in your browser
- ✅ **Export options** - CSV download for backup/sharing

| `watch` | Start browser monitoring for ESPN drafts |
| `unwatch` | Stop monitoring and close browser |
| `status` | Show monitoring status |

### How It Works

1. **Browser Launch** - Opens Chrome browser for you to interact with
2. **User Navigation** - You login to ESPN and navigate to your draft page
3. **Ready Confirmation** - Type 'ready' when you're on the draft page
4. **Automated Monitoring** - System monitors the page for drafted players
5. **Real-time Updates** - Automatically marks drafted players in your database
6. **Background Operation** - Terminal remains available for other commands

### Example Usage

```bash
# Start browser monitoring
fantasy-draft> watch
🚀 Setting up ESPN draft monitoring...
🌐 Browser opened successfully!
📋 Please:
   1. Login to ESPN
   2. Navigate to your fantasy football draft page
   3. Wait for the draft to start or show drafted players
   4. Type 'ready' in the terminal when you're on the draft page

fantasy-draft> ready  # Type this when on draft page
✅ Draft watcher started! Monitoring for player drafts...
💡 The browser will stay open and monitor for changes.
   You can continue using the terminal for other commands.

# Configure monitoring settings
fantasy-draft> config browser firefox  # Use Firefox (default)
fantasy-draft> config interval 10   # Check every 10 seconds
fantasy-draft> config headless off  # Show browser window
fantasy-draft> config autosave on   # Auto-save changes

# Check status
fantasy-draft> status
📊 Draft Watcher Status:
========================================
Monitoring: 🟢 ACTIVE
Browser: Firefox
Poll Interval: 10 seconds
Auto-save: Enabled
Notifications: Enabled
Total Players: 2106
Drafted Players: 3

# Stop monitoring
fantasy-draft> unwatch
🛑 Draft monitoring stopped.
🌐 Browser closed.
```

### Configuration Options

| Setting | Default | Description |
|---------|---------|-------------|
| `interval <seconds>` | 15 | How often to check for new drafts |
| `autosave <on/off>` | on | Auto-save changes to JSON files |
| `notifications <on/off>` | on | Show notifications for drafted players |
| `headless <on/off>` | off | Hide/show browser window |

### Browser Requirements

- **Chrome or Firefox Browser** - Must be installed on your system
- **ChromeDriver or GeckoDriver** - Can be placed in ~/Documents/coding/ or auto-downloaded
- **Internet Connection** - For ESPN access and monitoring

### Browser Setup

Check what's available on your system:

```bash
fantasy-draft> browsers
```

This will show you:
- Which browsers are installed
- Which drivers are available
- Setup recommendations

#### Manual Driver Installation

**For Chrome:**
1. Download from: https://chromedriver.chromium.org/
2. Place in: `~/Documents/coding/chromedriver`

**For Firefox:**
1. Download from: https://github.com/mozilla/geckodriver/releases
2. Place in: `~/Documents/coding/geckodriver`

#### Automatic Setup

Install webdriver-manager for automatic driver management:

```bash
pip install --index-url https://pypi.org/simple webdriver-manager
```

This will automatically download the correct drivers when needed.

### Tips

- **User Interaction Required** - You must login and navigate to the draft page
- **Keep Browser Open** - The browser stays open during monitoring
- **Fast Polling** - Use shorter intervals (10-15s) during active drafts
- **Manual Override** - Use `draft <player>` if auto-detection misses someone
- **Background Operation** - Continue using other commands while monitoring

### Troubleshooting

- **Browser Won't Open**: Install Chrome/Firefox browser and ensure webdriver-manager works
- **Driver Not Found**: Place chromedriver/geckodriver in ~/Documents/coding/ or install webdriver-manager
- **Login Issues**: Make sure you're logged into ESPN in the browser
- **No Players Detected**: Use 'debug' command to analyze the current page and identify issues
- **Slow Performance**: Increase polling interval or run in headless mode
- **Browser Selection**: Use 'config browser chrome/firefox' to choose your preferred browser

### Debugging Draft Detection Issues

If the system isn't detecting drafted players, use these debugging tools:

```bash
# 1. Start monitoring in debug mode (shows detailed extraction info)
fantasy-draft> debug_watch

# 2. Analyze the current page for draft elements
fantasy-draft> debug

# 3. Save the page HTML for manual inspection
fantasy-draft> html my_draft_page.html

# 4. Check what browsers and drivers are available
fantasy-draft> browsers
```

The debug output will show you:
- What CSS selectors are being tried
- What elements are found on the page
- What player names are extracted
- Whether matches are found in your database

#### Current ESPN Selectors (Updated)

The system is configured to detect players using these current ESPN CSS selectors:
- `.playerinfo__playername` - Player names (e.g., "Bijan Robinson")
- `.playerinfo__playerteam` - Team abbreviations (e.g., "Atl", "Min")
- `.playerinfo__playerpos` - Positions (e.g., "RB", "WR", "QB")
- `.pick-message__container` - Draft pick message containers

If no players are found, the issue could be:
1. **Wrong Page**: Make sure you're on the live draft page, not just the league page
2. **Draft Not Started**: Wait for the draft to actually begin showing picks
3. **Page Structure Changed**: ESPN may have updated their website - the HTML file will help identify new selectors
4. **Timing Issues**: Try refreshing the page or waiting longer for dynamic content to load

#### Expected HTML Structure

The system expects draft picks in this format:
```html
<ul class="jsx-553213854 pa3">
  <li class="pick-message__container">
    <div class="pick__message-content">
      <span class="playerinfo__playername">Bijan Robinson</span> /
      <span class="playerinfo__playerteam">Atl</span>
      <span class="playerinfo__playerpos ttu">RB</span>
    </div>
  </li>
</ul>
```

### JavaScript Console Testing

Use these JavaScript commands in your browser's developer console (F12) to test selectors:

#### Basic Selector Testing
```javascript
// Test player name selector
document.querySelectorAll('.playerinfo__playername').length

// Get all player names
Array.from(document.querySelectorAll('.playerinfo__playername')).map(el => el.textContent)

// Test team selector
document.querySelectorAll('.playerinfo__playerteam').length

// Get all teams
Array.from(document.querySelectorAll('.playerinfo__playerteam')).map(el => el.textContent)

// Test position selector
document.querySelectorAll('.playerinfo__playerpos').length

// Get all positions
Array.from(document.querySelectorAll('.playerinfo__playerpos')).map(el => el.textContent)
```

#### Advanced Selector Analysis
```javascript
// Find all draft-related elements
const selectors = [
    '.playerinfo__playername',
    '.playerinfo__playerteam',
    '.playerinfo__playerpos',
    '.pick-message__container',
    '.pick-info'
];

selectors.forEach(selector => {
    const elements = document.querySelectorAll(selector);
    console.log(`${selector}: ${elements.length} elements`);
    if (elements.length > 0) {
        console.log('Sample:', elements[0].textContent);
    }
});
```

#### Inspect Element Structure
```javascript
// Get the first draft pick element and inspect its structure
const firstPick = document.querySelector('.pick-message__container');
if (firstPick) {
    console.log('Element structure:');
    console.log(firstPick.outerHTML);
}

// Find all elements containing player names
const playerElements = document.querySelectorAll('*[class*="player"]');
console.log(`Found ${playerElements.length} elements with 'player' in class name`);
playerElements.forEach((el, i) => {
    if (i < 5) { // Show first 5
        console.log(`${i+1}. ${el.className}: "${el.textContent}"`);
    }
});
```

#### Test Custom Selectors
```javascript
// Test any custom selector
function testSelector(selector) {
    const elements = document.querySelectorAll(selector);
    console.log(`Selector "${selector}": ${elements.length} elements found`);

    elements.forEach((el, i) => {
        if (i < 10) { // Show first 10
            console.log(`  ${i+1}. "${el.textContent.trim()}"`);
            console.log(`     Classes: ${el.className}`);
        }
    });

    return elements;
}

// Usage:
testSelector('.playerinfo__playername');
testSelector('[data-player-name]');
testSelector('.draft-player-name');
```

If ESPN changes their HTML structure, use `html debug.html` to save the current page and examine the new selectors needed.

## Setup & Installation

### 1. Virtual Environment (Recommended)

Create and activate a Python virtual environment:

```bash
# Create virtual environment
python3 -m venv venv

# Activate virtual environment
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install required packages
pip install --index-url https://pypi.org/simple beautifulsoup4 requests lxml selenium webdriver-manager

# Install browser drivers (choose one or both)
# For Chrome: Download from https://chromedriver.chromium.org/
# For Firefox: Download from https://github.com/mozilla/geckodriver/releases
# Or place existing drivers in ~/Documents/coding/chromedriver and ~/Documents/coding/geckodriver
```

### 2. Quick Start

```bash
# Activate virtual environment (if using venv)
source venv/bin/activate

# Run the fantasy draft program
python3 fantasy_draft.py
```

### 3. ESPN Draft Watcher Setup

```bash
# Start the program
python3 fantasy_draft.py

# Configure your ESPN draft URL
fantasy-draft> config url https://fantasy.espn.com/football/draft?leagueId=YOUR_LEAGUE_ID

# Start monitoring
fantasy-draft> watch

# Check status
fantasy-draft> status
```

## Requirements

- Python 3.6+
- Team depth chart JSON files in `team_depth_charts/` directory
- Internet connection for ESPN monitoring
- Required packages: `beautifulsoup4`, `requests`, `lxml`

## Troubleshooting

- If you get "No team depth chart files found", make sure the `team_depth_charts/` directory exists and contains JSON files
- If a player isn't found, try using partial names or check the exact spelling
- Run `save` regularly to avoid losing your draft progress
