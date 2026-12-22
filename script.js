/**
 * ============================================================
 * 1. HASHED OWNER GATE & CLOUD ENDPOINTS (JSONBIN + CF WORKER)
 * ============================================================
 */
// SHA-256 hash of your admin password (default below = "admin123")
const ADMIN_PASSWORD_HASH = "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9";
const JSONBIN_BIN_ID = "6b28591d26847e55ce6722a5";
const JSONBIN_URL = `https://api.jsonbin.io/v3/b/${JSONBIN_BIN_ID}`;
const WALL_PROXY_URL = "https://portfolio-wall-proxy.zack-c1.workers.dev";

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

/**
 * ============================================================
 * 2. DEFAULT PORTFOLIO DATA (PRE-CONNECTED TO ZACHC-1)
 * ============================================================
 */
function generateSeedContributions() {
  const arr = [];
  for (let i = 0; i < 196; i++) {
    const seed = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    const rand = seed - Math.floor(seed);
    if (rand > 0.78) arr.push(4);
    else if (rand > 0.58) arr.push(3);
    else if (rand > 0.38) arr.push(2);
    else if (rand > 0.22) arr.push(1);
    else arr.push(0);
  }
  return arr;
}

const DEFAULT_CONFIG = {
  name: "Zach Chapman",
  role: "Student at Suffolk New College",
  city: "Ipswich, UK",
  timezone: "Europe/London",
  currentlyStatus: "coding & studying",
  discordUserId: "",
  lastUpdated: "2026-09-27",
  accentColor: "#16A34A",
  githubUsername: "ZachC-1",
  autoSyncGithub: true,
  contributions: generateSeedContributions(),
  contributionDetails: [],
  contribSummaryText: "",
  bioHTML: `I'm just a 17 year old trying to eventually make it to being a paramedic <span class="aura-badge">+1000 aura</span> I've been coding since I was 6, since I was 12 I've been learning to go into healthcare. <span class="aura-badge">Peak.</span>`,
  ctaHeadline: "Building something? Let's talk.",
  calLink: "https://cal.com",
  email: "zack_c1@icloud.com",
  socials: [
    { label: "Instagram", url: "https://instagram.com/zackc1_" },
    { label: "GitHub", url: "https://github.com/ZachC-1" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/zach-chapman-5300a4381/" }
  ],
  archiveTotalCount: 0,
  featuredProjects: [
    {
      title: "Btech Health and Social Care Level 2",
      desc: "Health and Social Care Level college course, starter course leading into doing the T Level in Health and Medicine",
      metric: "Placement completed in a Dementia Care Home, allowing me to better understand the needs for those living with dementia to partake in events.",
      year: "2026",
      url: "https://www.suffolk.ac.uk/"
    },
    {
      title: "Government Tarrif Tracker Web App",
      desc: "Web app built for tracking the quota usage on the UK Government Tarrif Tracker API, allowing users to see how much quota is left.",
      metric: "Built using html, css and javascript, using the api to fetch the data and display it in a user friendly way, this was built as a demo for a family member to present for their company.",
      year: "2026",
      url: "https://github.com/ZachC-1/government-tariff-tracker"
    }
  ],
  archivedProjects: [],
  qualArchiveTotalCount: 0,
  featuredQualifications: [
    {
      title: "BTEC Level 2 in Health and Social Care",
      desc: "Suffolk New College — foundation qualification leading into the T Level in Health and Medicine.",
      metric: "Dementia Care Home placement completed",
      year: "2026",
      url: "https://www.suffolk.ac.uk/"
    },
    {
      title: "Safeguarding Qualified",
      desc: "Certified in safeguarding children and vulnerable adults across care and educational environments.",
      metric: "Qualified at age 17",
      year: "2026",
      url: ""
    }
  ],
  archivedQualifications: [],
  experience: [
    {
      period: "2024 - 2026",
      company: "Creative Computing Club CIC",
      url: "https://www.creativecomputingclub.com/",
      current: false,
      role: "Learning Support Assistant",
      desc: "I helped Special Educational Needs students with their coding projects, providing guidance and support to enhance their learning experience.",
      stack: "",
      callout: ""
    }
  ],
  funFact: "I'm completely safeguarding qualified at just 17",
  testimonials: [],
  scrapbook: [],
  wallDrawings: []
};

// State
let config = JSON.parse(localStorage.getItem("custom_portfolio_cfg")) || structuredClone(DEFAULT_CONFIG);
if (!Array.isArray(config.contributions) || config.contributions.length !== 196) {
  config.contributions = generateSeedContributions();
}
if (!Array.isArray(config.contributionDetails)) config.contributionDetails = [];
if (!Array.isArray(config.wallDrawings)) config.wallDrawings = [];
if (!Array.isArray(config.featuredQualifications)) {
  config.featuredQualifications = structuredClone(DEFAULT_CONFIG.featuredQualifications);
}
if (!Array.isArray(config.archivedQualifications)) config.archivedQualifications = [];
if (config.qualArchiveTotalCount === undefined) config.qualArchiveTotalCount = 0;
if (config.githubUsername === undefined) config.githubUsername = "ZachC-1";
if (config.autoSyncGithub === undefined) config.autoSyncGithub = true;
if (config.currentlyStatus === undefined) config.currentlyStatus = "coding & studying";
if (config.discordUserId === undefined) config.discordUserId = "";

let isUnlocked = sessionStorage.getItem("portfolio_owner_unlocked") === "true";
let auraPoints = 0;
let isBoring = false;
let isDark = true;
let keyBuffer = "";
let githubSyncTimer = null;
let discordSyncTimer = null;
let discordLiveState = null;
const commitFilesCache = {};

const $ = (id) => document.getElementById(id);

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function saveConfig() {
  localStorage.setItem("custom_portfolio_cfg", JSON.stringify(config));
  renderPortfolio();
  updateClock();
}

function showToast(msg) {
  const toast = $("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

// ============================================================
// CLOUDFLARE WORKER WALL GALLERY SYNC (NO API KEYS IN FRONTEND)
// ============================================================
async function loadWallDrawings() {
  if (!WALL_PROXY_URL) return;
  try {
    const res = await fetch(WALL_PROXY_URL);
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.wallDrawings)) {
      config.wallDrawings = data.wallDrawings;
      localStorage.setItem("custom_portfolio_cfg", JSON.stringify(config));
      renderWallGallery();
    }
  } catch (err) {
    console.warn("Could not load global wall drawings:", err);
  }
}

async function syncWallDrawings() {
  if (!WALL_PROXY_URL) return false;
  try {
    const latest = config.wallDrawings[0];
    if (!latest) return false;

    const res = await fetch(WALL_PROXY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image: latest.image,
        author: latest.author
      })
    });
    if (!res.ok) throw new Error("Wall proxy upload failed");

    const data = await res.json();
    if (Array.isArray(data.wallDrawings)) {
      config.wallDrawings = data.wallDrawings;
      localStorage.setItem("custom_portfolio_cfg", JSON.stringify(config));
      renderWallGallery();
    }
    return true;
  } catch (err) {
    console.warn("Wall sync error:", err);
    return false;
  }
}

// ============================================================
// LIVE DISCORD RICH PRESENCE (LANYARD) & CURRENTLY PILL
// ============================================================
async function fetchDiscordPresence() {
  const userId = (config.discordUserId || "").trim();
  if (!userId) {
    discordLiveState = null;
    updateCurrentlyPill();
    return;
  }

  try {
    const res = await fetch(`https://api.lanyard.rest/v1/users/${encodeURIComponent(userId)}`);
    if (!res.ok) throw new Error("Lanyard fetch failed");
    const json = await res.json();
    if (!json.success || !json.data) throw new Error("Invalid Lanyard data");

    const d = json.data;
    const status = d.discord_status || "offline";

    if (status === "offline") {
      discordLiveState = null;
      updateCurrentlyPill();
      return;
    }

    if (d.listening_to_spotify && d.spotify) {
      discordLiveState = {
        status,
        prefix: "listening:",
        text: `${d.spotify.song} — ${d.spotify.artist}`
      };
    } else {
      const richApp = (d.activities || []).find(a => a.type === 0);
      const customStatus = (d.activities || []).find(a => a.type === 4);

      if (richApp) {
        const detail = richApp.details ? ` (${richApp.details})` : "";
        discordLiveState = {
          status,
          prefix: "currently:",
          text: `${richApp.name}${detail}`
        };
      } else if (customStatus && customStatus.state) {
        discordLiveState = {
          status,
          prefix: "currently:",
          text: customStatus.state
        };
      } else {
        discordLiveState = {
          status,
          prefix: "discord:",
          text: status === "dnd" ? "do not disturb" : status
        };
      }
    }

    updateCurrentlyPill();
  } catch (err) {
    console.warn("Discord presence unavailable:", err);
    discordLiveState = null;
    updateCurrentlyPill();
  }
}

