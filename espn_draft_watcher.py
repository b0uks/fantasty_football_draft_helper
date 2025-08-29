#!/usr/bin/env python3
"""
ESPN Draft Watcher

Automatically monitors ESPN fantasy football draft pages and updates drafted players
in the fantasy draft system.

Features:
- Real-time monitoring of ESPN draft pages
- Automatic player detection and status updates
- Support for different draft formats (snake, auction)
- Configurable polling intervals
- Integration with existing fantasy draft database
"""

from selenium import webdriver
from selenium.webdriver.chrome.options import Options as ChromeOptions
from selenium.webdriver.firefox.options import Options as FirefoxOptions
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.common.exceptions import TimeoutException, NoSuchElementException
import os
import json
import time
from typing import Dict, List, Optional, Set
import threading
from datetime import datetime
import re
from pathlib import Path
import requests
from bs4 import BeautifulSoup


class ESPNDraftWatcher:
    """Monitors ESPN fantasy football drafts using Selenium browser automation."""

    def __init__(self, data_dir: str = "team_depth_charts", config_file: str = "watcher_config.json"):
        self.data_dir = Path(data_dir)
        self.config_file = Path(config_file)
        self.players_db: Dict[str, dict] = {}
        self.drafted_players: Set[str] = set()
        self.is_monitoring = False
        self.monitor_thread: Optional[threading.Thread] = None
        self.driver: Optional[webdriver.Chrome] = None
        self.last_drafted_players: Set[str] = set()

        # Default configuration
        self.config = {
            "browser_type": "firefox",  # chrome or firefox
            "browser_headless": False,  # Show browser to user
            "poll_interval": 5,  # seconds (faster checking for browser monitoring)
            "max_retries": 3,
            "timeout": 30,
            "draft_type": "snake",  # snake or auction
            "auto_save": True,
            "notification_enabled": True,
            "chrome_driver_path": os.path.expanduser("~/Documents/coding/chromedriver"),
            "firefox_driver_path": os.path.expanduser("~/Documents/coding/geckodriver"),
        }

        self.load_config()
        self.load_players_database()

    def detect_available_browsers(self) -> Dict[str, bool]:
        """Detect which browsers are available on the system."""
        browsers = {
            'chrome': False,
            'firefox': False,
            'chrome_driver': False,
            'firefox_driver': False
        }

        # Check for Chrome binary
        chrome_paths = [
            "/usr/bin/google-chrome",
            "/usr/bin/chromium",
            "/usr/local/bin/google-chrome",
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
            "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
        ]
        for path in chrome_paths:
            if os.path.exists(path):
                browsers['chrome'] = True
                break

        # Check for Firefox binary
        firefox_paths = [
            "/usr/bin/firefox",
            "/usr/local/bin/firefox",
            "/Applications/Firefox.app/Contents/MacOS/firefox",
            "/opt/firefox/firefox",
            "C:\\Program Files\\Mozilla Firefox\\firefox.exe",
            "C:\\Program Files (x86)\\Mozilla Firefox\\firefox.exe"
        ]
        for path in firefox_paths:
            if os.path.exists(path):
                browsers['firefox'] = True
                break

        # Check for ChromeDriver
        if os.path.exists(self.config['chrome_driver_path']):
            browsers['chrome_driver'] = True

        # Check for GeckoDriver
        if os.path.exists(self.config['firefox_driver_path']):
            browsers['firefox_driver'] = True

        return browsers

    def load_config(self) -> None:
        """Load configuration from file."""
        if self.config_file.exists():
            try:
                with open(self.config_file, 'r') as f:
                    loaded_config = json.load(f)
                    self.config.update(loaded_config)
                print(f"Loaded configuration from {self.config_file}")
            except Exception as e:
                print(f"Error loading config: {e}")

    def save_config(self) -> None:
        """Save current configuration to file."""
        try:
            with open(self.config_file, 'w') as f:
                json.dump(self.config, f, indent=2)
            print(f"Configuration saved to {self.config_file}")
        except Exception as e:
            print(f"Error saving config: {e}")

    def load_players_database(self) -> None:
        """Load all players from depth chart JSON files."""
        if not self.data_dir.exists():
            print(f"Data directory '{self.data_dir}' not found.")
            return

        self.players_db = {}
        self.drafted_players = set()
        json_files = list(self.data_dir.glob("*.json"))

        for json_file in json_files:
            try:
                with open(json_file, 'r', encoding='utf-8') as f:
                    team_data = json.load(f)

                for player_data in team_data:
                    player_name = player_data['player'].strip()
                    self.players_db[player_name.lower()] = player_data

                    if player_data.get('drafted', False):
                        self.drafted_players.add(player_name.lower())

            except Exception as e:
                print(f"Error loading {json_file}: {e}")

        print(f"Loaded {len(self.players_db)} players from {len(json_files)} teams")

    def save_players_database(self) -> None:
        """Save updated player statuses back to JSON files."""
        # Group players by team
        team_players = {}
        for player_data in self.players_db.values():
            team = player_data['team']
            if team not in team_players:
                team_players[team] = []
            team_players[team].append(player_data)

        # Save each team's data
        for team_name, players in team_players.items():
            safe_filename = "".join(c for c in team_name.lower() if c.isalnum() or c in (' ', '_')).rstrip()
            safe_filename = safe_filename.replace(' ', '_') + '.json'

            team_file = self.data_dir / safe_filename
            try:
                with open(team_file, 'w', encoding='utf-8') as f:
                    json.dump(players, f, indent=2)
                print(f"Updated {team_name} depth chart")
            except Exception as e:
                print(f"Error saving {team_name}: {e}")

    def extract_player_name(self, text: str) -> Optional[str]:
        """Extract and clean player name from ESPN text."""
        if not text:
            return None

        # Remove common ESPN artifacts
        text = re.sub(r'\s+', ' ', text.strip())
        text = re.sub(r'[^\w\s\.\-\']', '', text)  # Keep letters, numbers, spaces, dots, hyphens, apostrophes

        # Common name cleaning
        text = text.replace(' Jr.', '').replace(' Sr.', '').replace(' III', '').replace(' II', '')

        return text.strip()

    def open_browser_for_user(self) -> bool:
        """Open browser (Chrome or Firefox) for user to login and navigate to draft page."""
        try:
            browser_type = self.config['browser_type'].lower()

            if browser_type == 'chrome':
                return self._open_chrome_browser()
            elif browser_type == 'firefox':
                return self._open_firefox_browser()
            else:
                print(f"❌ Unsupported browser type: {browser_type}")
                print("Supported browsers: chrome, firefox")
                return False

        except Exception as e:
            print(f"❌ Error opening browser: {e}")
            return False

    def _open_chrome_browser(self) -> bool:
        """Open Chrome browser with configured options."""
        # Check if Chrome is available
        browsers = self.detect_available_browsers()
        if not browsers['chrome']:
            print("❌ Chrome browser not found on your system.")
            print("Please install Chrome from: https://www.google.com/chrome/")
            return False

        chrome_options = ChromeOptions()

        if self.config['browser_headless']:
            chrome_options.add_argument('--headless')

        chrome_options.add_argument('--no-sandbox')
        chrome_options.add_argument('--disable-dev-shm-usage')
        chrome_options.add_argument('--disable-gpu')
        chrome_options.add_argument('--window-size=1200,800')
        chrome_options.add_argument('--user-agent=Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36')

        # Try to use existing ChromeDriver path first
        driver_path = self.config['chrome_driver_path']
        if driver_path and os.path.exists(driver_path):
            try:
                from selenium.webdriver.chrome.service import Service as ChromeService
                service = ChromeService(executable_path=driver_path)
                self.driver = webdriver.Chrome(service=service, options=chrome_options)
                print(f"✅ Using ChromeDriver from: {driver_path}")
            except Exception as e:
                print(f"❌ Error using ChromeDriver at {driver_path}: {e}")
                print("Trying automatic ChromeDriver detection...")
                return self._try_chrome_fallback(chrome_options)
        else:
            return self._try_chrome_fallback(chrome_options)

        self._show_browser_instructions("Chrome")
        return True

    def _try_chrome_fallback(self, chrome_options) -> bool:
        """Try alternative methods to start Chrome."""
        # Try to find ChromeDriver automatically
        try:
            self.driver = webdriver.Chrome(options=chrome_options)
            print("✅ ChromeDriver found automatically")
            self._show_browser_instructions("Chrome")
            return True
        except Exception as e:
            print(f"Could not find ChromeDriver automatically: {e}")

        # Try webdriver-manager as last resort
        try:
            from webdriver_manager.chrome import ChromeDriverManager
            self.driver = webdriver.Chrome(ChromeDriverManager().install(), options=chrome_options)
            print("✅ ChromeDriver installed via webdriver-manager")
            self._show_browser_instructions("Chrome")
            return True
        except ImportError:
            print("webdriver-manager not installed. Please install it:")
            print("pip install --index-url https://pypi.org/simple webdriver-manager")
        except Exception as e:
            print(f"❌ webdriver-manager also failed: {e}")

        print("\n🔧 To fix Chrome setup:")
        print("1. Install Chrome browser from https://www.google.com/chrome/")
        print("2. Download ChromeDriver from https://chromedriver.chromium.org/")
        print("3. Place ChromeDriver in ~/Documents/coding/chromedriver")
        print("4. Or run: pip install webdriver-manager")
        return False

    def _open_firefox_browser(self) -> bool:
        """Open Firefox browser with configured options."""
        firefox_options = FirefoxOptions()

        if self.config['browser_headless']:
            firefox_options.add_argument('--headless')

        # Try to find Firefox binary in common locations
        firefox_binary_paths = [
            "/usr/bin/firefox",
            "/usr/local/bin/firefox",
            "/Applications/Firefox.app/Contents/MacOS/firefox",
            "/opt/firefox/firefox",
            "C:\\Program Files\\Mozilla Firefox\\firefox.exe",
            "C:\\Program Files (x86)\\Mozilla Firefox\\firefox.exe"
        ]

        firefox_binary = None
        for path in firefox_binary_paths:
            if os.path.exists(path):
                firefox_binary = path
                break

        if firefox_binary:
            firefox_options.binary_location = firefox_binary
            print(f"✅ Found Firefox binary at: {firefox_binary}")
        else:
            print("⚠️  Firefox binary not found in standard locations.")
            print("   Firefox browser may need to be installed.")

        # Try to use existing GeckoDriver path first
        driver_path = self.config['firefox_driver_path']
        if driver_path and os.path.exists(driver_path):
            try:
                from selenium.webdriver.firefox.service import Service as FirefoxService
                service = FirefoxService(executable_path=driver_path)
                self.driver = webdriver.Firefox(service=service, options=firefox_options)
                print(f"✅ Using GeckoDriver from: {driver_path}")
            except Exception as e:
                print(f"❌ Error using GeckoDriver at {driver_path}: {e}")
                print("   Trying automatic GeckoDriver detection...")
                return self._try_firefox_fallback(firefox_options)
        else:
            return self._try_firefox_fallback(firefox_options)

        self._show_browser_instructions("Firefox")
        return True

    def _try_firefox_fallback(self, firefox_options) -> bool:
        """Try alternative methods to start Firefox."""
        # Try to find GeckoDriver automatically
        try:
            self.driver = webdriver.Firefox(options=firefox_options)
            print("✅ GeckoDriver found automatically")
            self._show_browser_instructions("Firefox")
            return True
        except Exception as e:
            print(f"Could not find GeckoDriver automatically: {e}")

        # Try webdriver-manager as last resort
        try:
            from webdriver_manager.firefox import GeckoDriverManager
            self.driver = webdriver.Firefox(GeckoDriverManager().install(), options=firefox_options)
            print("✅ GeckoDriver installed via webdriver-manager")
            self._show_browser_instructions("Firefox")
            return True
        except ImportError:
            print("webdriver-manager not installed. Please install it:")
            print("pip install --index-url https://pypi.org/simple webdriver-manager")
        except Exception as e:
            print(f"❌ webdriver-manager also failed: {e}")

        print("\n🔧 To fix Firefox setup:")
        print("1. Install Firefox browser from https://www.mozilla.org/firefox/")
        print("2. Download GeckoDriver from https://github.com/mozilla/geckodriver/releases")
        print("3. Place GeckoDriver in ~/Documents/coding/geckodriver")
        print("4. Or run: pip install webdriver-manager")
        return False

    def _show_browser_instructions(self, browser_name: str) -> None:
        """Show browser setup instructions."""
        print(f"🌐 {browser_name} browser opened successfully!")
        print("📋 Please:")
        print("   1. Login to ESPN")
        print("   2. Navigate to your fantasy football draft page")
        print("   3. Wait for the draft to start or show drafted players")
        print("   4. Type 'ready' in the terminal when you're on the draft page")

    def wait_for_user_ready(self) -> bool:
        """Wait for user to confirm they're ready on the draft page."""
        while True:
            user_input = input("Type 'ready' when you're on the draft page (or 'cancel' to abort): ").strip().lower()
            if user_input == 'ready':
                return True
            elif user_input == 'cancel':
                return False
            else:
                print("Please type 'ready' or 'cancel'.")

    def inject_draft_tracker_script(self) -> bool:
        """Inject the JavaScript draft tracker into the browser page."""
        if not self.driver:
            print("❌ No browser active.")
            return False

        draft_tracker_script = """
(() => {
  // --- Safe init (must exist BEFORE collect runs) ---
  if (!window.__draftTracker) {
    window.__draftTracker = { list: [], __scheduled: false };
  } else {
    console.warn("[draft-tracker] already running");
    return;
  }
  const DT = window.__draftTracker;

  const SELECTORS = [
    '.playerinfo__playername',
    '.player__name',
    '.player-name',
    '.draftTable__playerName',
    '[class*="playerName"]',
  ];

  const normalize = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const players = new Set(DT.list || []);

  function collect() {
    let found = 0;
    for (const sel of SELECTORS) {
      document.querySelectorAll(sel).forEach(el => {
        const t = normalize(el.textContent);
        if (t && !/^(Round|Pick|Team|Bye|Pos)$/i.test(t)) {
          if (!players.has(t)) found++;
          players.add(t);
        }
      });
    }
    DT.list = Array.from(players);
    if (found > 0) {
      updateUI();
      console.log(`[draft-tracker] +${found} new → ${DT.list.length} total`);
    }
  }

  // ---- UI overlay ----
  const ui = document.createElement('div');
  ui.style.cssText = [
    'position:fixed','top:10px','right:10px','z-index:999999',
    'background:rgba(0,0,0,.75)','color:#fff','font:12px/1.35 system-ui,-apple-system,sans-serif',
    'padding:10px','border-radius:10px','box-shadow:0 4px 10px rgba(0,0,0,.3)'
  ].join(';');
  ui.innerHTML = `
    <div style="font-weight:600;margin-bottom:6px">Drafted Players</div>
    <div id="dt-count" style="margin-bottom:8px">0</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button id="dt-copy" style="cursor:pointer;padding:4px 8px;border-radius:6px;border:0;background:#4a90e2;color:#fff">Copy CSV</button>
      <button id="dt-dl" style="cursor:pointer;padding:4px 8px;border-radius:6px;border:0;background:#7ed321;color:#132">Download CSV</button>
      <button id="dt-stop" style="cursor:pointer;padding:4px 8px;border-radius:6px;border:0;background:#e94e4e;color:#fff">Stop</button>
      <button id="dt-hide" style="cursor:pointer;padding:4px 8px;border-radius:6px;border:0;background:#999;color:#000">Hide</button>
    </div>
  `;
  document.addEventListener('readystatechange', () => {
    if (document.readyState !== 'loading' && !document.body.contains(ui)) document.body.appendChild(ui);
  });
  if (document.body) document.body.appendChild(ui);

  function updateUI() {
    const el = document.getElementById('dt-count');
    if (el) el.textContent = `${DT.list.length} captured`;
  }

  function toCSV(rows) {
    const esc = (s) => `"${String(s).replaceAll('"','""')}"`;
    return ['player'].concat(rows.map(esc)).join('\n');
  }
  async function copyCSV() {
    const csv = toCSV(DT.list);
    try { await navigator.clipboard.writeText(csv); flash('Copied!'); }
    catch { flash('Copy blocked; downloading…'); downloadCSV(); }
  }
  function downloadCSV() {
    const csv = toCSV(DT.list);
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `espn_drafted_players_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function flash(msg) {
    const f = document.createElement('div');
    f.textContent = msg;
    f.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);background:#222;color:#fff;padding:8px 12px;border-radius:8px;z-index:999999;opacity:0;transition:opacity .15s';
    document.body.appendChild(f);
    requestAnimationFrame(() => f.style.opacity = '1');
    setTimeout(() => { f.style.opacity = '0'; setTimeout(()=>f.remove(), 200); }, 900);
  }

  ui.querySelector('#dt-copy').onclick = copyCSV;
  ui.querySelector('#dt-dl').onclick = downloadCSV;
  ui.querySelector('#dt-stop').onclick = () => { obs.disconnect(); flash('Observer stopped'); };
  ui.querySelector('#dt-hide').onclick = () => ui.remove();

  // ---- MutationObserver (gentle, live) ----
  const obs = new MutationObserver(() => {
    if (DT.__scheduled) return;
    DT.__scheduled = true;
    requestAnimationFrame(() => { DT.__scheduled = false; collect(); });
  });

  function startObserver() {
    try {
      obs.observe(document.documentElement || document.body, {
        subtree: true, childList: true, characterData: true
      });
    } catch {
      setTimeout(startObserver, 250); // if body not ready yet
    }
  }

  // Kickoff
  collect();
  startObserver();

  console.log('[draft-tracker] running. Inspect window.__draftTracker.list for data.');
})();
"""

        try:
            self.driver.execute_script(draft_tracker_script)
            print("✅ Draft tracker script injected successfully!")
            print("📊 A floating UI panel should appear in your browser")
            print("💡 Use 'get_drafted' command to retrieve the data")
            return True
        except Exception as e:
            print(f"❌ Failed to inject script: {e}")
            return False

    def get_drafted_players_from_script(self) -> List[str]:
        """Retrieve drafted players from the injected JavaScript tracker."""
        if not self.driver:
            print("❌ No browser active.")
            return []

        try:
            # Get the data from the script
            result = self.driver.execute_script("""
                if (window.__draftTracker && window.__draftTracker.list) {
                    return {
                        players: window.__draftTracker.list,
                        count: window.__draftTracker.list.length
                    };
                } else {
                    return {players: [], count: 0};
                }
            """)

            if result and result['players']:
                players = result['players']
                print(f"📊 Retrieved {len(players)} players from JavaScript tracker")
                if players:
                    print(f"   First: '{players[0]}'")
                    if len(players) > 1:
                        print(f"   Last: '{players[-1]}'")
                return players
            else:
                print("ℹ️  No players found in JavaScript tracker")
                print("💡 Make sure the draft tracker script is running in the browser")
                return []

        except Exception as e:
            print(f"❌ Failed to retrieve data from script: {e}")
            return []

    def extract_drafted_players_from_browser(self, debug: bool = False) -> List[Dict[str, str]]:
        """Extract drafted players from the current browser page."""
        if not self.driver:
            return []

        try:
            # Wait for page to load
            WebDriverWait(self.driver, 10).until(
                lambda driver: driver.execute_script('return document.readyState') == 'complete'
            )

            if debug:
                print("🔍 Debug: Page loaded, checking for draft elements...")

            drafted_players = []

            # ESPN draft page selectors (updated for current ESPN layout)
            selectors = [
                # Current ESPN fantasy draft pick selectors (from actual HTML structure)
                '.playerinfo__playername',  # Main player name selector
                '.pick-message__container .playerinfo__playername',  # Within pick messages

                # Fallback selectors for different layouts
                '.draftTable .player-name',
                '.draft-board .player-info .name',
                '.draft-pick .player-name',
                '.playerCard .player-name',

                # Auction draft players
                '.auction-pick .player-name',
                '.bid-won .player-name',

                # Generic player name selectors
                '[data-player-name]',
                '.player-name',
                '.draft-player-name',

                # Alternative selectors for drafted players
                '.drafted-player .name',
                '.picked-player .player-name',
                '.draft-pick .name'
            ]

            for selector in selectors:
                try:
                    elements = self.driver.find_elements(By.CSS_SELECTOR, selector)
                    if debug:
                        print(f"🔍 Debug: Selector '{selector}' found {len(elements)} elements")
                        if elements:
                            for i, element in enumerate(elements[:3]):  # Show first 3 elements
                                print(f"      Element {i+1}: '{element.text[:100]}...'")
                            for i, element in enumerate(elements[:-3]):  # Show last 3 elements
                                    print(f"      Element -{i+1}: '{element.text[:100]}...'")
                    if elements:
                        if not debug:  # Only show this in normal mode
                            print(f"📊 Found {len(elements)} potential players using selector: {selector}")
                        for element in elements:
                            # Try multiple ways to get text content
                            element_text = element.text
                            text_content = element.get_attribute('textContent') or element_text
                            inner_text = element.get_attribute('innerText') or element_text

                            if debug:
                                print(f"🔍 Debug: element.text: '{element_text[:50]}'")
                                print(f"🔍 Debug: textContent: '{text_content[:50]}'")
                                print(f"🔍 Debug: innerText: '{inner_text[:50]}'")

                            # Try different text extraction methods
                            player_name = None
                            for text_source in [text_content, inner_text, element_text]:
                                player_name = self.extract_player_name(text_source)
                                if player_name and len(player_name) > 2:
                                    if debug:
                                        print(f"🔍 Debug: Successfully extracted name: '{player_name}' from text source")
                                    break

                            if debug:
                                print(f"🔍 Debug: Final extracted name: '{player_name}' from text: '{text_content[:50]}'")
                            if player_name and len(player_name) > 2:
                                drafted_players.append({
                                    'name': player_name,
                                    'selector': selector,
                                    'element_text': text_content[:50]
                                })
                        if not debug:
                            break  # Use first working selector in normal mode
                except Exception as e:
                    if debug:
                        print(f"❌ Debug: Selector '{selector}' failed: {e}")
                    continue  # Try next selector

            # If no players found with CSS selectors, try XPath
            if not drafted_players:
                if debug:
                    print("🔍 Debug: No players found with CSS selectors, trying XPath...")

                try:
                    xpath_selectors = [
                        # Current ESPN structure
                        "//span[contains(@class, 'playerinfo__playername')]",
                        "//li[contains(@class, 'pick-message__container')]//span[contains(@class, 'playerinfo__playername')]",

                        # Fallback selectors
                        "//div[contains(@class, 'player') and contains(@class, 'name')]",
                        "//span[contains(@class, 'player-name')]",
                        "//div[contains(text(), 'picks') or contains(text(), 'drafts')]/following-sibling::*[contains(@class, 'player')]"
                    ]

                    for xpath in xpath_selectors:
                        elements = self.driver.find_elements(By.XPATH, xpath)
                        if debug:
                            print(f"🔍 Debug: XPath '{xpath}' found {len(elements)} elements")
                            if elements:
                                for i, element in enumerate(elements[:2]):
                                    print(f"      XPath Element {i+1}: '{element.text[:100]}...'")

                        if elements:
                            if not debug:
                                print(f"📊 Found {len(elements)} players using XPath: {xpath}")
                            for element in elements:
                                player_name = self.extract_player_name(element.text)
                                if debug:
                                    print(f"🔍 Debug: XPath extracted name: '{player_name}' from text: '{element.text[:50]}'")
                                if player_name and len(player_name) > 2:
                                    drafted_players.append({
                                        'name': player_name,
                                        'xpath': xpath,
                                        'element_text': element.text[:50]
                                    })
                            if not debug:
                                break
                except Exception as e:
                    if debug:
                        print(f"❌ Debug: XPath search failed: {e}")
                    else:
                        print(f"❌ XPath search failed: {e}")

            if debug:
                print(f"🔍 Debug: Total players found: {len(drafted_players)}")
                if drafted_players:
                    print("🔍 Debug: Found players:")
                    # Show first 3 players
                    for i, player in enumerate(drafted_players[:3]):
                        print(f"      {i+1}. {player['name']} (via {player.get('selector', player.get('xpath', 'unknown'))})")

                    # Show last player if there are more than 3
                    if len(drafted_players) > 3:
                        last_player = drafted_players[-1]
                        print(f"      ... ({len(drafted_players) - 3} more players)")
                        print(f"      Last: {last_player['name']} (via {last_player.get('selector', last_player.get('xpath', 'unknown'))})")

            return drafted_players

        except Exception as e:
            if debug:
                print(f"❌ Debug: Error extracting players from browser: {e}")
            else:
                print(f"❌ Error extracting players from browser: {e}")
            return []

    def find_matching_player(self, scraped_name: str) -> Optional[str]:
        """Find the best matching player in our database."""
        scraped_lower = scraped_name.lower().strip()

        # Exact match
        if scraped_lower in self.players_db:
            return scraped_lower

        # Partial matches
        candidates = []
        for db_name, player_data in self.players_db.items():
            if scraped_lower in db_name or db_name in scraped_lower:
                # Calculate similarity score
                common_chars = len(set(scraped_lower.split()) & set(db_name.split()))
                score = common_chars / max(len(scraped_lower.split()), len(db_name.split()))
                candidates.append((db_name, score))

        if candidates:
            # Return the best match
            candidates.sort(key=lambda x: x[1], reverse=True)
            best_match, score = candidates[0]
            if score > 0.5:  # Require at least 50% similarity
                return best_match

        return None

    def update_drafted_players(self, scraped_players: List[Dict[str, str]]) -> List[str]:
        """Update drafted status for matched players."""
        newly_drafted = []

        for scraped_player in scraped_players:
            scraped_name = scraped_player['name']
            matched_player = self.find_matching_player(scraped_name)

            if matched_player and matched_player not in self.drafted_players:
                # Update player status
                self.players_db[matched_player]['drafted'] = True
                self.drafted_players.add(matched_player)
                newly_drafted.append(matched_player)

                if self.config['notification_enabled']:
                    player_data = self.players_db[matched_player]
                    print(f"🎯 AUTO-DRAFTED: {player_data['player']} ({player_data['team']} - {player_data['position']})")
            elif not matched_player:
                print(f"⚠️  No match found for scraped player: '{scraped_name}'")

        return newly_drafted

    def monitor_draft(self, debug: bool = False) -> None:
        """Main monitoring loop using browser automation."""
        print(f"🏈 Starting ESPN draft monitoring...")
        print(f"🌐 Browser monitoring active")
        if debug:
            print("🔍 Debug mode: ON - Will show detailed extraction information")
        print(f"⏱️  Poll interval: {self.config['poll_interval']} seconds (checking every {self.config['poll_interval']}s)")
        if self.config['poll_interval'] < 3:
            print("⚡ Fast polling enabled - may impact performance!")
        print(f"🔄 Auto-save: {'Enabled' if self.config['auto_save'] else 'Disabled'}")
        print("-" * 50)

        last_check = 0
        consecutive_errors = 0

        while self.is_monitoring:
            current_time = time.time()

            if current_time - last_check >= self.config['poll_interval']:
                try:
                    if not self.driver:
                        print("❌ Browser not available. Please restart monitoring.")
                        self.is_monitoring = False
                        break

                    print(f"\n🔍 Checking for new drafts... ({datetime.now().strftime('%H:%M:%S')})")

                    # Check if we're still on an ESPN page
                    current_url = self.driver.current_url
                    if 'espn.com' not in current_url:
                        print("⚠️  Not on ESPN page. Please navigate back to the draft page.")
                        time.sleep(5)
                        continue

                    if debug:
                        print(f"🔍 Debug: Current URL: {current_url}")

                    scraped_players = self.extract_drafted_players_from_browser(debug=debug)
                    newly_drafted = self.update_drafted_players(scraped_players)

                    if newly_drafted:
                        if self.config['auto_save']:
                            print("💾 Auto-saving changes...")
                            self.save_players_database()
                        print(f"✅ Processed {len(newly_drafted)} new drafts")
                    else:
                        print("ℹ️  No new drafts found")

                    last_check = current_time
                    consecutive_errors = 0

                except Exception as e:
                    consecutive_errors += 1
                    print(f"❌ Error during monitoring: {e}")

                    if consecutive_errors >= self.config['max_retries']:
                        print(f"⚠️  Too many consecutive errors ({consecutive_errors}). Pausing for 2 minutes...")
                        time.sleep(120)
                        consecutive_errors = 0

            time.sleep(1)  # Small sleep to prevent busy waiting

    def start_monitoring(self) -> bool:
        """Start the draft monitoring with browser setup."""
        if self.is_monitoring:
            print("📺 Draft monitoring is already running.")
            return False

        print("🚀 Setting up ESPN draft monitoring...")

        # Step 1: Open browser for user
        if not self.open_browser_for_user():
            return False

        # Step 2: Navigate to ESPN
        try:
            self.driver.get("https://www.espn.com/fantasy/")
            print("🏈 Opened ESPN Fantasy Football page")
        except Exception as e:
            print(f"❌ Error navigating to ESPN: {e}")
            self.close_browser()
            return False

        # Step 3: Wait for user to login and navigate
        if not self.wait_for_user_ready():
            print("❌ User cancelled setup.")
            self.close_browser()
            return False

        # Step 4: Start monitoring
        self.is_monitoring = True
        self.monitor_thread = threading.Thread(target=self.monitor_draft, daemon=True)
        self.monitor_thread.start()

        print("✅ Draft watcher started! Monitoring for player drafts...")
        print("💡 The browser will stay open and monitor for changes.")
        print("   You can continue using the terminal for other commands.")

        return True

    def close_browser(self) -> None:
        """Close the browser instance."""
        if self.driver:
            try:
                self.driver.quit()
                self.driver = None
                print("🌐 Browser closed.")
            except Exception as e:
                print(f"❌ Error closing browser: {e}")

    def take_screenshot(self, filename: Optional[str] = None, description: str = "") -> str:
        """Take a screenshot of the current browser page."""
        if not self.driver:
            print("❌ No browser active. Run 'watch' first.")
            return ""

        try:
            # Create screenshots directory if it doesn't exist
            screenshots_dir = Path("screenshots")
            screenshots_dir.mkdir(exist_ok=True)

            # Verify we can write to the directory
            test_file = screenshots_dir / ".test_write"
            try:
                test_file.write_text("")
                test_file.unlink()
            except Exception:
                print(f"❌ Cannot write to screenshots directory: {screenshots_dir}")
                return ""

            # Generate filename with timestamp if not provided
            if not filename:
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                page_title = self.driver.title.replace(" ", "_").replace("/", "_")[:30]
                filename = f"screenshot_{timestamp}_{page_title}.png"
            elif not filename.endswith('.png'):
                filename += '.png'

            filepath = screenshots_dir / filename

            # Take screenshot
            self.driver.save_screenshot(str(filepath))

            # Get page info for context
            current_url = self.driver.current_url
            page_title = self.driver.title

            print(f"📸 Screenshot saved: {filepath}")
            print(f"   Page: {page_title}")
            print(f"   URL: {current_url}")
            if description:
                print(f"   Note: {description}")

            return str(filepath)

        except Exception as e:
            print(f"❌ Error taking screenshot: {e}")
            return ""

    def debug_current_page(self) -> None:
        """Debug the current browser page to help identify draft elements."""
        if not self.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        print("\n🔍 DEBUGGING CURRENT PAGE")
        print("=" * 50)

        try:
            # Take screenshot for debugging
            print("📸 Taking debug screenshot...")
            screenshot_path = self.take_screenshot(description="Debug analysis of current page")

            # Basic page info
            current_url = self.driver.current_url
            title = self.driver.title
            print(f"\n📄 Page URL: {current_url}")
            print(f"📄 Page Title: {title}")

            # Check if we're on ESPN
            if 'espn.com' not in current_url:
                print("⚠️  WARNING: Not on ESPN domain!")
                print("   Please navigate to your ESPN fantasy football draft page.")
                return

            # Test the exact selector that worked in browser console
            print("\n🎯 TESTING BROWSER CONSOLE SELECTOR")
            print("-" * 40)
            try:
                elements = self.driver.find_elements(By.CSS_SELECTOR, '.playerinfo__playername')
                print(f"🔍 Selector '.playerinfo__playername' found {len(elements)} elements")

                # Also test with JavaScript to compare
                js_count = self.driver.execute_script("return document.querySelectorAll('.playerinfo__playername').length")
                print(f"🔍 JavaScript querySelectorAll found {js_count} elements")

                if js_count > 0 and len(elements) == 0:
                    print("⚠️  DISCREPANCY: JavaScript finds elements but Selenium doesn't!")
                    print("   This suggests Selenium and browser are on different pages.")

                if elements:
                    first_element = elements[0]
                    element_text = first_element.text
                    text_content = first_element.get_attribute('textContent')
                    inner_text = first_element.get_attribute('innerText')

                    print(f"📝 First element details:")
                    print(f"   element.text: '{element_text}'")
                    print(f"   textContent: '{text_content}'")
                    print(f"   innerText: '{inner_text}'")

                    # Try to extract player name using our method
                    player_name = self.extract_player_name(text_content or element_text)
                    print(f"   Extracted name: '{player_name}'")

                    # Show element attributes
                    print("   Element attributes:")
                    for attr in ['class', 'id', 'data-player-name', 'data-name']:
                        value = first_element.get_attribute(attr)
                        if value:
                            print(f"     {attr}: '{value}'")

                    # Show parent element info
                    parent = first_element.find_element(By.XPATH, '..')
                    print(f"   Parent element: {parent.tag_name} class='{parent.get_attribute('class')}'")

                else:
                    print("❌ No elements found - this selector is not working in Selenium!")

                    # Try to find any elements with similar classes
                    print("\n🔍 Searching for similar elements...")
                    similar_elements = self.driver.find_elements(By.CSS_SELECTOR, '*[class*="player"]')
                    print(f"Found {len(similar_elements)} elements with 'player' in class name")

                    if similar_elements:
                        print("Sample elements:")
                        for i, el in enumerate(similar_elements[:5]):
                            print(f"  {i+1}. {el.get_attribute('class')}: '{el.text[:30]}...'")

            except Exception as e:
                print(f"❌ Error testing selector: {e}")

            # Check for iframes
            print("\n🔍 CHECKING FOR IFRAMES")
            print("-" * 30)
            try:
                iframes = self.driver.find_elements(By.TAG_NAME, 'iframe')
                print(f"Found {len(iframes)} iframe(s)")

                for i, iframe in enumerate(iframes):
                    src = iframe.get_attribute('src') or 'No src'
                    print(f"  Iframe {i+1}: {src[:50]}...")

                    # Check if draft content might be in iframe
                    if 'espn' in src.lower() or 'draft' in src.lower() or 'fantasy' in src.lower():
                        print(f"    ⚠️  This iframe might contain draft content!")

            except Exception as e:
                print(f"❌ Error checking iframes: {e}")

            # Test JavaScript execution (same as browser console)
            print("\n🟨 TESTING JAVASCRIPT EXECUTION")
            print("-" * 35)
            try:
                # Execute the exact JavaScript that worked in browser console
                js_result = self.driver.execute_script("""
                    const elements = document.querySelectorAll('.playerinfo__playername');
                    if (elements.length > 0) {
                        return {
                            count: elements.length,
                            firstElement: elements[0].textContent,
                            allElements: Array.from(elements).map(el => el.textContent).slice(0, 5)
                        };
                    } else {
                        return {count: 0, firstElement: null, allElements: []};
                    }
                """)

                print(f"📊 JavaScript querySelectorAll result:")
                print(f"   Count: {js_result['count']}")
                if js_result['firstElement']:
                    print(f"   First element: '{js_result['firstElement']}'")
                    print(f"   All elements: {js_result['allElements']}")
                else:
                    print("   No elements found via JavaScript!")

            except Exception as e:
                print(f"❌ Error executing JavaScript: {e}")

            # Try switching to iframes if found
            if len(iframes) > 0:
                print("\n🔄 TESTING IFRAME SWITCHING")
                print("-" * 30)
                original_window = self.driver.current_window_handle

                for i, iframe in enumerate(iframes):
                    try:
                        self.driver.switch_to.frame(iframe)
                        print(f"🔄 Switched to iframe {i+1}")

                        # Test the selector in this iframe
                        iframe_elements = self.driver.find_elements(By.CSS_SELECTOR, '.playerinfo__playername')
                        print(f"   Found {len(iframe_elements)} elements in iframe {i+1}")

                        if iframe_elements:
                            first_element = iframe_elements[0]
                            text_content = first_element.get_attribute('textContent')
                            print(f"   First element in iframe: '{text_content}'")

                            # Try JavaScript in iframe
                            js_iframe_result = self.driver.execute_script("""
                                const elements = document.querySelectorAll('.playerinfo__playername');
                                return elements.length > 0 ? elements[0].textContent : null;
                            """)

                            if js_iframe_result:
                                print(f"   JavaScript in iframe: '{js_iframe_result}'")

                        # Switch back to main content
                        self.driver.switch_to.default_content()

                    except Exception as e:
                        print(f"❌ Error switching to iframe {i+1}: {e}")
                        try:
                            self.driver.switch_to.default_content()
                        except:
                            pass

            # Look for common draft-related elements
            draft_indicators = [
                ('Draft Pick Messages', '.pick-message__container'),
                ('Player Names', '.playerinfo__playername'),
                ('Team Info', '.playerinfo__playerteam'),
                ('Positions', '.playerinfo__playerpos'),
                ('Pick Info', '.pick-info'),

                # Fallback selectors
                ('Draft Board', '.draftTable, .draft-board, .draftContainer'),
                ('Player Names Alt', '.player-name, [data-player-name]'),
                ('Draft Picks', '.draft-pick, .pick, .selection'),
                ('Team Info Alt', '.team-name, .franchise'),
                ('Round Info', '.round, .pick-number, .draft-round')
            ]

            print("\n🔍 LOOKING FOR DRAFT ELEMENTS:")
            for name, selectors in draft_indicators:
                try:
                    elements = self.driver.find_elements(By.CSS_SELECTOR, selectors)
                    print(f"  {name}: {len(elements)} elements found")
                    if elements:
                        for i, element in enumerate(elements[:3]):  # Show first 3
                            text = element.text.strip()
                            if text:
                                print(f"    └─ '{text[:80]}{'...' if len(text) > 80 else ''}'")
                except Exception as e:
                    print(f"  {name}: Error - {e}")

            # Try to find any text containing "draft" or "pick"
            print("\n🔍 LOOKING FOR DRAFT-RELATED TEXT:")
            try:
                all_text = self.driver.find_element(By.TAG_NAME, 'body').text
                draft_related_lines = []
                for line in all_text.split('\n'):
                    line_lower = line.lower()
                    if any(keyword in line_lower for keyword in ['draft', 'pick', 'round', 'player']):
                        draft_related_lines.append(line.strip())

                if draft_related_lines:
                    print(f"Found {len(draft_related_lines)} lines with draft-related keywords:")
                    for i, line in enumerate(draft_related_lines[:10]):  # Show first 10
                        print(f"  {i+1}. '{line[:100]}{'...' if len(line) > 100 else ''}'")
                else:
                    print("No draft-related text found on page.")

            except Exception as e:
                print(f"Error analyzing page text: {e}")

            # Test our extraction
            print("\n🧪 TESTING PLAYER EXTRACTION:")
            test_players = self.extract_drafted_players_from_browser(debug=True)

            if test_players:
                print(f"✅ Found {len(test_players)} potential players!")
                # Show first 3 players
                for i, player in enumerate(test_players[:3]):
                    print(f"  {i+1}. '{player['name']}' (via {player.get('selector', player.get('xpath', 'unknown'))})")

                # Show last player if there are more than 3
                if len(test_players) > 3:
                    last_player = test_players[-1]
                    print(f"  ... ({len(test_players) - 3} more players)")
                    print(f"  Last: '{last_player['name']}' (via {last_player.get('selector', last_player.get('xpath', 'unknown'))})")
            else:
                print("❌ No players found. The page might not be showing drafted players yet.")

            print("\n💡 DEBUGGING TIPS:")
            print("1. Make sure you're on the LIVE draft page (not just league page)")
            print("2. Wait for the draft to actually start showing picks")
            print("3. Try refreshing the page if no elements are found")
            print("4. Check browser console for any JavaScript errors")
            print("5. ESPN may have changed their page structure - selectors might need updating")

        except Exception as e:
            print(f"❌ Error debugging page: {e}")

    def save_page_html(self, filename: str = "espn_draft_page.html") -> None:
        """Save the current page HTML for inspection."""
        if not self.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        try:
            html_content = self.driver.page_source
            with open(filename, 'w', encoding='utf-8') as f:
                f.write(html_content)
            print(f"✅ Page HTML saved to: {filename}")
            print("💡 You can open this file in a browser to inspect the page structure")
            print("💡 Look for elements containing player names and draft information")
        except Exception as e:
            print(f"❌ Error saving page HTML: {e}")

    def start_debug_monitoring(self) -> bool:
        """Start monitoring with debug mode enabled."""
        if self.is_monitoring:
            print("📺 Draft monitoring is already running.")
            return False

        print("🚀 Setting up ESPN draft monitoring (DEBUG MODE)...")

        # Step 1: Open browser for user
        if not self.open_browser_for_user():
            return False

        # Step 2: Navigate to ESPN
        try:
            self.driver.get("https://www.espn.com/fantasy/")
            print("🏈 Opened ESPN Fantasy Football page")
        except Exception as e:
            print(f"❌ Error navigating to ESPN: {e}")
            self.close_browser()
            return False

        # Step 3: Wait for user to login and navigate
        if not self.wait_for_user_ready():
            print("❌ User cancelled setup.")
            self.close_browser()
            return False

        # Step 4: Start monitoring in debug mode
        self.is_monitoring = True
        self.monitor_thread = threading.Thread(target=lambda: self.monitor_draft(debug=True), daemon=True)
        self.monitor_thread.start()

        print("✅ Debug monitoring started! Will show detailed extraction information.")
        print("💡 Use 'debug' to analyze the current page")
        print("💡 Use 'html' to save page HTML for inspection")

        return True

    def stop_monitoring(self) -> bool:
        """Stop the draft monitoring thread and close browser."""
        if not self.is_monitoring:
            print("📺 Draft monitoring is not running.")
            return False

        self.is_monitoring = False
        if self.monitor_thread:
            self.monitor_thread.join(timeout=5)

        # Close browser
        self.close_browser()

        print("🛑 Draft monitoring stopped.")
        return True



    def get_status(self) -> Dict[str, any]:
        """Get current monitoring status."""
        return {
            'is_monitoring': self.is_monitoring,
            'browser_type': self.config['browser_type'],
            'poll_interval': self.config['poll_interval'],
            'total_players': len(self.players_db),
            'drafted_players': len(self.drafted_players),
            'auto_save': self.config['auto_save'],
            'notifications': self.config['notification_enabled']
        }


def test_watcher():
    """Test the draft watcher with a sample ESPN URL."""
    watcher = ESPNDraftWatcher()

    # Example ESPN draft URLs (these would need to be updated with real URLs)
    test_urls = [
        "https://fantasy.espn.com/football/draft?leagueId=12345&seasonId=2024",
        "https://fantasy.espn.com/football/auction?leagueId=12345&seasonId=2024"
    ]

    print("Testing ESPN Draft Watcher...")
    print(f"Loaded {len(watcher.players_db)} players")

    for url in test_urls:
        print(f"\nTesting URL: {url}")
        scraped = watcher.scrape_draft_page(url)
        print(f"Found {len(scraped)} potential players")

        if scraped:
            for player in scraped[:5]:  # Show first 5
                print(f"  - {player['name']}")


if __name__ == "__main__":
    test_watcher()
