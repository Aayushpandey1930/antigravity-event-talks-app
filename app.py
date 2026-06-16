import os
import re
import json
import time
import requests
from flask import Flask, render_template, jsonify, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Constants
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "release_notes_cache.json"
CACHE_DURATION = 3600  # 1 hour in seconds

def fetch_and_parse_feed(force_refresh=False):
    """
    Fetches the Atom feed from FEED_URL, parses the XML, splits updates within entries,
    and returns a structured list of updates. Caches the result in CACHE_FILE.
    """
    now = time.time()
    
    # Try reading from cache first, unless force_refresh is True
    if not force_refresh and os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                cache_data = json.load(f)
                if now - cache_data.get('timestamp', 0) < CACHE_DURATION:
                    return cache_data.get('data', [])
        except Exception as e:
            # Fallback to fetching if cache reading fails
            app.logger.warning(f"Failed to read cache: {e}")

    # Fetch live XML feed
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        xml_content = response.text
    except Exception as e:
        app.logger.error(f"Failed to fetch feed: {e}")
        # If fetch fails, try to return stale cache as backup
        if os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                    cache_data = json.load(f)
                    return cache_data.get('data', [])
            except:
                pass
        raise e

    # Parse XML
    try:
        # Standard Atom feeds use namespaces. Let's use BeautifulSoup for robust parsing without namespace pain
        soup = BeautifulSoup(xml_content, 'xml')
        entries = soup.find_all('entry')
        
        all_updates = []
        
        for idx, entry in enumerate(entries):
            date_str = entry.find('title').get_text().strip() if entry.find('title') else "Unknown Date"
            updated_str = entry.find('updated').get_text().strip() if entry.find('updated') else ""
            
            # Find the link (usually alternate link)
            link_tag = entry.find('link', rel='alternate') or entry.find('link')
            link_url = link_tag.get('href', '').strip() if link_tag else ""
            
            content_tag = entry.find('content')
            if not content_tag:
                continue
                
            content_html = content_tag.get_text()
            
            # Parse the content HTML to split into individual updates
            content_soup = BeautifulSoup(content_html, 'html.parser')
            
            # Find all h3 tags (types of updates)
            h3_tags = content_soup.find_all('h3')
            
            if not h3_tags:
                # Fallback: if there are no h3 tags, treat the whole content as one update
                text_content = content_soup.get_text().strip()
                if text_content:
                    all_updates.append({
                        'id': f"entry_{idx}_single",
                        'date': date_str,
                        'updated': updated_str,
                        'link': link_url,
                        'type': 'Update',
                        'content_html': str(content_soup),
                        'content_text': text_content
                    })
            else:
                # We have h3 tags. Let's group siblings under each h3.
                for h3_idx, h3 in enumerate(h3_tags):
                    update_type = h3.get_text().strip()
                    
                    # Gather all siblings until the next h3
                    sibling_html = []
                    sibling_text_parts = []
                    curr = h3.next_sibling
                    
                    while curr and curr.name != 'h3':
                        if curr.name:  # It's an HTML tag
                            sibling_html.append(str(curr))
                            sibling_text_parts.append(curr.get_text())
                        elif isinstance(curr, str) and curr.strip():  # Text node
                            sibling_html.append(curr)
                            sibling_text_parts.append(curr)
                        curr = curr.next_sibling
                        
                    html_content = "".join(sibling_html).strip()
                    text_content = " ".join(sibling_text_parts).strip()
                    
                    # Normalize whitespace in text content
                    text_content = re.sub(r'\s+', ' ', text_content).strip()
                    
                    if html_content:
                        all_updates.append({
                            'id': f"entry_{idx}_upd_{h3_idx}",
                            'date': date_str,
                            'updated': updated_str,
                            'link': link_url,
                            'type': update_type,
                            'content_html': html_content,
                            'content_text': text_content
                        })
                        
        # Write to cache
        cache_payload = {
            'timestamp': time.time(),
            'data': all_updates
        }
        try:
            with open(CACHE_FILE, 'w', encoding='utf-8') as f:
                json.dump(cache_payload, f, ensure_ascii=False, indent=2)
        except Exception as e:
            app.logger.warning(f"Failed to write cache: {e}")
            
        return all_updates
        
    except Exception as e:
        app.logger.error(f"Error parsing feed XML: {e}")
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        updates = fetch_and_parse_feed(force_refresh=force_refresh)
        return jsonify({
            'status': 'success',
            'count': len(updates),
            'data': updates
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    # Run in debug mode locally
    app.run(debug=True, host='127.0.0.1', port=5000)
