// options.js

document.addEventListener("DOMContentLoaded", () => {
  const lockSection = document.getElementById("lock-section");
  const dashboardSection = document.getElementById("dashboard-section");
  const passInput = document.getElementById("manager-pass-input");
  const unlockBtn = document.getElementById("manager-unlock-btn");
  const errorMsg = document.getElementById("manager-error");

  const optMasterToggle = document.getElementById("opt-master-toggle");
  const optGameToggle = document.getElementById("opt-game-toggle");
  const optYtToggle = document.getElementById("opt-yt-toggle");

  const newSiteInput = document.getElementById("new-site-input");
  const addSiteBtn = document.getElementById("add-site-btn");
  const siteSearchInput = document.getElementById("site-search-input");
  const blockedSitesList = document.getElementById("blocked-sites-list");

  const newYtInput = document.getElementById("new-yt-input");
  const addYtBtn = document.getElementById("add-yt-btn");
  const blockedYtList = document.getElementById("blocked-yt-list");

  const newPassInput = document.getElementById("new-pass-input");
  const savePassBtn = document.getElementById("save-pass-btn");
  const passSaveMsg = document.getElementById("pass-save-msg");

  const exportBtn = document.getElementById("export-data-btn");
  const importBtn = document.getElementById("import-data-btn");
  const fileUploader = document.getElementById("file-uploader");
  const deleteDataBtn = document.getElementById("delete-data-btn");

  let currentBlockedSites = [];
  let currentBlockedYt = [];

  // 1. AUTHENTICATION CHECK
  chrome.storage.local.get({
    savedPassword: "",
    masterEnabled: true,
    gameFilterEnabled: true,
    ytFilterEnabled: true,
    blockedSites: [],
    blockedYtChannels: ["ign", "gamespot", "pewdiepie"]
  }, (data) => {
    if (!data.savedPassword || data.savedPassword.trim() === "") {
      unlockDashboard(data);
    } else {
      passInput.focus();
    }

    unlockBtn.addEventListener("click", () => verifyPass(data));
    passInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") verifyPass(data);
    });
  });

  function verifyPass(data) {
    if (passInput.value === data.savedPassword) {
      errorMsg.style.display = "none";
      unlockDashboard(data);
    } else {
      errorMsg.style.display = "block";
      passInput.value = "";
      passInput.focus();
    }
  }

  function unlockDashboard(data) {
    lockSection.style.display = "none";
    dashboardSection.style.display = "block";

    optMasterToggle.checked = data.masterEnabled;
    optGameToggle.checked = data.gameFilterEnabled;
    optYtToggle.checked = data.ytFilterEnabled;

    currentBlockedSites = data.blockedSites;
    currentBlockedYt = data.blockedYtChannels;

    renderSites(currentBlockedSites);
    renderYt(currentBlockedYt);
  }

  // 2. TOGGLE CONTROLS
  optMasterToggle.addEventListener("change", (e) => chrome.storage.local.set({ masterEnabled: e.target.checked }));
  optGameToggle.addEventListener("change", (e) => chrome.storage.local.set({ gameFilterEnabled: e.target.checked }));
  optYtToggle.addEventListener("change", (e) => chrome.storage.local.set({ ytFilterEnabled: e.target.checked }));

  // 3. BLOCKED SITES MANAGEMENT
  function renderSites(sites) {
    blockedSitesList.innerHTML = "";
    sites.forEach((site, index) => {
      const li = document.createElement("li");
      li.innerHTML = `<span>${site}</span> <button class="remove-btn" data-index="${index}">×</button>`;
      blockedSitesList.appendChild(li);
    });

    document.querySelectorAll("#blocked-sites-list .remove-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const idx = e.target.dataset.index;
        currentBlockedSites.splice(idx, 1);
        chrome.storage.local.set({ blockedSites: currentBlockedSites }, () => renderSites(currentBlockedSites));
      });
    });
  }

  addSiteBtn.addEventListener("click", () => {
    const site = newSiteInput.value.trim().toLowerCase().replace(/^www\./, "");
    if (site && !currentBlockedSites.includes(site)) {
      currentBlockedSites.push(site);
      chrome.storage.local.set({ blockedSites: currentBlockedSites }, () => {
        newSiteInput.value = "";
        renderSites(currentBlockedSites);
      });
    }
  });

  siteSearchInput.addEventListener("input", (e) => {
    const term = e.target.value.toLowerCase();
    const filtered = currentBlockedSites.filter(site => site.toLowerCase().includes(term));
    renderSites(filtered);
  });

  // 4. YOUTUBE RULES MANAGEMENT
  function renderYt(channels) {
    blockedYtList.innerHTML = "";
    channels.forEach((ch, index) => {
      const li = document.createElement("li");
      li.innerHTML = `<span>${ch}</span> <button class="remove-btn" data-index="${index}">×</button>`;
      blockedYtList.appendChild(li);
    });

    document.querySelectorAll("#blocked-yt-list .remove-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const idx = e.target.dataset.index;
        currentBlockedYt.splice(idx, 1);
        chrome.storage.local.set({ blockedYtChannels: currentBlockedYt }, () => renderYt(currentBlockedYt));
      });
    });
  }

  addYtBtn.addEventListener("click", () => {
    const ch = newYtInput.value.trim();
    if (ch && !currentBlockedYt.includes(ch)) {
      currentBlockedYt.push(ch);
      chrome.storage.local.set({ blockedYtChannels: currentBlockedYt }, () => {
        newYtInput.value = "";
        renderYt(currentBlockedYt);
      });
    }
  });

  // 5. SECURITY / PASSWORD
  savePassBtn.addEventListener("click", () => {
    const newPass = newPassInput.value;
    chrome.storage.local.set({ savedPassword: newPass }, () => {
      newPassInput.value = "";
      passSaveMsg.style.display = "inline";
      setTimeout(() => { passSaveMsg.style.display = "none"; }, 3000);
    });
  });

  // 6. DATA MANAGEMENT (EXPORT, IMPORT, DELETE)
  exportBtn.addEventListener("click", () => {
    chrome.storage.local.get(null, (allData) => {
      const blob = new Blob([JSON.stringify(allData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "master-blocker-backup.json";
      a.click();
      URL.revokeObjectURL(url);
    });
  });

  importBtn.addEventListener("click", () => fileUploader.click());

  fileUploader.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const importedData = JSON.parse(event.target.result);
        chrome.storage.local.set(importedData, () => {
          alert("Data successfully imported! Relocking dashboard to verify new settings.");
          location.reload();
        });
      } catch (err) {
        alert("Error importing data: Invalid JSON file.");
      }
    };
    reader.readAsText(file);
  });

  deleteDataBtn.addEventListener("click", () => {
    if (confirm("Are you sure you want to wipe all settings, blocked sites, and passwords? This cannot be undone.")) {
      chrome.storage.local.clear(() => {
        alert("All extension data deleted and reset to factory defaults.");
        location.reload();
      });
    }
  });
});