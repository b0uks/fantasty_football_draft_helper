#!/bin/bash
# Fantasy Football Draft - Dependency Installation Script
# This script installs all required dependencies for the ESPN draft watcher

echo "🏈 Fantasy Football Draft - Installing Dependencies"
echo "=================================================="
echo ""

# Check if we're in a virtual environment
if [[ "$VIRTUAL_ENV" != "" ]]; then
    echo "✅ Virtual environment detected: $VIRTUAL_ENV"
else
    echo "⚠️  No virtual environment detected!"
    echo "It's recommended to use a virtual environment."
    echo "Run the following first:"
    echo "  python3 -m venv venv"
    echo "  source venv/bin/activate"
    echo ""
    read -p "Continue anyway? (y/N): " -n 1 -r
    echo ""
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

echo "📦 Installing core dependencies..."
pip install --index-url https://pypi.org/simple beautifulsoup4 requests lxml

echo ""
echo "🌐 Installing Selenium dependencies for ESPN draft monitoring..."
pip install --index-url https://pypi.org/simple selenium webdriver-manager

echo ""
echo "🔧 Checking for browser drivers..."
# Check for existing drivers
if [ -f ~/Documents/coding/chromedriver ]; then
    echo "✅ Found ChromeDriver at ~/Documents/coding/chromedriver"
else
    echo "ℹ️  ChromeDriver not found at ~/Documents/coding/chromedriver"
    echo "   Download from: https://chromedriver.chromium.org/"
    echo "   Place in: ~/Documents/coding/chromedriver"
fi

if [ -f ~/Documents/coding/geckodriver ]; then
    echo "✅ Found GeckoDriver at ~/Documents/coding/geckodriver"
else
    echo "ℹ️  GeckoDriver not found at ~/Documents/coding/geckodriver"
    echo "   Download from: https://github.com/mozilla/geckodriver/releases"
    echo "   Place in: ~/Documents/coding/geckodriver"
fi

echo ""
echo "🌐 Browser Setup Instructions:"
echo "1. Install a browser (Firefox recommended):"
echo "   - Firefox: https://www.mozilla.org/firefox/"
echo "   - Chrome: https://www.google.com/chrome/"
echo ""
echo "2. Download the corresponding driver:"
echo "   - Firefox: https://github.com/mozilla/geckodriver/releases"
echo "   - Chrome: https://chromedriver.chromium.org/"
echo ""
echo "3. Place the driver in ~/Documents/coding/"
echo "   - GeckoDriver → ~/Documents/coding/geckodriver"
echo "   - ChromeDriver → ~/Documents/coding/chromedriver"
echo ""
echo "4. Or use automatic driver management:"
echo "   pip install webdriver-manager"
echo ""
echo "5. Test your setup:"
echo "   python3 fantasy_draft.py"
echo "   fantasy-draft> browsers"

echo ""
echo "✅ All dependencies installed successfully!"
echo ""
echo "🚀 To start the fantasy draft program:"
echo "   python3 fantasy_draft.py"
echo ""
echo "📺 To use ESPN draft monitoring:"
echo "   1. Make sure Chrome browser is installed"
echo "   2. Run 'watch' command in the program"
echo "   3. Follow the setup instructions"