function updateCurrentlyPill() {
  const pill = $("currently-pill");
  if (!pill) return;

  if (discordLiveState) {
    pill.innerHTML = `<span class="discord-dot" data-status="${discordLiveState.status}"></span><span class="currently-prefix">${escapeHTML(discordLiveState.prefix)}</span> <span>${escapeHTML(discordLiveState.text)}</span>`;
    pill.style.display = "inline-flex";
    return;
  }

  const fallback = (config.currentlyStatus || "").trim();
  if (fallback) {
    pill.innerHTML = `<span class="currently-prefix">currently:</span> <span id="currently-display">${escapeHTML(fallback)}</span>`;
    pill.style.display = "inline-flex";
  } else {
    pill.style.display = "none";
  }
}

// ============================================================
// LIVE GITHUB CONTRIBUTIONS & REPO/FILE FETCHER (ZACHC-1)
// ============================================================
async function fetchGithubContributions(username) {
  if (!username || !username.trim()) return false;
  try {
    const cleanUser = username.trim();

    const [contribRes, reposRes] = await Promise.all([
      fetch(`https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(cleanUser)}?y=last`),
      fetch(`https://api.github.com/users/${encodeURIComponent(cleanUser)}/repos?per_page=30&sort=pushed`)
    ]);

    if (!contribRes.ok) throw new Error("GitHub user not found");
    const data = await contribRes.json();

    const publicRepos = reposRes.ok
      ? (await reposRes.json()).filter(r => !r.fork).map(r => r.full_name)
      : [];

    const recentDays = (data.contributions || []).slice(-196);
    if (recentDays.length === 0) return false;

    const padded = Array(Math.max(0, 196 - recentDays.length))
      .fill({ date: "", level: 0, count: 0 })
      .concat(recentDays);

    config.contributions = padded.map(day => Math.min(4, Math.max(0, Number(day.level) || 0)));
    config.contributionDetails = padded.map(day => ({
      date: day.date,
      count: Number(day.count) || 0,
      owner: cleanUser,
      repos: publicRepos
    }));

    const totalRecent = padded.reduce((sum, day) => sum + (Number(day.count) || 0), 0);

    if (!config.contribSummaryText || config.contribSummaryText.includes("contributions in the last 6 months")) {
      config.contribSummaryText = `${totalRecent} contributions in the last 6 months (@${cleanUser})`;
    }

    localStorage.setItem("custom_portfolio_cfg", JSON.stringify(config));
    renderContributionGrid();
    if (isUnlocked) renderContribEditorGrid();
    return true;
  } catch (err) {
    console.warn("GitHub sync failed:", err);
    return false;
  }
}

async function openContributionModal(info) {
  if (!info || !info.date) return;

  $("modal-quote").innerHTML = `<strong>${info.date}</strong> · ${info.count} contribution${info.count === 1 ? "" : "s"}`;
  $("modal-author").innerHTML = `<span style="opacity:0.7;">Searching public commits on ${info.date}...</span>`;
  $("note-modal").classList.add("open");

  if (info.count === 0) {
    $("modal-author").innerHTML = `<div style="margin-top:8px; opacity:0.7;">No contributions recorded on this date.</div>`;
    return;
  }

  const owner = info.owner || config.githubUsername || "ZachC-1";
  const cacheKey = `date@${owner}@${info.date}`;

  if (!commitFilesCache[cacheKey]) {
    try {
      const base = new Date(`${info.date}T00:00:00Z`);
      const since = new Date(base.getTime() - 6 * 3600 * 1000).toISOString();
      const until = new Date(base.getTime() + 30 * 3600 * 1000).toISOString();

      let repos = Array.isArray(info.repos) ? info.repos : [];
      if (repos.length === 0 && owner) {
        const rRes = await fetch(`https://api.github.com/users/${encodeURIComponent(owner)}/repos?per_page=20&sort=pushed`);
        if (rRes.ok) {
          repos = (await rRes.json()).filter(r => !r.fork).map(r => r.full_name);
        }
      }

      const repoCommits = await Promise.all(repos.slice(0, 8).map(async (fullRepo) => {
        try {
          const cRes = await fetch(`https://api.github.com/repos/${fullRepo}/commits?since=${since}&until=${until}&per_page=10`);
          if (!cRes.ok) return [];
          const list = await cRes.json();
          return list
            .filter(c => (c.commit?.author?.date || "").startsWith(info.date) || (c.commit?.committer?.date || "").startsWith(info.date))
            .map(c => ({
              fullRepo,
              repoName: fullRepo.split("/")[1],
              sha: c.sha,
              message: c.commit.message.split("\n")[0]
            }));
        } catch {
          return [];
        }
      }));

      const matchedCommits = repoCommits.flat().slice(0, 6);

      const detailed = await Promise.all(matchedCommits.map(async (c) => {
        try {
          const fRes = await fetch(`https://api.github.com/repos/${c.fullRepo}/commits/${c.sha}`);
          if (!fRes.ok) return { ...c, files: [] };
          const fData = await fRes.json();
          return {
            ...c,
            files: (fData.files || []).map(f => ({
              filename: f.filename,
              additions: f.additions,
              deletions: f.deletions
            }))
          };
        } catch {
          return { ...c, files: [] };
        }
      }));

      commitFilesCache[cacheKey] = detailed;
    } catch {
      commitFilesCache[cacheKey] = [];
    }
  }

  const results = commitFilesCache[cacheKey];
  if (!results || results.length === 0) {
    $("modal-author").innerHTML = `<div style="margin-top:8px; line-height:1.6;">No public commits found on ${info.date} (may be a private repo or GitHub API rate limit).</div>`;
    return;
  }

  $("modal-author").innerHTML = results.map(r => {
    const filesList = r.files.length > 0
      ? r.files.map(f => `
          <div style="font-family:'JetBrains Mono',monospace; font-size:12px; padding:2px 0 2px 10px;">
            📄 <strong>${escapeHTML(f.filename)}</strong>
            <span style="color:#16A34A;">+${f.additions}</span>
            <span style="color:#EF4444;">-${f.deletions}</span>
          </div>
        `).join("")
      : `<div style="font-size:12px; opacity:0.7; padding-left:10px;">(No file diff available)</div>`;

    return `
      <div style="margin-top:12px; text-align:left;">
        <div style="font-weight:700; font-size:13px;">[${escapeHTML(r.repoName)}] ${escapeHTML(r.message)}</div>
        ${filesList}
      </div>
    `;
  }).join("");
}

// ============================================================
// GLOBAL CLOUD SYNC (JSONBIN.IO — PUBLIC READ, SESSION KEY WRITE)
// ============================================================
async function loadGlobalConfig() {
  if (JSONBIN_BIN_ID && !JSONBIN_BIN_ID.includes("PASTE_YOUR")) {
    try {
      const res = await fetch(`${JSONBIN_URL}/latest`, {
        headers: { "X-Bin-Meta": "false" }
      });
      if (res.ok) {
        const remoteData = await res.json();
        if (remoteData && remoteData.name) {
          const preservedDrawings = Array.isArray(config.wallDrawings) ? config.wallDrawings : [];
          const { wallDrawings: _ignored, ...cleanRemote } = remoteData;
          config = { ...structuredClone(DEFAULT_CONFIG), ...cleanRemote, wallDrawings: preservedDrawings };

          if (!Array.isArray(config.contributions) || config.contributions.length !== 196) {
            config.contributions = generateSeedContributions();
          }
          if (!Array.isArray(config.contributionDetails)) {
            config.contributionDetails = [];
          }
          if (!Array.isArray(config.featuredQualifications)) {
            config.featuredQualifications = structuredClone(DEFAULT_CONFIG.featuredQualifications);
          }
          if (!Array.isArray(config.archivedQualifications)) {
            config.archivedQualifications = [];
          }
          if (config.qualArchiveTotalCount === undefined) {
            config.qualArchiveTotalCount = 0;
          }
          localStorage.setItem("custom_portfolio_cfg", JSON.stringify(config));
        }
      }
    } catch (err) {
      console.warn("Using local/default config:", err);
    }
  }

  renderPortfolio();
  fetchDiscordPresence();
  await loadWallDrawings();

  if (config.autoSyncGithub && config.githubUsername) {
    await fetchGithubContributions(config.githubUsername);
  }

  if (isUnlocked) renderAllEditors();
}

