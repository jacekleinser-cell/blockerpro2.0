const DEFAULT_GAMING_KEYWORDS = [
  "gameplay", "walkthrough", "playthrough", "speedrun", "fortnite",
  "roblox", "minecraft", "valorant", "league of legends", "call of duty"
];

let lastLoggedChannel = ""; 

function scrubYouTube() {
  if (!chrome.runtime || !chrome.runtime.id) return;

  try {
    chrome.storage.local.get({
      masterEnabled: true,
      ytFilterEnabled: true,
      gameFilterEnabled: true,
      blockedYtChannels: [],
      customKeywords: []
    }, (data) => {
      if (chrome.runtime.lastError) return;
      if (!data.masterEnabled || !data.ytFilterEnabled) return;

      let activeKeywords = [...data.customKeywords];
      if (data.gameFilterEnabled) {
        activeKeywords = activeKeywords.concat(DEFAULT_GAMING_KEYWORDS);
      }
      activeKeywords = activeKeywords.map(k => k.toLowerCase());
      const blockedChannels = data.blockedYtChannels.map(c => c.toLowerCase());

      if (window.location.pathname === "/watch") {
        const titleEl = document.querySelector("h1.ytd-watch-metadata, .title.ytd-video-primary-info-renderer");
        const channelEl = document.querySelector("ytd-video-owner-renderer #channel-name a, #owner #channel-name a");

        const titleText = titleEl ? titleEl.textContent.toLowerCase() : "";
        const originalChannelName = channelEl ? channelEl.textContent.trim() : "";
        const channelText = originalChannelName.toLowerCase();

        const hitsKeyword = activeKeywords.some(kw => kw && titleText.includes(kw));
        const hitsChannel = blockedChannels.some(ch => ch && channelText.includes(ch));

        if (hitsKeyword || hitsChannel) {
          window.location.href = chrome.runtime.getURL("blocked.html") + "?url=" + encodeURIComponent(window.location.href);
          return;
        }

        if (originalChannelName && lastLoggedChannel !== originalChannelName) {
          chrome.runtime.sendMessage({ type: "LOG_YOUTUBE", channel: originalChannelName });
          lastLoggedChannel = originalChannelName;
        }
      } else {
        lastLoggedChannel = "";
      }

      const videoSelectors = [
        "ytd-rich-item-renderer", "ytd-video-renderer",
        "ytd-grid-video-renderer", "ytd-compact-video-renderer"
      ];

      const cards = document.querySelectorAll(videoSelectors.join(", "));
      cards.forEach(card => {
        if (card.dataset.scrubbed === "true") return;

        const titleEl = card.querySelector("#video-title");
        const channelEl = card.querySelector("#channel-name a, .ytd-channel-name a");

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
  } catch (e) {}
}

scrubYouTube();
setInterval(scrubYouTube, 1500);