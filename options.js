document.addEventListener("DOMContentLoaded", () => {
  // --- CUSTOM FACE ID SYSTEM ---
  const lockScreen = document.getElementById("face-lock-screen");
  const mainDashboard = document.getElementById("main-dashboard");
  const video = document.getElementById('video');
  const statusEl = document.getElementById('face-status');
  const setupBtn = document.getElementById('setup-face-btn');
  const scanBtn = document.getElementById('scan-face-btn');
  const controlsDiv = document.getElementById('face-controls');

  // Load Models
  if (typeof faceapi !== 'undefined') {
    Promise.all([
      faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
      faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
      faceapi.nets.ssdMobilenetv1.loadFromUri('/models')
    ]).then(startVideo).catch(() => {
      statusEl.innerText = "Error loading Face ID models. Ensure '/models' folder exists.";
    });
  } else {
    statusEl.innerText = "face-api.min.js missing!";
  }

  function startVideo() {
    navigator.mediaDevices.getUserMedia({ video: {} })
      .then(stream => {
        video.srcObject = stream;
        video.style.display = 'block';
        controlsDiv.style.display = 'flex';
        statusEl.innerText = "Camera Active.";
        
        chrome.storage.local.get(['savedFaceDescriptor'], (data) => {
          if (data.savedFaceDescriptor) {
            scanBtn.style.display = 'block';
          } else {
            statusEl.innerText = "No face registered. Set up your Face ID.";
            setupBtn.style.display = 'block';
          }
        });
      })
      .catch(err => {
        statusEl.innerText = "Camera permission denied.";
      });
  }

  setupBtn.addEventListener('click', async () => {
    statusEl.innerText = "Scanning face... Hold still.";
    const detections = await faceapi.detectSingleFace(video).withFaceLandmarks().withFaceDescriptor();
    
    if (detections) {
      const descriptorArray = Array.from(detections.descriptor);
      chrome.storage.local.set({ savedFaceDescriptor: descriptorArray }, () => {
        statusEl.innerText = "Face Registered! You can now unlock.";
        setupBtn.style.display = 'none';
        scanBtn.style.display = 'block';
      });
    } else {
      statusEl.innerText = "No face detected. Ensure good lighting.";
    }
  });

  scanBtn.addEventListener('click', async () => {
    statusEl.innerText = "Verifying identity...";
    chrome.storage.local.get(['savedFaceDescriptor'], async (data) => {
      if (!data.savedFaceDescriptor) return;

      const savedDescriptor = new Float32Array(data.savedFaceDescriptor);
      const currentDetections = await faceapi.detectSingleFace(video).withFaceLandmarks().withFaceDescriptor();
      
      if (currentDetections) {
        const distance = faceapi.euclideanDistance(savedDescriptor, currentDetections.descriptor);
        if (distance < 0.6) {
          unlockDashboard();
        } else {
          statusEl.innerText = "Access Denied. Face does not match.";
        }
      } else {
        statusEl.innerText = "Face not found. Look at the camera.";
      }
    });
  });

  // Fallback Password
  document.getElementById('fallback-unlock-btn').addEventListener('click', () => {
    if (document.getElementById('fallback-password').value === "admin") {
      unlockDashboard();
    }
  });

  function unlockDashboard() {
    lockScreen.style.display = "none";
    mainDashboard.style.display = "block";
    if (video.srcObject) {
      video.srcObject.getTracks().forEach(track => track.stop());
    }
    renderAllLists();
  }

  // --- STANDARD DASHBOARD LOGIC ---
  const sitesListEl = document.getElementById("sites-list");
  const ytListEl = document.getElementById("yt-list");
  const loggerListEl = document.getElementById("logger-list");

  const siteInput = document.getElementById("site-input");
  const ytInput = document.getElementById("yt-input");

  function cleanSiteInput(input) {
    let clean = input.toLowerCase().trim();
    clean = clean.replace(/^(https?:\/\/)?(www\.)?/, '');
    return clean.split('/')[0].split('?')[0];
  }

  function renderAllLists() {
    chrome.storage.local.get({ blockedSites: [], blockedYtChannels: [], recentActivity: [] }, (data) => {
      sitesListEl.innerHTML = "";
      data.blockedSites.forEach((site, index) => {
        const div = document.createElement("div");
        div.className = "list-item";
        div.innerHTML = `<span>${site}</span> <button class="remove-btn" data-type="site" data-index="${index}">Remove</button>`;
        sitesListEl.appendChild(div);
      });

      ytListEl.innerHTML = "";
      data.blockedYtChannels.forEach((yt, index) => {
        const div = document.createElement("div");
        div.className = "list-item";
        div.innerHTML = `<span>${yt}</span> <button class="remove-btn" data-type="yt" data-index="${index}">Remove</button>`;
        ytListEl.appendChild(div);
      });

      loggerListEl.innerHTML = data.recentActivity.map(log => 
        `<div style="padding:10px; border-bottom:1px solid #eee;"><strong>${log.type}:</strong> ${log.id}</div>`
      ).join('');

      document.querySelectorAll(".remove-btn").forEach(btn => {
        btn.addEventListener("click", (e) => {
          const type = e.target.getAttribute("data-type");
          const index = parseInt(e.target.getAttribute("data-index"));
          removeItem(type, index);
        });
      });
    });
  }

  function addItem(type, rawValue) {
    if (!rawValue) return;
    chrome.storage.local.get({ blockedSites: [], blockedYtChannels: [] }, (data) => {
      if (type === 'site') {
        const clean = cleanSiteInput(rawValue);
        chrome.storage.local.set({ blockedSites: [...data.blockedSites, clean] }, renderAllLists);
        siteInput.value = "";
      } else if (type === 'yt') {
        chrome.storage.local.set({ blockedYtChannels: [...data.blockedYtChannels, rawValue.trim()] }, renderAllLists);
        ytInput.value = "";
      }
    });
  }

  function removeItem(type, index) {
    chrome.storage.local.get({ blockedSites: [], blockedYtChannels: [] }, (data) => {
      if (type === 'site') data.blockedSites.splice(index, 1);
      if (type === 'yt') data.blockedYtChannels.splice(index, 1);
      chrome.storage.local.set(data, renderAllLists);
    });
  }

  document.getElementById("add-site-btn").addEventListener("click", () => addItem('site', siteInput.value));
  document.getElementById("add-yt-btn").addEventListener("click", () => addItem('yt', ytInput.value));
  
  const sidebar = document.getElementById("logger-sidebar");
  const overlay = document.getElementById("sidebar-overlay");
  
  document.getElementById("open-logger-btn").addEventListener("click", () => {
    sidebar.classList.add("open");
    overlay.style.display = "block";
  });
  
  document.getElementById("close-logger-btn").addEventListener("click", () => {
    sidebar.classList.remove("open");
    overlay.style.display = "none";
  });
  
  overlay.addEventListener("click", () => {
    sidebar.classList.remove("open");
    overlay.style.display = "none";
  });
});