async function publishGlobalConfig() {
  if (!isUnlocked) return;
  const sessionKey = sessionStorage.getItem("portfolio_jsonbin_key") || "";

  if (!sessionKey) {
    showToast("Lock & re-login with your JSONBin Access Key to publish globally.");
    return;
  }

  const btn = $("publish-global-btn");
  const originalText = btn.textContent;
  btn.textContent = "Publishing globally...";
  btn.disabled = true;

  const authHeader = sessionKey.startsWith("$2a$") || sessionKey.startsWith("$2b$")
    ? { "X-Master-Key": sessionKey }
    : { "X-Access-Key": sessionKey };

  const { wallDrawings, ...profilePayload } = config;

  try {
    const res = await fetch(JSONBIN_URL, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...authHeader
      },
      body: JSON.stringify(profilePayload)
    });
    if (!res.ok) throw new Error("Publish failed");
    showToast("Published globally! Everyone sees your changes 🌐");
  } catch (err) {
    showToast("Error publishing — check your JSONBin Access Key.");
    console.error(err);
  } finally {
    btn.textContent = originalText;
    btn.disabled = false;
  }
}

// ============================================================
// RENDER PUBLIC PORTFOLIO & SAVED WALL GALLERY
// ============================================================
function renderWallGallery() {
  const section = $("wall-gallery-section");
  const grid = $("wall-gallery-grid");
  const countEl = $("wall-gallery-count");
  if (!section || !grid) return;

  const drawings = Array.isArray(config.wallDrawings) ? config.wallDrawings : [];
  if (drawings.length === 0) {
    section.style.display = "none";
    return;
  }

  section.style.display = "block";
  countEl.textContent = drawings.length;

  grid.innerHTML = drawings.map((item, idx) => `
    <div class="wall-sticker-card" data-wall-zoom="${idx}" title="Click to enlarge sketch">
      ${isUnlocked ? `<button type="button" class="wall-sticker-del" data-wall-del="${idx}" title="Remove drawing">✕</button>` : ""}
      <img class="wall-sticker-img" src="${item.image}" alt="Wall sketch by ${escapeHTML(item.author || "visitor")}" />
      <div class="wall-sticker-meta">
        <span>${escapeHTML(item.author || "anon")}</span>
        <span class="wall-sticker-date">${escapeHTML(item.date || "")}</span>
      </div>
    </div>
  `).join("");
}

function openWallSketchModal(item) {
  if (!item) return;
  const authorName = escapeHTML(item.author || "anon");
  const dateText = escapeHTML(item.date || "");

  $("modal-quote").innerHTML = `
    <div class="sketch-lightbox-frame">
      <img class="sketch-lightbox-img" src="${item.image}" alt="Wall sketch by ${authorName}" />
    </div>
  `;
  $("modal-author").innerHTML = `
    <span>drawn by <strong>${authorName}</strong>${dateText ? ` · ${dateText}` : ""}</span>
    <a href="${item.image}" download="wall-sketch-${authorName}.png" class="wall-action-btn" style="text-decoration:none;">download png ↓</a>
  `;
  $("note-modal").classList.add("open");
}

function renderContributionGrid() {
  const grid = $("contrib-grid");
  const cells = Array.isArray(config.contributions) && config.contributions.length === 196
    ? config.contributions
    : generateSeedContributions();
  const details = Array.isArray(config.contributionDetails) ? config.contributionDetails : [];

  let totalCommits = 0;
  grid.innerHTML = cells.map((level, idx) => {
    const lvl = Math.min(4, Math.max(0, Number(level) || 0));
    totalCommits += lvl * 2;

    const info = details[idx];
    let tooltip = `Day ${idx + 1}: level ${lvl}`;
    let hasDetails = false;

    if (info && info.date) {
      hasDetails = true;
      tooltip = `${info.date}: ${info.count} contribution${info.count === 1 ? "" : "s"}`;
      if (info.count > 0) {
        tooltip += `\n(Click to inspect changed repo & files)`;
      }
    }

    return `<div class="contrib-cell" data-level="${lvl}" data-day-idx="${idx}" title="${tooltip.replace(/"/g, "&quot;")}" style="${hasDetails ? "cursor:pointer;" : ""}"></div>`;
  }).join("");

  $("contrib-summary").textContent = config.contribSummaryText?.trim()
    ? config.contribSummaryText
    : `${totalCommits} contributions in the last 6 months`;
}

function renderPortfolio() {
  document.title = `${config.name} — ${config.role}`;
  document.documentElement.style.setProperty("--accent", config.accentColor);

  $("hero-name").textContent = config.name;
  $("hero-role").textContent = config.role;
  $("hero-bio").innerHTML = config.bioHTML;
  $("city-display").textContent = config.city;
  updateCurrentlyPill();

  $("cta-headline").textContent = config.ctaHeadline;
  $("cta-primary-btn").href = config.calLink;
  $("cta-email-btn").href = `mailto:${config.email}`;
  $("footer-email-link").href = `mailto:${config.email}`;
  $("footer-email-link").textContent = config.email;
  $("footer-last-updated").textContent = config.lastUpdated;
  $("fun-fact").textContent = config.funFact;
  $("archive-count").textContent = config.archiveTotalCount;
  if ($("qual-archive-count")) $("qual-archive-count").textContent = config.qualArchiveTotalCount;

  renderContributionGrid();
  renderWallGallery();

  const lastDate = new Date(config.lastUpdated);
  const diffDays = Math.max(0, Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24)));
  const dayText = isNaN(diffDays) ? "?" : diffDays;
  const itemHTML = `<span>i haven't updated this sh*t in a while, ${dayText} days since i last touched this. ✎</span>`;
  $("marquee-track").innerHTML = itemHTML.repeat(10);

  $("featured-projects").innerHTML = config.featuredProjects.map(p => `
    <a href="${p.url || '#'}" target="_blank" rel="noopener" class="project-card">
      <div class="project-top">
        <span class="project-title">${p.title}</span>
        <span class="project-meta"><span>${p.year}</span><span class="project-open">open ↗</span></span>
      </div>
      <div class="project-desc">${p.desc}</div>
      ${p.metric ? `<div class="project-metric">${p.metric}</div>` : ""}
    </a>
  `).join("");

  $("archive-drawer").innerHTML = config.archivedProjects.map(p => `
    <a href="${p.url || '#'}" target="_blank" rel="noopener" class="project-card">
      <div class="project-top">
        <span class="project-title">${p.title}</span>
        <span class="project-meta"><span>${p.year}</span><span class="project-open">open ↗</span></span>
      </div>
      <div class="project-desc">${p.desc}</div>
      ${p.metric ? `<div class="project-metric">${p.metric}</div>` : ""}
    </a>
  `).join("");

  if ($("featured-qualifications")) {
    $("featured-qualifications").innerHTML = config.featuredQualifications.map(q => `
      <a href="${q.url || '#'}" ${q.url ? 'target="_blank" rel="noopener"' : ''} class="project-card">
        <div class="project-top">
          <span class="project-title">${q.title}</span>
          <span class="project-meta"><span>${q.year}</span>${q.url ? '<span class="project-open">verify ↗</span>' : ''}</span>
        </div>
        <div class="project-desc">${q.desc}</div>
        ${q.metric ? `<div class="project-metric">${q.metric}</div>` : ""}
      </a>
    `).join("");
  }

  if ($("qual-archive-drawer")) {
    $("qual-archive-drawer").innerHTML = config.archivedQualifications.map(q => `
      <a href="${q.url || '#'}" ${q.url ? 'target="_blank" rel="noopener"' : ''} class="project-card">
        <div class="project-top">
          <span class="project-title">${q.title}</span>
          <span class="project-meta"><span>${q.year}</span>${q.url ? '<span class="project-open">verify ↗</span>' : ''}</span>
        </div>
        <div class="project-desc">${q.desc}</div>
        ${q.metric ? `<div class="project-metric">${q.metric}</div>` : ""}
      </a>
    `).join("");
  }

  $("timeline-list").innerHTML = config.experience.map(item => `
    <li class="timeline-item">
      <div>
        <div class="timeline-date">${item.period}</div>
        <div class="timeline-company-row">
          ${item.url
            ? `<a href="${item.url}" target="_blank" rel="noopener" class="timeline-company">${item.company}</a>`
            : `<span class="timeline-company">${item.company}</span>`
          }
          ${item.current ? `<span class="current-badge">current</span>` : ""}
        </div>
        <div class="timeline-role">${item.role}</div>
        ${item.desc ? `<div class="timeline-desc">${item.desc}</div>` : ""}
        ${item.stack ? `<div class="timeline-stack">${item.stack}</div>` : ""}
        ${item.callout ? `<div class="handwritten-callout">${item.callout}</div>` : ""}
      </div>
    </li>
  `).join("");

  $("testimonials-list").innerHTML = config.testimonials.map((t, idx) => `
    <div class="testimonial-card">
      <div class="testimonial-quote">“${t.shortQuote}”</div>
      <div class="testimonial-footer">
        <div class="testimonial-author">
          <div class="author-avatar">${t.initials || "★"}</div>
          <div>
            <div class="author-name">${t.author}</div>
            <div class="author-meta">${t.role}${t.context ? ` · ${t.context}` : ""}</div>
          </div>
        </div>
        <button class="read-note-btn" data-note-idx="${idx}">read the whole note</button>
      </div>
    </div>
  `).join("");

  $("scrapbook-grid").innerHTML = config.scrapbook.map(s => `
    <div class="polaroid">
      <div class="polaroid-img" style="background: ${s.gradient};">
        <span style="opacity:0.85;">[ snapshot ]</span>
        <span style="margin-top:4px; font-weight:700;">${s.subtext}</span>
      </div>
      <div class="polaroid-caption">${s.caption}</div>
    </div>
  `).join("");

  if (config.socials.length === 0) {
    $("socials-row").innerHTML = "";
  } else if (config.socials.length === 1) {
    $("socials-row").innerHTML = `I'm also on <a href="${config.socials[0].url}" target="_blank" rel="noopener">${config.socials[0].label}</a>.`;
  } else {
    const socialLinks = config.socials.map(s => `<a href="${s.url}" target="_blank" rel="noopener">${s.label}</a>`);
    $("socials-row").innerHTML = `I'm also on ${socialLinks.slice(0, -1).join(", ")} and ${socialLinks.slice(-1)}.`;
  }
}

