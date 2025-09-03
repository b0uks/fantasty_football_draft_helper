#!/usr/bin/env python3
"""
Create simple placeholder icons for the Chrome extension using PIL/Pillow.
"""

try:
    from PIL import Image
    import os
except ImportError:
    print("PIL/Pillow not found. Installing...")
    import subprocess
    subprocess.run(["pip", "install", "Pillow"], check=True)
    from PIL import Image

def create_simple_icon(size, filename):
    """Create a simple football-themed icon."""

    # Create a new image with transparency
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))

    # Get the drawing context
    draw = img.load()

    # Football colors
    brown = (139, 69, 19, 255)  # Football brown
    white = (255, 255, 255, 255) # White laces

    # Create a simple football shape (oval with laces)
    center_x, center_y = size // 2, size // 2
    radius_x, radius_y = size // 3, size // 2

    # Draw the football (brown oval)
    for y in range(size):
        for x in range(size):
            # Check if point is inside the football oval
            if ((x - center_x) / radius_x) ** 2 + ((y - center_y) / radius_y) ** 2 <= 1:
                draw[x, y] = brown

    # Draw simple laces (white lines)
    lace_width = max(1, size // 20)

    # Horizontal lace
    for x in range(center_x - radius_x // 2, center_x + radius_x // 2):
        for dy in range(-lace_width//2, lace_width//2 + 1):
            y = center_y + dy
            if 0 <= x < size and 0 <= y < size:
                draw[x, y] = white

    # Vertical lace
    for y in range(center_y - radius_y // 2, center_y + radius_y // 2):
        for dx in range(-lace_width//2, lace_width//2 + 1):
            x = center_x + dx
            if 0 <= x < size and 0 <= y < size:
                draw[x, y] = white

    # Save the image
    img.save(filename, 'PNG')
    print(f"Created icon: {filename} ({size}x{size})")

def create_all_icons():
    """Create all required icon sizes."""

    icons_dir = "/Users/adamb/Documents/Projects/football/draft_extension/icons"
    os.makedirs(icons_dir, exist_ok=True)

    sizes = [16, 32, 48, 128]

    for size in sizes:
        filename = f"{icons_dir}/icon{size}.png"
        create_simple_icon(size, filename)

    print("\n✅ All icons created successfully!")
    print("You can now load the extension in Chrome.")

if __name__ == "__main__":
    print("🏈 Creating simple football-themed icons...")
    create_all_icons()
