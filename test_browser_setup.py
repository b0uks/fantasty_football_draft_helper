#!/usr/bin/env python3
"""
Test script for browser setup and detection
"""

def test_browser_setup():
    """Test the browser detection and setup functionality."""
    print("🧪 Testing Browser Setup...")
    print("=" * 60)

    try:
        from espn_draft_watcher import ESPNDraftWatcher

        # Initialize watcher
        watcher = ESPNDraftWatcher()

        print("✅ ESPNDraftWatcher initialized successfully!")

        # Test browser detection
        print("\n🔍 Detecting available browsers...")
        browsers = watcher.detect_available_browsers()

        print("📊 Detection Results:")
        print(f"  Chrome Browser:  {'✅ Available' if browsers['chrome'] else '❌ Not found'}")
        print(f"  Firefox Browser: {'✅ Available' if browsers['firefox'] else '❌ Not found'}")
        print(f"  ChromeDriver:    {'✅ Found' if browsers['chrome_driver'] else '❌ Not found'}")
        print(f"  GeckoDriver:     {'✅ Found' if browsers['firefox_driver'] else '❌ Not found'}")

        # Show current configuration
        print("
⚙️  Current Configuration:"        print(f"  Browser Type: {watcher.config['browser_type']}")
        print(f"  Headless Mode: {watcher.config['browser_headless']}")
        print(f"  Poll Interval: {watcher.config['poll_interval']}s")
        print(f"  Auto-save: {watcher.config['auto_save']}")

        # Show driver paths
        print("
📁 Driver Paths:"        print(f"  ChromeDriver: {watcher.config['chrome_driver_path']}")
        print(f"  GeckoDriver:  {watcher.config['firefox_driver_path']}")

        # Recommendations
        print("
🎯 Recommendations:"        if browsers['firefox'] and browsers['firefox_driver']:
            print("  ✅ Firefox with GeckoDriver - Ready to use!")
            print("     Run: config browser firefox")
        elif browsers['chrome'] and browsers['chrome_driver']:
            print("  ✅ Chrome with ChromeDriver - Ready to use!")
            print("     Run: config browser chrome")
        else:
            print("  🔧 Setup needed:")
            if not browsers['firefox'] and not browsers['chrome']:
                print("     - Install Firefox: https://www.mozilla.org/firefox/")
                print("     - Or install Chrome: https://www.google.com/chrome/")
            if not browsers['firefox_driver'] and not browsers['chrome_driver']:
                print("     - Get GeckoDriver: https://github.com/mozilla/geckodriver/releases")
                print("     - Or get ChromeDriver: https://chromedriver.chromium.org/")
                print("     - Or run: pip install webdriver-manager")

        print("
💡 To test browser launch:"        print("   Run 'watch' command in the fantasy draft program")
        print("   Select your preferred browser with 'config browser <choice>'")

        return True

    except ImportError as e:
        print(f"❌ Import Error: {e}")
        print("💡 Make sure you're in the virtual environment:")
        print("   source venv/bin/activate")
        print("   pip install --index-url https://pypi.org/simple selenium webdriver-manager")
        return False
    except Exception as e:
        print(f"❌ Unexpected Error: {e}")
        return False

if __name__ == "__main__":
    success = test_browser_setup()
    if success:
        print("\n✅ Browser setup test completed successfully!")
    else:
        print("\n❌ Browser setup test failed. Check the error messages above.")
