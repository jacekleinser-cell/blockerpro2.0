// youtube-filter.js

const DEFAULT_GAMING_KEYWORDS = [
  "gameplay", "walkthrough", "playthrough", "speedrun", "fortnite",
  "roblox", "minecraft", "valorant", "league of legends", "call of duty"
];

function scrubYouTube() {
  // SAFETY CHECK: If the extension was reloaded/updated, silently stop to prevent errors
  if (!chrome.runtime || !chrome.runtime.id) {
    return;
  }

  try {
    chrome.storage.local.get({
      masterEnabled: true,
      ytFilterEnabled: true,
      gameFilterEnabled: true,
      blockedYtChannels: [],
      customKeywords: []
    }, (data) => {
      // Catch runtime errors if the extension context died during the fetch
      if (chrome.runtime.lastError) return;
      if (!data.masterEnabled || !data.ytFilterEnabled) return;

      // Combine custom keywords with default gaming keywords if game filter is on
      let activeKeywords = [...data.customKeywords];
      if (data.gameFilterEnabled) {
        activeKeywords = activeKeywords.concat(DEFAULT_GAMING_KEYWORDS);
      }
      activeKeywords = activeKeywords.map(k => k.toLowerCase());
      const blockedChannels = data.blockedYtChannels.map(c => c.toLowerCase());

      // 1. If currently inside a Watch Page, check video details directly
      if (window.location.pathname === "/watch") {
        const titleEl = document.querySelector("h1.ytd-watch-metadata, .title.ytd-video-primary-info-renderer");
        const channelEl = document.querySelector("#channel-name a, .ytd-channel-name a");

        const titleText = titleEl ? titleEl.textContent.toLowerCase() : "";
        const channelText = channelEl ? channelEl.textContent.toLowerCase() : "";

        const hitsKeyword = activeKeywords.some(kw => kw && titleText.includes(kw));
        const hitsChannel = blockedChannels.some(ch => ch && channelText.includes(ch));

        if (hitsKeyword || hitsChannel) {
          window.location.href = chrome.runtime.getURL("blocked.html") + "?url=" + encodeURIComponent(window.location.href);
          return;
        }
      }

      // 2. Scrub Video Cards from Homepage, Recommendations, and Search
      const videoSelectors = [
        "ytd-rich-item-renderer",
        "ytd-video-renderer",
        "ytd-grid-video-renderer",
        "ytd-compact-video-renderer"
      ];

      const cards = document.querySelectorAll(videoSelectors.join(", "));
      cards.forEach(card => {
        if (card.dataset.scrubbed === "true") return;

        const titleEl = card.querySelector("#video-title");
        const channelEl = card.querySelector("#channel-name, .ytd-channel-name");

        const titleText = titleEl ? titleEl.textContent.toLowerCase() : "";
        const channelText = channelEl ? channelEl.textContent.toLowerCase() : "";

        const hitsKeyword = activeKeywords.some(kw => kw && titleText.includes(kw));
        const hitsChannel = blockedChannels.some(ch => ch && channelText.includes(ch));

        if (hitsKeyword || hitsChannel) {
          card.style.display = "none";
          card.dataset.scrubbed = "true";
        }
      });
    });
  } catch (e) {
    // Silently ignore context invalidation errors
  }
}

// Run scanner immediately and listen for YouTube's dynamic page updates
scrubYouTube();
setInterval(scrubYouTube, 1500);