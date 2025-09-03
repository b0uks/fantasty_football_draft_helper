#!/usr/bin/env python3
"""
Convert individual team depth chart JSON files into a consolidated format
for the Chrome extension.
"""

import json
import os
from pathlib import Path

def convert_depth_charts():
    """Convert all team depth chart files into extension format."""

    # Input and output directories
    depth_charts_dir = Path(__file__).parent / "team_depth_charts"
    output_file = Path(__file__).parent / "draft_extension" / "data" / "depth_charts.json"

    # Ensure output directory exists
    output_file.parent.mkdir(parents=True, exist_ok=True)

    # Consolidated depth charts
    consolidated_charts = {}

    # Process each team file
    for json_file in depth_charts_dir.glob("*.json"):
        team_name = json_file.stem.replace("_", " ").title()

        try:
            with open(json_file, 'r') as f:
                team_data = json.load(f)

            # Clean up the data structure for the extension
            cleaned_data = []
            for player in team_data:
                cleaned_player = {
                    "team": player["team"],
                    "position": player["position"],
                    "player": player["player"],
                    "rank": player["rank"],
                    "drafted": player.get("drafted", False)
                }
                cleaned_data.append(cleaned_player)

            consolidated_charts[team_name] = cleaned_data
            print(f"Processed {team_name}: {len(cleaned_data)} players")

        except Exception as e:
            print(f"Error processing {json_file}: {e}")
            continue

    # Save consolidated data
    with open(output_file, 'w') as f:
        json.dump(consolidated_charts, f, indent=2)

    print(f"\nConsolidated depth charts saved to: {output_file}")
    print(f"Total teams processed: {len(consolidated_charts)}")

    # Print summary
    total_players = sum(len(players) for players in consolidated_charts.values())
    drafted_players = sum(
        len([p for p in players if p.get("drafted", False)])
        for players in consolidated_charts.values()
    )

    print(f"Total players: {total_players}")
    print(f"Pre-marked as drafted: {drafted_players}")

if __name__ == "__main__":
    convert_depth_charts()
