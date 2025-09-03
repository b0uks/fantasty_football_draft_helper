import requests
from bs4 import BeautifulSoup
import json
import os

def scrape_espn_depth_chart(url):
    """
    Scrapes the depth chart data from an ESPN NFL team page.

    Args:
        url (str): The URL of the ESPN depth chart page.

    Returns:
        list: A list of dictionaries, where each dictionary represents a player
              and contains their team, position, and depth chart rank.
    """
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.3'
        }
        response = requests.get(url, headers=headers)
        response.raise_for_status()
    except requests.exceptions.RequestException as e:
        print(f"Error fetching URL {url}: {e}")
        return None, None

    soup = BeautifulSoup(response.content, 'html.parser')

    # Correctly extract team name by finding the specific spans
    team_name_spans = soup.select('h1.ClubhouseHeader__Name span span')
    if len(team_name_spans) >= 2:
        team_name = f"{team_name_spans[0].text.strip()} {team_name_spans[1].text.strip()}"
    else:
        # Fallback for team names that might not have two spans
        team_name = soup.find('h1', class_='ClubhouseHeader__Name').text.strip().replace('Patriots', ' Patriots')


    depth_chart_data = []
    
    depth_chart_containers = soup.find_all('div', class_='ResponsiveTable')

    for container in depth_chart_containers:
        position_table = container.find('table', class_='Table--fixed-left')
        player_table_scroller = container.find('div', class_='Table__Scroller')
        
        if not position_table or not player_table_scroller:
            continue
            
        player_table = player_table_scroller.find('table')
        if not player_table:
            continue

        position_rows = position_table.find('tbody').find_all('tr')
        player_rows = player_table.find('tbody').find_all('tr')

        for pos_row, player_row in zip(position_rows, player_rows):
            position_cell = pos_row.find('td')
            if not position_cell:
                continue
            position = position_cell.text.strip()
            
            # Only include skill positions: QB, RB, WR, TE
            skill_positions = ['QB', 'RB', 'WR', 'TE']
            if position not in skill_positions:
                continue
            
            player_cells = player_row.find_all('td')
            
            players = [player.text.strip() for player in player_cells]

            for i, player_name in enumerate(players):
                if player_name and player_name != '-':
                    # A more robust way to clean player name from injury status
                    player_parts = player_name.split()
                    if len(player_parts) > 1 and len(player_parts[-1]) <= 3 and player_parts[-1].isupper():
                         player_clean_name = ' '.join(player_parts[:-1])
                    else:
                         player_clean_name = player_name

                    depth_chart_data.append({
                        'team': team_name,
                        'position': position,
                        'player': player_clean_name.strip(),
                        'rank': i + 1,
                        'drafted': False
                    })

    return team_name, depth_chart_data

if __name__ == '__main__':
    teams = [
        'ari', 'atl', 'bal', 'buf', 'car', 'chi', 'cin', 'cle', 'dal', 'den',
        'det', 'gb', 'hou', 'ind', 'jax', 'kc', 'lv', 'lac', 'lar', 'mia',
        'min', 'ne', 'no', 'nyg', 'nyj', 'phi', 'pit', 'sf', 'sea', 'tb',
        'ten', 'wsh'
    ]
    base_url = 'https://www.espn.com/nfl/team/depth/_/name/'

    output_dir = 'team_depth_charts'
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)

    for team_abbr in teams:
        url = f"{base_url}{team_abbr}"
        team_name, data = scrape_espn_depth_chart(url)
        
        if data:
            # Create a filename from the team name
            safe_filename = "".join(c for c in team_name.lower() if c.isalnum() or c in (' ', '_')).rstrip()
            safe_filename = safe_filename.replace(' ', '_') + '.json'
            
            output_path = os.path.join(output_dir, safe_filename)
            
            with open(output_path, 'w') as f:
                json.dump(data, f, indent=2)
            print(f"Data for {team_name} successfully saved to {output_path}")
        else:
            print(f"Could not retrieve data for team abbreviation: {team_abbr}")
