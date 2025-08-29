#!/usr/bin/env python3
"""
Screenshot Viewer and Manager

Helps you view, organize, and manage screenshots taken during debugging.
"""

import os
import sys
from pathlib import Path
from datetime import datetime
import subprocess

def list_screenshots():
    """List all screenshots in the screenshots directory."""
    screenshots_dir = Path("screenshots")

    if not screenshots_dir.exists():
        print("❌ No screenshots directory found.")
        print("   Screenshots will be created when you use 'debug' or 'screenshot' commands.")
        return []

    screenshots = list(screenshots_dir.glob("*.png"))

    if not screenshots:
        print("📁 Screenshots directory exists but no screenshots found.")
        return []

    print(f"\n📸 SCREENSHOTS ({len(screenshots)} total)")
    print("=" * 50)

    # Sort by modification time (newest first)
    screenshots.sort(key=lambda x: x.stat().st_mtime, reverse=True)

    for i, screenshot in enumerate(screenshots):
        mtime = datetime.fromtimestamp(screenshot.stat().st_mtime)
        size_kb = screenshot.stat().st_size / 1024

        print(f"{i+1:2d}. {screenshot.name}")
        print(f"    📅 {mtime.strftime('%Y-%m-%d %H:%M:%S')}")
        print(f"    📏 {size_kb:.1f} KB")
        print()

    return screenshots

def view_screenshot(filename):
    """View a specific screenshot."""
    screenshots_dir = Path("screenshots")
    filepath = screenshots_dir / filename

    if not filepath.exists():
        print(f"❌ Screenshot '{filename}' not found.")
        return False

    try:
        # Try to open with default image viewer
        if sys.platform == "darwin":  # macOS
            subprocess.run(["open", str(filepath)])
        elif sys.platform == "linux":
            subprocess.run(["xdg-open", str(filepath)])
        elif sys.platform == "win32":
            os.startfile(str(filepath))
        else:
            print(f"✅ Screenshot available at: {filepath}")

        return True

    except Exception as e:
        print(f"❌ Could not open screenshot: {e}")
        print(f"   File location: {filepath}")
        return False

def delete_screenshot(filename, confirm=True):
    """Delete a specific screenshot."""
    screenshots_dir = Path("screenshots")
    filepath = screenshots_dir / filename

    if not filepath.exists():
        print(f"❌ Screenshot '{filename}' not found.")
        return False

    if confirm:
        response = input(f"Are you sure you want to delete '{filename}'? (yes/no): ").strip().lower()
        if response not in ['yes', 'y']:
            print("Cancelled.")
            return False

    try:
        filepath.unlink()
        print(f"🗑️  Deleted: {filename}")
        return True
    except Exception as e:
        print(f"❌ Error deleting screenshot: {e}")
        return False

def cleanup_old_screenshots(days=7):
    """Delete screenshots older than specified days."""
    screenshots_dir = Path("screenshots")

    if not screenshots_dir.exists():
        print("❌ No screenshots directory found.")
        return

    screenshots = list(screenshots_dir.glob("*.png"))
    if not screenshots:
        print("📁 No screenshots to clean up.")
        return

    cutoff_time = datetime.now().timestamp() - (days * 24 * 60 * 60)
    deleted_count = 0

    for screenshot in screenshots:
        if screenshot.stat().st_mtime < cutoff_time:
            try:
                screenshot.unlink()
                deleted_count += 1
                print(f"🗑️  Deleted old screenshot: {screenshot.name}")
            except Exception as e:
                print(f"❌ Error deleting {screenshot.name}: {e}")

    if deleted_count == 0:
        print(f"🧹 No screenshots older than {days} days found.")
    else:
        print(f"✅ Cleaned up {deleted_count} old screenshots.")

def main():
    """Main function for screenshot management."""
    if len(sys.argv) < 2:
        print("\n📸 SCREENSHOT MANAGER")
        print("=" * 30)
        print("Usage:")
        print("  python3 view_screenshots.py list          - List all screenshots")
        print("  python3 view_screenshots.py view <name>   - View specific screenshot")
        print("  python3 view_screenshots.py delete <name> - Delete specific screenshot")
        print("  python3 view_screenshots.py cleanup       - Delete screenshots older than 7 days")
        print("  python3 view_screenshots.py cleanup <days> - Delete screenshots older than X days")
        print()

        # Default action: list screenshots
        list_screenshots()
        return

    command = sys.argv[1].lower()

    if command == "list":
        list_screenshots()

    elif command == "view":
        if len(sys.argv) < 3:
            print("❌ Usage: python3 view_screenshots.py view <filename>")
            return
        view_screenshot(sys.argv[2])

    elif command == "delete":
        if len(sys.argv) < 3:
            print("❌ Usage: python3 view_screenshots.py delete <filename>")
            return
        delete_screenshot(sys.argv[2])

    elif command == "cleanup":
        days = 7  # Default
        if len(sys.argv) >= 3:
            try:
                days = int(sys.argv[2])
            except ValueError:
                print("❌ Invalid number of days")
                return
        cleanup_old_screenshots(days)

    else:
        print(f"❌ Unknown command: {command}")
        print("Use 'python3 view_screenshots.py' for help.")

if __name__ == "__main__":
    main()