// ============================================================
// PASSWORD-PROTECTED STUDIO RENDERERS
// ============================================================
function updateLockStateUI() {
  if (isUnlocked) {
    $("open-customizer-btn").textContent = "⚙ Make It Your Own";
    $("customizer-title").textContent = "⚙ Make It Your Own";
    $("lock-customizer-btn").style.display = "inline-block";
    $("customizer-lock-view").style.display = "none";
    $("customizer-editor-view").style.display = "flex";
    renderAllEditors();
  } else {
    $("open-customizer-btn").textContent = "🔒 Make It Your Own";
    $("customizer-title").textContent = "🔒 Owner Login";
    $("lock-customizer-btn").style.display = "none";
    $("customizer-lock-view").style.display = "flex";
    $("customizer-editor-view").style.display = "none";
  }
  renderWallGallery();
}

function renderContribEditorGrid() {
  if ($("cfg-github-user")) $("cfg-github-user").value = config.githubUsername || "";
  if ($("cfg-contrib-label")) $("cfg-contrib-label").value = config.contribSummaryText || "";
  if ($("contrib-editor-grid")) {
    $("contrib-editor-grid").innerHTML = config.contributions.map((lvl, i) => `
      <button type="button" class="contrib-editor-cell" data-contrib-idx="${i}" data-level="${lvl}" title="Cell ${i + 1}: Level ${lvl}"></button>
    `).join("");
  }
}

