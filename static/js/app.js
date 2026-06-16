// Global App State
const state = {
    updates: [],
    filteredUpdates: [],
    selectedUpdate: null,
    activeFilter: 'all', // all, feature, change, issue, deprecation
    searchQuery: '',
    sortBy: 'newest', // newest, oldest
    theme: 'dark',
    lastUpdated: null
};

// DOM Elements
const elements = {
    feedContainer: document.getElementById('feed-container'),
    feedLoader: document.getElementById('feed-loader'),
    feedEmpty: document.getElementById('feed-empty'),
    resultsCount: document.getElementById('results-count'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    sortSelect: document.getElementById('sort-select'),
    refreshBtn: document.getElementById('refresh-btn'),
    themeToggle: document.getElementById('theme-toggle'),
    cacheTimeDisplay: document.getElementById('cache-time-display'),
    
    // Nav Items
    navAll: document.getElementById('nav-all'),
    navFeatures: document.getElementById('nav-features'),
    navChanges: document.getElementById('nav-changes'),
    navIssues: document.getElementById('nav-issues'),
    navDeprecations: document.getElementById('nav-deprecations'),
    
    // Composer
    composerEmpty: document.getElementById('composer-empty'),
    composerActive: document.getElementById('composer-active'),
    composerUpdateType: document.getElementById('composer-update-type'),
    composerUpdateDate: document.getElementById('composer-update-date'),
    composerUpdatePreviewText: document.getElementById('composer-update-preview-text'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    progressRingCircle: document.getElementById('progress-ring-circle'),
    tweetPreviewBody: document.getElementById('tweet-preview-body-content'),
    previewTimeDisplay: document.getElementById('preview-time-display'),
    copyTweetBtn: document.getElementById('copy-tweet-btn'),
    tweetBtn: document.getElementById('tweet-btn'),
    closeComposerBtn: document.getElementById('close-composer-btn'),
    templateButtons: document.querySelectorAll('.btn-template'),
    
    // Filters Panel
    activeFiltersTags: document.getElementById('active-filters-tags'),
    resetFiltersBtn: document.getElementById('reset-filters-btn')
};

// ==========================================================================
// Initialization & Event Listeners
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleaseNotes();
    setupEventListeners();
    setupProgressRing();
});

function setupEventListeners() {
    // Navigation / Category Filter
    const navItems = [
        { el: elements.navAll, filter: 'all' },
        { el: elements.navFeatures, filter: 'feature' },
        { el: elements.navChanges, filter: 'change' },
        { el: elements.navIssues, filter: 'issue' },
        { el: elements.navDeprecations, filter: 'deprecation' }
    ];
    
    navItems.forEach(item => {
        if (item.el) {
            item.el.addEventListener('click', (e) => {
                e.preventDefault();
                navItems.forEach(x => x.el && x.el.classList.remove('active'));
                item.el.classList.add('active');
                setFilter(item.filter);
            });
        }
    });

    // Search Input
    elements.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value.toLowerCase().trim();
        elements.clearSearchBtn.style.display = state.searchQuery ? 'block' : 'none';
        filterAndRender();
    });

    elements.clearSearchBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.searchQuery = '';
        elements.clearSearchBtn.style.display = 'none';
        filterAndRender();
    });

    // Sort Select
    elements.sortSelect.addEventListener('change', (e) => {
        state.sortBy = e.target.value;
        filterAndRender();
    });

    // Refresh Button
    elements.refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });

    // Theme Toggle
    elements.themeToggle.addEventListener('click', toggleTheme);

    // Composer close
    elements.closeComposerBtn.addEventListener('click', deselectUpdate);

    // Template Button selector
    elements.templateButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.templateButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const templateStyle = btn.dataset.template;
            applyTweetTemplate(templateStyle);
        });
    });

    // Tweet Textarea Input (recalculate length, update preview)
    elements.tweetTextarea.addEventListener('input', () => {
        updateTweetComposerStats();
    });

    // Composer Actions
    elements.copyTweetBtn.addEventListener('click', copyTweetText);
    elements.tweetBtn.addEventListener('click', openTwitterIntent);
    
    // Reset Filters button (in empty state)
    elements.resetFiltersBtn.addEventListener('click', resetFilters);
}

// ==========================================================================
// Theme Management (Dark / Light)
// ==========================================================================
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    state.theme = savedTheme;
    document.documentElement.setAttribute('data-theme', savedTheme);
}

function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    localStorage.setItem('theme', state.theme);
    showToast(`Switched to ${state.theme === 'dark' ? 'Dark' : 'Light'} mode`, 'success');
}

