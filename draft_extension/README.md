# Fantasy Football Draft Tracker Chrome Extension

A comprehensive Chrome extension for tracking drafted players and managing depth charts during fantasy football drafts.

## Features

- **Real-time Draft Tracking**: Automatically detects and tracks drafted players on ESPN fantasy pages
- **Depth Chart Integration**: View all NFL depth charts with drafted player status
- **Player Search**: Search across all teams and positions
- **Export Functionality**: Export drafted players to CSV
- **Cross-page Sync**: Maintains data across browser sessions

## Installation

### Method 1: Load Unpacked Extension (Development)

1. **Download/Create Icons** (Required for Chrome):
   ```bash
   # You'll need to create or download these icon files:
   # - icons/icon16.png (16x16)
   # - icons/icon32.png (32x32)
   # - icons/icon48.png (48x48)
   # - icons/icon128.png (128x128)
   ```

2. **Load in Chrome**:
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select the `draft_extension` folder

3. **Verify Installation**:
   - You should see the extension icon in your Chrome toolbar
   - Click it to open the draft tracker popup

### Method 2: Packaged Extension (Production)

For production use, you'll need to package the extension:

1. Go to `chrome://extensions/`
2. Click "Pack extension"
3. Select the `draft_extension` folder
4. Chrome will create a `.crx` file

## Usage

### Basic Operation

1. **Navigate to ESPN Draft**:
   - Go to your ESPN fantasy football draft page
   - The extension will automatically detect the page and start tracking

2. **Track Drafted Players**:
   - Click the extension icon to open the popup
   - Switch to the "Drafted Players" tab
   - Click "🔄 Refresh" to manually update the list

3. **View Depth Charts**:
   - Switch to the "Depth Charts" tab
   - Use filters to narrow down by team or position
   - Toggle "Show Drafted" and "Show Available" as needed

4. **Search Players**:
   - Switch to the "Player Search" tab
   - Enter a player name to search across all teams

### Advanced Features

- **Auto-Refresh**: The extension automatically refreshes every 30 seconds when on draft pages
- **Context Menu**: Right-click on ESPN pages for quick actions
- **Data Persistence**: All data is saved locally and persists across browser sessions

## File Structure

```
draft_extension/
├── manifest.json          # Extension configuration
├── popup.html            # Main popup interface
├── css/
│   └── popup.css         # Popup styling
├── js/
│   └── popup.js          # Popup functionality
├── content.js            # ESPN page integration
├── background.js         # Background service worker
├── data/
│   └── depth_charts.json # NFL depth chart data
├── icons/                # Extension icons (you need to create these)
└── README.md            # This file
```

## Data Management

### Depth Charts

The extension uses depth chart data scraped from ESPN. To update:

1. Run the Python scraper: `python3 scrapers/scraper.py`
2. Convert the data: `python3 convert_depth_charts.py`
3. Reload the extension in Chrome

### Drafted Players

- Automatically detected from ESPN draft pages
- Can be manually refreshed or cleared
- Exported to CSV for external use

## Permissions

The extension requires these permissions:

- `activeTab`: Access current tab for draft tracking
- `storage`: Save drafted players and settings
- `tabs`: Monitor tab changes
- `scripting`: Inject content scripts
- `host_permissions`: Access ESPN fantasy sites

## Troubleshooting

### Extension Not Loading
- Ensure all required files are present
- Check that icon files exist in the correct sizes
- Verify manifest.json syntax

### Draft Tracking Not Working
- Make sure you're on an ESPN fantasy draft page
- Try clicking "🔄 Refresh" in the popup
- Check browser console for error messages

### Depth Charts Not Showing
- Ensure `data/depth_charts.json` exists and is valid
- Try reloading the extension
- Check that the data was properly converted

## Development

### Adding New Features

1. **Popup Interface**: Modify `popup.html` and `js/popup.js`
2. **ESPN Integration**: Update `content.js`
3. **Data Management**: Modify `background.js`

### Testing

1. Load the extension in developer mode
2. Open browser developer tools
3. Check console for errors
4. Test on actual ESPN draft pages

### Building Icons

You'll need to create PNG icons in these sizes:
- 16x16 pixels
- 32x32 pixels
- 48x48 pixels
- 128x128 pixels

Use a design tool like Figma, Sketch, or GIMP to create football-themed icons.

## Migration from Bookmarklet

If you're currently using the JavaScript bookmarklet, you can:

1. Export your drafted players from the bookmarklet
2. Import them into the extension (feature coming soon)
3. The extension will automatically take over tracking

## Support

For issues or feature requests, check:
1. Browser console for error messages
2. Extension permissions and settings
3. ESPN page structure changes (may require updates)

## License

This project is for personal use in fantasy football drafts.