function renderAllEditors() {
  $("cfg-name").value = config.name;
  $("cfg-role").value = config.role;
  $("cfg-city").value = config.city;
  $("cfg-tz").value = config.timezone;
  if ($("cfg-currently")) $("cfg-currently").value = config.currentlyStatus || "";
  if ($("cfg-discord-id")) $("cfg-discord-id").value = config.discordUserId || "";
  $("cfg-email").value = config.email;
  $("cfg-cal").value = config.calLink;
  $("cfg-cta").value = config.ctaHeadline;
  $("cfg-updated").value = config.lastUpdated;
  $("cfg-accent").value = config.accentColor;
  $("cfg-bio").value = config.bioHTML;
  $("cfg-fact").value = config.funFact;
  $("cfg-archive-count").value = config.archiveTotalCount;
  if ($("cfg-qual-archive-count")) $("cfg-qual-archive-count").value = config.qualArchiveTotalCount;

  renderContribEditorGrid();

  $("socials-editor-list").innerHTML = config.socials.map((s, i) => `
    <div class="repeater-card">
      <div class="repeater-card-top">
        <span>Social #${i + 1}</span>
        <button type="button" class="delete-item-btn" data-del-type="socials" data-del-idx="${i}">Remove</button>
      </div>
      <input type="text" placeholder="Platform (e.g. GitHub)" value="${s.label}" data-arr="socials" data-idx="${i}" data-key="label" />
      <input type="url" placeholder="https://..." value="${s.url}" data-arr="socials" data-idx="${i}" data-key="url" />
    </div>
  `).join("");

  $("projects-editor-list").innerHTML = config.featuredProjects.map((p, i) => `
    <div class="repeater-card">
      <div class="repeater-card-top">
        <span>Project #${i + 1}</span>
        <button type="button" class="delete-item-btn" data-del-type="featuredProjects" data-del-idx="${i}">Remove</button>
      </div>
      <input type="text" placeholder="Project Title" value="${p.title}" data-arr="featuredProjects" data-idx="${i}" data-key="title" />
      <input type="text" placeholder="Short description" value="${p.desc}" data-arr="featuredProjects" data-idx="${i}" data-key="desc" />
      <input type="text" placeholder="Metric / Highlight" value="${p.metric}" data-arr="featuredProjects" data-idx="${i}" data-key="metric" />
      <div style="display:grid; grid-template-columns:80px 1fr; gap:6px;">
        <input type="text" placeholder="Year" value="${p.year}" data-arr="featuredProjects" data-idx="${i}" data-key="year" />
        <input type="url" placeholder="Project URL" value="${p.url}" data-arr="featuredProjects" data-idx="${i}" data-key="url" />
      </div>
    </div>
  `).join("");

  $("archive-editor-list").innerHTML = config.archivedProjects.map((p, i) => `
    <div class="repeater-card">
      <div class="repeater-card-top">
        <span>Archived #${i + 1}</span>
        <button type="button" class="delete-item-btn" data-del-type="archivedProjects" data-del-idx="${i}">Remove</button>
      </div>
      <input type="text" placeholder="Project Title" value="${p.title}" data-arr="archivedProjects" data-idx="${i}" data-key="title" />
      <input type="text" placeholder="Short description" value="${p.desc}" data-arr="archivedProjects" data-idx="${i}" data-key="desc" />
      <input type="text" placeholder="Metric" value="${p.metric}" data-arr="archivedProjects" data-idx="${i}" data-key="metric" />
      <div style="display:grid; grid-template-columns:80px 1fr; gap:6px;">
        <input type="text" placeholder="Year" value="${p.year}" data-arr="archivedProjects" data-idx="${i}" data-key="year" />
        <input type="url" placeholder="URL" value="${p.url}" data-arr="archivedProjects" data-idx="${i}" data-key="url" />
      </div>
    </div>
  `).join("");

  if ($("quals-editor-list")) {
    $("quals-editor-list").innerHTML = config.featuredQualifications.map((q, i) => `
      <div class="repeater-card">
        <div class="repeater-card-top">
          <span>Qualification #${i + 1}</span>
          <button type="button" class="delete-item-btn" data-del-type="featuredQualifications" data-del-idx="${i}">Remove</button>
        </div>
        <input type="text" placeholder="Qualification Title" value="${q.title}" data-arr="featuredQualifications" data-idx="${i}" data-key="title" />
        <input type="text" placeholder="Awarding Body / Description" value="${q.desc}" data-arr="featuredQualifications" data-idx="${i}" data-key="desc" />
        <input type="text" placeholder="Grade / Credential Details" value="${q.metric}" data-arr="featuredQualifications" data-idx="${i}" data-key="metric" />
        <div style="display:grid; grid-template-columns:80px 1fr; gap:6px;">
          <input type="text" placeholder="Year" value="${q.year}" data-arr="featuredQualifications" data-idx="${i}" data-key="year" />
          <input type="url" placeholder="Certificate / Course URL (optional)" value="${q.url}" data-arr="featuredQualifications" data-idx="${i}" data-key="url" />
        </div>
      </div>
    `).join("");
  }

  if ($("qual-archive-editor-list")) {
    $("qual-archive-editor-list").innerHTML = config.archivedQualifications.map((q, i) => `
      <div class="repeater-card">
        <div class="repeater-card-top">
          <span>Archived Qual #${i + 1}</span>
          <button type="button" class="delete-item-btn" data-del-type="archivedQualifications" data-del-idx="${i}">Remove</button>
        </div>
        <input type="text" placeholder="Qualification Title" value="${q.title}" data-arr="archivedQualifications" data-idx="${i}" data-key="title" />
        <input type="text" placeholder="Awarding Body / Description" value="${q.desc}" data-arr="archivedQualifications" data-idx="${i}" data-key="desc" />
        <input type="text" placeholder="Grade / Credential Details" value="${q.metric}" data-arr="archivedQualifications" data-idx="${i}" data-key="metric" />
        <div style="display:grid; grid-template-columns:80px 1fr; gap:6px;">
          <input type="text" placeholder="Year" value="${q.year}" data-arr="archivedQualifications" data-idx="${i}" data-key="year" />
          <input type="url" placeholder="URL (optional)" value="${q.url}" data-arr="archivedQualifications" data-idx="${i}" data-key="url" />
        </div>
      </div>
    `).join("");
  }

  $("exp-editor-list").innerHTML = config.experience.map((e, i) => `
    <div class="repeater-card">
      <div class="repeater-card-top">
        <span>Role #${i + 1}</span>
        <button type="button" class="delete-item-btn" data-del-type="experience" data-del-idx="${i}">Remove</button>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
        <input type="text" placeholder="Period (2025 - Present)" value="${e.period}" data-arr="experience" data-idx="${i}" data-key="period" />
        <input type="text" placeholder="Company" value="${e.company}" data-arr="experience" data-idx="${i}" data-key="company" />
      </div>
      <input type="text" placeholder="Role Title" value="${e.role}" data-arr="experience" data-idx="${i}" data-key="role" />
      <input type="url" placeholder="Company URL (optional)" value="${e.url}" data-arr="experience" data-idx="${i}" data-key="url" />
      <textarea placeholder="Description (optional)" data-arr="experience" data-idx="${i}" data-key="desc">${e.desc}</textarea>
      <input type="text" placeholder="Tech Stack (optional)" value="${e.stack}" data-arr="experience" data-idx="${i}" data-key="stack" />
      <input type="text" placeholder="Handwritten Callout (e.g. ↳ 7,000+ users!!)" value="${e.callout}" data-arr="experience" data-idx="${i}" data-key="callout" />
      <label class="checkbox-row">
        <input type="checkbox" ${e.current ? "checked" : ""} data-arr="experience" data-idx="${i}" data-key="current" />
        Show "current" badge
      </label>
    </div>
  `).join("");

  $("testimonials-editor-list").innerHTML = config.testimonials.map((t, i) => `
    <div class="repeater-card">
      <div class="repeater-card-top">
        <span>Testimonial #${i + 1}</span>
        <button type="button" class="delete-item-btn" data-del-type="testimonials" data-del-idx="${i}">Remove</button>
      </div>
      <div style="display:grid; grid-template-columns:1fr 64px; gap:6px;">
        <input type="text" placeholder="Author Name" value="${t.author}" data-arr="testimonials" data-idx="${i}" data-key="author" />
        <input type="text" placeholder="Initials" value="${t.initials}" data-arr="testimonials" data-idx="${i}" data-key="initials" />
      </div>
      <input type="text" placeholder="Role / Title" value="${t.role}" data-arr="testimonials" data-idx="${i}" data-key="role" />
      <input type="text" placeholder="Context (e.g. Client)" value="${t.context}" data-arr="testimonials" data-idx="${i}" data-key="context" />
      <textarea placeholder="Short quote" data-arr="testimonials" data-idx="${i}" data-key="shortQuote">${t.shortQuote}</textarea>
      <textarea placeholder="Full modal note" data-arr="testimonials" data-idx="${i}" data-key="fullQuote">${t.fullQuote}</textarea>
    </div>
  `).join("");

  $("scrapbook-editor-list").innerHTML = config.scrapbook.map((s, i) => `
    <div class="repeater-card">
      <div class="repeater-card-top">
        <span>Polaroid #${i + 1}</span>
        <button type="button" class="delete-item-btn" data-del-type="scrapbook" data-del-idx="${i}">Remove</button>
      </div>
      <input type="text" placeholder="Handwritten caption" value="${s.caption}" data-arr="scrapbook" data-idx="${i}" data-key="caption" />
      <input type="text" placeholder="Snapshot subtext" value="${s.subtext}" data-arr="scrapbook" data-idx="${i}" data-key="subtext" />
      <input type="text" placeholder="CSS Background / Gradient" value="${s.gradient}" data-arr="scrapbook" data-idx="${i}" data-key="gradient" />
    </div>
  `).join("");
}

// ============================================================
// LIVE CLOCK, STICKER & DRAWING WALL
// ============================================================
function updateClock() {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: config.timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
    $("live-clock").textContent = formatter.format(new Date());
  } catch {
    $("live-clock").textContent = "--:--";
  }
}

const quips = [
  "yo i was sleeping!!",
  "+100 aura for poking",
  "go awayy!!",
  "ipswich calling ☕",
  "stop poking me lol",
  "locked in 24/7",
  "i'm awake now",
  "poke me again, i dare you",
  "i'm not a morning person",
  "i'm not a night owl either",
  "i'm just a sticker",
  "poke me, get aura",
  "i'm a sticker, not a bot",
  "poke me, get aura points",
  "i'm not a bot, i'm a sticker",
  "OOOH A SQUIREL!! SYRILLLLL!"
];

function pokeSticker() {
  auraPoints += 100;
  let rank = "(npc)";
  if (auraPoints >= 1000) rank = "(mythic aura ✦)";
  else if (auraPoints >= 500) rank = "(certified builder)";
  else if (auraPoints >= 100) rank = "(rising)";

  $("aura-counter").textContent = `${auraPoints} ${rank}`;
  if ($("face-sleeping")) $("face-sleeping").style.display = "none";
  if ($("face-awake")) $("face-awake").style.display = "block";
  $("sticker-btn").classList.add("awake-bounce");
  $("sticker-zzz").style.visibility = "hidden";
  $("sticker-label").textContent = "awake!!";

  const speech = $("sticker-speech");
  speech.textContent = quips[Math.floor(Math.random() * quips.length)];
  speech.classList.add("visible");

  clearTimeout(window._pokeTimer);
  window._pokeTimer = setTimeout(() => {
    if ($("face-sleeping")) $("face-sleeping").style.display = "block";
    if ($("face-awake")) $("face-awake").style.display = "none";
    $("sticker-btn").classList.remove("awake-bounce");
    $("sticker-zzz").style.visibility = "visible";
    $("sticker-label").textContent = "poke me";
    speech.classList.remove("visible");
  }, 2200);
}

