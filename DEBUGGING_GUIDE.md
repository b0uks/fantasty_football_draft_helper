# ESPN Draft Watcher - Debugging Guide

If you're having trouble with the draft watcher not detecting drafted players, this guide will help you diagnose and fix the issue.

## Current ESPN HTML Structure

The system is designed to detect players from ESPN's current draft page structure. Drafted players appear in containers with this format:

```html
<ul class="jsx-553213854 pa3">
  <li class="jsx-2093861861 b--solid bw1 bg-clr-white pick-message__container flex items-end truncate message">
    <div class="jsx-2093861861 pick__message-content flex items-end">
      <div class="jsx-2093861861 pick__message-information self-center clr-gray-04 dib n9">
        <span class="playerinfo__playername">Bijan Robinson</span> /
        <span class="playerinfo__playerteam">Atl</span>
        <span class="playerinfo__playerpos ttu">RB</span>
        <div class="jsx-2093861861 pick-info clr-gray-05 truncate">R1, P1 - Team Name</div>
      </div>
    </div>
  </li>
</ul>
```

**Key CSS Classes:**
- `.playerinfo__playername` - Player names (e.g., "Bijan Robinson")
- `.playerinfo__playerteam` - Team abbreviations (e.g., "Atl")
- `.playerinfo__playerpos` - Positions (e.g., "RB")
- `.pick-message__container` - Draft pick message containers

## Quick Diagnosis Steps

### 1. Check Your Setup
```bash
# Make sure you're in the virtual environment
source venv/bin/activate

# Check what browsers and drivers are available
python3 fantasy_draft.py
fantasy-draft> browsers
```

### 2. Test Browser Functionality
```bash
# Start with debug monitoring
fantasy-draft> debug_watch

# This will:
# 1. Open your browser
# 2. Navigate to ESPN
# 3. Wait for you to login and navigate to draft page
# 4. Show detailed debug output about what it finds
```

### 3. Analyze Current Page
```bash
# If monitoring isn't finding players, analyze the current page
fantasy-draft> debug

# This will show:
# - Current page URL and title
# - What draft-related elements are found
# - Test player extraction results
# - Suggestions for fixing issues
```

### 4. Save Page for Inspection
```bash
# Save the current page HTML for manual analysis
fantasy-draft> html my_draft_page.html

# Open the file in a browser to inspect the structure
# Look for elements containing player names and draft info
```

## Common Issues and Solutions

### Issue: "No players detected"

**Possible Causes:**
1. **Wrong Page**: You're on the league page instead of the live draft page
2. **Draft Not Started**: The draft hasn't begun showing picks yet
3. **Page Structure Changed**: ESPN updated their website layout

**Solutions:**
```bash
# Use debug mode to see what's happening
fantasy-draft> debug_watch

# Check if you're on the right page
fantasy-draft> debug

# Save HTML for analysis
fantasy-draft> html draft_debug.html
```

### Issue: "Browser won't open" or "Driver not found"

**Solutions:**
```bash
# Check what's available
fantasy-draft> browsers

# For Firefox (recommended):
# 1. Install Firefox: https://www.mozilla.org/firefox/
# 2. Download GeckoDriver: https://github.com/mozilla/geckodriver/releases
# 3. Place in: ~/Documents/coding/geckodriver

# For Chrome:
# 1. Install Chrome: https://www.google.com/chrome/
# 2. Download ChromeDriver: https://chromedriver.chromium.org/
# 3. Place in: ~/Documents/coding/chromedriver

# Or use automatic driver management:
pip install webdriver-manager
```

### Issue: "Players found but not matching database"

**This usually means:**
- The player names extracted from ESPN don't match your database exactly
- Name variations (Jr., Sr., suffixes) might be causing mismatches

**Check the debug output:**
```bash
fantasy-draft> debug_watch
# Look for lines like:
# "⚠️ No match found for scraped player: 'Patrick Mahomes Jr.'"
```

### Issue: "ESPN page structure changed"

**When ESPN updates their website:**
1. CSS selectors stop working
2. New selectors need to be identified

**To fix:**
```bash
# Save the current page HTML
fantasy-draft> html current_draft.html

# Open the HTML file in a browser
# Use browser dev tools (F12) to inspect elements
# Find new CSS selectors for player names

# Then update the selectors in espn_draft_watcher.py
```

## Advanced Debugging

### Manual Selector Testing

If you want to test specific CSS selectors:

1. Save the page HTML: `html test.html`
2. Open in browser and use dev tools
3. Test selectors in console: `document.querySelectorAll('.your-selector')`
4. Update `espn_draft_watcher.py` with working selectors

### Checking Player Database

```bash
# See what players are in your database
fantasy-draft> show qb
fantasy-draft> find mahomes

# Check if players are already drafted
fantasy-draft> drafted
```

### Browser Console Errors

If you're getting JavaScript errors:
1. Open browser dev tools (F12)
2. Check console for errors
3. Look for network errors or failed requests
4. Some ESPN features might require specific browser settings

## Getting Help

If you're still stuck:

1. **Run the debug tools** and save the output
2. **Save the page HTML** for inspection
3. **Check the browser console** for errors
4. **Try different browsers** (Firefox vs Chrome)

The debug output will tell you exactly what's happening and suggest solutions. Most issues are either:
- Being on the wrong page
- ESPN website changes
- Browser/driver setup problems

## Example Debug Output

Here's what successful debug output looks like with the current ESPN structure:

```
🔍 DEBUGGING CURRENT PAGE
==================================================
📄 Page URL: https://fantasy.espn.com/football/draft?leagueId=12345
📄 Page Title: ESPN Fantasy Football Draft

🔍 LOOKING FOR DRAFT ELEMENTS:
  Draft Pick Messages: 24 elements found
    └─ 'Bijan Robinson / Atl RB R1, P1 - Team Name'
  Player Names: 24 elements found
    └─ 'Bijan Robinson'
  Team Info: 24 elements found
    └─ 'Atl'
  Positions: 24 elements found
    └─ 'RB'

🧪 TESTING PLAYER EXTRACTION:
✅ Found 24 potential players!
  1. 'Bijan Robinson' (via .playerinfo__playername)
  2. 'Justin Jefferson' (via .playerinfo__playername)
  3. 'Saquon Barkley' (via .playerinfo__playername)
```

If you're not seeing this kind of output, check the troubleshooting steps above!
