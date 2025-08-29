#!/usr/bin/env python3
"""
Test script for ESPN Draft Watcher

This script demonstrates the ESPN draft watcher functionality
without requiring a real ESPN URL.
"""

from espn_draft_watcher import ESPNDraftWatcher
from pathlib import Path


def test_watcher_functionality():
    """Test the basic watcher functionality."""
    print("🧪 Testing ESPN Draft Watcher...")
    print("=" * 50)

    # Initialize watcher
    watcher = ESPNDraftWatcher()

    print(f"✅ Loaded {len(watcher.players_db)} players from database")

    # Test player matching
    print("\n🔍 Testing player matching...")
    test_names = [
        "Patrick Mahomes",
        "Josh Allen",
        "Mahomes",  # Partial match
        "allen",    # Case insensitive
        "Nonexistent Player"  # Should not match
    ]

    for name in test_names:
        match = watcher.find_matching_player(name)
        if match:
            player_data = watcher.players_db[match]
            print(f"  '{name}' → {player_data['player']} ({player_data['team']} - {player_data['position']})")
        else:
            print(f"  '{name}' → No match found")

    # Test configuration
    print("\n⚙️  Testing configuration...")
    print(f"  Poll interval: {watcher.config['poll_interval']} seconds")
    print(f"  Auto-save: {watcher.config['auto_save']}")
    print(f"  Notifications: {watcher.config['notification_enabled']}")

    # Test URL setting
    test_url = "https://fantasy.espn.com/football/draft?leagueId=12345"
    if watcher.set_draft_url(test_url):
        print(f"  ✅ URL set: {watcher.config['espn_draft_url']}")

    # Test status
    print("\n📊 Testing status display...")
    status = watcher.get_status()
    print(f"  Total players: {status['total_players']}")
    print(f"  Drafted players: {status['drafted_players']}")
    print(f"  Monitoring: {status['is_monitoring']}")

    print("\n✅ All tests completed successfully!")
    print("\n💡 To use the real ESPN watcher:")
    print("   1. Set your ESPN draft URL: config url <espn_url>")
    print("   2. Start monitoring: watch")
    print("   3. Check status: status")


def test_player_update_simulation():
    """Simulate updating player statuses as would happen during monitoring."""
    print("\n🎯 Testing player update simulation...")
    print("=" * 50)

    watcher = ESPNDraftWatcher()

    # Simulate scraped players from ESPN
    scraped_players = [
        {"name": "Patrick Mahomes", "source": "espn_draft"},
        {"name": "Josh Allen", "source": "espn_draft"},
        {"name": "Joe Burrow", "source": "espn_draft"},
    ]

    print(f"📥 Simulating {len(scraped_players)} scraped players...")

    newly_drafted = watcher.update_drafted_players(scraped_players)

    print(f"✅ Successfully updated {len(newly_drafted)} players:")
    for player_key in newly_drafted:
        player_data = watcher.players_db[player_key]
        print(f"   • {player_data['player']} ({player_data['team']} - {player_data['position']})")

    # Show updated status
    print(f"\n📊 Updated status: {len(watcher.drafted_players)} drafted players")

    print("\n💾 Saving changes...")
    watcher.save_players_database()
    print("✅ Changes saved to JSON files!")


if __name__ == "__main__":
    test_watcher_functionality()
    test_player_update_simulation()
