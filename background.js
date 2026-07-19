// background.js

// Pre-packaged Global Gaming Domains
const GLOBAL_GAMING_DOMAINS = [
  "roblox.com", "twitch.tv", "steampowered.com", "epicgames.com",
  "ea.com", "ign.com", "gamespot.com", "poki.com", "miniclip.com",
  "crazygames.com", "chess.com", "riotgames.com", "blizzard.com",
  "gog.com", "xbox.com", "playstation.com", "nintendo.com"
];

chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  // Only check top-level main frame navigation
  if (details.frameId !== 0 || !details.url.startsWith("http")) return;

  try {
    const url = new URL(details.url);
    const hostname = url.hostname.replace(/^www\./, "").toLowerCase();

    // Ignore extension pages
    if (url.protocol === "chrome-extension:") return;

    chrome.storage.local.get({
      masterEnabled: true,
      gameFilterEnabled: true,
      blockedSites: []
    }, (data) => {
      if (!data.masterEnabled) return;

      let isBlocked = false;

      // 1. Check Custom Blocked Sites
      if (data.blockedSites.some(site => hostname.includes(site.toLowerCase()))) {
        isBlocked = true;
      }

      // 2. Check Global Gaming Filter
      if (!isBlocked && data.gameFilterEnabled) {
        if (GLOBAL_GAMING_DOMAINS.some(domain => hostname.includes(domain))) {
          isBlocked = true;
        }
      }

      // Redirect if blocked
      if (isBlocked) {
        const redirectUrl = chrome.runtime.getURL("blocked.html") + 
          "?url=" + encodeURIComponent(details.url);
        chrome.tabs.update(details.tabId, { url: redirectUrl });
      }
    });
  } catch (err) {
    console.error("Error parsing URL in background script:", err);
  }
});