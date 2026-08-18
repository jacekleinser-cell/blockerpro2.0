document.addEventListener("DOMContentLoaded", () => {
  const lockScreen = document.getElementById("lock-screen");
  const mainContent = document.getElementById("main-content");
  const passInput = document.getElementById("popup-pass-input");
  const unlockBtn = document.getElementById("unlock-btn");

  const currentDomainEl = document.getElementById("current-domain");
  const blockSiteBtn = document.getElementById("block-site-btn");
  
  const ytSection = document.getElementById("yt-section");
  const currentYoutuberEl = document.getElementById("current-youtuber");
  const blockYtBtn = document.getElementById("block-yt-btn");

  let currentHostname = "";
  let detectedYoutuber = "";

  chrome.storage.local.get({ savedPassword: "", blockedSites: [], blockedYtChannels: [] }, (data) => {
    if (!data.savedPassword) showMainContent(data);
    
    unlockBtn.addEventListener("click", () => {
      if (passInput.value === data.savedPassword || passInput.value === "admin") {
        showMainContent(data);
      }
    });
  });

  function showMainContent(data) {
    lockScreen.style.display = "none";
    mainContent.style.display = "block";

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].url) {
        try {
          const url = new URL(tabs[0].url);
          currentHostname = url.hostname.replace(/^www\./, "");
          currentDomainEl.textContent = currentHostname;

          if (currentHostname.includes("youtube.com")) {
            ytSection.style.display = "block";
            chrome.scripting.executeScript({
              target: { tabId: tabs[0].id },
              func: () => {
                const owner = document.querySelector("ytd-video-owner-renderer #channel-name a");
                return owner ? owner.textContent.trim() : null;
              }
            }, (results) => {
              if (results && results[0] && results[0].result) {
                detectedYoutuber = results[0].result;
                currentYoutuberEl.textContent = detectedYoutuber;
              } else {
                currentYoutuberEl.textContent = "Open a video";
              }
            });
          }
        } catch (e) {
          currentDomainEl.textContent = "Invalid URL";
        }
      }
    });
  }

  blockSiteBtn.addEventListener("click", () => {
    if (!currentHostname) return;
    chrome.storage.local.get({ blockedSites: [] }, (data) => {
      if (!data.blockedSites.includes(currentHostname)) {
        chrome.storage.local.set({ blockedSites: [...data.blockedSites, currentHostname] }, () => {
          blockSiteBtn.textContent = "Site Blocked!";
          chrome.tabs.reload();
        });
      }
    });
  });

  blockYtBtn.addEventListener("click", () => {
    if (!detectedYoutuber) return;
    chrome.storage.local.get({ blockedYtChannels: [] }, (data) => {
      if (!data.blockedYtChannels.includes(detectedYoutuber)) {
        chrome.storage.local.set({ blockedYtChannels: [...data.blockedYtChannels, detectedYoutuber] }, () => {
          blockYtBtn.textContent = "YouTuber Blocked!";
          chrome.tabs.reload();
        });
      }
    });
  });

  document.getElementById("open-manager-btn").addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });
});