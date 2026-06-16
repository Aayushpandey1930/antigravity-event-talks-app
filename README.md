# BigQuery Release Notes Dashboard & X/Twitter Composer 🚀

A modern, high-fidelity web application built with a **Python Flask** backend and a premium **Vanilla HTML/CSS/JavaScript** frontend. This application fetches, parses, and formats Google Cloud's BigQuery release notes and provides an interactive composer to edit, preview, and tweet updates instantly.

## ✨ Features

- **Atomic Release Note Parsing**: Parses Google's XML Atom feed and splits daily releases into individual, selectable updates (grouped under sections like `Feature`, `Change`, `Issue`, `Deprecation`).
- **High-Performance Caching**: Caches feed data locally in `release_notes_cache.json` for 1 hour to ensure near-instant page loads. Supports force-refreshing directly from the UI with an animated spinner.
- **Sleek Custom UI/UX**:
  - Live search filters and categorization tags.
  - Dark/Light mode theme toggle with persistent state storage.
  - Premium design system built entirely in Vanilla CSS (glassmorphism, CSS grid, micro-animations).
  - Shimmering skeleton loading cards.
- **Twitter/X Workspace**:
  - Selection of pre-configured styling templates (`Standard`, `Hype`, `Info`, `Short`).
  - Intelligent text truncation matching Twitter's 280-character limit.
  - Accurate character counting (properly handles URLs as exactly 23 characters matching Twitter's `t.co` shortener rules).
  - Real-time Twitter Mockup Card showing live preview of `#hashtags`, `@mentions`, and links.
  - Integrates with Twitter's official Web Sharing Intent to post with one click.

---

## 📂 Project Structure

- `app.py` — Flask server, Atom XML parser, and Cache controller.
- `templates/index.html` — Web dashboard structure and Twitter composer layout.
- `static/css/style.css` — Responsive grid styling, dark/light theme definitions, and animations.
- `static/js/app.js` — Client-side state manager, debounced search filters, and live tweet composer.
- `requirements.txt` — Python package dependencies.
- `.gitignore` — Ignore patterns for virtual environments, python caches, and local feed cache files.

---

## 🚀 Quick Start

### 1. Installation
Clone the repository, create a virtual environment, and install dependencies:

```bash
# Create and activate virtual environment
python -m venv venv
venv\Scripts\activate   # On Windows
source venv/bin/activate # On Unix/macOS

# Install dependencies
pip install -r requirements.txt
```

### 2. Run the App
Start the Flask development server:

```bash
python app.py
```

Open your browser and navigate to **http://127.0.0.1:5000/** to view and interact with the application.