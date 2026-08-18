// Common gaming domains for the Global Gaming Filter
const GAMING_DOMAINS = [
  "roblox.com", "steampowered.com", "steamcommunity.com", 
  "epicgames.com", "twitch.tv", "poki.com", "crazygames.com", 
  "ign.com", "kotaku.com", "itch.io", "armorgames.com", 
  "kongregate.com", "miniclip.com"
];

function logToActivity(type, id) {
  chrome.storage.local.get({ recentActivity: [] }, (data) => {
    let logs = data.recentActivity;
    logs = logs.filter(log => log.id.toLowerCase() !== id.toLowerCase());
    logs.unshift({ type: type, id: id, time: Date.now() });
    if (logs.length > 20) logs.pop();
    chrome.storage.local.set({ recentActivity: logs });
  });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if ((changeInfo.status === 'loading' || changeInfo.status === 'complete') && tab.url) {
    try {
      const urlObj = new URL(tab.url);
      if (urlObj.protocol !== "http:" && urlObj.protocol !== "https:") return;

      let domain = urlObj.hostname.replace(/^www\./, "").toLowerCase();

      chrome.storage.local.get({
        masterEnabled: true,
        gameFilterEnabled: true,
        blockedSites: []
      }, (data) => {
        if (chrome.runtime.lastError) return;
        if (!data.masterEnabled) return;

        const blockedList = data.blockedSites.map(s => s.toLowerCase().trim());

        const isSiteBlocked = blockedList.some(blockedDomain => 
          domain === blockedDomain || domain.endsWith("." + blockedDomain)
        );

        const isGameBlocked = data.gameFilterEnabled && GAMING_DOMAINS.some(gameDomain => 
          domain === gameDomain || domain.endsWith("." + gameDomain)
        );

        if (isSiteBlocked || isGameBlocked) {
          const blockedPageUrl = chrome.runtime.getURL("blocked.html") + "?url=" + encodeURIComponent(tab.url);
          if (!tab.url.startsWith(chrome.runtime.getURL("blocked.html"))) {
            chrome.tabs.update(tabId, { url: blockedPageUrl });
          }
          return;
        }

        if (changeInfo.status === 'complete' && !domain.includes("youtube.com")) {
          logToActivity('site', domain);
        }
      });
    } catch (e) {}
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "LOG_YOUTUBE" && message.channel) {
    logToActivity('youtube', message.channel);
  }
});