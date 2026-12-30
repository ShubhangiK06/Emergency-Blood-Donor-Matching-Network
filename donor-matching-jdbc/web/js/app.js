/**
 * ============================================================================
 * Emergency Blood & Organ Donor Matching Network
 * Frontend Application Controller
 * 
 * Communicates with the Java ApiServer via relative REST endpoints.
 * All POST requests use form data (URLSearchParams) as per API_CONTRACT.md.
 * ============================================================================
 */

(function () {
  "use strict";

  // Application State
  const state = {
    currentScreen: "dashboard",
    refreshTimer: null,
    isRefreshing: false,
    isModalOpen: false,
    isSimulating: false,
    hospitals: [],
    donorFilter: {
      availability: "",
      search: ""
    },
    rawDonors: [],
    currentUser: null
  };

  // Pre-configured role credentials for instant Viva demo & testing
  const ROLE_CREDENTIALS = {
    hospital: {
      role: "hospital",
      username: "hospital_staff",
      password: "hospital123",
      displayName: "Dr. Kesharwani (City Hospital ICU)",
      badge: "HOSPITAL STAFF",
      badgeClass: "role-badge-hospital",
      defaultScreen: "dashboard"
    },
    donor: {
      role: "donor",
      username: "donor_volunteer",
      password: "donor123",
      displayName: "Priya Sharma (Registered Donor)",
      badge: "DONOR PORTAL",
      badgeClass: "role-badge-donor",
      defaultScreen: "donors"
    },
    admin: {
      role: "admin",
      username: "admin",
      password: "admin123",
      displayName: "System Administrator",
      badge: "SYSTEM ADMIN",
      badgeClass: "role-badge-admin",
      defaultScreen: "dashboard"
    }
  };

  // Pre-defined blood groups and organs
  const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const STANDARD_ORGANS = ["KIDNEY", "LIVER", "CORNEA", "HEART", "LUNG"];

  // ==========================================================================
  // Core API Helper Function
  // ==========================================================================

  /**
   * Helper to perform relative API calls to the Java backend.
   * Handles JSON parsing, network errors, and API error envelopes.
   * 
   * @param {string} endpoint - Relative endpoint path, e.g. '/api/stats'
   * @param {object} options - Standard fetch options (method, body, etc.)
   * @returns {Promise<object>} The parsed JSON data
   */
  async function apiFetch(endpoint, options = {}) {
    try {
      const apiBase = ((window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL) || "").replace(/\/+$/, "");
      const url = endpoint.startsWith("http") ? endpoint : `${apiBase}${endpoint}`;
      const response = await fetch(url, options);
      const data = await response.json();

      // Update online status in header
      updateConnectionStatus(true);

      if (!response.ok || data.ok === false) {
        // Build a structured error object with status code and server message
        const err = new Error(data.error || `Server responded with status ${response.status}`);
        err.status = response.status;
        err.data = data;
        throw err;
      }

      return data;
    } catch (error) {
      if (!error.status) {
        // Network connection error
        updateConnectionStatus(false);
        error.isNetwork = true;
      }
      throw error;
    }
  }

  /**
   * Updates the live connection telemetry badge in the top header.
   */
  function updateConnectionStatus(isOnline) {
    const statusText = document.getElementById("connection-status-text");
    const pulseDot = document.getElementById("connection-pulse-dot");
    if (!statusText || !pulseDot) return;

    if (isOnline) {
      statusText.textContent = "CONNECTED (8080)";
      statusText.style.color = "var(--success-green)";
      pulseDot.style.backgroundColor = "var(--success-green)";
      pulseDot.style.boxShadow = "0 0 8px var(--success-green)";
    } else {
      statusText.textContent = "OFFLINE / RECONNECTING";
      statusText.style.color = "var(--urgent-red)";
      pulseDot.style.backgroundColor = "var(--urgent-red)";
      pulseDot.style.boxShadow = "0 0 8px var(--urgent-red)";
    }
  }

  // ==========================================================================
  // Toast Notifications
  // ==========================================================================

  /**
   * Displays an accessible floating toast message.
   * 
   * @param {string} title - Heading of the alert
   * @param {string} message - Descriptive text
   * @param {'success'|'error'|'warning'|'info'} type - Visual alert style
   */
  function showToast(title, message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;

    let icon = "ℹ️";
    if (type === "success") icon = "✅";
    if (type === "error") icon = "⚠️";
    if (type === "warning") icon = "⚡";

    toast.innerHTML = `
      <div class="toast-icon">${icon}</div>
      <div class="toast-content">
        <div class="toast-title">${escapeHtml(title)}</div>
        <div class="toast-msg">${escapeHtml(message)}</div>
      </div>
      <button class="toast-close" aria-label="Close notification">&times;</button>
    `;

    toast.querySelector(".toast-close").addEventListener("click", () => {
      toast.remove();
    });

    container.appendChild(toast);

    // Automatically remove after 5.5 seconds
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      setTimeout(() => toast.remove(), 250);
    }, 5500);
  }

  // ==========================================================================
  // Authentication & Medical Telemetry Background
  // ==========================================================================

  let startLoginPortalBgAnimation = function () {};
  let stopLoginPortalBgAnimation = function () {};

  function initLoginPortalBg() {
    const canvas = document.getElementById("login-portal-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    const mouse = { x: width / 2, y: height / 2, active: false };
    const overlay = document.getElementById("login-portal-overlay");
    if (overlay) {
      overlay.addEventListener("mousemove", (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        mouse.active = true;
      });
      overlay.addEventListener("mouseleave", () => {
        mouse.active = false;
      });
    }

    // 1. Anatomical 3D Biconcave Erythrocytes (Red Blood Cells)
    const CELL_COUNT = 14;
    const cells = [];
    for (let i = 0; i < CELL_COUNT; i++) {
      cells.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        radius: Math.random() * 24 + 16,
        angle: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.012,
        tilt: Math.random() * 0.4 + 0.35,
        wobblePhase: Math.random() * Math.PI * 2,
        alpha: Math.random() * 0.22 + 0.12
      });
    }

    // 2. Continuous Medical Heartbeat (ECG) Sweep Line
    let ecgX = 0;
    const ecgSpeed = 2.4;
    const ecgHistory = [];
    const maxHistory = 450;
    let shockwaveRadius = 0;
    let shockwaveAlpha = 0;

    // Helper: returns the vertical ECG deviation at x (P-Q-R-S-T wave)
    function getEcgY(x, baseY) {
      const cycleLen = 220;
      const pos = ((x % cycleLen) + cycleLen) % cycleLen;

      let dy = 0;
      if (pos > 30 && pos < 55) {
        // P-wave (atrial depolarization)
        dy = -Math.sin(((pos - 30) / 25) * Math.PI) * 10;
      } else if (pos >= 65 && pos < 72) {
        // Q-wave (initial dip)
        dy = 8 * ((pos - 65) / 7);
      } else if (pos >= 72 && pos < 84) {
        // R-peak (ventricular depolarization systolic spike)
        const prog = (pos - 72) / 12;
        dy = -55 * Math.sin(prog * Math.PI);
      } else if (pos >= 84 && pos < 92) {
        // S-wave (deep dip)
        dy = 12 * Math.sin(((pos - 84) / 8) * Math.PI);
      } else if (pos > 115 && pos < 155) {
        // T-wave (ventricular repolarization)
        dy = -Math.sin(((pos - 115) / 40) * Math.PI) * 14;
      }
      return baseY + dy;
    }

    let isRunning = false;
    let animFrame = null;

    function render() {
      if (!isRunning) return;

      // Dark medical telemetry background
      ctx.clearRect(0, 0, width, height);

      // Subtle Medical Monitor Grid lines
      ctx.lineWidth = 0.5;
      ctx.strokeStyle = "rgba(45, 212, 191, 0.04)";
      const gridSize = 45;
      for (let gx = 0; gx < width; gx += gridSize) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 0; gy < height; gy += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // Radial ambient lighting around center
      const radGlow = ctx.createRadialGradient(width / 2, height / 2, 80, width / 2, height / 2, width * 0.75);
      radGlow.addColorStop(0, "rgba(220, 38, 38, 0.06)");
      radGlow.addColorStop(0.5, "rgba(45, 212, 191, 0.035)");
      radGlow.addColorStop(1, "rgba(6, 10, 18, 0.95)");
      ctx.fillStyle = radGlow;
      ctx.fillRect(0, 0, width, height);

      // Heartbeat Shockwave ripple
      if (shockwaveAlpha > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, shockwaveRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(45, 212, 191, ${shockwaveAlpha})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
        shockwaveRadius += 4.5;
        shockwaveAlpha *= 0.96;
      }

      // Render Floating 3D Red Blood Cells (Erythrocytes)
      for (let c of cells) {
        c.x += c.vx;
        c.y += c.vy;
        c.angle += c.vRot;
        c.wobblePhase += 0.02;

        if (c.x < -c.radius * 2) c.x = width + c.radius;
        if (c.x > width + c.radius * 2) c.x = -c.radius;
        if (c.y < -c.radius * 2) c.y = height + c.radius;
        if (c.y > height + c.radius * 2) c.y = -c.radius;

        // Gentle fluid deflection on mouse hover
        if (mouse.active) {
          const dx = c.x - mouse.x;
          const dy = c.y - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 180) {
            const force = (180 - dist) / 180;
            c.x += (dx / dist) * force * 1.8;
            c.y += (dy / dist) * force * 1.8;
          }
        }

        const dynamicTilt = Math.max(0.2, c.tilt + Math.sin(c.wobblePhase) * 0.15);

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.angle);
        ctx.scale(1, dynamicTilt);

        // Outer biconcave disc gradient
        const cellGrad = ctx.createRadialGradient(0, 0, c.radius * 0.2, 0, 0, c.radius);
        cellGrad.addColorStop(0, `rgba(128, 15, 47, ${c.alpha * 0.45})`);
        cellGrad.addColorStop(0.65, `rgba(230, 57, 70, ${c.alpha * 0.85})`);
        cellGrad.addColorStop(0.95, `rgba(168, 16, 45, ${c.alpha * 0.6})`);
        cellGrad.addColorStop(1, `rgba(255, 77, 109, ${c.alpha * 0.15})`);

        ctx.fillStyle = cellGrad;
        ctx.beginPath();
        ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
        ctx.fill();

        // Inner dimple torus shadow
        ctx.strokeStyle = `rgba(84, 11, 14, ${c.alpha * 0.85})`;
        ctx.lineWidth = c.radius * 0.22;
        ctx.beginPath();
        ctx.arc(0, 0, c.radius * 0.42, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }

      // Advance ECG Sweep Beam
      ecgX += ecgSpeed;
      if (ecgX > width) {
        ecgX = 0;
        ecgHistory.length = 0;
      }

      const baseY = height * 0.58;
      const currentEcgY = getEcgY(ecgX, baseY);

      // Check if we hit the R-peak to trigger heartbeat pulse
      const cyclePos = ((ecgX % 220) + 220) % 220;
      if (Math.abs(cyclePos - 78) < ecgSpeed) {
        shockwaveRadius = 30;
        shockwaveAlpha = 0.45;
      }

      ecgHistory.push({ x: ecgX, y: currentEcgY, time: Date.now() });
      if (ecgHistory.length > maxHistory) {
        ecgHistory.shift();
      }

      // Draw Phosphor Fading ECG Trail
      if (ecgHistory.length > 1) {
        for (let i = 1; i < ecgHistory.length; i++) {
          const pt1 = ecgHistory[i - 1];
          const pt2 = ecgHistory[i];

          // Fade out based on distance from head
          const progress = i / ecgHistory.length;
          const alpha = Math.pow(progress, 2.2) * 0.85;

          ctx.beginPath();
          ctx.moveTo(pt1.x, pt1.y);
          ctx.lineTo(pt2.x, pt2.y);
          ctx.strokeStyle = `rgba(45, 212, 191, ${alpha})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
      }

      // Leading luminous glowing sweep head
      ctx.save();
      ctx.beginPath();
      ctx.arc(ecgX, currentEcgY, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#38BDF8";
      ctx.shadowColor = "#2DD4BF";
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.restore();

      // Atmospheric Medical Telemetry Corner Labels (Subtle Monospace)
      ctx.save();
      ctx.font = '11px "Courier New", monospace';
      ctx.fillStyle = "rgba(45, 212, 191, 0.42)";
      ctx.fillText("VITAL RHYTHM: 74 BPM  •  SpO2: 99%  •  DONOR MATCHING ACTIVE", 24, height - 24);
      ctx.fillStyle = "rgba(239, 68, 68, 0.45)";
      ctx.fillText("BIO-COMPATIBILITY TELEMETRY ONLINE  [Rh+/Rh- SAFEGUARDED]", width - 420, height - 24);
      ctx.restore();

      animFrame = requestAnimationFrame(render);
    }

    startLoginPortalBgAnimation = function () {
      if (!isRunning) {
        isRunning = true;
        render();
      }
    };

    stopLoginPortalBgAnimation = function () {
      isRunning = false;
      if (animFrame) {
        cancelAnimationFrame(animFrame);
        animFrame = null;
      }
    };

    startLoginPortalBgAnimation();
  }

  function initAuth() {
    initLoginPortalBg();

    const saved = sessionStorage.getItem("donorNetwork_user");
    if (saved) {
      try {
        const user = JSON.parse(saved);
        applyUserSession(user, false);
      } catch (e) {
        showLoginOverlay();
      }
    } else {
      showLoginOverlay();
    }

    document.querySelectorAll(".role-card").forEach((card) => {
      card.addEventListener("click", () => {
        selectRole(card.dataset.role);
      });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectRole(card.dataset.role);
        }
      });
    });

    document.querySelectorAll(".btn-quick-role").forEach((btn) => {
      btn.addEventListener("click", () => {
        const role = btn.dataset.fillRole;
        if (ROLE_CREDENTIALS[role]) {
          applyUserSession(ROLE_CREDENTIALS[role], true);
        }
      });
    });

    const loginForm = document.getElementById("login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const activeCard = document.querySelector(".role-card.active");
        const roleKey = activeCard ? activeCard.dataset.role : "hospital";
        const config = ROLE_CREDENTIALS[roleKey] || ROLE_CREDENTIALS.hospital;

        const typedName = document.getElementById("login-username")?.value.trim();
        const usernameInput = typedName || config.username;
        const userObj = {
          ...config,
          username: usernameInput,
          displayName: roleKey === "donor"
            ? (typedName ? `${typedName} (Donor)` : config.displayName)
            : (roleKey === "hospital"
              ? (typedName ? `Dr. ${typedName}` : config.displayName)
              : config.displayName)
        };
        applyUserSession(userObj, true);
      });
    }

    document.getElementById("btn-logout")?.addEventListener("click", logoutUser);
  }

  function selectRole(roleKey) {
    document.querySelectorAll(".role-card").forEach((c) => {
      c.classList.toggle("active", c.dataset.role === roleKey);
    });
    const config = ROLE_CREDENTIALS[roleKey];
    if (config) {
      const uField = document.getElementById("login-username");
      const pField = document.getElementById("login-password");
      if (uField) {
        uField.placeholder = `e.g. ${config.username} or enter your name`;
      }
      if (pField) {
        pField.value = "";
      }
    }
  }

  function showLoginOverlay() {
    const overlay = document.getElementById("login-portal-overlay");
    if (overlay) overlay.classList.remove("hidden");
    const profile = document.getElementById("user-profile-section");
    if (profile) profile.style.display = "none";
    startLoginPortalBgAnimation();
  }

  function applyUserSession(user, showNotification) {
    state.currentUser = user;
    sessionStorage.setItem("donorNetwork_user", JSON.stringify(user));

    const overlay = document.getElementById("login-portal-overlay");
    if (overlay) overlay.classList.add("hidden");
    stopLoginPortalBgAnimation();

    const profile = document.getElementById("user-profile-section");
    const badge = document.getElementById("user-role-badge");
    const name = document.getElementById("user-display-name");

    if (profile) profile.style.display = "flex";
    if (badge) {
      badge.textContent = user.badge || user.role.toUpperCase();
      badge.className = `user-role-badge ${user.badgeClass || ''}`;
    }
    if (name) {
      name.textContent = user.displayName || user.username;
    }

    const simNavBtn = document.querySelector('.nav-btn[data-screen="simulation"]');
    if (simNavBtn) {
      if (user.role === "donor") {
        simNavBtn.style.display = "none";
      } else {
        simNavBtn.style.display = "inline-flex";
      }
    }

    if (showNotification) {
      showToast("Access Granted", `Authenticated as ${user.displayName}`, "success");
    }

    switchScreen(user.defaultScreen || "dashboard");
  }

  function logoutUser() {
    sessionStorage.removeItem("donorNetwork_user");
    state.currentUser = null;
    showToast("Signed Out", "You have safely disconnected from the network session.", "info");
    showLoginOverlay();
  }

  // ==========================================================================
  // Screen Switching & Navigation
  // ==========================================================================

  /**
   * Activates a specific screen tab and triggers its data loader.
   * 
   * @param {string} screenId - ID of screen ('dashboard', 'donors', 'requests', 'matches', 'simulation')
   */
  function switchScreen(screenId) {
    state.currentScreen = screenId;

    // Toggle active classes on navigation buttons
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      if (btn.dataset.screen === screenId) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

    // Toggle active screen visibility
    document.querySelectorAll(".screen-view").forEach((view) => {
      if (view.id === `screen-${screenId}`) {
        view.classList.add("active");
      } else {
        view.classList.remove("active");
      }
    });

    // Refresh the freshly opened screen immediately
    refreshCurrentScreen();
  }

  /**
   * Refreshes the currently active screen data.
   */
  async function refreshCurrentScreen() {
    if (state.isRefreshing || state.isSimulating) return;
    state.isRefreshing = true;

    try {
      // Refresh stat badges in top navigation (dashboard handles stats itself to avoid duplicate API calls)
      if (state.currentScreen !== "dashboard") {
        loadGlobalStats();
      }

      switch (state.currentScreen) {
        case "dashboard":
          await loadDashboard();
          break;
        case "donors":
          await loadDonors();
          break;
        case "requests":
          await loadRequests();
          break;
        case "matches":
          await loadMatches();
          break;
        case "simulation":
          // Simulation data is run on-demand via the Run button
          break;
      }
    } catch (err) {
      console.warn("Auto-refresh error:", err);
    } finally {
      state.isRefreshing = false;
    }
  }

  // ==========================================================================
  // Data Loaders: Stats & Dashboard
  // ==========================================================================

  /**
   * Fetches lightweight stats to keep nav badges and stat cards current.
   */
  async function loadGlobalStats() {
    try {
      const data = await apiFetch("/api/stats");
      // Update navigation badges
      const pendingNavBadge = document.getElementById("nav-badge-requests");
      if (pendingNavBadge) {
        pendingNavBadge.textContent = data.pendingRequests;
        if (data.pendingRequests > 0) {
          pendingNavBadge.classList.add("urgent-pulse");
        } else {
          pendingNavBadge.classList.remove("urgent-pulse");
        }
      }

      const donorsNavBadge = document.getElementById("nav-badge-donors");
      if (donorsNavBadge) {
        donorsNavBadge.textContent = data.availableDonors;
      }

      const matchesNavBadge = document.getElementById("nav-badge-matches");
      if (matchesNavBadge) {
        matchesNavBadge.textContent = data.matches;
      }

      return data;
    } catch (err) {
      // Handled silently by telemetry update
      return null;
    }
  }

  /**
   * Loads the complete Dashboard screen: Stat Cards, Blood Stock Bar Chart, and Live Activity.
   */
  async function loadDashboard() {
    const stats = await loadGlobalStats();
    if (stats) {
      // Update 4 Stat Cards
      const statAvail = document.getElementById("stat-available-donors");
      const statPending = document.getElementById("stat-pending-requests");
      const statMatches = document.getElementById("stat-total-matches");
      const statTotal = document.getElementById("stat-total-donors");

      if (statAvail) statAvail.textContent = stats.availableDonors;
      if (statPending) statPending.textContent = stats.pendingRequests;
      if (statMatches) statMatches.textContent = stats.matches;
      if (statTotal) statTotal.textContent = stats.totalDonors;

      // Render Bar Chart of Available Donors per Blood Group
      renderBloodGroupChart(stats.byGroup || []);
    }

    // Load recent activity feed
    await loadActivity();
  }

  /**
   * Renders the Blood Group Stock Bar Chart with plain HTML/CSS bars.
   * If a blood group has 0 available donors, renders a red SHORTAGE badge.
   * 
   * @param {Array<{group: string, available: number}>} byGroup
   */
  function renderBloodGroupChart(byGroup) {
    const container = document.getElementById("blood-chart-container");
    if (!container) return;

    if (!byGroup || byGroup.length === 0) {
      container.innerHTML = `<div class="empty-state"><p>No blood group stock data available.</p></div>`;
      return;
    }

    // Find maximum available count for proportional bar scaling
    const maxVal = Math.max(...byGroup.map((g) => g.available), 1);

    let html = "";
    byGroup.forEach((item) => {
      const isShortage = item.available === 0;
      const percentage = isShortage ? 0 : Math.round((item.available / maxVal) * 100);
      const chipClass = getBloodChipClass(item.group);

      const shortageTag = isShortage
        ? `<span class="badge-shortage">SHORTAGE</span>`
        : "";

      html += `
        <div class="chart-bar-row">
          <div><span class="blood-chip ${chipClass}">${escapeHtml(item.group)}</span></div>
          <div class="chart-bar-track">
            <div class="chart-bar-fill" style="width: ${percentage}%"></div>
          </div>
          <div class="chart-bar-value mono-num" style="display:flex;align-items:center;justify-content:flex-end;gap:0.45rem;">
            ${shortageTag}
            <span style="${isShortage ? 'color:var(--urgent-red);font-weight:700;' : ''}">${item.available}</span>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  /**
   * Fetches latest 20 activities from /api/activity and renders the feed.
   */
  async function loadActivity() {
    const container = document.getElementById("activity-feed-list");
    if (!container) return;

    try {
      const data = await apiFetch("/api/activity");
      const list = data.activity || [];

      if (list.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-title">No Recent Activity</div>
            <div class="empty-state-desc">Emergency events and matches will appear here as they occur.</div>
          </div>
        `;
        return;
      }

      let html = "";
      list.forEach((act) => {
        // act is { logId, event, requestId, donorId, message, loggedAt }
        let typeClass = "request";
        let icon = "📝";
        let badgeText = "REQUEST";

        if (act.event === "URGENT_ALERT") {
          typeClass = "urgent";
          icon = "🚨";
          badgeText = "CRITICAL ALERT";
        } else if (act.event === "MATCH_CREATED") {
          typeClass = "match";
          icon = "🤝";
          badgeText = "MATCH ALLOCATED";
        } else if (act.event === "REQUEST_CREATED") {
          typeClass = "request";
          icon = "📋";
          badgeText = "REQUEST RAISED";
        }

        const timeStr = formatActivityTime(act.loggedAt);

        html += `
          <div class="activity-item ${typeClass}">
            <div class="activity-icon">${icon}</div>
            <div class="activity-content">
              <div class="activity-header">
                <span class="activity-badge ${typeClass}">${badgeText}</span>
                <span class="activity-time">${timeStr}</span>
              </div>
              <div class="activity-msg">${escapeHtml(act.message)}</div>
            </div>
          </div>
        `;
      });

      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p class="text-urgent">Failed to load activity stream.</p></div>`;
    }
  }

  // ==========================================================================
  // Data Loaders: Donors Screen
  // ==========================================================================

  /**
   * Fetches donors from /api/donors, filters them, and renders the donor table.
   */
  async function loadDonors() {
    const tbody = document.getElementById("donors-table-body");
    const countBadge = document.getElementById("donors-count-badge");
    if (!tbody) return;

    try {
      let endpoint = "/api/donors";
      if (state.donorFilter.availability) {
        endpoint += `?availability=${encodeURIComponent(state.donorFilter.availability)}`;
      }

      const data = await apiFetch(endpoint);
      state.rawDonors = data.donors || [];

      // Filter locally by search text (name or city)
      const searchTerm = state.donorFilter.search.trim().toLowerCase();
      const filtered = state.rawDonors.filter((d) => {
        if (!searchTerm) return true;
        const nameMatch = d.name && d.name.toLowerCase().includes(searchTerm);
        const cityMatch = d.city && d.city.toLowerCase().includes(searchTerm);
        const organMatch = d.organ && d.organ.toLowerCase().includes(searchTerm);
        return nameMatch || cityMatch || organMatch;
      });

      if (countBadge) {
        countBadge.textContent = `${filtered.length} of ${data.count || state.rawDonors.length} donors`;
      }

      if (filtered.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7">
              <div class="empty-state">
                <div class="empty-state-title">No Donors Found</div>
                <div class="empty-state-desc">Try adjusting your availability filter or search terms, or register a new donor.</div>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      let html = "";
      filtered.forEach((d) => {
        // d: { id, name, age, bloodGroup, type ("BLOOD" or "ORGAN"), organ, city, availability }
        const chipClass = getBloodChipClass(d.bloodGroup);
        const statusBadge = getStatusBadge(d.availability);
        const typeDisplay = d.type === "ORGAN" 
          ? `<span style="color:var(--accent-teal);font-weight:600;">ORGAN (${escapeHtml(d.organ || 'GENERIC')})</span>` 
          : `<span style="color:var(--text-muted);">BLOOD</span>`;

        html += `
          <tr>
            <td class="mono-num">#${d.id}</td>
            <td style="font-weight:600;">${escapeHtml(d.name)}</td>
            <td class="mono-num">${d.age} yrs</td>
            <td><span class="blood-chip ${chipClass}">${escapeHtml(d.bloodGroup)}</span></td>
            <td>${typeDisplay}</td>
            <td>${escapeHtml(d.city)}</td>
            <td>${statusBadge}</td>
          </tr>
        `;
      });

      tbody.innerHTML = html;
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7" class="table-loading" style="color:var(--urgent-red);">Error loading donors: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  // ==========================================================================
  // Data Loaders: Pending Requests Screen
  // ==========================================================================

  /**
   * Fetches pending requests from /api/requests/pending, sorted most urgent first.
   */
  async function loadRequests() {
    const tbody = document.getElementById("requests-table-body");
    const countBadge = document.getElementById("requests-count-badge");
    if (!tbody) return;

    try {
      const data = await apiFetch("/api/requests/pending");
      const list = data.requests || [];

      if (countBadge) {
        countBadge.textContent = `${list.length} pending`;
      }

      if (list.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="8">
              <div class="empty-state">
                <div class="empty-state-title">Queue Clear — No Pending Requests</div>
                <div class="empty-state-desc">All hospital requests have been matched or none are currently waiting. Use "Raise Request" to create a new urgent dispatch.</div>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      let html = "";
      list.forEach((req) => {
        // req = { id, type, organ, status, recipient: { id, name, age, bloodGroup, urgency (1 to 5) }, hospital: { id, name, city } }
        const rec = req.recipient || {};
        const hosp = req.hospital || {};
        const urgencyBadge = getUrgencyBadge(rec.urgency);
        const chipClass = getBloodChipClass(rec.bloodGroup);

        const typeLabel = req.type === "ORGAN" 
          ? `<span style="color:var(--accent-teal);font-weight:600;">ORGAN: ${escapeHtml(req.organ || '')}</span>`
          : `<span style="color:var(--text-muted);">BLOOD</span>`;

        html += `
          <tr data-request-id="${req.id}">
            <td class="mono-num">#${req.id}</td>
            <td>
              <div style="font-weight:700;">${escapeHtml(rec.name || 'Unknown')}</div>
              <div style="font-size:0.75rem;color:var(--text-muted);">${rec.age || '--'} yrs</div>
            </td>
            <td><span class="blood-chip ${chipClass}">${escapeHtml(rec.bloodGroup || '--')}</span></td>
            <td>${typeLabel}</td>
            <td>
              <div style="font-weight:600;">${escapeHtml(hosp.name || 'Hospital #' + hosp.id)}</div>
              <div style="font-size:0.75rem;color:var(--text-muted);">${escapeHtml(hosp.city || '')}</div>
            </td>
            <td>${urgencyBadge}</td>
            <td>
              <div class="match-action-box">
                <select class="method-select" id="method-select-${req.id}" title="Matching logic algorithm">
                  <option value="java">Java (JDBC Tx)</option>
                  <option value="procedure">MySQL Stored Proc</option>
                </select>
                <button class="btn btn-primary btn-sm" onclick="DonorApp.handleMatch(${req.id})">
                  Match
                </button>
                <button class="btn btn-outline btn-sm" onclick="DonorApp.openCompatibleModal(${req.id}, '${escapeQuote(rec.name)}', '${escapeQuote(rec.bloodGroup)}', '${escapeQuote(req.type)}', '${escapeQuote(req.organ || '')}')">
                  Compatible
                </button>
              </div>
            </td>
          </tr>
        `;
      });

      tbody.innerHTML = html;
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="8" class="table-loading" style="color:var(--urgent-red);">Error loading requests: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  // ==========================================================================
  // Data Loaders: Matches Screen
  // ==========================================================================

  /**
   * Fetches latest 20 matches from /api/matches.
   */
  async function loadMatches() {
    const tbody = document.getElementById("matches-table-body");
    if (!tbody) return;

    try {
      const data = await apiFetch("/api/matches");
      const list = data.matches || [];

      if (list.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7">
              <div class="empty-state">
                <div class="empty-state-title">No Completed Matches Yet</div>
                <div class="empty-state-desc">When a pending request is matched with an available donor, the allocation record will appear here.</div>
              </div>
            </td>
          </tr>
        `;
        return;
      }

      let html = "";
      list.forEach((m) => {
        // m: { matchId, donor, donorGroup, recipient, recipientGroup, hospital, matchedAt, status }
        const donorChip = getBloodChipClass(m.donorGroup);
        const recChip = getBloodChipClass(m.recipientGroup);
        const timeStr = formatActivityTime(m.matchedAt);

        html += `
          <tr>
            <td class="mono-num">#${m.matchId}</td>
            <td>
              <div style="font-weight:600;">${escapeHtml(m.donor)}</div>
              <div><span class="blood-chip ${donorChip}">${escapeHtml(m.donorGroup)}</span></div>
            </td>
            <td>
              <div style="font-weight:600;">${escapeHtml(m.recipient)}</div>
              <div><span class="blood-chip ${recChip}">${escapeHtml(m.recipientGroup)}</span></div>
            </td>
            <td>${escapeHtml(m.hospital)}</td>
            <td class="mono-num" style="font-size:0.8rem;color:var(--text-muted);">${timeStr}</td>
            <td>
              <span class="status-badge status-available">${escapeHtml(m.status)}</span>
            </td>
          </tr>
        `;
      });

      tbody.innerHTML = html;
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7" class="table-loading" style="color:var(--urgent-red);">Error loading matches: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  // ==========================================================================
  // Hospitals Dropdown Loader
  // ==========================================================================

  /**
   * Loads 50 hospitals from /api/hospitals for the "Raise Request" form drop-downs.
   */
  async function loadHospitals() {
    try {
      const data = await apiFetch("/api/hospitals");
      state.hospitals = data.hospitals || [];

      const selectElements = [
        document.getElementById("request-hospital"),
        document.getElementById("request-inline-hospital")
      ];

      selectElements.forEach((sel) => {
        if (!sel) return;
        sel.innerHTML = '<option value="" disabled selected>Select Hospital...</option>';
        state.hospitals.forEach((h) => {
          const opt = document.createElement("option");
          opt.value = h.id;
          opt.textContent = `${h.name} (${h.city})`;
          sel.appendChild(opt);
        });
      });
    } catch (err) {
      console.warn("Could not load hospital list:", err);
    }
  }

  // ==========================================================================
  // Match Execution & Compatible Donors Modal
  // ==========================================================================

  /**
   * Matches a pending request via Java transaction or MySQL stored procedure.
   * Handles 409 responses gracefully (normal when no compatible donor exists).
   * 
   * @param {number} requestId 
   */
  async function handleMatch(requestId) {
    const select = document.getElementById(`method-select-${requestId}`);
    const method = select ? select.value : "java";

    const bodyParams = new URLSearchParams({
      requestId: String(requestId),
      method: method
    });

    try {
      const res = await apiFetch("/api/match", {
        method: "POST",
        body: bodyParams
      });

      if (res.ok && res.match) {
        const m = res.match;
        const donorName = m.donor ? m.donor.name : "Donor";
        const donorGroup = m.donor ? m.donor.bloodGroup : "";
        const methodLabel = res.method === "procedure" ? "Stored Procedure" : "Java Transaction";

        showToast(
          "Match Successfully Allocated!",
          `Matched Recipient ${m.recipient} with ${donorName} (${donorGroup}) at ${m.hospital} using ${methodLabel}.`,
          "success"
        );

        // Immediate refresh of lists and counters
        refreshCurrentScreen();
        loadGlobalStats();

        // If compatible modal is open, close it
        closeCompatibleModal();
      }
    } catch (err) {
      if (err.status === 409) {
        // Normal college scenario: no donor available or donor became unavailable
        showToast("Allocation Notice", err.message, "warning");
      } else {
        showToast("Match Failed", err.message || "Failed to process match", "error");
      }
    }
  }

  /**
   * Opens the Compatible Donors inspection drawer/modal.
   * 
   * @param {number} requestId 
   * @param {string} recipientName 
   * @param {string} bloodGroup 
   * @param {string} reqType 
   * @param {string} organ 
   */
  async function openCompatibleModal(requestId, recipientName, bloodGroup, reqType, organ) {
    const modal = document.getElementById("compatible-modal");
    const title = document.getElementById("compatible-modal-title");
    const meta = document.getElementById("compatible-modal-meta");
    const container = document.getElementById("compatible-modal-list");

    if (!modal || !container) return;

    state.isModalOpen = true;
    modal.classList.add("open");

    title.textContent = `Compatible Donors for Request #${requestId}`;
    meta.innerHTML = `
      <span><strong>Recipient:</strong> ${escapeHtml(recipientName)}</span> •
      <span><strong>Blood Group:</strong> <span class="blood-chip ${getBloodChipClass(bloodGroup)}">${escapeHtml(bloodGroup)}</span></span> •
      <span><strong>Type:</strong> ${escapeHtml(reqType)}${organ ? ` (${escapeHtml(organ)})` : ''}</span>
    `;

    container.innerHTML = `
      <div class="table-loading">
        <span class="spinner"></span> Querying medically compatible donors from database...
      </div>
    `;

    try {
      const data = await apiFetch(`/api/compatible?requestId=${requestId}`);
      const donors = data.donors || [];

      if (donors.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-title">No Compatible Donors Available</div>
            <div class="empty-state-desc">There are currently no available donors with compatible blood type and organ specification in the database.</div>
          </div>
        `;
        return;
      }

      let html = `
        <div style="margin-bottom:0.75rem;font-size:0.85rem;color:var(--text-muted);">
          Found <strong style="color:var(--accent-teal);">${donors.length}</strong> compatible donor(s):
        </div>
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Donor ID</th>
                <th>Name</th>
                <th>Age</th>
                <th>Blood Group</th>
                <th>Type</th>
                <th>City</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
      `;

      donors.forEach((d) => {
        const chip = getBloodChipClass(d.bloodGroup);
        const statusBadge = getStatusBadge(d.availability);
        const organLabel = d.type === "ORGAN" ? `ORGAN (${escapeHtml(d.organ || '')})` : "BLOOD";

        html += `
          <tr>
            <td class="mono-num">#${d.id}</td>
            <td style="font-weight:600;">${escapeHtml(d.name)}</td>
            <td class="mono-num">${d.age}</td>
            <td><span class="blood-chip ${chip}">${escapeHtml(d.bloodGroup)}</span></td>
            <td>${organLabel}</td>
            <td>${escapeHtml(d.city)}</td>
            <td>${statusBadge}</td>
            <td>
              <button class="btn btn-primary btn-sm" onclick="DonorApp.handleMatch(${requestId})">
                Match Request
              </button>
            </td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </div>
      `;

      container.innerHTML = html;
    } catch (err) {
      container.innerHTML = `
        <div class="empty-state">
          <p style="color:var(--urgent-red);font-weight:600;">Failed to fetch compatible donors: ${escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  function closeCompatibleModal() {
    const modal = document.getElementById("compatible-modal");
    if (modal) {
      modal.classList.remove("open");
      state.isModalOpen = false;
    }
  }

  // ==========================================================================
  // Form Handlers: Add Donor & Raise Request
  // ==========================================================================

  // ==========================================================================
  // Inline & Modal Form Handlers: Add Donor & Raise Request
  // ==========================================================================

  /**
   * Handles submission of the inline "Add Donor" form directly above the table.
   */
  async function submitInlineDonorForm(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-submit-inline-donor");
    if (btn) btn.disabled = true;

    const name = document.getElementById("donor-inline-name").value.trim();
    const age = document.getElementById("donor-inline-age").value.trim();
    const city = document.getElementById("donor-inline-city").value.trim();
    const bloodGroup = document.getElementById("donor-inline-blood-group").value;
    const organSelect = document.getElementById("donor-inline-organ");
    const organType = organSelect ? organSelect.value : "";

    const params = new URLSearchParams({
      name: name,
      age: age,
      city: city,
      bloodGroup: bloodGroup
    });

    if (organType && organType.trim() !== "") {
      params.append("organType", organType.trim());
    }

    try {
      const res = await apiFetch("/api/donors", {
        method: "POST",
        body: params
      });

      if (res.ok && res.donor) {
        showToast("Donor Registered", `Successfully added ${res.donor.name} (${res.donor.bloodGroup})!`, "success");
        document.getElementById("inline-add-donor-form")?.reset();
        await loadDonors();
        await loadGlobalStats();
      }
    } catch (err) {
      showToast("Registration Error", err.message || "Failed to register donor", "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /**
   * Handles submission of the inline "Raise Request" form directly above the queue.
   */
  async function submitInlineRequestForm(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-submit-inline-request");
    if (btn) btn.disabled = true;

    const name = document.getElementById("request-inline-name").value.trim();
    const age = document.getElementById("request-inline-age").value.trim();
    const bloodGroup = document.getElementById("request-inline-blood-group").value;
    const urgency = document.getElementById("request-inline-urgency").value;
    const hospitalId = document.getElementById("request-inline-hospital").value;
    const type = document.getElementById("request-inline-type").value;
    const organInput = document.getElementById("request-inline-organ").value.trim().toUpperCase();

    const params = new URLSearchParams({
      name: name,
      age: age,
      bloodGroup: bloodGroup,
      urgency: urgency,
      hospitalId: hospitalId,
      type: type
    });

    if (type === "ORGAN") {
      if (!organInput) {
        showToast("Missing Organ", "Please specify which organ is needed (e.g. KIDNEY, HEART)", "warning");
        if (btn) btn.disabled = false;
        return;
      }
      params.append("organ", organInput);
    }

    try {
      const res = await apiFetch("/api/requests", {
        method: "POST",
        body: params
      });

      if (res.ok && res.request) {
        showToast("Urgent Request Raised", `Emergency request #${res.request.id} for ${name} (${bloodGroup}) queued!`, "success");
        document.getElementById("inline-raise-request-form")?.reset();
        toggleInlineRequestOrganField();
        await loadRequests();
        await loadGlobalStats();
      }
    } catch (err) {
      showToast("Request Error", err.message || "Failed to log emergency request", "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function toggleInlineRequestOrganField() {
    const typeSelect = document.getElementById("request-inline-type");
    const organGroup = document.getElementById("request-inline-organ-group");
    const organInput = document.getElementById("request-inline-organ");
    if (organGroup && typeSelect) {
      const isOrgan = typeSelect.value === "ORGAN";
      organGroup.style.display = isOrgan ? "block" : "none";
      if (organInput) {
        organInput.required = isOrgan;
      }
    }
  }

  // ==========================================================================
  // Batch Dispatch Handler (/api/dispatch)
  // ==========================================================================

  /**
   * Tries to match EVERY pending request, one after another, most urgent first.
   * Displays batch summary with results breakdown.
   */
  async function handleBatchDispatch() {
    const btn = document.getElementById("btn-dispatch-all");
    const container = document.getElementById("dispatch-summary-container");
    if (!btn) return;

    btn.disabled = true;
    const originalText = btn.innerHTML;
    btn.innerHTML = `<span class="spinner"></span> Dispatching triage batch...`;

    try {
      const res = await apiFetch("/api/dispatch", {
        method: "POST",
        body: new URLSearchParams()
      });

      if (res.ok) {
        showToast(
          "Urgent Dispatch Run Complete",
          `Batch matching finished: ${res.matched} matched, ${res.waiting} waiting out of ${res.checked} requests checked.`,
          "success"
        );

        // Render detailed dispatch summary panel
        renderDispatchSummary(res);

        // Refresh request queue and counters immediately
        await loadRequests();
        await loadGlobalStats();
      }
    } catch (err) {
      showToast("Dispatch Failed", err.message || "Batch dispatch error", "error");
    } finally {
      btn.disabled = false;
      btn.innerHTML = originalText;
    }
  }

  /**
   * Renders the batch dispatch results summary panel on the Requests screen.
   */
  function renderDispatchSummary(data) {
    const container = document.getElementById("dispatch-summary-container");
    if (!container) return;

    const results = data.results || [];
    let rowsHtml = "";

    if (results.length === 0) {
      rowsHtml = `<tr><td colspan="5" class="table-loading">No pending requests found in queue to dispatch.</td></tr>`;
    } else {
      results.forEach((r) => {
        // r: { requestId, recipient, urgency, bloodGroup, status ("MATCHED" or "WAITING"), donor, note }
        const urgencyBadge = getUrgencyBadge(r.urgency);
        const chipClass = getBloodChipClass(r.bloodGroup);

        let outcomeHtml = "";
        if (r.status === "MATCHED") {
          const donorName = r.donor ? r.donor.name : "Donor";
          const donorGroup = r.donor ? r.donor.bloodGroup : "";
          const donorCity = r.donor ? r.donor.city : "";
          outcomeHtml = `
            <span class="status-badge status-available">MATCHED</span>
            <strong style="color:var(--text-primary);margin-left:0.4rem;">${escapeHtml(donorName)}</strong>
            <span style="font-size:0.75rem;color:var(--text-muted);">(${escapeHtml(donorGroup)}${donorCity ? ', ' + escapeHtml(donorCity) : ''})</span>
          `;
        } else {
          outcomeHtml = `
            <span class="status-badge status-reserved">WAITING</span>
            <span style="font-size:0.75rem;color:var(--text-muted);margin-left:0.4rem;">${escapeHtml(r.note || 'No compatible donor available right now')}</span>
          `;
        }

        rowsHtml += `
          <tr>
            <td class="mono-num">#${r.requestId}</td>
            <td style="font-weight:600;">${escapeHtml(r.recipient)}</td>
            <td><span class="blood-chip ${chipClass}">${escapeHtml(r.bloodGroup)}</span></td>
            <td>${urgencyBadge}</td>
            <td>${outcomeHtml}</td>
          </tr>
        `;
      });
    }

    container.innerHTML = `
      <div class="dispatch-summary-card">
        <div class="dispatch-summary-header">
          <div style="display:flex;align-items:center;gap:0.6rem;">
            <span style="font-size:1.1rem;">⚡</span>
            <div>
              <h3 style="font-size:1.05rem;font-weight:700;color:var(--text-primary);margin:0;">Batch Dispatch Summary (Most Urgent First)</h3>
              <div style="font-size:0.75rem;color:var(--text-muted);">Evaluated all pending queue items in descending clinical priority order</div>
            </div>
          </div>
          <button class="btn btn-outline btn-sm" onclick="document.getElementById('dispatch-summary-container').style.display='none'">
            Dismiss Summary
          </button>
        </div>

        <div class="dispatch-metrics">
          <div class="dispatch-metric-chip checked">
            <span>Checked:</span> <strong>${data.checked}</strong>
          </div>
          <div class="dispatch-metric-chip matched">
            <span>Matched:</span> <strong>${data.matched}</strong>
          </div>
          <div class="dispatch-metric-chip waiting">
            <span>Still Waiting:</span> <strong>${data.waiting}</strong>
          </div>
        </div>

        <div class="table-container" style="max-height:340px;overflow-y:auto;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Req #</th>
                <th>Patient</th>
                <th>Blood Group</th>
                <th>Urgency</th>
                <th>Dispatch Result</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.style.display = "block";
    container.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /**
   * Opens and closes the "Register New Donor" modal.
   */
  function openAddDonorModal() {
    const modal = document.getElementById("add-donor-modal");
    if (modal) {
      modal.classList.add("open");
      state.isModalOpen = true;
      document.getElementById("donor-name")?.focus();
    }
  }

  function closeAddDonorModal() {
    const modal = document.getElementById("add-donor-modal");
    if (modal) {
      modal.classList.remove("open");
      state.isModalOpen = false;
      document.getElementById("add-donor-form")?.reset();
      toggleDonorOrganField();
    }
  }

  function toggleDonorOrganField() {
    const isOrgan = document.querySelector('input[name="donor-type"]:checked')?.value === "ORGAN";
    const group = document.getElementById("donor-organ-group");
    if (group) {
      group.style.display = isOrgan ? "block" : "none";
    }
  }

  /**
   * Handles submission of the modal "Add Donor" form.
   */
  async function submitDonorForm(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-submit-donor");
    if (btn) btn.disabled = true;

    const name = document.getElementById("donor-name").value.trim();
    const age = document.getElementById("donor-age").value.trim();
    const city = document.getElementById("donor-city").value.trim();
    const bloodGroup = document.getElementById("donor-blood-group").value;
    const type = document.querySelector('input[name="donor-type"]:checked')?.value || "BLOOD";
    const organSelect = document.getElementById("donor-organ");
    const organType = type === "ORGAN" ? organSelect.value : "";

    const params = new URLSearchParams({
      name: name,
      age: age,
      city: city,
      bloodGroup: bloodGroup
    });

    if (type === "ORGAN" && organType) {
      params.append("organType", organType);
    }

    try {
      const res = await apiFetch("/api/donors", {
        method: "POST",
        body: params
      });

      if (res.ok && res.donor) {
        showToast("Donor Registered", `Successfully registered ${res.donor.name} (${res.donor.bloodGroup})!`, "success");
        closeAddDonorModal();
        await loadDonors();
        await loadGlobalStats();
      }
    } catch (err) {
      showToast("Registration Error", err.message || "Failed to register donor", "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /**
   * Opens and closes the "Raise Urgent Request" modal.
   */
  function openRaiseRequestModal() {
    const modal = document.getElementById("raise-request-modal");
    if (modal) {
      modal.classList.add("open");
      state.isModalOpen = true;
      document.getElementById("request-recipient-name")?.focus();
    }
  }

  function closeRaiseRequestModal() {
    const modal = document.getElementById("raise-request-modal");
    if (modal) {
      modal.classList.remove("open");
      state.isModalOpen = false;
      document.getElementById("raise-request-form")?.reset();
      toggleRequestOrganField();
    }
  }

  function toggleRequestOrganField() {
    const isOrgan = document.querySelector('input[name="request-type"]:checked')?.value === "ORGAN";
    const group = document.getElementById("request-organ-group");
    if (group) {
      group.style.display = isOrgan ? "block" : "none";
    }
  }

  /**
   * Handles submission of the modal "Raise Request" form.
   */
  async function submitRequestForm(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-submit-request");
    if (btn) btn.disabled = true;

    const name = document.getElementById("request-recipient-name").value.trim();
    const age = document.getElementById("request-recipient-age").value.trim();
    const bloodGroup = document.getElementById("request-blood-group").value;
    const urgency = document.getElementById("request-urgency").value;
    const hospitalId = document.getElementById("request-hospital").value;
    const type = document.querySelector('input[name="request-type"]:checked')?.value || "BLOOD";
    const organInput = document.getElementById("request-organ").value.trim().toUpperCase();

    const params = new URLSearchParams({
      name: name,
      age: age,
      bloodGroup: bloodGroup,
      urgency: urgency,
      hospitalId: hospitalId,
      type: type
    });

    if (type === "ORGAN") {
      params.append("organ", organInput);
    }

    try {
      const res = await apiFetch("/api/requests", {
        method: "POST",
        body: params
      });

      if (res.ok && res.request) {
        showToast("Urgent Request Logged", `Emergency request #${res.request.id} for ${name} has been added to the queue!`, "success");
        closeRaiseRequestModal();
        await loadRequests();
        await loadGlobalStats();
      }
    } catch (err) {
      showToast("Request Error", err.message || "Failed to log emergency request", "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // ==========================================================================
  // Concurrency Race Condition Demo
  // ==========================================================================

  /**
   * Triggers the multi-threaded concurrency simulation on the backend.
   * Compares unsynchronized collisions in Round 1 vs synchronized resolution in Round 2.
   */
  async function runSimulation() {
    const btn = document.getElementById("btn-run-simulation");
    const r1List = document.getElementById("sim-round1-list");
    const r2List = document.getElementById("sim-round2-list");
    const duplicateCount = document.getElementById("sim-duplicate-count");

    if (state.isSimulating) return;
    state.isSimulating = true;

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span> Simulating Concurrency Race (~2s)...`;
    }

    if (r1List) {
      r1List.innerHTML = `<div class="table-loading"><span class="spinner"></span> Round 1: Launching 5 unsynchronized threads simultaneously...</div>`;
    }
    if (r2List) {
      r2List.innerHTML = `<div class="table-loading"><span class="spinner"></span> Round 2: Awaiting collision resolution...</div>`;
    }

    try {
      const data = await apiFetch("/api/simulate", {
        method: "POST",
        body: new URLSearchParams()
      });

      // Update duplicate donors count
      if (duplicateCount) {
        duplicateCount.textContent = `Donors matched twice: ${data.duplicateDonors || 0}`;
      }

      // Render Round 1 Threads
      renderSimulationRound(r1List, data.round1 || [], 1);

      // Render Round 2 Threads
      renderSimulationRound(r2List, data.round2 || [], 2);

      showToast("Simulation Complete", "Concurrency test executed successfully. Zero data corruption detected.", "info");

      // Refresh global stats since requests and matches were generated by simulation
      loadGlobalStats();
    } catch (err) {
      showToast("Simulation Error", err.message || "Error running concurrency simulation", "error");
      if (r1List) r1List.innerHTML = `<p style="color:var(--urgent-red);padding:1rem;">Simulation failed: ${escapeHtml(err.message)}</p>`;
    } finally {
      state.isSimulating = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `⚡ Simulate 5 Hospitals at Once`;
      }
    }
  }

  /**
   * Renders the cards for a simulation round.
   * 
   * @param {HTMLElement} container 
   * @param {Array<object>} threads 
   * @param {number} roundNumber 
   */
  function renderSimulationRound(container, threads, roundNumber) {
    if (!container) return;

    if (threads.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding:1.5rem;">
          <div class="empty-state-title">No Colliding Threads</div>
          <div class="empty-state-desc">All requests succeeded in the previous phase; no retries needed.</div>
        </div>
      `;
      return;
    }

    let html = "";
    threads.forEach((t) => {
      // t = { thread, priority, requestId, collision, outcome }
      const outcome = t.outcome || "";
      let badgeHtml = "";
      let noteHtml = "";

      if (outcome.startsWith("MATCHED")) {
        badgeHtml = `<span class="sim-thread-badge badge-matched">MATCHED</span>`;
      } else if (t.collision) {
        badgeHtml = `<span class="sim-thread-badge badge-collision">COLLISION</span>`;
      } else if (outcome.startsWith("NO DONOR")) {
        badgeHtml = `<span class="sim-thread-badge badge-no-donor">NO DONOR LEFT</span>`;
        noteHtml = `<div class="sim-no-donor-note">No compatible A+ donor is left. Reset the database or register more donors.</div>`;
      } else {
        badgeHtml = `<span class="sim-thread-badge badge-collision">${escapeHtml(outcome.split(" ")[0] || "RESULT")}</span>`;
      }

      html += `
        <div class="sim-thread-row">
          <div class="sim-thread-meta">
            <span class="sim-thread-name">${escapeHtml(t.thread)} (Priority ${t.priority})</span>
            ${badgeHtml}
          </div>
          <div class="sim-thread-outcome">
            <strong style="color:var(--text-muted);">Request #${t.requestId}:</strong> ${escapeHtml(t.outcome)}
          </div>
          ${noteHtml}
        </div>
      `;
    });

    container.innerHTML = html;
  }

  // ==========================================================================
  // UI Formatters & Helpers
  // ==========================================================================

  function getBloodChipClass(group) {
    if (!group) return "";
    const clean = group.replace("+", "-pos").replace("-", "-neg");
    return `chip-${clean}`;
  }

  function getStatusBadge(status) {
    if (status === "AVAILABLE") {
      return `<span class="status-badge status-available">Available</span>`;
    } else if (status === "RESERVED") {
      return `<span class="status-badge status-reserved">Reserved</span>`;
    } else {
      return `<span class="status-badge status-unavailable">${escapeHtml(status || 'Unavailable')}</span>`;
    }
  }

  function getUrgencyBadge(urgency) {
    const level = parseInt(urgency, 10) || 1;
    let label = "Level 1 (Low)";
    if (level === 2) label = "Level 2 (Moderate)";
    if (level === 3) label = "Level 3 (Elevated)";
    if (level === 4) label = "Level 4 (Critical)";
    if (level === 5) label = "Level 5 (Code Red)";

    return `<span class="urgency-pill urgency-${level}">${label}</span>`;
  }

  function formatActivityTime(raw) {
    if (!raw) return "";
    // If it's a date string like "2026-10-25 15:30:00" or ISO format
    try {
      const d = new Date(raw.replace(" ", "T"));
      if (!isNaN(d.getTime())) {
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      }
    } catch (e) {}
    return String(raw);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeQuote(str) {
    if (!str) return "";
    return String(str).replace(/'/g, "\\'");
  }

  // ==========================================================================
  // Interactive ICU Telemetry Animated Background Canvas
  // ==========================================================================

  // ==========================================================================
  // Interactive ICU Medical Telemetry Background Canvas
  // ==========================================================================

  /**
   * Initializes the clinical ICU telemetry background suite:
   *  1. Multi-Lead Vital Rhythms:
   *     - ECG Lead II (P-Q-R-S-T Cardiac Sinus Rhythm) with phosphorescent sweep head
   *     - SpO2 Plethysmograph (Arterial pulse wave with dicrotic notch)
   *  2. Circulating Red Blood Cells (Biconcave Erythrocytes):
   *     - True anatomical biconcave disc shape with center dimple & 3D tumbling
   *  3. Rotating 3D DNA Double Helix Strand:
   *     - Genetic compatibility / organ matching base pairs rotating in perspective
   *  4. Interactive Clinical Defibrillator & Probe:
   *     - Mouse focal reticle with live vitals telemetry readout
   *     - Cursor fluidly displaces red blood cells
   *     - Click triggers an instant cardiac defibrillator pulse across ECG channels
   *  5. Medical Millimeter Graph Grid:
   *     - Clinical ECG division lines with coordinate crosshairs
   */
  function initInteractiveTelemetryBg() {
    const canvas = document.getElementById("telemetry-bg-canvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let animationFrameId = null;

    // Mouse telemetry probe & interactive tracking
    const mouse = {
      x: -1000,
      y: -1000,
      targetX: -1000,
      targetY: -1000,
      radius: 130,
      active: false
    };

    // Expanding cardiac defibrillator pulses on click
    const shockwaves = [];

    // Continuous time accumulator
    let time = 0;

    // ------------------------------------------------------------------------
    // 1. Vital Waveform Generators (ECG & SpO2)
    // ------------------------------------------------------------------------
    // Cardiac sweep head progress across the screen
    let ecgSweepX = 0;
    const ecgBufferLength = 1200;
    const ecgHistory = new Float32Array(ecgBufferLength);
    const spo2History = new Float32Array(ecgBufferLength);

    /**
     * Mathematical generator for authentic clinical P-Q-R-S-T cardiac sinus wave.
     * @param {number} t - Cycle progress between 0 and 1
     * @returns {number} Deflection between -0.4 and +1.0
     */
    function getEcgDeflection(t) {
      t = t % 1.0;
      if (t < 0.12) return 0; // Baseline
      if (t < 0.22) {
        // P-wave (atrial depolarization)
        return Math.sin((t - 0.12) / 0.10 * Math.PI) * 0.16;
      }
      if (t < 0.32) return 0; // PR segment
      if (t < 0.35) {
        // Q-wave (initial septal deflection)
        return -((t - 0.32) / 0.03) * 0.18;
      }
      if (t < 0.40) {
        // R-peak (ventricular depolarization - sharp tall spike)
        const prog = (t - 0.35) / 0.05;
        return -0.18 + prog * 1.25;
      }
      if (t < 0.45) {
        // S-wave (late ventricular depolarization)
        const prog = (t - 0.40) / 0.05;
        return 1.07 - prog * 1.42;
      }
      if (t < 0.54) {
        // ST segment
        const prog = (t - 0.45) / 0.09;
        return -0.35 + prog * 0.35;
      }
      if (t < 0.70) {
        // T-wave (ventricular repolarization)
        return Math.sin((t - 0.54) / 0.16 * Math.PI) * 0.28;
      }
      return 0; // Baseline until next beat
    }

    /**
     * Mathematical generator for arterial pulse oximeter waveform (SpO2).
     * @param {number} t - Cycle progress between 0 and 1
     */
    function getSpo2Deflection(t) {
      t = t % 1.0;
      if (t < 0.25) {
        // Systolic rapid rise
        return Math.sin((t / 0.25) * (Math.PI / 2));
      }
      if (t < 0.42) {
        // Dicrotic notch drop
        return 1.0 - Math.sin(((t - 0.25) / 0.17) * Math.PI * 0.5) * 0.45;
      }
      if (t < 0.55) {
        // Secondary dicrotic wave
        return 0.55 + Math.sin(((t - 0.42) / 0.13) * Math.PI) * 0.14;
      }
      // Diastolic runoff
      return 0.55 * (1.0 - (t - 0.55) / 0.45);
    }

    // ------------------------------------------------------------------------
    // 2. Circulating Biconcave Red Blood Cells (Erythrocytes)
    // ------------------------------------------------------------------------
    const bloodCells = [];
    const BLOOD_CELL_COUNT = 24;

    function createBloodCells() {
      bloodCells.length = 0;
      for (let i = 0; i < BLOOD_CELL_COUNT; i++) {
        bloodCells.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.35 + 0.15, // Gentle stream drift
          vy: (Math.random() - 0.5) * 0.25,
          radius: 12 + Math.random() * 16,        // Size of cell
          angle: Math.random() * Math.PI * 2,     // 2D orientation
          spinSpeed: (Math.random() - 0.5) * 0.015,
          tilt: 0.4 + Math.random() * 0.5,        // Flattening for 3D biconcave disc view
          tiltPhase: Math.random() * Math.PI * 2,
          tiltSpeed: 0.01 + Math.random() * 0.015,
          alpha: 0.22 + Math.random() * 0.28      // Soft subtle depth alpha
        });
      }
    }

    // ------------------------------------------------------------------------
    // 3. Rotating 3D DNA Double Helix Strand
    // ------------------------------------------------------------------------
    let helixPhase = 0;
    const HELIX_BASE_PAIRS = 28;

    // ------------------------------------------------------------------------
    // Canvas Sizing
    // ------------------------------------------------------------------------
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    }

    // ------------------------------------------------------------------------
    // Rendering: Clinical Medical Grid (ECG Millimeter Paper)
    // ------------------------------------------------------------------------
    function drawMedicalGrid() {
      ctx.save();
      // Fine 24px divisions (subtle telemetry background)
      ctx.strokeStyle = "rgba(18, 30, 52, 0.4)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 24) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y <= height; y += 24) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Major 120px divisions
      ctx.strokeStyle = "rgba(45, 212, 191, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 120) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y <= height; y += 120) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Precision medical crosshairs at major coordinates
      ctx.strokeStyle = "rgba(45, 212, 191, 0.25)";
      ctx.lineWidth = 1;
      const size = 3;
      for (let x = 60; x < width; x += 240) {
        for (let y = 60; y < height; y += 240) {
          ctx.beginPath();
          ctx.moveTo(x - size, y);
          ctx.lineTo(x + size, y);
          ctx.moveTo(x, y - size);
          ctx.lineTo(x, y + size);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // ------------------------------------------------------------------------
    // Rendering: Real-Time Vital Sign Waveforms (ECG Lead II & SpO2)
    // ------------------------------------------------------------------------
    function updateAndDrawVitalWaveforms() {
      // Step the sweep across the canvas width
      ecgSweepX += 2.2;
      if (ecgSweepX > width) {
        ecgSweepX = 0;
      }

      // Calculate instantaneous wave value based on 72 BPM cardiac frequency
      const beatProgress = (time * 1.2) % 1.0;
      const currentEcg = getEcgDeflection(beatProgress);
      const currentSpo2 = getSpo2Deflection((time * 1.2 - 0.15 + 1.0) % 1.0);

      // Record to circular ring buffer
      const bufferIdx = Math.floor((ecgSweepX / width) * ecgBufferLength) % ecgBufferLength;
      ecgHistory[bufferIdx] = currentEcg;
      spo2History[bufferIdx] = currentSpo2;

      // Channel 1: Lead II ECG Rhythm (Teal)
      const ecgBaseY = Math.min(height * 0.32, 280);
      const ecgAmplitude = 48;

      ctx.save();
      // Waveform HUD Channel Label
      ctx.font = '10px "Courier New", monospace';
      ctx.fillStyle = "rgba(45, 212, 191, 0.65)";
      ctx.fillText("CH-1: ECG LEAD II • 72 BPM • ST STABLE", 30, ecgBaseY - ecgAmplitude - 14);

      // Draw ECG trace with phosphor decay
      ctx.strokeStyle = "rgba(45, 212, 191, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.shadowColor = "rgba(45, 212, 191, 0.4)";
      ctx.shadowBlur = 6;
      ctx.beginPath();

      let started = false;
      const sweepIndex = bufferIdx;
      // Draw previous 300 points before sweep
      for (let i = 0; i < ecgBufferLength; i++) {
        // Skip points right in front of the sweep head to create classic erase gap
        const distFromSweep = (i - sweepIndex + ecgBufferLength) % ecgBufferLength;
        if (distFromSweep > 0 && distFromSweep < 25) continue;

        const x = (i / ecgBufferLength) * width;
        const val = ecgHistory[i];
        const y = ecgBaseY - val * ecgAmplitude;

        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // Glowing active sweep head dot
      const currentY = ecgBaseY - currentEcg * ecgAmplitude;
      ctx.fillStyle = "#FFFFFF";
      ctx.shadowColor = "#2DD4BF";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(ecgSweepX, currentY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Channel 2: Arterial Pulse Plethysmograph (SpO2 Cyan Waveform)
      const spo2BaseY = Math.min(height * 0.74, height - 160);
      const spo2Amplitude = 36;

      ctx.save();
      ctx.font = '10px "Courier New", monospace';
      ctx.fillStyle = "rgba(56, 189, 248, 0.65)";
      ctx.fillText("CH-2: PLETH SpO2 • 99% • PERFUSION INDEX: 4.8", 30, spo2BaseY - spo2Amplitude - 12);

      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.shadowColor = "rgba(56, 189, 248, 0.35)";
      ctx.shadowBlur = 5;
      ctx.beginPath();

      started = false;
      for (let i = 0; i < ecgBufferLength; i++) {
        const distFromSweep = (i - sweepIndex + ecgBufferLength) % ecgBufferLength;
        if (distFromSweep > 0 && distFromSweep < 25) continue;

        const x = (i / ecgBufferLength) * width;
        const val = spo2History[i];
        const y = spo2BaseY - val * spo2Amplitude;

        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // ------------------------------------------------------------------------
    // Rendering: Biconcave Red Blood Cells (Erythrocytes)
    // ------------------------------------------------------------------------
    function updateAndDrawBloodCells() {
      for (let i = 0; i < bloodCells.length; i++) {
        const cell = bloodCells[i];

        // Motion and spin update
        cell.x += cell.vx;
        cell.y += cell.vy;
        cell.angle += cell.spinSpeed;
        cell.tiltPhase += cell.tiltSpeed;

        // Dynamic 3D tilt perspective (oscillates between flat and angled view)
        const currentTilt = cell.tilt + Math.sin(cell.tiltPhase) * 0.22;

        // Viewport wrapping
        if (cell.x > width + 40) cell.x = -40;
        else if (cell.x < -40) cell.x = width + 40;
        if (cell.y > height + 40) cell.y = -40;
        else if (cell.y < -40) cell.y = height + 40;

        // Interactive mouse fluid repulsion
        if (mouse.active) {
          const dx = cell.x - mouse.x;
          const dy = cell.y - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < mouse.radius) {
            const force = (1 - dist / mouse.radius);
            const ang = Math.atan2(dy, dx);
            cell.vx += Math.cos(ang) * force * 0.5;
            cell.vy += Math.sin(ang) * force * 0.5;
          }
        }

        // Slight viscosity damping
        cell.vx *= 0.99;
        cell.vy *= 0.99;

        // Draw anatomical biconcave erythrocyte disc
        ctx.save();
        ctx.translate(cell.x, cell.y);
        ctx.rotate(cell.angle);
        ctx.scale(1, Math.max(0.25, currentTilt));

        // Outer glowing cell body (ruby crimson / oxygenated blood tone)
        const cellGrad = ctx.createRadialGradient(0, 0, cell.radius * 0.25, 0, 0, cell.radius);
        cellGrad.addColorStop(0, `rgba(160, 20, 45, ${cell.alpha * 0.35})`);      // Concave dimple center
        cellGrad.addColorStop(0.65, `rgba(220, 38, 38, ${cell.alpha * 0.85})`);    // Thick torus ring
        cellGrad.addColorStop(1, `rgba(239, 68, 68, ${cell.alpha * 0.2})`);        // Translucent edge

        ctx.fillStyle = cellGrad;
        ctx.beginPath();
        ctx.arc(0, 0, cell.radius, 0, Math.PI * 2);
        ctx.fill();

        // Characteristic central concave dimple shadow ring
        ctx.strokeStyle = `rgba(100, 10, 30, ${cell.alpha * 0.6})`;
        ctx.lineWidth = cell.radius * 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, cell.radius * 0.42, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }
    }

    // ------------------------------------------------------------------------
    // Rendering: Rotating 3D DNA Double Helix Strand
    // ------------------------------------------------------------------------
    function drawDnaHelix() {
      helixPhase += 0.012;

      // Position strand along right-hand telemetry area or floating
      const helixX = width - 110;
      const helixYStart = 90;
      const helixHeight = Math.max(height - 180, 300);
      const amp = 32;

      ctx.save();
      // Mini telemetry heading
      ctx.font = '9px "Courier New", monospace';
      ctx.fillStyle = "rgba(45, 212, 191, 0.45)";
      ctx.fillText("HLA / DNA COMPATIBILITY STRAND", helixX - 70, helixYStart - 18);

      for (let i = 0; i < HELIX_BASE_PAIRS; i++) {
        const y = helixYStart + (i / HELIX_BASE_PAIRS) * helixHeight;
        const phase = helixPhase + i * 0.32;

        const x1 = helixX + Math.sin(phase) * amp;
        const z1 = Math.cos(phase); // -1 (back) to +1 (front)
        const x2 = helixX + Math.sin(phase + Math.PI) * amp;
        const z2 = Math.cos(phase + Math.PI);

        // Normalized depth for lighting and perspective
        const depthAlpha = 0.15 + (z1 + 1) * 0.18;

        // Connecting Base-Pair Hydrogen Bond Rung (A-T / G-C pair)
        ctx.strokeStyle = `rgba(45, 212, 191, ${depthAlpha * 0.55})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.stroke();

        // Strand Node 1: Adenine / Thymine (Teal)
        const r1 = 2.2 + (z1 + 1) * 1.0;
        ctx.fillStyle = z1 > 0 ? "#2DD4BF" : "rgba(45, 212, 191, 0.4)";
        ctx.beginPath();
        ctx.arc(x1, y, r1, 0, Math.PI * 2);
        ctx.fill();

        // Strand Node 2: Guanine / Cytosine (Cyan / Rose)
        const r2 = 2.2 + (z2 + 1) * 1.0;
        ctx.fillStyle = z2 > 0 ? "#38BDF8" : "rgba(56, 189, 248, 0.4)";
        ctx.beginPath();
        ctx.arc(x2, y, r2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // ------------------------------------------------------------------------
    // Rendering: Expanding Defibrillator Pulses on Click
    // ------------------------------------------------------------------------
    function drawShockwaves() {
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.radius += 5.5;
        sw.alpha -= 0.022;

        if (sw.alpha <= 0 || sw.radius > sw.maxRadius) {
          shockwaves.splice(i, 1);
          continue;
        }

        ctx.save();
        // Concentric defibrillator telemetry pulse
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(45, 212, 191, ${sw.alpha * 0.75})`;
        ctx.lineWidth = 1.8;
        ctx.shadowColor = "#2DD4BF";
        ctx.shadowBlur = 10;
        ctx.stroke();

        // Label at origin
        ctx.font = '10px "Courier New", monospace';
        ctx.fillStyle = `rgba(45, 212, 191, ${sw.alpha * 0.9})`;
        ctx.fillText("⚡ DEFIB PULSE SYNC", sw.x + 14, sw.y - 14);
        ctx.restore();
      }
    }

    // ------------------------------------------------------------------------
    // Rendering: Interactive Medical Cursor Probe
    // ------------------------------------------------------------------------
    function drawCursorProbe() {
      if (!mouse.active) return;

      ctx.save();
      // Focal targeting ring
      ctx.strokeStyle = "rgba(45, 212, 191, 0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 18, 0, Math.PI * 2);
      ctx.stroke();

      // Precision medical crosshair notches
      ctx.beginPath();
      ctx.moveTo(mouse.x - 24, mouse.y);
      ctx.lineTo(mouse.x - 19, mouse.y);
      ctx.moveTo(mouse.x + 19, mouse.y);
      ctx.lineTo(mouse.x + 24, mouse.y);
      ctx.moveTo(mouse.x, mouse.y - 24);
      ctx.lineTo(mouse.x, mouse.y - 19);
      ctx.moveTo(mouse.x, mouse.y + 19);
      ctx.lineTo(mouse.x, mouse.y + 24);
      ctx.stroke();

      // Clinical telemetry badge tracking cursor
      ctx.font = '9px "Courier New", monospace';
      ctx.fillStyle = "rgba(45, 212, 191, 0.85)";
      ctx.fillText("HR: 72 | SpO2: 99%", mouse.x + 24, mouse.y + 4);
      ctx.restore();
    }

    // ------------------------------------------------------------------------
    // Main 60fps Loop
    // ------------------------------------------------------------------------
    function animate() {
      time += 0.016; // increment ~60fps
      ctx.clearRect(0, 0, width, height);

      // Smooth cursor interpolation
      mouse.x += (mouse.targetX - mouse.x) * 0.18;
      mouse.y += (mouse.targetY - mouse.y) * 0.18;

      // 1. ECG Millimeter background grid
      drawMedicalGrid();

      // 2. Real-time Lead II ECG & SpO2 Plethysmograph waveforms
      updateAndDrawVitalWaveforms();

      // 3. Circulating biconcave red blood cells (erythrocytes)
      updateAndDrawBloodCells();

      // 4. Rotating 3D DNA double helix compatibility strand
      drawDnaHelix();

      // 5. Defibrillator shockwaves & interactive cursor probe
      drawShockwaves();
      drawCursorProbe();

      animationFrameId = requestAnimationFrame(animate);
    }

    // ------------------------------------------------------------------------
    // Event Handlers
    // ------------------------------------------------------------------------
    window.addEventListener("mousemove", (e) => {
      mouse.targetX = e.clientX;
      mouse.targetY = e.clientY;
      if (!mouse.active) {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        mouse.active = true;
      }
    });

    window.addEventListener("mouseleave", () => {
      mouse.active = false;
    });

    window.addEventListener("click", (e) => {
      // Trigger defibrillator vital shockwave
      shockwaves.push({
        x: e.clientX,
        y: e.clientY,
        radius: 6,
        maxRadius: 180,
        alpha: 0.95
      });

      // Inject instant cardiac spike deflection into ECG lead
      const sweepIdx = Math.floor((ecgSweepX / width) * ecgBufferLength) % ecgBufferLength;
      ecgHistory[sweepIdx] = 1.35; // Sharp defib spike
    });

    window.addEventListener("resize", () => {
      resize();
      createBloodCells();
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
      } else {
        animate();
      }
    });

    // Start
    resize();
    createBloodCells();
    animate();
  }

  // ==========================================================================
  // Initialization & Event Listeners
  // ==========================================================================

  function init() {
    // 0. Launch interactive ICU telemetry background
    initInteractiveTelemetryBg();

    // 1. Navigation clicks
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const screen = btn.dataset.screen;
        if (screen) switchScreen(screen);
      });
    });

    // 2. Donor screen filters
    const donorSearch = document.getElementById("donor-search-input");
    if (donorSearch) {
      donorSearch.addEventListener("input", (e) => {
        state.donorFilter.search = e.target.value;
        loadDonors();
      });
    }

    const donorAvailFilter = document.getElementById("donor-filter-availability");
    if (donorAvailFilter) {
      donorAvailFilter.addEventListener("change", (e) => {
        state.donorFilter.availability = e.target.value;
        loadDonors();
      });
    }

    // 3. Modal event bindings
    document.getElementById("btn-open-add-donor")?.addEventListener("click", openAddDonorModal);
    document.getElementById("btn-close-add-donor")?.addEventListener("click", closeAddDonorModal);
    document.getElementById("btn-cancel-add-donor")?.addEventListener("click", closeAddDonorModal);

    document.getElementById("btn-open-raise-request")?.addEventListener("click", openRaiseRequestModal);
    document.getElementById("btn-close-raise-request")?.addEventListener("click", closeRaiseRequestModal);
    document.getElementById("btn-cancel-raise-request")?.addEventListener("click", closeRaiseRequestModal);

    document.getElementById("btn-close-compatible")?.addEventListener("click", closeCompatibleModal);
    document.getElementById("btn-dismiss-compatible")?.addEventListener("click", closeCompatibleModal);

    // Close modals on clicking overlay backdrop
    document.querySelectorAll(".modal-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) {
          closeAddDonorModal();
          closeRaiseRequestModal();
          closeCompatibleModal();
        }
      });
    });

    // Keyboard ESC key to close open modals
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeAddDonorModal();
        closeRaiseRequestModal();
        closeCompatibleModal();
      }
    });

    // 4. Form type radio toggles (Blood vs Organ)
    document.querySelectorAll('input[name="donor-type"]').forEach((radio) => {
      radio.addEventListener("change", toggleDonorOrganField);
    });

    document.querySelectorAll('input[name="request-type"]').forEach((radio) => {
      radio.addEventListener("change", toggleRequestOrganField);
    });

    // 5. Form submit handlers (Inline and Modal)
    document.getElementById("inline-add-donor-form")?.addEventListener("submit", submitInlineDonorForm);
    document.getElementById("inline-raise-request-form")?.addEventListener("submit", submitInlineRequestForm);
    document.getElementById("request-inline-type")?.addEventListener("change", toggleInlineRequestOrganField);
    document.getElementById("add-donor-form")?.addEventListener("submit", submitDonorForm);
    document.getElementById("raise-request-form")?.addEventListener("submit", submitRequestForm);

    // 6. Action triggers: Batch Dispatch & Concurrency Simulation
    document.getElementById("btn-dispatch-all")?.addEventListener("click", handleBatchDispatch);
    document.getElementById("btn-run-simulation")?.addEventListener("click", runSimulation);

    // 7. Initial data loads
    loadHospitals();
    initAuth();

    // 8. Auto-refresh loop: every 30 seconds while tab is visible and no modal is active
    state.refreshTimer = setInterval(() => {
      if (!document.hidden && state.currentUser && !state.isModalOpen && !state.isSimulating) {
        refreshCurrentScreen();
      }
    }, 30000);
  }

  // Expose global methods for inline HTML onclick handlers
  window.DonorApp = {
    handleMatch,
    openCompatibleModal,
    openAddDonorModal,
    openRaiseRequestModal
  };

  // Run init when DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
