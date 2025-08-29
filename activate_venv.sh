#!/bin/bash
# Fantasy Football Draft - Virtual Environment Activator
# This script activates the virtual environment and starts the fantasy draft program

echo "🏈 Fantasy Football Draft Assistant"
echo "==================================="
echo ""

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "❌ Virtual environment not found!"
    echo "Run the following commands to set up:"
    echo "  python3 -m venv venv"
    echo "  source venv/bin/activate"
    echo "  pip install --index-url https://pypi.org/simple beautifulsoup4 requests lxml"
    exit 1
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source venv/bin/activate

# Check if required packages are installed
python3 -c "import bs4, requests, lxml" 2>/dev/null
if [ $? -ne 0 ]; then
    echo "📦 Installing required packages..."
    pip install --index-url https://pypi.org/simple beautifulsoup4 requests lxml
fi

echo "✅ Virtual environment ready!"
echo ""
echo "🚀 Starting Fantasy Football Draft Assistant..."
echo "   (Type 'help' for commands, 'quit' to exit)"
echo ""

# Start the program
python3 fantasy_draft.py