// ==========================================================================
// API Fetching & Processing
// ==========================================================================
async function fetchReleaseNotes(forceRefresh = false) {
    showLoader(true);
    elements.refreshBtn.classList.add('refreshing');
    
    if (forceRefresh) {
        showToast('Fetching latest release notes...', 'info');
    }
    
    try {
        const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'success') {
            state.updates = result.data;
            state.lastUpdated = new Date();
            updateCacheTimeDisplay();
            
            if (forceRefresh) {
                showToast(`Successfully fetched ${result.count} updates`, 'success');
            }
            
            // Re-apply filter and sort
            filterAndRender();
        } else {
            throw new Error(result.message || 'Unknown server error');
        }
    } catch (error) {
        console.error('Error loading release notes:', error);
        showToast(`Failed to load release notes: ${error.message}`, 'error');
        
        // Show empty state if we have no updates cached
        if (state.updates.length === 0) {
            elements.feedContainer.style.display = 'none';
            elements.feedEmpty.style.display = 'flex';
        }
    } finally {
        showLoader(false);
        elements.refreshBtn.classList.remove('refreshing');
    }
}

function updateCacheTimeDisplay() {
    if (!state.lastUpdated) return;
    const timeStr = state.lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    elements.cacheTimeDisplay.textContent = `Last updated: Today at ${timeStr}`;
}

// ==========================================================================
// Filtering & Sorting Logic
// ==========================================================================
function setFilter(filterType) {
    state.activeFilter = filterType;
    filterAndRender();
}

function resetFilters() {
    elements.searchInput.value = '';
    state.searchQuery = '';
    elements.clearSearchBtn.style.display = 'none';
    state.activeFilter = 'all';
    
    // Reset Navigation active class
    const navItems = [
        { el: elements.navAll, filter: 'all' },
        { el: elements.navFeatures, filter: 'feature' },
        { el: elements.navChanges, filter: 'change' },
        { el: elements.navIssues, filter: 'issue' },
        { el: elements.navDeprecations, filter: 'deprecation' }
    ];
    navItems.forEach(x => {
        if (x.el) {
            x.el.classList.remove('active');
            if (x.filter === 'all') x.el.classList.add('active');
        }
    });
    
    filterAndRender();
}

function filterAndRender() {
    let filtered = [...state.updates];
    
    // 1. Filter by Category
    if (state.activeFilter !== 'all') {
        filtered = filtered.filter(item => item.type.toLowerCase() === state.activeFilter.toLowerCase());
    }
    
    // 2. Filter by Search Query
    if (state.searchQuery) {
        filtered = filtered.filter(item => {
            const dateMatch = item.date.toLowerCase().includes(state.searchQuery);
            const typeMatch = item.type.toLowerCase().includes(state.searchQuery);
            const contentMatch = item.content_text.toLowerCase().includes(state.searchQuery);
            return dateMatch || typeMatch || contentMatch;
        });
    }
    
    // 3. Sort
    filtered.sort((a, b) => {
        const dateA = new Date(a.updated || a.date);
        const dateB = new Date(b.updated || b.date);
        return state.sortBy === 'newest' ? dateB - dateA : dateA - dateB;
    });
    
    state.filteredUpdates = filtered;
    elements.resultsCount.textContent = filtered.length;
    
    renderFeed();
    renderActiveFiltersPanel();
}

function renderActiveFiltersPanel() {
    elements.activeFiltersTags.innerHTML = '';
    
    if (state.activeFilter !== 'all') {
        const tag = document.createElement('span');
        tag.className = 'active-tag';
        tag.innerHTML = `Category: ${state.activeFilter.toUpperCase()} <i data-lucide="x" onclick="resetFilters()"></i>`;
        elements.activeFiltersTags.appendChild(tag);
    }
    
    if (state.searchQuery) {
        const tag = document.createElement('span');
        tag.className = 'active-tag';
        tag.innerHTML = `Search: "${state.searchQuery}" <i data-lucide="x" onclick="clearSearchQuery()"></i>`;
        elements.activeFiltersTags.appendChild(tag);
    }
    
    lucide.createIcons();
}

window.clearSearchQuery = function() {
    elements.searchInput.value = '';
    state.searchQuery = '';
    elements.clearSearchBtn.style.display = 'none';
    filterAndRender();
};

