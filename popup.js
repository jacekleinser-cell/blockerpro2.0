// popup.js

document.addEventListener("DOMContentLoaded", () => {
  const lockScreen = document.getElementById("lock-screen");
  const mainContent = document.getElementById("main-content");
  const passInput = document.getElementById("popup-pass-input");
  const unlockBtn = document.getElementById("unlock-btn");
  const unlockError = document.getElementById("unlock-error");

  const currentDomainEl = document.getElementById("current-domain");
  const blockSiteBtn = document.getElementById("block-site-btn");
  
  const ytSection = document.getElementById("yt-section");
  const currentYoutuberEl = document.getElementById("current-youtuber");
  const blockYtBtn = document.getElementById("block-yt-btn");

  const masterToggle = document.getElementById("master-toggle");
  const gameFilterToggle = document.getElementById("game-filter-toggle");
  const ytFilterToggle = document.getElementById("yt-filter-toggle");
  const statusBadge = document.getElementById("status-badge");
  const openManagerBtn = document.getElementById("open-manager-btn");

  let currentHostname = "";
  let detectedYoutuber = "";

  chrome.storage.local.get({
    savedPassword: "",
    masterEnabled: true,
    gameFilterEnabled: true,
    ytFilterEnabled: true,
    blockedSites: [],
    blockedYtChannels: []
  }, (data) => {
    if (!data.savedPassword || data.savedPassword.trim() === "") {
      showMainContent(data);
    } else {
      passInput.focus();
    }

    unlockBtn.addEventListener("click", () => attemptUnlock(data));
    passInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") attemptUnlock(data);
    });
  });

  function attemptUnlock(data) {
    if (passInput.value === data.savedPassword) {
      unlockError.style.display = "none";
      showMainContent(data);
    } else {
      unlockError.style.display = "block";
      passInput.value = "";
      passInput.focus();
    }
  }

  function showMainContent(data) {
    lockScreen.style.display = "none";
    mainContent.style.display = "block";
    
    masterToggle.checked = data.masterEnabled;
    gameFilterToggle.checked = data.gameFilterEnabled;
    ytFilterToggle.checked = data.ytFilterEnabled;
    updateStatusBadge(data.masterEnabled);

    if (currentHostname && data.blockedSites.includes(currentHostname)) {
      blockSiteBtn.disabled = true;
      blockSiteBtn.textContent = "Already Blocked";
    }

    if (detectedYoutuber && data.blockedYtChannels.map(c => c.toLowerCase()).includes(detectedYoutuber.toLowerCase())) {
      blockYtBtn.disabled = true;
      blockYtBtn.textContent = "YouTuber Blocked!";
      blockYtBtn.style.backgroundColor = "#6c757d";
    }
  }

  // Inspect Active Tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0] && tabs[0].url) {
      try {
        const url = new URL(tabs[0].url);
        if (url.protocol === "http:" || url.protocol === "https:") {
          currentHostname = url.hostname.replace(/^www\./, "");
          currentDomainEl.textContent = currentHostname;

          // BULLETPROOF YOUTUBE DETECTION ENGINE
          if (currentHostname.includes("youtube.com")) {
            ytSection.style.display = "block";
            currentYoutuberEl.textContent = "Scanning page...";
            
            chrome.scripting.executeScript({
              target: { tabId: tabs[0].id },
              func: () => {
                const clean = (str) => (str ? str.trim() : null);

                // 1. Regular Watch Pages: Target ONLY the video owner box under the player
                const watchOwner = document.querySelector("ytd-video-owner-renderer #channel-name a, #owner #channel-name a, ytd-video-owner-renderer .ytd-channel-name a");
                if (watchOwner && clean(watchOwner.textContent)) {
                  return clean(watchOwner.textContent);
                }

                // 2. YouTube Shorts: Target the active Short's header
                const shortOwner = document.querySelector("ytd-reel-player-header-renderer #channel-name a, ytd-reel-video-renderer[is-active] #channel-name a");
                if (shortOwner && clean(shortOwner.textContent)) {
                  return clean(shortOwner.textContent);
                }

                // 3. Channel Profile Pages (e.g., /@MrBeast, /c/..., /channel/...)
                const channelPageOwner = document.querySelector("#channel-header #channel-name #text, #page-header #channel-name #text, ytd-channel-name #text");
                if (channelPageOwner && clean(channelPageOwner.textContent)) {
                  return clean(channelPageOwner.textContent);
                }

                // 4. Hidden Schema.org Metadata (Failsafe if visual DOM is still hydrating)
                const metaAuthor = document.querySelector('span[itemprop="author"] link[itemprop="name"], span[itemprop="author"] meta[itemprop="name"]');
                if (metaAuthor && metaAuthor.getAttribute("content")) {
                  return clean(metaAuthor.getAttribute("content"));
                }

                // 5. Ultimate Fallback: Loop through all channel links and grab the FIRST one that is NOT an empty skeleton loader
                const allChannelLinks = document.querySelectorAll("#channel-name a, .ytd-channel-name a");
                for (let link of allChannelLinks) {
                  if (clean(link.textContent)) {
                    return clean(link.textContent);
                  }
                }

                return null;
              }
            }, (results) => {
              if (chrome.runtime.lastError) {
                currentYoutuberEl.textContent = "Error (Refresh tab)";
                blockYtBtn.disabled = true;
                return;
              }

              if (results && results[0] && results[0].result) {
                detectedYoutuber = results[0].result;
                currentYoutuberEl.textContent = detectedYoutuber;

                // Check against storage to see if already blocked
                chrome.storage.local.get({ blockedYtChannels: [] }, (data) => {
                  const isBlocked = data.blockedYtChannels.some(c => c.toLowerCase() === detectedYoutuber.toLowerCase());
                  if (isBlocked) {
                    blockYtBtn.disabled = true;
                    blockYtBtn.textContent = "YouTuber Blocked!";
                    blockYtBtn.style.backgroundColor = "#6c757d";
                  } else {
                    blockYtBtn.disabled = false;
                    blockYtBtn.textContent = "🚫 Block This YouTuber";
                    blockYtBtn.style.backgroundColor = "#fd7e14";
                  }
                });
              } else {
                // Smart UI feedback based on URL
                if (tabs[0].url.includes("/watch") || tabs[0].url.includes("/shorts")) {
                  currentYoutuberEl.textContent = "Still loading... (Re-open)";
                } else {
                  currentYoutuberEl.textContent = "Open a video or channel";
                }
                blockYtBtn.disabled = true;
              }
            });
          }

        } else {
          currentDomainEl.textContent = "System Page";
          blockSiteBtn.disabled = true;
          blockSiteBtn.textContent = "Cannot block system pages";
        }
      } catch (e) {
        currentDomainEl.textContent = "Invalid URL";
        blockSiteBtn.disabled = true;
      }
    }
  });

  // Block Domain Button
  blockSiteBtn.addEventListener("click", () => {
    if (!currentHostname) return;

    chrome.storage.local.get({ blockedSites: [] }, (data) => {
      const updatedList = data.blockedSites;
      if (!updatedList.includes(currentHostname)) {
        updatedList.push(currentHostname);

        chrome.storage.local.set({ blockedSites: updatedList }, () => {
          blockSiteBtn.disabled = true;
          blockSiteBtn.textContent = "Site Blocked!";
          blockSiteBtn.style.backgroundColor = "#198754";

          chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) chrome.tabs.reload(tabs[0].id);
          });
        });
      }
    });
  });

  // Block YouTuber Button
  blockYtBtn.addEventListener("click", () => {
    if (!detectedYoutuber) return;

    chrome.storage.local.get({ blockedYtChannels: [] }, (data) => {
      const updatedList = data.blockedYtChannels;
      if (!updatedList.map(c => c.toLowerCase()).includes(detectedYoutuber.toLowerCase())) {
        updatedList.push(detectedYoutuber);

        chrome.storage.local.set({ blockedYtChannels: updatedList }, () => {
          blockYtBtn.disabled = true;
          blockYtBtn.textContent = "YouTuber Blocked!";
          blockYtBtn.style.backgroundColor = "#198754";

          chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) chrome.tabs.reload(tabs[0].id);
          });
        });
      }
    });
  });

  masterToggle.addEventListener("change", (e) => {
    const isEnabled = e.target.checked;
    chrome.storage.local.set({ masterEnabled: isEnabled }, () => {
      updateStatusBadge(isEnabled);
    });
  });

  gameFilterToggle.addEventListener("change", (e) => {
    chrome.storage.local.set({ gameFilterEnabled: e.target.checked });
  });

  ytFilterToggle.addEventListener("change", (e) => {
    chrome.storage.local.set({ ytFilterEnabled: e.target.checked });
  });

  openManagerBtn.addEventListener("click", () => {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open(chrome.runtime.getURL("options.html"));
    }
  });

  function updateStatusBadge(enabled) {
    if (enabled) {
      statusBadge.textContent = "Active";
      statusBadge.classList.remove("disabled");
    } else {
      statusBadge.textContent = "Disabled";
      statusBadge.classList.add("disabled");
    }
  }
});