function setupDrawingWall() {
  const canvas = $("graffiti-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let drawing = false;
  let hasDrawn = false;
  let strokeColor = "#18181B";
  let brushSize = 4;

  ctx.lineWidth = brushSize;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  function startDraw(e) {
    drawing = true;
    hasDrawn = true;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = brushSize;
    ctx.lineTo(pos.x + 0.1, pos.y + 0.1);
    ctx.stroke();
  }

  function moveDraw(e) {
    if (!drawing) return;
    e.preventDefault();
    const pos = getPos(e);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = brushSize;
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  }

  function endDraw() { drawing = false; }

  canvas.addEventListener("mousedown", startDraw);
  canvas.addEventListener("mousemove", moveDraw);
  window.addEventListener("mouseup", endDraw);
  canvas.addEventListener("touchstart", startDraw, { passive: false });
  canvas.addEventListener("touchmove", moveDraw, { passive: false });
  canvas.addEventListener("touchend", endDraw);

  // Preset Color Swatches
  document.querySelectorAll(".swatch").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".swatch").forEach(s => s.classList.remove("active"));
      if ($("wall-color-picker-label")) $("wall-color-picker-label").classList.remove("active");
      btn.classList.add("active");
      strokeColor = btn.dataset.color;
    });
  });

  // Custom RGB / Hex Color Picker
  const colorPicker = $("wall-color-picker");
  const colorPickerLabel = $("wall-color-picker-label");
  if (colorPicker && colorPickerLabel) {
    colorPicker.addEventListener("input", (e) => {
      document.querySelectorAll(".swatch").forEach(s => s.classList.remove("active"));
      colorPickerLabel.classList.add("active");
      colorPickerLabel.style.background = e.target.value;
      strokeColor = e.target.value;
    });
  }

  // Brush Size Buttons
  document.querySelectorAll(".brush-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".brush-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      brushSize = Number(btn.dataset.size) || 4;
    });
  });

  $("wall-clear-btn").addEventListener("click", () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawn = false;
  });

  $("wall-save-btn").addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = "my-wall-sketch.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Saved sketch as PNG!");
  });

  // Stick Drawing to Website Gallery & Sync Automatically via Cloudflare Worker
  $("wall-stick-btn").addEventListener("click", async () => {
    if (!hasDrawn) {
      showToast("Draw something on the canvas first!");
      return;
    }

    const stickBtn = $("wall-stick-btn");
    const origText = stickBtn.textContent;
    stickBtn.textContent = "pinning...";
    stickBtn.disabled = true;

    const thumb = document.createElement("canvas");
    thumb.width = 480;
    thumb.height = 247;
    thumb.getContext("2d").drawImage(canvas, 0, 0, thumb.width, thumb.height);
    const dataUrl = thumb.toDataURL("image/png");

    const author = ($("wall-author-input")?.value || "").trim() || "visitor";
    const today = new Date().toISOString().slice(0, 10);

    if (!Array.isArray(config.wallDrawings)) config.wallDrawings = [];
    config.wallDrawings.unshift({
      image: dataUrl,
      author,
      date: today
    });

    if (config.wallDrawings.length > 24) {
      config.wallDrawings = config.wallDrawings.slice(0, 24);
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawn = false;
    if ($("wall-author-input")) $("wall-author-input").value = "";

    saveConfig();
    const synced = await syncWallDrawings();
    stickBtn.textContent = origText;
    stickBtn.disabled = false;
    showToast(synced ? "Pinned to the global wall! 🌐📌" : "Pinned locally! 📌");
  });
}