// ==========================================================================
// Rendering HTML Elements
// ==========================================================================
function renderFeed() {
    elements.feedContainer.innerHTML = '';
    
    if (state.filteredUpdates.length === 0) {
        elements.feedContainer.style.display = 'none';
        elements.feedEmpty.style.display = 'flex';
        return;
    }
    
    elements.feedContainer.style.display = 'flex';
    elements.feedEmpty.style.display = 'none';
    
    state.filteredUpdates.forEach(item => {
        const card = document.createElement('div');
        const isActive = state.selectedUpdate && state.selectedUpdate.id === item.id;
        card.className = `update-card ${isActive ? 'active' : ''}`;
        card.dataset.id = item.id;
        
        // Match badge class
        const badgeClass = item.type.toLowerCase();
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta-left">
                    <span class="update-badge ${badgeClass}">${item.type}</span>
                    <span class="update-date"><i data-lucide="calendar"></i>${item.date}</span>
                </div>
                <div class="card-meta-right">
                    ${item.link ? `
                        <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="feed-link-icon" title="View official release notes" onclick="event.stopPropagation()">
                            <i data-lucide="external-link"></i>
                        </a>
                    ` : ''}
                </div>
            </div>
            <div class="card-body">
                ${item.content_html}
            </div>
            <div class="card-footer">
                <button class="btn btn-secondary card-btn btn-copy-raw" title="Copy raw update text">
                    <i data-lucide="copy"></i> Copy
                </button>
                <button class="btn btn-primary card-btn btn-tweet-card">
                    <i data-lucide="twitter"></i> Tweet
                </button>
            </div>
        `;
        
        // Click on the entire card to select it for Tweeting
        card.addEventListener('click', (e) => {
            // Prevent trigger if clicking on actions inside footer
            if (e.target.closest('.card-footer') || e.target.closest('.feed-link-icon')) return;
            selectUpdate(item);
        });
        
        // Footer actions
        card.querySelector('.btn-copy-raw').addEventListener('click', (e) => {
            e.stopPropagation();
            navigator.clipboard.writeText(`[${item.type}] ${item.date}: ${item.content_text}`);
            showToast('Copied raw update text to clipboard!', 'success');
        });
        
        card.querySelector('.btn-tweet-card').addEventListener('click', (e) => {
            e.stopPropagation();
            selectUpdate(item);
        });
        
        elements.feedContainer.appendChild(card);
    });
    
    // Initialize Lucide Icons for rendered content
    lucide.createIcons();
}

function showLoader(show) {
    if (show) {
        elements.feedLoader.style.display = 'flex';
        elements.feedContainer.style.display = 'none';
        elements.feedEmpty.style.display = 'none';
    } else {
        elements.feedLoader.style.display = 'none';
    }
}

// ==========================================================================
// Tweet Composer & Customizer Logic
// ==========================================================================
function selectUpdate(item) {
    state.selectedUpdate = item;
    
    // Highlight active card
    const cards = elements.feedContainer.querySelectorAll('.update-card');
    cards.forEach(c => {
        c.classList.remove('active');
        if (c.dataset.id === item.id) {
            c.classList.add('active');
        }
    });
    
    // Open composer UI
    elements.composerEmpty.style.display = 'none';
    elements.composerActive.style.display = 'flex';
    
    // Populate Info card
    elements.composerUpdateType.textContent = item.type;
    elements.composerUpdateType.className = `update-badge ${item.type.toLowerCase()}`;
    elements.composerUpdateDate.textContent = item.date;
    elements.composerUpdatePreviewText.textContent = item.content_text;
    
    // Preset Default style
    elements.templateButtons.forEach(b => b.classList.remove('active'));
    const defaultBtn = Array.from(elements.templateButtons).find(btn => btn.dataset.template === 'default');
    if (defaultBtn) defaultBtn.classList.add('active');
    
    applyTweetTemplate('default');
    
    // Update live preview post time
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toLocaleDateString([], { month: 'short', day: '2-digit', year: 'numeric' });
    elements.previewTimeDisplay.textContent = `${timeStr} · ${dateStr}`;
    
    // Scroll composer into view on mobile
    if (window.innerWidth <= 1200) {
        elements.composerActive.scrollIntoView({ behavior: 'smooth' });
    }
}

function deselectUpdate() {
    state.selectedUpdate = null;
    const cards = elements.feedContainer.querySelectorAll('.update-card');
    cards.forEach(c => c.classList.remove('active'));
    
    elements.composerActive.style.display = 'none';
    elements.composerEmpty.style.display = 'flex';
}

function applyTweetTemplate(style) {
    if (!state.selectedUpdate) return;
    
    const update = state.selectedUpdate;
    const rawText = update.content_text;
    const date = update.date;
    const type = update.type;
    const link = update.link || 'https://cloud.google.com/bigquery/docs/release-notes';
    
    // Clean text: truncate it so that the final tweet will fit nicely in 280 characters
    // Twitter handles URLs as exactly 23 characters. Let's compute characters available for the text.
    const urlPlaceholderLen = 23;
    let templateText = "";
    
    switch (style) {
        case 'excited':
            templateText = `🚀 Exciting updates in #BigQuery!\n\n{summary}\n\nRead more: {link}\n#GoogleCloud`;
            break;
        case 'informative':
            templateText = `📢 #GoogleCloud BigQuery Release Notes (${date})\n\n{type}: {summary}\n\nDetails: {link}`;
            break;
        case 'short':
            templateText = `#BigQuery {type}: {summary} {link}`;
            break;
        case 'default':
        default:
            templateText = `New BigQuery {type} (${date}):\n\n{summary}\n\n{link} #GoogleCloud`;
            break;
    }
    
    // Calculate template overhead length (without summary and link)
    let overhead = templateText.replace('{summary}', '').replace('{link}', '').replace('{type}', type).length;
    // Add 23 chars for the link
    overhead += urlPlaceholderLen;
    
    const maxSummaryLength = Math.max(50, 280 - overhead);
    
    let summaryText = rawText;
    if (rawText.length > maxSummaryLength) {
        summaryText = rawText.substring(0, maxSummaryLength - 3).trim() + "...";
    }
    
    // Replace tokens
    let finalTweet = templateText
        .replace(/{type}/g, type)
        .replace(/{summary}/g, summaryText)
        .replace(/{link}/g, link);
        
    elements.tweetTextarea.value = finalTweet;
    updateTweetComposerStats();
}

function calculateTwitterLength(text) {
    // Twitter counts links as exactly 23 characters
    const urlRegex = /https?:\/\/[^\s]+/g;
    let len = text.length;
    let match;
    
    while ((match = urlRegex.exec(text)) !== null) {
        len = len - match[0].length + 23;
    }
    
    return len;
}

function setupProgressRing() {
    const radius = elements.progressRingCircle.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;
    
    elements.progressRingCircle.style.strokeDasharray = `${circumference} ${circumference}`;
    elements.progressRingCircle.style.strokeDashoffset = circumference;
}

function setProgressRing(percent) {
    const circle = elements.progressRingCircle;
    const radius = circle.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (percent / 100) * circumference;
    
    circle.style.strokeDashoffset = offset;
}

function updateTweetComposerStats() {
    const text = elements.tweetTextarea.value;
    const twitterLength = calculateTwitterLength(text);
    const remaining = 280 - twitterLength;
    
    elements.charCounter.textContent = remaining;
    
    // Style counter based on remaining characters
    elements.charCounter.className = 'char-counter';
    if (remaining <= 40 && remaining >= 0) {
        elements.charCounter.classList.add('warning');
        elements.progressRingCircle.style.stroke = 'var(--color-deprecation)';
    } else if (remaining < 0) {
        elements.charCounter.classList.add('limit-reached');
        elements.progressRingCircle.style.stroke = 'var(--color-issue)';
    } else {
        elements.progressRingCircle.style.stroke = '#1da1f2'; // Twitter Blue
    }
    
    // Update progress ring percentage (capped at 100)
    const percentage = Math.min(100, (twitterLength / 280) * 100);
    setProgressRing(percentage);
    
    // Update live mockup preview body (highlight hashtags/mentions/links in blue)
    let previewHTML = escapeHtml(text);
    
    // Regex matches
    const hashtagRegex = /(#\w+)/g;
    const mentionRegex = /(@\w+)/g;
    const linkRegex = /(https?:\/\/[^\s]+)/g;
    
    previewHTML = previewHTML.replace(hashtagRegex, '<a href="#">$1</a>');
    previewHTML = previewHTML.replace(mentionRegex, '<a href="#">$1</a>');
    previewHTML = previewHTML.replace(linkRegex, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    
    elements.tweetPreviewBody.innerHTML = previewHTML;
}

function escapeHtml(text) {
    return text
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

function copyTweetText() {
    const text = elements.tweetTextarea.value;
    navigator.clipboard.writeText(text);
    showToast('Tweet text copied to clipboard!', 'success');
}

function openTwitterIntent() {
    const text = elements.tweetTextarea.value;
    const twitterLength = calculateTwitterLength(text);
    
    if (twitterLength > 280) {
        showToast('Your tweet exceeds the 280-character limit!', 'error');
        return;
    }
    
    const encodedText = encodeURIComponent(text);
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
}

// ==========================================================================
// Toast Notification Utility
// ==========================================================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconName = 'info';
    if (type === 'success') iconName = 'check-circle';
    if (type === 'error') iconName = 'alert-triangle';
    
    toast.innerHTML = `
        <i data-lucide="${iconName}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    lucide.createIcons();
    
    // Trigger fadeout after 4 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 4000);
}
