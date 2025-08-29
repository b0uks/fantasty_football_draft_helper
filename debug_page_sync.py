#!/usr/bin/env python3
"""
Debug script to help synchronize browser and Selenium pages.

This script helps you identify why Selenium can't find elements that work in your browser console.
"""

import time
from selenium import webdriver
from selenium.webdriver.firefox.options import FirefoxOptions
from selenium.webdriver.chrome.options import ChromeOptions
from selenium.webdriver.common.by import By

def test_page_sync():
    """Test if Selenium and browser are on the same page."""

    print("🔍 BROWSER SYNC DEBUG TOOL")
    print("=" * 50)

    # Get the URL from user
    print("📋 INSTRUCTIONS:")
    print("1. Open your browser to the ESPN draft page")
    print("2. Copy the URL from your browser's address bar")
    print("3. Paste it below")
    print()

    url = input("Enter the draft page URL from your browser: ").strip()

    if not url or 'espn.com' not in url:
        print("❌ Invalid ESPN URL provided")
        return

    # Try to open with Selenium
    print(f"\n🌐 Opening URL in Selenium: {url}")

    driver = None
    try:
        # Try Firefox first
        options = FirefoxOptions()
        options.add_argument('--headless')  # Run in background
        driver = webdriver.Firefox(options=options)
        print("🦊 Using Firefox")

    except Exception as e:
        print(f"❌ Firefox failed: {e}")
        try:
            # Try Chrome
            options = ChromeOptions()
            options.add_argument('--headless')
            driver = webdriver.Chrome(options=options)
            print("🌐 Using Chrome")

        except Exception as e2:
            print(f"❌ Chrome also failed: {e2}")
            print("💡 Make sure you have browser drivers installed")
            return

    try:
        # Navigate to the URL
        driver.get(url)
        time.sleep(3)  # Wait for page to load

        # Get page info
        selenium_url = driver.current_url
        selenium_title = driver.title

        print(f"\n📊 SELENIUM PAGE INFO:")
        print(f"   URL: {selenium_url}")
        print(f"   Title: {selenium_title}")

        # Test the selector that works in browser
        print("
🎯 TESTING SELECTOR '.playerinfo__playername':"
        # Selenium method
        selenium_elements = driver.find_elements(By.CSS_SELECTOR, '.playerinfo__playername')
        print(f"   Selenium find_elements: {len(selenium_elements)} elements")

        # JavaScript method
        js_count = driver.execute_script("return document.querySelectorAll('.playerinfo__playername').length")
        print(f"   JavaScript querySelectorAll: {js_count} elements")

        # Check for discrepancy
        if js_count > 0 and len(selenium_elements) == 0:
            print("⚠️  DISCREPANCY FOUND!")
            print("   JavaScript finds elements but Selenium doesn't")
            print("   This means Selenium and your browser are on different pages!")

            # Get first element via JavaScript
            js_result = driver.execute_script("""
                const elements = document.querySelectorAll('.playerinfo__playername');
                if (elements.length > 0) {
                    return {
                        textContent: elements[0].textContent,
                        innerText: elements[0].innerText,
                        count: elements.length
                    };
                }
                return null;
            """)

            if js_result:
                print(f"   JavaScript finds: '{js_result['textContent']}' (and {js_result['count']-1} more)")

        elif js_count == 0 and len(selenium_elements) == 0:
            print("❌ Neither method finds elements")
            print("   This page doesn't contain draft player elements")

        elif js_count > 0 and len(selenium_elements) > 0:
            print("✅ Both methods work!")
            if selenium_elements:
                print(f"   First element: '{selenium_elements[0].text}'")

        # Compare URLs
        print("
🔗 URL COMPARISON:"        print(f"   Your browser URL: {url}")
        print(f"   Selenium URL:     {selenium_url}")

        if url != selenium_url:
            print("⚠️  URLs are different!")
            print("   Selenium may have been redirected")
        else:
            print("✅ URLs match")

    except Exception as e:
        print(f"❌ Error during testing: {e}")

    finally:
        if driver:
            driver.quit()
            print("\n🌐 Browser closed")

if __name__ == "__main__":
    test_page_sync()