// ============================================================
// FALLING PARTICLE SANDBOX (SAND, WATER, WOOD, FIRE, PLANT)
// ============================================================
function setupParticleSandbox() {
  const canvas = $("sandbox-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const W = canvas.width;   // 160
  const H = canvas.height;  // 84
  // Elements: 0=Empty, 1=Sand, 2=Water, 3=Wood, 4=Fire, 5=Plant, 6=Steam
  const grid = new Uint8Array(W * H);
  const colorVar = new Uint8Array(W * H);
  const updated = new Uint8Array(W * H);

  let currentElem = 1;
  let brushRadius = 2;
  let isPouring = false;
  let pointerPos = { x: 0, y: 0 };

  const PALETTE = {
    0: [15, 15, 18],
    1: [234, 179, 8],   // Sand
    2: [59, 130, 246],  // Water
    3: [120, 53, 15],   // Wood
    4: [239, 68, 68],   // Fire
    5: [34, 197, 94],   // Plant
    6: [203, 213, 225]  // Steam
  };

  function idx(x, y) {
    return y * W + x;
  }

  function inBounds(x, y) {
    return x >= 0 && x < W && y >= 0 && y < H;
  }

  function setCell(x, y, type) {
    if (!inBounds(x, y)) return;
    const i = idx(x, y);
    grid[i] = type;
    colorVar[i] = Math.floor(Math.random() * 28);
  }

  // Seed a cute initial sand dune + tiny wood pond so it looks alive on first open
  for (let x = 24; x < 68; x++) {
    const height = Math.floor(14 * Math.sin(((x - 24) / 44) * Math.PI));
    for (let h = 0; h < height; h++) {
      setCell(x, H - 1 - h, 1);
    }
  }
  for (let x = 86; x < 134; x++) {
    setCell(x, H - 1, 3);
    if (x === 86 || x === 133) {
      for (let h = 1; h < 9; h++) setCell(x, H - 1 - h, 3);
    } else {
      for (let h = 1; h < 6; h++) setCell(x, H - 1 - h, 2);
    }
  }

  function pourAt(cx, cy) {
    for (let dy = -brushRadius; dy <= brushRadius; dy++) {
      for (let dx = -brushRadius; dx <= brushRadius; dx++) {
        if (dx * dx + dy * dy > brushRadius * brushRadius) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (!inBounds(nx, ny)) continue;
        if (currentElem !== 3 && currentElem !== 0 && Math.random() < 0.35) continue;
        const existing = grid[idx(nx, ny)];
        if (currentElem === 0 || existing === 0 || (currentElem === 4 && existing === 5)) {
          setCell(nx, ny, currentElem);
        }
      }
    }
  }

  function updatePointer(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    pointerPos = {
      x: Math.floor(((clientX - rect.left) / rect.width) * W),
      y: Math.floor(((clientY - rect.top) / rect.height) * H)
    };
  }

  canvas.addEventListener("mousedown", (e) => {
    isPouring = true;
    updatePointer(e);
    pourAt(pointerPos.x, pointerPos.y);
  });
  canvas.addEventListener("mousemove", (e) => {
    updatePointer(e);
    if (isPouring) pourAt(pointerPos.x, pointerPos.y);
  });
  window.addEventListener("mouseup", () => { isPouring = false; });

  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    isPouring = true;
    updatePointer(e);
    pourAt(pointerPos.x, pointerPos.y);
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    updatePointer(e);
    if (isPouring) pourAt(pointerPos.x, pointerPos.y);
  }, { passive: false });
  canvas.addEventListener("touchend", () => { isPouring = false; });

  // Toolbar controls
  document.querySelectorAll(".elem-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".elem-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentElem = Number(btn.dataset.elem);
    });
  });

  const brushSizes = [
    { r: 1, label: "brush: 1px" },
    { r: 2, label: "brush: 3px" },
    { r: 4, label: "brush: 7px" }
  ];
  let brushIdx = 1;
  $("sandbox-brush-btn")?.addEventListener("click", () => {
    brushIdx = (brushIdx + 1) % brushSizes.length;
    brushRadius = brushSizes[brushIdx].r;
    $("sandbox-brush-btn").textContent = brushSizes[brushIdx].label;
  });

  $("sandbox-clear-btn")?.addEventListener("click", () => {
    grid.fill(0);
  });

  function swap(i1, i2) {
    const tmpG = grid[i1];
    const tmpC = colorVar[i1];
    grid[i1] = grid[i2];
    colorVar[i1] = colorVar[i2];
    grid[i2] = tmpG;
    colorVar[i2] = tmpC;
    updated[i1] = 1;
    updated[i2] = 1;
  }

  function stepPhysics() {
    if (isPouring) pourAt(pointerPos.x, pointerPos.y);
    updated.fill(0);

    for (let y = H - 1; y >= 0; y--) {
      const leftToRight = Math.random() < 0.5;
      for (let step = 0; step < W; step++) {
        const x = leftToRight ? step : W - 1 - step;
        const i = idx(x, y);
        if (updated[i]) continue;
        const el = grid[i];
        if (el === 0 || el === 3) continue;

        // 1. SAND: falls down, slides diagonally, sinks in water
        if (el === 1) {
          if (y + 1 < H) {
            const below = idx(x, y + 1);
            if (grid[below] === 0 || grid[below] === 2) {
              swap(i, below);
              continue;
            }
            const dir = Math.random() < 0.5 ? -1 : 1;
            for (const d of [dir, -dir]) {
              if (inBounds(x + d, y + 1)) {
                const diag = idx(x + d, y + 1);
                if (grid[diag] === 0 || grid[diag] === 2) {
                  swap(i, diag);
                  break;
                }
              }
            }
          }
        }

        // 2. WATER: falls down, slides diagonally, spreads horizontally
        else if (el === 2) {
          if (y + 1 < H) {
            const below = idx(x, y + 1);
            if (grid[below] === 0 || grid[below] === 6) {
              swap(i, below);
              continue;
            }
            const dir = Math.random() < 0.5 ? -1 : 1;
            let moved = false;
            for (const d of [dir, -dir]) {
              if (inBounds(x + d, y + 1) && grid[idx(x + d, y + 1)] === 0) {
                swap(i, idx(x + d, y + 1));
                moved = true;
                break;
              }
            }
            if (moved) continue;
          }
          const dir = Math.random() < 0.5 ? -1 : 1;
          for (const d of [dir, -dir]) {
            if (inBounds(x + d, y) && grid[idx(x + d, y)] === 0) {
              swap(i, idx(x + d, y));
              break;
            }
          }
        }

        // 4. FIRE: flickers up, burns wood/plant, boils water into steam
        else if (el === 4) {
          if (Math.random() < 0.08) {
            grid[i] = 0;
            continue;
          }
          const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
          for (const [dx, dy] of dirs) {
            if (!inBounds(x + dx, y + dy)) continue;
            const ni = idx(x + dx, y + dy);
            if (grid[ni] === 2) {
              grid[i] = 6;
              grid[ni] = 0;
              break;
            }
            if ((grid[ni] === 3 || grid[ni] === 5) && Math.random() < 0.06) {
              grid[ni] = 4;
            }
          }
          if (grid[i] !== 4) continue;

          const drift = Math.floor(Math.random() * 3) - 1;
          if (inBounds(x + drift, y - 1) && grid[idx(x + drift, y - 1)] === 0) {
            swap(i, idx(x + drift, y - 1));
          }
        }

        // 5. PLANT: absorbs adjacent water to grow organically
        else if (el === 5) {
          const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
          for (const [dx, dy] of dirs) {
            if (!inBounds(x + dx, y + dy)) continue;
            const ni = idx(x + dx, y + dy);
            if (grid[ni] === 2 && Math.random() < 0.18) {
              setCell(x + dx, y + dy, 5);
            }
          }
        }

        // 6. STEAM: rises and dissipates near the top
        else if (el === 6) {
          if (y === 0 || Math.random() < 0.03) {
            grid[i] = 0;
            continue;
          }
          const drift = Math.floor(Math.random() * 3) - 1;
          if (inBounds(x + drift, y - 1) && grid[idx(x + drift, y - 1)] === 0) {
            swap(i, idx(x + drift, y - 1));
          }
        }
      }
    }
  }

  const imgData = ctx.createImageData(W, H);
  const pixels = imgData.data;

  function renderSandbox() {
    for (let i = 0; i < W * H; i++) {
      const el = grid[i];
      const base = PALETTE[el] || PALETTE[0];
      const v = el === 0 ? 0 : colorVar[i] - 14;
      const flicker = el === 4 ? Math.floor(Math.random() * 45) : 0;
      const p = i * 4;
      pixels[p] = Math.min(255, Math.max(0, base[0] + v + flicker));
      pixels[p + 1] = Math.min(255, Math.max(0, base[1] + v + Math.floor(flicker * 0.6)));
      pixels[p + 2] = Math.min(255, Math.max(0, base[2] + v));
      pixels[p + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  function loop() {
    const drawer = $("sandbox-drawer");
    if (drawer && drawer.classList.contains("open")) {
      stepPhysics();
      renderSandbox();
    }
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

// ============================================================
// EVENT BINDINGS
// ============================================================
function bindEvents() {
  $("sticker-btn").addEventListener("click", pokeSticker);
  $("footer-poke-btn").addEventListener("click", pokeSticker);

  $("boring-toggle-btn").addEventListener("click", () => {
    isBoring = !isBoring;
    document.body.classList.toggle("boring-mode", isBoring);
    $("boring-btn-text").textContent = isBoring ? "Fun mode" : "Boring mode";
    showToast(isBoring ? "Boring mode enabled" : "Fun mode restored ✨");
  });

  $("lights-toggle-btn").addEventListener("click", () => {
    isDark = !isDark;
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    $("lights-toggle-btn").textContent = isDark ? "lights on" : "lights off";
  });

  $("archive-toggle-btn").addEventListener("click", () => $("archive-drawer").classList.toggle("open"));
  $("qual-archive-toggle-btn")?.addEventListener("click", () => $("qual-archive-drawer").classList.toggle("open"));

  $("copy-email-btn").addEventListener("click", () => {
    navigator.clipboard.writeText(config.email);
    showToast(`Copied ${config.email}`);
  });

  // Creative Corner Toggles (Drawing Wall & Particle Sandbox)
  function toggleCreativeDrawer(drawerId) {
    const pairs = [
      { drawer: $("wall-drawer"), btn: $("wall-toggle-btn") },
      { drawer: $("sandbox-drawer"), btn: $("sandbox-toggle-btn") }
    ];

    pairs.forEach(({ drawer, btn }) => {
      if (!drawer || !btn) return;
      const isTarget = drawer.id === drawerId;
      const willOpen = isTarget ? !drawer.classList.contains("open") : false;
      drawer.classList.toggle("open", willOpen);
      btn.classList.toggle("active", willOpen);
      btn.setAttribute("aria-expanded", String(willOpen));
    });
  }

  $("wall-toggle-btn")?.addEventListener("click", () => {
    toggleCreativeDrawer("wall-drawer");
  });

  $("sandbox-toggle-btn")?.addEventListener("click", () => {
    toggleCreativeDrawer("sandbox-drawer");
  });

  // Click a pinned wall sticker to enlarge it, or click ✕ (when unlocked) to delete it
  $("wall-gallery-grid").addEventListener("click", async (e) => {
    const delBtn = e.target.closest(".wall-sticker-del");
    if (delBtn) {
      e.stopPropagation();
      if (!isUnlocked) return;
      const idx = Number(delBtn.dataset.wallDel);
      config.wallDrawings.splice(idx, 1);
      saveConfig();

      const sessionKey = sessionStorage.getItem("portfolio_jsonbin_key") || "";
      if (WALL_PROXY_URL && sessionKey) {
        try {
          await fetch(WALL_PROXY_URL, {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
              "X-Owner-Key": sessionKey
            },
            body: JSON.stringify({ wallDrawings: config.wallDrawings })
          });
        } catch {}
      }
      showToast("Removed drawing from wall");
      return;
    }

    const card = e.target.closest(".wall-sticker-card");
    if (!card) return;
    const zoomIdx = Number(card.dataset.wallZoom);
    const item = (config.wallDrawings || [])[zoomIdx];
    if (item) openWallSketchModal(item);
  });

  $("contrib-grid").addEventListener("click", (e) => {
    const cell = e.target.closest(".contrib-cell");
    if (!cell) return;
    const info = (config.contributionDetails || [])[Number(cell.dataset.dayIdx)];
    if (info) openContributionModal(info);
  });

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".read-note-btn");
    if (!btn) return;
    const item = config.testimonials[Number(btn.dataset.noteIdx)];
    $("modal-quote").textContent = `“${item.fullQuote}”`;
    $("modal-author").textContent = `— ${item.author}, ${item.role}${item.context ? ` (${item.context})` : ""}`;
    $("note-modal").classList.add("open");
  });

  $("modal-close-btn").addEventListener("click", () => $("note-modal").classList.remove("open"));
  $("note-modal").addEventListener("click", (e) => {
    if (e.target === $("note-modal")) $("note-modal").classList.remove("open");
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") $("note-modal").classList.remove("open");
    if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
    keyBuffer = (keyBuffer + e.key).slice(-2);
    if (keyBuffer === "67") {
      auraPoints += 670;
      $("aura-counter").textContent = `${auraPoints} (secret 67 unlocked 🔥)`;
      pokeSticker();
      showToast("67!! +670 bonus aura points");
      keyBuffer = "";
    }
  });

  $("open-customizer-btn").addEventListener("click", () => {
    updateLockStateUI();
    $("customizer-panel").classList.add("open");
    if (!isUnlocked) $("owner-password-input").focus();
  });

  $("close-customizer-btn").addEventListener("click", () => {
    $("customizer-panel").classList.remove("open");
  });

  // Hashed Password + Browser-Autofillable Session JSONBin Key Login
  $("customizer-lock-view").addEventListener("submit", async (e) => {
    e.preventDefault();
    const entered = $("owner-password-input").value;
    const enteredKey = $("owner-jsonbin-key-input")?.value.trim() || "";
    const enteredHash = await sha256Hex(entered);

    if (enteredHash === ADMIN_PASSWORD_HASH) {
      isUnlocked = true;
      sessionStorage.setItem("portfolio_owner_unlocked", "true");
      if (enteredKey) {
        sessionStorage.setItem("portfolio_jsonbin_key", enteredKey);
      }

      if (window.PasswordCredential && enteredKey) {
        try {
          const cred = new PasswordCredential({
            id: entered,
            password: enteredKey,
            name: "Portfolio Owner"
          });
          await navigator.credentials.store(cred);
        } catch {}
      }

      $("owner-password-input").value = "";
      if ($("owner-jsonbin-key-input")) $("owner-jsonbin-key-input").value = "";
      $("lock-error-msg").textContent = "";
      updateLockStateUI();
      showToast("Editor unlocked 🔓");
    } else {
      $("lock-error-msg").textContent = "Incorrect password. Try again.";
    }
  });

  $("lock-customizer-btn").addEventListener("click", () => {
    isUnlocked = false;
    sessionStorage.removeItem("portfolio_owner_unlocked");
    sessionStorage.removeItem("portfolio_jsonbin_key");
    updateLockStateUI();
    showToast("Editor & session key locked 🔒");
  });

  document.querySelectorAll(".editor-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".editor-tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      $(tab.dataset.tab).classList.add("active");
    });
  });

  if ($("cfg-github-user")) {
    $("cfg-github-user").addEventListener("input", (e) => {
      if (!isUnlocked) return;
      const username = e.target.value.trim();
      config.githubUsername = username;
      config.autoSyncGithub = Boolean(username);
      config.contribSummaryText = "";
      saveConfig();

      clearTimeout(githubSyncTimer);
      if (!username) return;

      githubSyncTimer = setTimeout(async () => {
        const ok = await fetchGithubContributions(username);
        if (ok) {
          showToast(`Auto-synced @${username}'s GitHub graph`);
        }
      }, 600);
    });
  }

  if ($("cfg-discord-id")) {
    $("cfg-discord-id").addEventListener("input", (e) => {
      if (!isUnlocked) return;
      config.discordUserId = e.target.value.trim();
      saveConfig();

      clearTimeout(discordSyncTimer);
      discordSyncTimer = setTimeout(() => {
        fetchDiscordPresence();
      }, 500);
    });
  }

  if ($("contrib-editor-grid")) {
    $("contrib-editor-grid").addEventListener("click", (e) => {
      if (!isUnlocked) return;
      const cell = e.target.closest(".contrib-editor-cell");
      if (!cell) return;
      const idx = Number(cell.dataset.contribIdx);
      const nextLevel = (Number(config.contributions[idx] || 0) + 1) % 5;
      config.contributions[idx] = nextLevel;
      config.autoSyncGithub = false;
      cell.dataset.level = nextLevel;
      saveConfig();
    });
  }

  if ($("contrib-random-btn")) {
    $("contrib-random-btn").addEventListener("click", () => {
      if (!isUnlocked) return;
      config.contributions = Array.from({ length: 196 }, () => Math.floor(Math.random() * 5));
      config.autoSyncGithub = false;
      renderContribEditorGrid();
      saveConfig();
    });
  }

  if ($("contrib-clear-btn")) {
    $("contrib-clear-btn").addEventListener("click", () => {
      if (!isUnlocked) return;
      config.contributions = Array(196).fill(0);
      config.autoSyncGithub = false;
      renderContribEditorGrid();
      saveConfig();
    });
  }

  if ($("cfg-contrib-label")) {
    $("cfg-contrib-label").addEventListener("input", (e) => {
      if (!isUnlocked) return;
      config.contribSummaryText = e.target.value;
      saveConfig();
    });
  }

  const profileFields = [
    ["cfg-name", "name"],
    ["cfg-role", "role"],
    ["cfg-city", "city"],
    ["cfg-tz", "timezone"],
    ["cfg-currently", "currentlyStatus"],
    ["cfg-email", "email"],
    ["cfg-cal", "calLink"],
    ["cfg-cta", "ctaHeadline"],
    ["cfg-updated", "lastUpdated"],
    ["cfg-accent", "accentColor"],
    ["cfg-bio", "bioHTML"],
    ["cfg-fact", "funFact"],
    ["cfg-archive-count", "archiveTotalCount"],
    ["cfg-qual-archive-count", "qualArchiveTotalCount"]
  ];

  profileFields.forEach(([elId, key]) => {
    if (!$(elId)) return;
    $(elId).addEventListener("input", (e) => {
      if (!isUnlocked) return;
      config[key] = (key === "archiveTotalCount" || key === "qualArchiveTotalCount")
        ? Number(e.target.value)
        : e.target.value;
      saveConfig();
    });
  });

  $("customizer-editor-view").addEventListener("input", (e) => {
    if (!isUnlocked) return;
    const { arr, idx, key } = e.target.dataset;
    if (!arr || idx === undefined || !key) return;
    const val = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    config[arr][Number(idx)][key] = val;
    saveConfig();
  });

  $("add-social-btn").addEventListener("click", () => {
    if (!isUnlocked) return;
    config.socials.push({ label: "New Platform", url: "https://example.com" });
    saveConfig();
    renderAllEditors();
  });

  $("add-project-btn").addEventListener("click", () => {
    if (!isUnlocked) return;
    config.featuredProjects.push({
      title: "New Project",
      desc: "what it does",
      metric: "1,000+ users",
      year: "2026",
      url: "https://github.com/ZachC-1"
    });
    saveConfig();
    renderAllEditors();
  });

  $("add-archive-btn").addEventListener("click", () => {
    if (!isUnlocked) return;
    config.archivedProjects.push({
      title: "Archived Project",
      desc: "past experiment",
      metric: "",
      year: "2025",
      url: "https://github.com/ZachC-1"
    });
    saveConfig();
    renderAllEditors();
  });

  $("add-qual-btn")?.addEventListener("click", () => {
    if (!isUnlocked) return;
    config.featuredQualifications.push({
      title: "New Qualification",
      desc: "Awarding body / institution",
      metric: "Grade: Distinction",
      year: "2026",
      url: ""
    });
    saveConfig();
    renderAllEditors();
  });

  $("add-qual-archive-btn")?.addEventListener("click", () => {
    if (!isUnlocked) return;
    config.archivedQualifications.push({
      title: "Archived Qualification",
      desc: "Earlier certificate or course",
      metric: "",
      year: "2025",
      url: ""
    });
    saveConfig();
    renderAllEditors();
  });

  $("add-exp-btn").addEventListener("click", () => {
    if (!isUnlocked) return;
    config.experience.unshift({
      period: "2026 - Present",
      company: "New Company",
      url: "https://github.com/ZachC-1",
      current: true,
      role: "Builder",
      desc: "Building cool stuff.",
      stack: "",
      callout: ""
    });
    saveConfig();
    renderAllEditors();
  });

  $("add-testimonial-btn").addEventListener("click", () => {
    if (!isUnlocked) return;
    config.testimonials.push({
      shortQuote: "Great to work with!",
      fullQuote: "Great to work with! Shipped everything fast and cleanly.",
      author: "Alex Doe",
      initials: "AD",
      role: "Founder",
      context: "Client"
    });
    saveConfig();
    renderAllEditors();
  });

  $("add-scrapbook-btn").addEventListener("click", () => {
    if (!isUnlocked) return;
    config.scrapbook.push({
      caption: "new memory",
      subtext: "Shipping late at night",
      gradient: "linear-gradient(135deg, #111827 0%, #374151 100%)"
    });
    saveConfig();
    renderAllEditors();
  });

  $("customizer-editor-view").addEventListener("click", (e) => {
    const delBtn = e.target.closest(".delete-item-btn");
    if (!delBtn || !isUnlocked) return;
    const { delType, delIdx } = delBtn.dataset;
    config[delType].splice(Number(delIdx), 1);
    saveConfig();
    renderAllEditors();
  });

  if ($("publish-global-btn")) {
    $("publish-global-btn").addEventListener("click", publishGlobalConfig);
  }

  $("copy-config-btn").addEventListener("click", () => {
    if (!isUnlocked) return;
    const snippet = `const DEFAULT_CONFIG = ${JSON.stringify(config, null, 2)};`;
    navigator.clipboard.writeText(snippet);
    showToast("Copied full script.js config!");
  });

  $("reset-config-btn").addEventListener("click", async () => {
    if (!isUnlocked) return;
    config = structuredClone(DEFAULT_CONFIG);
    localStorage.removeItem("custom_portfolio_cfg");
    renderPortfolio();
    fetchDiscordPresence();
    await loadWallDrawings();
    await fetchGithubContributions(config.githubUsername);
    renderAllEditors();
    updateClock();
    showToast("Reset to default & re-synced ZachC-1");
  });
}

// Initialize Dark Theme & App
document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
$("lights-toggle-btn").textContent = isDark ? "lights on" : "lights off";

loadGlobalConfig();
updateClock();
setInterval(updateClock, 15000);
setInterval(fetchDiscordPresence, 30000);
setupDrawingWall();
setupParticleSandbox();
bindEvents();
updateLockStateUI();