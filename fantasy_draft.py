#!/usr/bin/env python3
"""
Fantasy Football Draft Program

A command-line tool to help with fantasy football drafts by managing NFL depth charts.
Allows you to query available players by team and position, and mark players as drafted.

Usage:
    python fantasy_draft.py

Features:
- View all available players by team and/or position
- Mark players as drafted
- View drafted players
- Save/load draft state
- Interactive CLI interface
"""

import json
import os
from selenium.webdriver.common.by import By
from typing import List, Dict, Optional, Any
from pathlib import Path
from dataclasses import dataclass
from enum import Enum
from espn_draft_watcher import ESPNDraftWatcher


@dataclass
class Player:
    """Represents a player in the depth chart."""
    team: str
    position: str
    name: str
    rank: int
    drafted: bool = False

    def to_dict(self) -> Dict[str, Any]:
        """Convert player to dictionary for JSON serialization."""
        return {
            'team': self.team,
            'position': self.position,
            'player': self.name,
            'rank': self.rank,
            'drafted': self.drafted
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'Player':
        """Create player from dictionary."""
        return cls(
            team=data['team'],
            position=data['position'],
            name=data['player'],
            rank=data['rank'],
            drafted=data.get('drafted', False)
        )


class FantasyDraftManager:
    """Manages the fantasy football draft process."""

    def __init__(self, data_dir: str = "team_depth_charts"):
        self.data_dir = Path(data_dir)
        self.players: List[Player] = []
        self.teams: List[str] = []
        self.positions: List[str] = []
        self.load_depth_charts()

    def load_depth_charts(self) -> None:
        """Load all team depth charts from JSON files."""
        if not self.data_dir.exists():
            print(f"Error: Data directory '{self.data_dir}' not found.")
            return

        self.players = []
        team_files = list(self.data_dir.glob("*.json"))

        if not team_files:
            print(f"No team depth chart files found in '{self.data_dir}'.")
            return

        for team_file in team_files:
            try:
                with open(team_file, 'r', encoding='utf-8') as f:
                    team_data = json.load(f)

                for player_data in team_data:
                    player = Player.from_dict(player_data)
                    self.players.append(player)

                    if player.team not in self.teams:
                        self.teams.append(player.team)
                    if player.position not in self.positions:
                        self.positions.append(player.position)

            except Exception as e:
                print(f"Error loading {team_file}: {e}")

        print(f"Loaded {len(self.players)} players from {len(self.teams)} teams")

    def save_depth_charts(self) -> None:
        """Save updated depth charts back to JSON files."""
        # Group players by team
        team_players = {}
        for player in self.players:
            if player.team not in team_players:
                team_players[player.team] = []
            team_players[player.team].append(player)

        for team_name, players in team_players.items():
            # Convert team name to filename format
            safe_filename = "".join(c for c in team_name.lower() if c.isalnum() or c in (' ', '_')).rstrip()
            safe_filename = safe_filename.replace(' ', '_') + '.json'

            team_file = self.data_dir / safe_filename
            team_data = [player.to_dict() for player in players]

            try:
                with open(team_file, 'w', encoding='utf-8') as f:
                    json.dump(team_data, f, indent=2)
                print(f"Saved {team_name} depth chart")
            except Exception as e:
                print(f"Error saving {team_name}: {e}")

    def get_available_players(self,
                           team: Optional[str] = None,
                           position: Optional[str] = None,
                           show_drafted: bool = False) -> List[Player]:
        """Get available players filtered by team and/or position."""
        filtered_players = self.players

        if team:
            # More flexible team matching - check if team name contains the search term
            team_lower = team.lower()
            filtered_players = [p for p in filtered_players if team_lower in p.team.lower()]

        if position:
            filtered_players = [p for p in filtered_players if p.position.upper() == position.upper()]

        if not show_drafted:
            filtered_players = [p for p in filtered_players if not p.drafted]

        return sorted(filtered_players, key=lambda p: (p.team, p.position, p.rank))

    def find_player(self, name: str):
        """Find a player by name (partial match). Returns (player, matches_list)."""
        name_lower = name.lower()
        matches = [p for p in self.players if name_lower in p.name.lower()]

        if len(matches) == 1:
            return matches[0], matches
        elif len(matches) > 1:
            # Sort by similarity (exact match first, then by name length similarity)
            def similarity_score(player):
                player_name_lower = player.name.lower()
                if player_name_lower == name_lower:
                    return 0  # Exact match gets highest score
                elif player_name_lower.startswith(name_lower):
                    return 1  # Starts with search term
                elif name_lower in player_name_lower:
                    return 2  # Contains search term
                else:
                    return 3  # Fallback

            matches.sort(key=lambda p: (similarity_score(p), len(p.name), p.name))
            top_matches = matches[:5]  # Show top 5 matches

            print(f"Multiple matches found for '{name}':")
            for i, player in enumerate(top_matches, 1):
                similarity_indicator = ""
                if player.name.lower().startswith(name_lower):
                    similarity_indicator = " (starts with)"
                print(f"  {i}. {player.name} ({player.team} - {player.position}){similarity_indicator}")

            if len(matches) > 5:
                print(f"  ... and {len(matches) - 5} more matches")

            return None, top_matches
        else:
            return None, []

    def draft_player(self, name: str) -> bool:
        """Mark a player as drafted."""
        player, matches = self.find_player(name)

        if not player and not matches:
            print(f"Player '{name}' not found.")
            return False

        if player:
            # Single match found
            if player.drafted:
                print(f"Player '{player.name}' is already drafted.")
                return False

            player.drafted = True
            print(f"Successfully drafted: {player.name} ({player.team} - {player.position})")
            return True

        # Multiple matches - let user choose
        if matches:
            while True:
                try:
                    choice = input("Enter number to select player (or 'cancel' to abort): ").strip().lower()

                    if choice == 'cancel':
                        print("Draft cancelled.")
                        return False

                    choice_num = int(choice)
                    if 1 <= choice_num <= len(matches):
                        selected_player = matches[choice_num - 1]

                        if selected_player.drafted:
                            print(f"Player '{selected_player.name}' is already drafted.")
                            return False

                        selected_player.drafted = True
                        print(f"Successfully drafted: {selected_player.name} ({selected_player.team} - {selected_player.position})")
                        return True
                    else:
                        print(f"Please enter a number between 1 and {len(matches)}, or 'cancel' to abort.")
                except ValueError:
                    print(f"Please enter a valid number between 1 and {len(matches)}, or 'cancel' to abort.")

        return False

    def undraft_player(self, name: str) -> bool:
        """Unmark a player as drafted."""
        player, matches = self.find_player(name)

        if not player and not matches:
            print(f"Player '{name}' not found.")
            return False

        if player:
            # Single match found
            if not player.drafted:
                print(f"Player '{player.name}' is not currently drafted.")
                return False

            player.drafted = False
            print(f"Successfully undrafted: {player.name} ({player.team} - {player.position})")
            return True

        # Multiple matches - let user choose
        if matches:
            while True:
                try:
                    choice = input("Enter number to select player (or 'cancel' to abort): ").strip().lower()

                    if choice == 'cancel':
                        print("Undraft cancelled.")
                        return False

                    choice_num = int(choice)
                    if 1 <= choice_num <= len(matches):
                        selected_player = matches[choice_num - 1]

                        if not selected_player.drafted:
                            print(f"Player '{selected_player.name}' is not currently drafted.")
                            return False

                        selected_player.drafted = False
                        print(f"Successfully undrafted: {selected_player.name} ({selected_player.team} - {selected_player.position})")
                        return True
                    else:
                        print(f"Please enter a number between 1 and {len(matches)}, or 'cancel' to abort.")
                except ValueError:
                    print(f"Please enter a valid number between 1 and {len(matches)}, or 'cancel' to abort.")

        return False

    def get_drafted_players(self) -> List[Player]:
        """Get all drafted players."""
        return [p for p in self.players if p.drafted]

    def clear_all_drafts(self) -> int:
        """Clear draft status for all players. Returns count of players affected."""
        count = 0
        for player in self.players:
            if player.drafted:
                player.drafted = False
                count += 1
        return count

    def print_players(self, players: List[Player], show_rank: bool = True) -> None:
        """Print a formatted list of players."""
        if not players:
            print("No players found.")
            return

        current_team = None
        current_position = None

        for player in players:
            if player.team != current_team:
                print(f"\n{player.team}:")
                current_team = player.team
                current_position = None

            if player.position != current_position:
                print(f"  {player.position}:")
                current_position = player.position

            rank_info = f" (#{player.rank})" if show_rank else ""
            drafted_marker = " [DRAFTED]" if player.drafted else ""
            print(f"    {player.name}{rank_info}{drafted_marker}")


class DraftCLI:
    """Command-line interface for the fantasy draft program."""

    def __init__(self):
        self.manager = FantasyDraftManager()
        self.watcher = ESPNDraftWatcher()
        self.commands = {
            'help': self.show_help,
            'h': self.show_help,
            '?': self.show_help,
            'teams': self.show_teams,
            'positions': self.show_positions,
            'show': self.show_players,
            'draft': self.draft_player,
            'undraft': self.undraft_player,
            'drafted': self.show_drafted,
            'find': self.find_player,
            'clear': self.clear_drafts,
            'watch': self.watch_draft,
            'unwatch': self.unwatch_draft,
            'debug_watch': self.debug_watch_draft,
            'debug': self.debug_current_page,
            'html': self.save_page_html,
            'test_selector': self.test_selector,
            'page_info': self.show_page_info,
            'find_draft_url': self.find_draft_url,
            'navigate': self.navigate_to_url,
            'windows': self.show_windows,
            'switch': self.switch_window,
            'screenshot': self.take_screenshot,
            'config': self.configure_watcher,
            'status': self.show_watcher_status,
            'browsers': self.show_browser_info,
            'fast': self.set_fast_polling,
            'check_session': self.check_draft_session,
            'refresh_draft': self.refresh_draft_page,
            'inject_tracker': self.inject_draft_tracker,
            'get_drafted': self.get_drafted_from_script,
            'save': self.save_data,
            'stats': self.show_stats,
            'quit': self.quit_program,
            'q': self.quit_program,
            'exit': self.quit_program
        }

    def run(self) -> None:
        """Run the interactive CLI."""
        print("\n" + "="*60)
        print("🏈 FANTASY FOOTBALL DRAFT ASSISTANT 🏈")
        print("="*60)
        print("Type 'help' for available commands or 'quit' to exit.")
        print()

        while True:
            try:
                command = input("fantasy-draft> ").strip()
                if not command:
                    continue

                parts = command.split()
                cmd = parts[0].lower()
                args = parts[1:]

                if cmd in self.commands:
                    self.commands[cmd](args)
                else:
                    print(f"Unknown command: {cmd}. Type 'help' for available commands.")

            except KeyboardInterrupt:
                print("\nUse 'quit' to exit the program.")
            except EOFError:
                break

    def show_help(self, args: List[str]) -> None:
        """Show available commands."""
        print("\nAvailable Commands:")
        print("  help (h, ?)         - Show this help message")
        print("  teams               - Show all available teams")
        print("  positions           - Show all available positions")
        print("  show [team] [pos]   - Show available players (optional filters)")
        print("  draft <name>        - Mark a player as drafted")
        print("  undraft <name>      - Unmark a player as drafted")
        print("  drafted             - Show all drafted players")
        print("  clear               - Clear all draft statuses (with confirmation)")
        print("  watch               - Start browser monitoring for ESPN drafts")
        print("  debug_watch         - Start monitoring with debug output")
        print("  unwatch             - Stop monitoring and close browser")
        print("  debug               - Analyze current page for draft elements (takes screenshot)")
        print("  html [filename]     - Save current page HTML for inspection")
        print("  test_selector <sel> - Test a specific CSS selector")
        print("  page_info           - Show detailed current page info")
        print("  navigate <url>      - Navigate browser to specific URL")
        print("  windows             - Show all browser windows/tabs")
        print("  switch <num>        - Switch to specific window/tab")
        print("  screenshot [name]   - Take screenshot of current page")
        print("  find_draft_url      - Help find your draft page URL")
        print("  browsers            - Check available browsers and drivers")
        print("  fast                - Enable 1-second fast polling")
        print("  check_session       - Check current draft session status")
        print("  refresh_draft       - Refresh current draft page")
        print("  inject_tracker      - Inject JavaScript tracker script")
        print("  get_drafted         - Get drafted players from JS tracker")
        print("  config <setting>    - Configure draft watcher settings")
        print("  status              - Show draft watcher status")
        print("  find <name>         - Find a player by name")
        print("  save                - Save changes to depth charts")
        print("  stats               - Show draft statistics")
        print("  quit (q, exit)      - Exit the program")
        print("\nExamples:")
        print("  show chiefs         - Show Chiefs players")
        print("  show chiefs qb      - Show Chiefs QBs")
        print("  show qb             - Show all QBs")
        print("  draft patrick mahomes - Draft Patrick Mahomes")
        print("  draft pat            - Shows top 5 matches, type number to select")
        print("  config interval 3    - Set even faster monitoring (3 seconds)")
        print("  fast                 - Enable 1-second ultra-fast monitoring")
        print("  watch                - Open browser and start draft monitoring")
        print("  debug_watch          - Start monitoring with detailed debug output")
        print("  debug                - Analyze current page for draft elements")
        print("  html draft_page.html - Save page HTML for inspection")
        print("  page_info            - Show detailed current page information")
        print("  test_selector .playerinfo__playername - Test specific CSS selector")
        print("  find_draft_url       - Find your draft page URL from current page")
        print("  navigate https://fantasy.espn.com/football/draft?leagueId=12345 - Go to draft page")
        print("  windows              - Show all open browser windows/tabs")
        print("  switch 2             - Switch to window/tab number 2")
        print("  screenshot           - Take screenshot with auto-generated name")
        print("  screenshot my_debug  - Take screenshot with custom name")
        print("  debug                - Analyze page and take debug screenshot")
        print("  check_session        - Check if still connected to draft")
        print("  refresh_draft        - Refresh draft page without losing session")
        print("  inject_tracker       - Inject JavaScript draft tracker")
        print("  get_drafted          - Get players from JS tracker & mark drafted")
        print("  status               - Check monitoring status")
        print("  unwatch              - Stop monitoring and close browser")
        print()

    def show_teams(self, args: List[str]) -> None:
        """Show all available teams."""
        print("\nAvailable Teams:")
        for team in sorted(self.manager.teams):
            print(f"  {team}")
        print(f"\nTotal: {len(self.manager.teams)} teams")

    def show_positions(self, args: List[str]) -> None:
        """Show all available positions."""
        print("\nAvailable Positions:")
        for position in sorted(self.manager.positions):
            print(f"  {position}")
        print(f"\nTotal: {len(self.manager.positions)} positions")

    def show_players(self, args: List[str]) -> None:
        """Show players with optional filtering."""
        if not args:
            # No arguments - show all players
            team = None
            position = None
        elif len(args) == 1:
            # One argument - could be team or position
            arg = args[0].upper()
            # Check if it looks like a position (short uppercase string)
            if len(arg) <= 3 and arg in self.manager.positions:
                team = None
                position = arg
            else:
                # Assume it's a team name
                team = args[0]
                position = None
        else:
            # Two or more arguments - first is team, second is position
            team = args[0]
            position = args[1].upper()

        players = self.manager.get_available_players(team=team, position=position)
        self.manager.print_players(players)

    def draft_player(self, args: List[str]) -> None:
        """Draft a player."""
        if not args:
            print("Usage: draft <player_name>")
            return

        name = " ".join(args)
        if self.manager.draft_player(name):
            # Refresh watcher's player database to stay in sync
            self.watcher.load_players_database()

    def undraft_player(self, args: List[str]) -> None:
        """Undraft a player."""
        if not args:
            print("Usage: undraft <player_name>")
            return

        name = " ".join(args)
        if self.manager.undraft_player(name):
            # Refresh watcher's player database to stay in sync
            self.watcher.load_players_database()

    def show_drafted(self, args: List[str]) -> None:
        """Show all drafted players."""
        drafted = self.manager.get_drafted_players()
        if drafted:
            print(f"\nDrafted Players ({len(drafted)}):")
            self.manager.print_players(drafted, show_rank=False)
        else:
            print("No players drafted yet.")

    def clear_drafts(self, args: List[str]) -> None:
        """Clear all draft statuses."""
        drafted_count = len(self.manager.get_drafted_players())

        if drafted_count == 0:
            print("No players are currently drafted.")
            return

        # Ask for confirmation
        while True:
            response = input(f"Are you sure you want to clear draft status for all {drafted_count} drafted players? (yes/no): ").strip().lower()

            if response in ['yes', 'y']:
                count_cleared = self.manager.clear_all_drafts()
                print(f"Successfully cleared draft status for {count_cleared} players.")

                # Refresh watcher's player database to stay in sync
                self.watcher.load_players_database()

                # Ask if they want to save the changes
                while True:
                    save_response = input("Would you like to save these changes to the depth chart files? (yes/no): ").strip().lower()
                    if save_response in ['yes', 'y']:
                        self.manager.save_depth_charts()
                        print("Changes saved successfully!")
                        break
                    elif save_response in ['no', 'n']:
                        print("Changes not saved. Use 'save' command later to save manually.")
                        break
                    else:
                        print("Please answer 'yes' or 'no'.")
                break
            elif response in ['no', 'n']:
                print("Clear operation cancelled.")
                break
            else:
                print("Please answer 'yes' or 'no'.")

    def watch_draft(self, args: List[str]) -> None:
        """Start watching ESPN draft page for automatic updates."""
        if not self.watcher.config['espn_draft_url']:
            print("❌ No ESPN draft URL configured.")
            print("Use 'config url <espn_url>' to set the draft page URL first.")
            return

        if self.watcher.start_monitoring():
            print("✅ Draft watcher started! The system will automatically detect and mark drafted players.")
            print("Use 'status' to check monitoring status or 'unwatch' to stop.")
        else:
            print("❌ Failed to start draft watcher.")

    def debug_watch_draft(self, args: List[str]) -> None:
        """Start monitoring ESPN draft page in debug mode."""
        if not self.watcher.config['espn_draft_url']:
            print("❌ No ESPN draft URL configured.")
            print("Use 'config url <espn_url>' to set the draft page URL first.")
            return

        if self.watcher.start_debug_monitoring():
            print("✅ Debug monitoring started!")
            print("🔍 This will show detailed information about what the system finds.")
        else:
            print("❌ Failed to start debug monitoring.")

    def debug_current_page(self, args: List[str]) -> None:
        """Debug the current browser page to identify draft elements."""
        self.watcher.debug_current_page()

    def save_page_html(self, args: List[str]) -> None:
        """Save the current page HTML for inspection."""
        filename = args[0] if args else "espn_draft_page.html"
        self.watcher.save_page_html(filename)

    def test_selector(self, args: List[str]) -> None:
        """Test a specific CSS selector on the current page."""
        if not args:
            print("Usage: test_selector <css_selector>")
            print("Example: test_selector .playerinfo__playername")
            return

        selector = args[0]
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        try:
            elements = self.watcher.driver.find_elements(By.CSS_SELECTOR, selector)
            print(f"🎯 Testing selector: {selector}")
            print(f"📊 Found {len(elements)} elements")

            if elements:
                print("\n📋 Element contents:")
                for i, element in enumerate(elements[:10]):  # Show first 10
                    text = element.text.strip()
                    if text:
                        print(f"  {i+1}. '{text[:100]}{'...' if len(text) > 100 else ''}'")

                        # Show element attributes
                        attrs = self.watcher.driver.execute_script("""
                            var elem = arguments[0];
                            var attrs = {};
                            for (var i = 0; i < elem.attributes.length; i++) {
                                var attr = elem.attributes[i];
                                attrs[attr.name] = attr.value;
                            }
                            return attrs;
                        """, element)

                        if attrs:
                            print(f"     Attributes: {attrs}")

                if len(elements) > 10:
                    print(f"  ... and {len(elements) - 10} more elements")
            else:
                print("❌ No elements found with this selector")
                print("💡 Try a different selector or check if you're on the right page")

        except Exception as e:
            print(f"❌ Error testing selector: {e}")

    def show_page_info(self, args: List[str]) -> None:
        """Show detailed information about the current page."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        try:
            # Basic page info
            current_url = self.watcher.driver.current_url
            title = self.watcher.driver.title
            print("📄 CURRENT PAGE INFO")
            print("=" * 50)
            print(f"URL: {current_url}")
            print(f"Title: {title}")

            # Check if it's ESPN
            if 'espn.com' not in current_url:
                print("⚠️  WARNING: Not on ESPN domain!")
                print("   Please navigate to https://www.espn.com/fantasy/")
                return

            # Check for draft-related keywords in the page
            page_text = self.watcher.driver.find_element(By.TAG_NAME, 'body').text.lower()
            draft_keywords = ['draft', 'pick', 'round', 'player', 'roster', 'team']
            found_keywords = []

            for keyword in draft_keywords:
                if keyword in page_text:
                    count = page_text.count(keyword)
                    found_keywords.append(f"{keyword} ({count})")

            print("🔍 DRAFT-RELATED KEYWORDS FOUND:")
            if found_keywords:
                for keyword in found_keywords:
                    print(f"  ✓ {keyword}")
            else:
                print("  ❌ No draft-related keywords found")

            # Check for common ESPN page types
            if 'team?' in current_url:
                print("📋 PAGE TYPE: Team Roster Page")
                print("💡 This is a team roster page, not the live draft page")
                print("   To see drafted players, you need to go to the draft page")

            elif 'draft?' in current_url:
                print("📋 PAGE TYPE: Draft Page")
                print("✅ This looks like a draft page - you should see picks here")

            elif 'league?' in current_url:
                print("📋 PAGE TYPE: League Page")
                print("💡 This is the league home page")
                print("   Look for a 'Draft' or 'Live Draft' link to go to the draft page")

            else:
                print("📋 PAGE TYPE: Other ESPN Page")
                print("💡 Navigate to your fantasy football draft page")

            # Suggest next steps
            print("🎯 NEXT STEPS:")
            print("1. If you're not on a draft page, navigate to:")
            print("   https://fantasy.espn.com/football/draft?leagueId=YOUR_LEAGUE_ID")
            print("2. Use 'debug' command to analyze the current page")
            print("3. Use 'test_selector .playerinfo__playername' to test player detection")

        except Exception as e:
            print(f"❌ Error getting page info: {e}")

    def find_draft_url(self, args: List[str]) -> None:
        """Help find the correct draft URL from the current page."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        try:
            current_url = self.watcher.driver.current_url

            if 'espn.com' not in current_url:
                print("❌ Not on ESPN. Please navigate to your fantasy league first.")
                return

            # Extract league ID from current URL
            league_id = None
            if 'leagueId=' in current_url:
                import re
                match = re.search(r'leagueId=(\d+)', current_url)
                if match:
                    league_id = match.group(1)

            if league_id:
                draft_url = f"https://fantasy.espn.com/football/draft?leagueId={league_id}"
                print("🎯 FOUND DRAFT URL:")
                print(f"   {draft_url}")
                print("💡 To go to this draft page:")
                print("   1. Copy the URL above")
                print("   2. Paste it in the browser address bar")
                print("   3. Or use the browser's back/forward buttons")
                print("   4. Then type 'ready' when you're on the draft page")

                # Ask if they want to navigate there
                response = input("Would you like me to navigate to this draft URL? (yes/no): ").strip().lower()
                if response in ['yes', 'y']:
                    try:
                        self.watcher.driver.get(draft_url)
                        print("✅ Navigated to draft page!")
                        print("📋 When the draft picks are visible, type 'ready'")
                    except Exception as e:
                        print(f"❌ Error navigating: {e}")
            else:
                print("❌ Could not find league ID in current URL")
                print("💡 Make sure you're on any page of your ESPN fantasy league")
                print("   The URL should contain 'leagueId=12345' or similar")

        except Exception as e:
            print(f"❌ Error finding draft URL: {e}")

    def navigate_to_url(self, args: List[str]) -> None:
        """Navigate the browser to a specific URL."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        if not args:
            print("❌ Usage: navigate <url>")
            print("💡 Example: navigate https://fantasy.espn.com/football/draft?leagueId=12345")
            return

        url = args[0]
        if not url.startswith(('http://', 'https://')):
            print("❌ URL must start with http:// or https://")
            return

        try:
            print(f"🌐 Navigating to: {url}")

            # Get initial window handles
            initial_windows = self.watcher.driver.window_handles
            initial_window_count = len(initial_windows)
            print(f"📊 Initial windows: {initial_window_count}")

            # Store current cookies before navigation to preserve session
            print("💾 Preserving current session...")
            try:
                cookies = self.watcher.driver.get_cookies()
                print(f"   Saved {len(cookies)} cookies from current session")
            except Exception as e:
                print(f"   Could not save cookies: {e}")
                cookies = []

            # Navigate to the URL
            print("🌐 Navigating to draft page...")
            self.watcher.driver.get(url)

            # Wait for page to load and check connection
            import time
            time.sleep(5)  # Increased wait time for draft page

            # Check if navigation was successful
            current_url = self.watcher.driver.current_url
            current_title = self.watcher.driver.title

            print(f"📄 Current URL: {current_url}")
            print(f"📄 Page Title: {current_title}")

            # Check for disconnection indicators
            if 'espn.com' not in current_url:
                print("❌ DISCONNECTED: No longer on ESPN!")
                print("   The draft session may have been lost.")
                return

            if 'login' in current_url.lower() or 'signin' in current_url.lower():
                print("❌ DISCONNECTED: Redirected to login page!")
                print("   Your ESPN session may have expired.")
                print("   💡 Try logging in again in your browser")
                return

            if 'draft' not in current_url.lower() and 'draft' not in current_title.lower():
                print("⚠️  WARNING: Not on draft page!")
                print("   You may need to navigate manually to the draft.")
                print(f"   Expected: draft in URL or title")
                print(f"   Got: URL='{current_url}', Title='{current_title}'")

            # Wait additional time for draft content to load
            print("⏳ Waiting for draft content to load...")
            time.sleep(3)

            # Check for new windows/tabs
            current_windows = self.watcher.driver.window_handles
            current_window_count = len(current_windows)

            print(f"📊 Current windows: {current_window_count}")

            if current_window_count > initial_window_count:
                print(f"🆕 New tab/window detected! ({current_window_count - initial_window_count} new)")

                # Switch to the newest window (usually the draft page)
                new_window = current_windows[-1]  # Last window is usually the newest
                self.watcher.driver.switch_to.window(new_window)
                print("🔄 Switched to new window/tab")

                # Close the old window if it's not needed
                if initial_window_count == 1:
                    old_window = initial_windows[0]
                    try:
                        self.watcher.driver.switch_to.window(old_window)
                        self.watcher.driver.close()
                        self.watcher.driver.switch_to.window(new_window)
                        print("🗑️  Closed old window")
                    except Exception as e:
                        print(f"⚠️  Could not close old window: {e}")

            # Show current page info
            current_url = self.watcher.driver.current_url
            title = self.watcher.driver.title
            print(f"✅ Now on: {current_url}")
            print(f"📄 Page title: {title}")

            # Test if we're on the right page
            if 'draft' in current_url.lower() or 'draft' in title.lower():
                print("✅ Looks like we're on a draft page!")
            elif 'espn.com' in current_url:
                print("ℹ️  On ESPN page, but may not be draft page yet")
            else:
                print("⚠️  Not on ESPN - you may need to navigate manually")

        except Exception as e:
            print(f"❌ Error navigating to URL: {e}")

    def show_windows(self, args: List[str]) -> None:
        """Show all open browser windows/tabs."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        try:
            windows = self.watcher.driver.window_handles
            current_window = self.watcher.driver.current_window_handle

            print(f"\n🪟 BROWSER WINDOWS ({len(windows)} total)")
            print("=" * 40)

            for i, window_handle in enumerate(windows):
                try:
                    # Switch to window to get its info
                    self.watcher.driver.switch_to.window(window_handle)
                    url = self.watcher.driver.current_url
                    title = self.watcher.driver.title

                    # Mark current window
                    marker = "👉 CURRENT" if window_handle == current_window else "   "

                    print(f"{marker} Window {i+1}: {window_handle[:8]}...")
                    print(f"     URL: {url}")
                    print(f"     Title: {title}")

                    # Check if it looks like a draft page
                    if 'draft' in url.lower() or 'draft' in title.lower():
                        print("     🏈 DRAFT PAGE DETECTED!")

                except Exception as e:
                    print(f"   Window {i+1}: Error getting info - {e}")

            # Switch back to original window
            self.watcher.driver.switch_to.window(current_window)

        except Exception as e:
            print(f"❌ Error getting window info: {e}")

    def switch_window(self, args: List[str]) -> None:
        """Switch to a specific browser window/tab."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        if not args:
            print("❌ Usage: switch <window_number>")
            print("💡 First run 'windows' to see available windows")
            print("💡 Example: switch 2")
            return

        try:
            window_number = int(args[0]) - 1  # Convert to 0-based index
            windows = self.watcher.driver.window_handles

            if window_number < 0 or window_number >= len(windows):
                print(f"❌ Invalid window number. Available: 1-{len(windows)}")
                return

            target_window = windows[window_number]

            print(f"🔄 Switching to window {args[0]}...")
            self.watcher.driver.switch_to.window(target_window)

            # Show new window info
            url = self.watcher.driver.current_url
            title = self.watcher.driver.title

            print(f"✅ Now on window {args[0]}:")
            print(f"   URL: {url}")
            print(f"   Title: {title}")

        except ValueError:
            print("❌ Window number must be a number")
        except Exception as e:
            print(f"❌ Error switching window: {e}")

    def take_screenshot(self, args: List[str]) -> None:
        """Take a screenshot of the current browser page."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        # Optional filename and description
        filename = args[0] if args else None
        description = " ".join(args[1:]) if len(args) > 1 else ""

        try:
            print("📸 Taking screenshot...")
            screenshot_path = self.watcher.take_screenshot(filename, description)

            if screenshot_path:
                print(f"✅ Screenshot saved successfully!")
                print(f"   Location: {screenshot_path}")

                # List all screenshots in the directory
                try:
                    from pathlib import Path
                    screenshots_dir = Path("screenshots")
                    if screenshots_dir.exists():
                        screenshots = list(screenshots_dir.glob("*.png"))
                        if screenshots:
                            print(f"\n📁 All screenshots ({len(screenshots)} total):")
                            for i, shot in enumerate(sorted(screenshots, reverse=True)[:5]):  # Show latest 5
                                print(f"   {i+1}. {shot.name}")
                            if len(screenshots) > 5:
                                print(f"   ... and {len(screenshots) - 5} more")
                except Exception as e:
                    print(f"⚠️  Could not list screenshots: {e}")

        except Exception as e:
            print(f"❌ Error taking screenshot: {e}")

    def check_draft_session(self, args: List[str]) -> None:
        """Check the current draft session status."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        try:
            current_url = self.watcher.driver.current_url
            current_title = self.watcher.driver.title

            print("🔍 DRAFT SESSION STATUS")
            print("=" * 40)
            print(f"📄 Current URL: {current_url}")
            print(f"📄 Page Title: {current_title}")

            # Check connection status
            if 'espn.com' not in current_url:
                print("❌ STATUS: DISCONNECTED - Not on ESPN")
                print("   💡 Solution: Navigate back to ESPN fantasy football")
                return

            if 'login' in current_url.lower() or 'signin' in current_url.lower():
                print("❌ STATUS: SESSION EXPIRED - On login page")
                print("   💡 Solution: Log in again in the browser")
                return

            if 'draft' in current_url.lower() or 'draft' in current_title.lower():
                print("✅ STATUS: CONNECTED - On draft page")

                # Test if we can find players (quick test)
                try:
                    elements = self.watcher.driver.find_elements(By.CSS_SELECTOR, '.playerinfo__playername')
                    if elements:
                        print(f"✅ STATUS: ACTIVE - Found {len(elements)} players on page")
                        if len(elements) > 0:
                            first_player = elements[0].text or elements[0].get_attribute('textContent')
                            print(f"   First player: '{first_player}'")
                        if len(elements) > 1:
                            last_player = elements[-1].text or elements[-1].get_attribute('textContent')
                            print(f"   Last player: '{last_player}'")
                    else:
                        print("⚠️  STATUS: PAGE LOADED - No players found yet")
                        print("   💡 May need to wait for draft to start")
                except Exception as e:
                    print(f"⚠️  STATUS: UNKNOWN - Error checking players: {e}")

            else:
                print("⚠️  STATUS: ON ESPN - But not on draft page")
                print("   💡 Navigate to your draft room")

        except Exception as e:
            print(f"❌ Error checking session: {e}")

    def refresh_draft_page(self, args: List[str]) -> None:
        """Refresh the current draft page or navigate to draft if not there."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        try:
            current_url = self.watcher.driver.current_url
            current_title = self.watcher.driver.title

            print("🔄 REFRESHING DRAFT PAGE")
            print("=" * 40)

            # If we're already on a draft page, just refresh
            if 'draft' in current_url.lower() or 'draft' in current_title.lower():
                print("✅ Already on draft page - refreshing...")
                self.watcher.driver.refresh()

                # Wait for refresh to complete
                import time
                time.sleep(5)

                # Check if refresh was successful
                new_url = self.watcher.driver.current_url
                new_title = self.watcher.driver.title

                if 'draft' in new_url.lower() or 'draft' in new_title.lower():
                    print("✅ Draft page refreshed successfully!")
                    print(f"   URL: {new_url}")
                    print(f"   Title: {new_title}")

                    # Test if players are still there
                    try:
                        elements = self.watcher.driver.find_elements(By.CSS_SELECTOR, '.playerinfo__playername')
                        print(f"   Players found: {len(elements)}")
                    except Exception as e:
                        print(f"   Could not check players: {e}")

                else:
                    print("❌ Refresh failed - no longer on draft page")
                    print("   You may need to navigate back to the draft manually")

            else:
                print("⚠️  Not currently on draft page")
                print("💡 Use 'find_draft_url' to locate your draft, then 'navigate <url>'")

        except Exception as e:
            print(f"❌ Error refreshing draft page: {e}")

    def inject_draft_tracker(self, args: List[str]) -> None:
        """Inject the JavaScript draft tracker script into the browser."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        print("🚀 Injecting JavaScript draft tracker...")
        if self.watcher.inject_draft_tracker_script():
            print("✅ Script injected! Look for the floating UI panel in your browser.")
            print("💡 The tracker will automatically monitor for new drafted players.")
            print("💡 Use 'get_drafted' to retrieve the data from the script.")

    def get_drafted_from_script(self, args: List[str]) -> None:
        """Retrieve drafted players from the JavaScript tracker script."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        print("📊 Retrieving players from JavaScript tracker...")
        players = self.watcher.get_drafted_players_from_script()

        if players:
            print(f"✅ Retrieved {len(players)} drafted players:")
            # Show first few and last few
            for i, player in enumerate(players[:5]):
                print(f"  {i+1}. {player}")

            if len(players) > 5:
                print(f"  ... ({len(players) - 5} more players)")
                # Show last 3
                for i, player in enumerate(players[-3:]):
                    print(f"  {len(players) - 2 + i}. {player}")

            # Process the players (mark as drafted in our system)
            newly_drafted = []
            for player_name in players:
                if self._process_drafted_player(player_name):
                    newly_drafted.append(player_name)

            if newly_drafted:
                print(f"✅ Marked {len(newly_drafted)} players as drafted in the system")
                if self.watcher.config['auto_save']:
                    print("💾 Auto-saving changes...")
                    self.save_data([])
            else:
                print("ℹ️  All players were already marked as drafted")
        else:
            print("❌ No players retrieved from JavaScript tracker")
            print("💡 Make sure the draft tracker script is running (use 'inject_tracker')")

    def _process_drafted_player(self, player_name: str) -> bool:
        """Process a single drafted player - helper for get_drafted_from_script."""
        # Clean the name
        clean_name = self.watcher.extract_player_name(player_name)

        # Find matching player in our database
        matched_player = self.watcher.find_matching_player(clean_name)

        if matched_player and matched_player not in self.manager.drafted_players:
            # Mark as drafted
            self.manager.drafted_players.add(matched_player)
            # Update the depth chart
            if matched_player in self.manager.player_depth:
                del self.manager.player_depth[matched_player]
            return True

        return False

    def set_fast_polling(self, args: List[str]) -> None:
        """Set polling interval to 1 second for fast monitoring."""
        if not self.watcher.driver:
            print("❌ No browser active. Run 'watch' first.")
            return

        # Set to 1 second polling
        self.watcher.config['poll_interval'] = 1
        self.watcher.save_config()

        print("⚡ FAST POLLING ENABLED!")
        print("   Poll interval set to 1 second")
        print("   ⚠️  Warning: Fast polling may impact performance")
        print("   💡 Use 'config interval 5' to return to normal speed")
        print("   🛑 Use 'config interval 15' for slower, more stable monitoring")

    def unwatch_draft(self, args: List[str]) -> None:
        """Stop watching ESPN draft page."""
        if self.watcher.stop_monitoring():
            print("✅ Draft watcher stopped.")
        else:
            print("❌ Draft watcher was not running.")

    def configure_watcher(self, args: List[str]) -> None:
        """Configure the ESPN draft watcher settings."""
        if not args:
            print("Usage: config <setting> <value>")
            print("Settings:")
            print("  browser <chrome/firefox> - Choose browser (default: firefox)")
            print("  interval <seconds>      - Set polling interval (default: 5s)")
            print("  autosave <on|off>       - Enable/disable auto-save")
            print("  notifications <on|off>  - Enable/disable notifications")
            print("  headless <on|off>       - Show/hide browser window")
            print("  fast                    - Quick command to set 1s polling")
            return

        setting = args[0].lower()

        if setting == 'browser':
            if len(args) < 2:
                print("Usage: config browser <chrome/firefox>")
                return
            browser = args[1].lower()
            if browser in ['chrome', 'firefox']:
                self.watcher.config['browser_type'] = browser
                self.watcher.save_config()
                print(f"✅ Browser set to: {browser}")
            else:
                print("❌ Invalid browser. Choose 'chrome' or 'firefox'.")

        elif setting == 'interval':
            if len(args) < 2:
                print("Usage: config interval <seconds>")
                return
            try:
                interval = int(args[1])
                if interval < 10:
                    print("❌ Interval must be at least 10 seconds.")
                    return
                self.watcher.config['poll_interval'] = interval
                self.watcher.save_config()
                print(f"✅ Polling interval set to {interval} seconds.")
            except ValueError:
                print("❌ Invalid interval. Must be a number.")

        elif setting == 'autosave':
            if len(args) < 2:
                print("Usage: config autosave <on|off>")
                return
            value = args[1].lower()
            if value in ['on', 'yes', 'true', '1']:
                self.watcher.config['auto_save'] = True
                print("✅ Auto-save enabled.")
            elif value in ['off', 'no', 'false', '0']:
                self.watcher.config['auto_save'] = False
                print("✅ Auto-save disabled.")
            else:
                print("❌ Use 'on' or 'off'.")

        elif setting == 'notifications':
            if len(args) < 2:
                print("Usage: config notifications <on|off>")
                return
            value = args[1].lower()
            if value in ['on', 'yes', 'true', '1']:
                self.watcher.config['notification_enabled'] = True
                print("✅ Notifications enabled.")
            elif value in ['off', 'no', 'false', '0']:
                self.watcher.config['notification_enabled'] = False
                print("✅ Notifications disabled.")
            else:
                print("❌ Use 'on' or 'off'.")

        elif setting == 'headless':
            if len(args) < 2:
                print("Usage: config headless <on|off>")
                return
            value = args[1].lower()
            if value in ['on', 'yes', 'true', '1']:
                self.watcher.config['browser_headless'] = True
                print("✅ Browser will run in headless mode (hidden).")
            elif value in ['off', 'no', 'false', '0']:
                self.watcher.config['browser_headless'] = False
                print("✅ Browser will be visible.")
            else:
                print("❌ Use 'on' or 'off'.")

        else:
            print(f"❌ Unknown setting: {setting}")
            print("Available settings: interval, autosave, notifications, headless")

    def show_watcher_status(self, args: List[str]) -> None:
        """Show current draft watcher status."""
        status = self.watcher.get_status()

        print("\n📊 Draft Watcher Status:")
        print("=" * 40)
        print(f"Monitoring: {'🟢 ACTIVE' if status['is_monitoring'] else '🔴 INACTIVE'}")
        print(f"Browser: {status.get('browser_type', 'Not configured').title()}")
        print(f"Poll Interval: {status['poll_interval']} seconds")
        print(f"Auto-save: {'Enabled' if status['auto_save'] else 'Disabled'}")
        print(f"Notifications: {'Enabled' if status['notifications'] else 'Disabled'}")
        print(f"Total Players: {status['total_players']}")
        print(f"Drafted Players: {status['drafted_players']}")

        if status['is_monitoring']:
            print("\n💡 The watcher is actively monitoring for new drafts.")
            print("Use 'unwatch' to stop monitoring.")
        else:
            print("\n💡 Use 'watch' to start monitoring, or 'config url <url>' to set the draft page.")

    def show_browser_info(self, args: List[str]) -> None:
        """Show information about available browsers and drivers."""
        browsers = self.watcher.detect_available_browsers()

        print("\n🌐 Browser Availability Check:")
        print("=" * 50)

        # Browser binaries
        print("📱 Browsers:")
        print(f"  Chrome:  {'✅ Available' if browsers['chrome'] else '❌ Not found'}")
        print(f"  Firefox: {'✅ Available' if browsers['firefox'] else '❌ Not found'}")

        print("\n🚗 Drivers:")
        print(f"  ChromeDriver:  {'✅ Found' if browsers['chrome_driver'] else '❌ Not found'}")
        if not browsers['chrome_driver']:
            print(f"    Expected at: {self.watcher.config['chrome_driver_path']}")
        print(f"  GeckoDriver:   {'✅ Found' if browsers['firefox_driver'] else '❌ Not found'}")
        if not browsers['firefox_driver']:
            print(f"    Expected at: {self.watcher.config['firefox_driver_path']}")

        print(f"\n⚙️  Current browser setting: {self.watcher.config['browser_type'].title()}")

        # Recommendations
        recommendations = []
        if browsers['chrome'] and browsers['chrome_driver']:
            recommendations.append("Chrome with ChromeDriver ✅")
        if browsers['firefox'] and browsers['firefox_driver']:
            recommendations.append("Firefox with GeckoDriver ✅")

        if recommendations:
            print("🎯 Recommended setups:")
            for rec in recommendations:
                print(f"  • {rec}")
        else:
            print("🔧 Setup needed:")
            if not browsers['chrome']:
                print("  • Install Chrome: https://www.google.com/chrome/")
            if not browsers['firefox']:
                print("  • Install Firefox: https://www.mozilla.org/firefox/")
            if not browsers['chrome_driver']:
                print("  • Get ChromeDriver: https://chromedriver.chromium.org/")
            if not browsers['firefox_driver']:
                print("  • Get GeckoDriver: https://github.com/mozilla/geckodriver/releases")

            print("  • Or run: pip install webdriver-manager")

        print(f"\n💡 To change browser: config browser <chrome/firefox>")

    def find_player(self, args: List[str]) -> None:
        """Find a player by name."""
        if not args:
            print("Usage: find <player_name>")
            return

        name = " ".join(args)
        player, matches = self.manager.find_player(name)

        if player:
            print(f"\nFound: {player.name}")
            print(f"  Team: {player.team}")
            print(f"  Position: {player.position}")
            print(f"  Rank: #{player.rank}")
            print(f"  Status: {'Drafted' if player.drafted else 'Available'}")
        elif matches:
            print(f"Top matches for '{name}' displayed above.")
        else:
            print(f"No player found matching '{name}'")

    def save_data(self, args: List[str]) -> None:
        """Save changes to depth charts."""
        self.manager.save_depth_charts()
        print("Changes saved successfully!")

    def show_stats(self, args: List[str]) -> None:
        """Show draft statistics."""
        total_players = len(self.manager.players)
        drafted_players = len(self.manager.get_drafted_players())
        available_players = total_players - drafted_players

        print("\nDraft Statistics:")
        print(f"  Total Players: {total_players}")
        print(f"  Drafted: {drafted_players}")
        print(f"  Available: {available_players}")
        print(f"  Draft Rate: {(drafted_players/total_players*100):.1f}%")

        # Show drafted by position
        drafted_by_position = {}
        for player in self.manager.get_drafted_players():
            if player.position not in drafted_by_position:
                drafted_by_position[player.position] = 0
            drafted_by_position[player.position] += 1

        if drafted_by_position:
            print("\nDrafted by Position:")
            for position in sorted(drafted_by_position.keys()):
                count = drafted_by_position[position]
                print(f"  {position}: {count}")

    def quit_program(self, args: List[str]) -> None:
        """Exit the program."""
        print("Thanks for using Fantasy Football Draft Assistant!")
        exit(0)


def main():
    """Main entry point."""
    cli = DraftCLI()
    cli.run()


if __name__ == "__main__":
    main()
