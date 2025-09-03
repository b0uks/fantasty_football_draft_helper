#!/usr/bin/env python3
"""
Test script to validate the Chrome extension setup.
"""

import json
import os
from pathlib import Path

def test_extension_setup():
    """Test that all required files exist and are valid."""

    extension_dir = Path(__file__).parent / "draft_extension"

    print("🔍 Testing Chrome Extension Setup")
    print("=" * 40)

    # Required files
    required_files = [
        "manifest.json",
        "popup.html",
        "css/popup.css",
        "js/popup.js",
        "content.js",
        "background.js",
        "data/depth_charts.json",
        "README.md"
    ]

    missing_files = []
    for file_path in required_files:
        full_path = extension_dir / file_path
        if full_path.exists():
            print(f"✅ {file_path}")
        else:
            print(f"❌ {file_path} - MISSING")
            missing_files.append(file_path)

    # Check manifest.json validity
    manifest_path = extension_dir / "manifest.json"
    if manifest_path.exists():
        try:
            with open(manifest_path, 'r') as f:
                manifest = json.load(f)
            print("✅ manifest.json - Valid JSON")

            # Check required fields
            required_fields = ["manifest_version", "name", "version", "description"]
            for field in required_fields:
                if field in manifest:
                    print(f"✅ manifest.json - Has {field}")
                else:
                    print(f"❌ manifest.json - Missing {field}")

        except json.JSONDecodeError as e:
            print(f"❌ manifest.json - Invalid JSON: {e}")

    # Check depth charts data
    depth_charts_path = extension_dir / "data" / "depth_charts.json"
    if depth_charts_path.exists():
        try:
            with open(depth_charts_path, 'r') as f:
                depth_data = json.load(f)

            team_count = len(depth_data)
            total_players = sum(len(players) for players in depth_data.values())
            drafted_count = sum(
                len([p for p in players if p.get("drafted", False)])
                for players in depth_data.values()
            )

            print(f"✅ depth_charts.json - {team_count} teams, {total_players} players")
            print(f"ℹ️  Pre-marked as drafted: {drafted_count} players")

        except json.JSONDecodeError as e:
            print(f"❌ depth_charts.json - Invalid JSON: {e}")

    # Check for icon files
    print("\n🔍 Checking Icon Files")
    print("-" * 20)

    icon_sizes = [16, 32, 48, 128]
    missing_icons = []

    for size in icon_sizes:
        icon_path = extension_dir / "icons" / f"icon{size}.png"
        if icon_path.exists():
            print(f"✅ icon{size}.png")
        else:
            print(f"❌ icon{size}.png - MISSING")
            missing_icons.append(f"icon{size}.png")

    # Summary
    print("\n📊 Summary")
    print("-" * 10)

    all_good = len(missing_files) == 0 and len(missing_icons) == 0

    if all_good:
        print("✅ Extension is ready to load!")
        print("\n🚀 To install:")
        print("1. Open Chrome and go to chrome://extensions/")
        print("2. Enable 'Developer mode'")
        print("3. Click 'Load unpacked'")
        print("4. Select the draft_extension folder")
    else:
        print("⚠️  Issues found:")
        if missing_files:
            print(f"   Missing files: {', '.join(missing_files)}")
        if missing_icons:
            print("   Missing icons: Create PNG files in icons/ folder")
            print("   Suggested sizes: 16x16, 32x32, 48x48, 128x128")
            print("   Use a football/helmet theme")

    print("\n📖 See README.md for detailed setup instructions")

if __name__ == "__main__":
    test_extension_setup()
