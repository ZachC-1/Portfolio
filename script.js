/**
 * ============================================================
 * 1. OWNER PASSWORD & GLOBAL CLOUD STORAGE (JSONBIN.IO)
 * ============================================================
 */
const ADMIN_PASSWORD = "admin123";
const JSONBIN_BIN_ID = "6b28591d26847e55ce6722a5";
const JSONBIN_MASTER_KEY = "$2a$10$9.fvxUpJHHg1c9moh2q/oO8YqPndXEBA3mh.eToju5cWCM4ayY2Ze";
const JSONBIN_URL = `https://api.jsonbin.io/v3/b/${JSONBIN_BIN_ID}`;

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
      url: "https://example.com"
    }
  ],
  archivedProjects: [],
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
  scrapbook: []
};

// State
let config = JSON.parse(localStorage.getItem("custom_portfolio_cfg")) || structuredClone(DEFAULT_CONFIG);
if (!Array.isArray(config.contributions) || config.contributions.length !== 196) {
  config.contributions = generateSeedContributions();
}
if (!Array.isArray(config.contributionDetails)) config.contributionDetails = [];
if (config.githubUsername === undefined) config.githubUsername = "ZachC-1";
if (config.autoSyncGithub === undefined) config.autoSyncGithub = true;

let isUnlocked = sessionStorage.getItem("portfolio_owner_unlocked") === "true";
let auraPoints = 0;
let isBoring = false;
let isDark = true;
let keyBuffer = "";
let githubSyncTimer = null;
const commitFilesCache = {};

const $ = (id) => document.getElementById(id);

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
// LIVE GITHUB CONTRIBUTIONS & REPO/FILE FETCHER (ZACHC-1)
// ============================================================
async function fetchGithubContributions(username) {
  if (!username || !username.trim()) return false;
  try {
    const cleanUser = username.trim();

    const [contribRes, eventsRes] = await Promise.all([
      fetch(`https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(cleanUser)}?y=last`),
      fetch(`https://api.github.com/users/${encodeURIComponent(cleanUser)}/events/public?per_page=100`)
    ]);

    if (!contribRes.ok) throw new Error("GitHub user not found");
    const data = await contribRes.json();

    // Map public events & commit SHAs/ranges by YYYY-MM-DD
    const detailsByDate = {};
    if (eventsRes.ok) {
      const events = await eventsRes.json();
      events.forEach(ev => {
        const dateKey = ev.created_at.split("T")[0];
        if (!detailsByDate[dateKey]) {
          detailsByDate[dateKey] = { notes: [], pushes: [] };
        }

        const fullRepo = ev.repo.name;
        const repoName = fullRepo.replace(`${cleanUser}/`, "");

        if (ev.type === "PushEvent") {
          if (Array.isArray(ev.payload?.commits) && ev.payload.commits.length > 0) {
            ev.payload.commits.forEach(c => {
              const msg = c.message.split("\n")[0];
              detailsByDate[dateKey].notes.push(`• [${repoName}] ${msg}`);
              detailsByDate[dateKey].pushes.push({
                fullRepo,
                repoName,
                sha: c.sha,
                message: msg
              });
            });
          } else if (ev.payload?.head) {
            detailsByDate[dateKey].notes.push(`• [${repoName}] Pushed changes (click to view files)`);
            detailsByDate[dateKey].pushes.push({
              fullRepo,
              repoName,
              before: ev.payload.before,
              head: ev.payload.head
            });
          }
        } else if (ev.type === "CreateEvent") {
          detailsByDate[dateKey].notes.push(`• [${repoName}] Created ${ev.payload.ref_type || "repo"}`);
        } else if (ev.type === "PullRequestEvent") {
          detailsByDate[dateKey].notes.push(`• [${repoName}] PR ${ev.payload.action}`);
        }
      });
    }

    // Last 196 days (28 weeks x 7 days)
    const recentDays = (data.contributions || []).slice(-196);
    if (recentDays.length === 0) return false;

    const padded = Array(Math.max(0, 196 - recentDays.length))
      .fill({ date: "", level: 0, count: 0 })
      .concat(recentDays);

    config.contributions = padded.map(day => Math.min(4, Math.max(0, Number(day.level) || 0)));
    config.contributionDetails = padded.map(day => {
      const entry = detailsByDate[day.date] || { notes: [], pushes: [] };
      return {
        date: day.date,
        count: Number(day.count) || 0,
        notes: [...new Set(entry.notes)],
        pushes: entry.pushes
      };
    });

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
  $("modal-author").innerHTML = `<span style="opacity:0.7;">Fetching changed files from GitHub...</span>`;
  $("note-modal").classList.add("open");

  const items = info.pushes || info.commits || [];
  if (items.length === 0) {
    const fallback = info.notes && info.notes.length > 0
      ? info.notes.join("<br>")
      : "No public commit details available for this date (older than 90 days or private repo).";
    $("modal-author").innerHTML = `<div style="margin-top:8px; line-height:1.6;">${fallback}</div>`;
    return;
  }

  const pushesToFetch = items.slice(0, 5);
  const results = await Promise.all(pushesToFetch.map(async (p) => {
    const key = p.sha ? `${p.fullRepo}@${p.sha}` : `${p.fullRepo}@${p.before}...${p.head}`;
    if (!commitFilesCache[key]) {
      try {
        const isValidBefore = p.before && !/^0+$/.test(p.before);
        const endpoint = p.sha
          ? `https://api.github.com/repos/${p.fullRepo}/commits/${p.sha}`
          : isValidBefore
            ? `https://api.github.com/repos/${p.fullRepo}/compare/${p.before}...${p.head}`
            : `https://api.github.com/repos/${p.fullRepo}/commits/${p.head}`;

        const res = await fetch(endpoint);
        if (res.ok) {
          const data = await res.json();
          const messages = Array.isArray(data.commits) && data.commits.length > 0
            ? data.commits.map(c => c.commit.message.split("\n")[0]).join(" · ")
            : (data.commit?.message?.split("\n")[0] || p.message || "Updated files");

          commitFilesCache[key] = {
            message: messages,
            files: (data.files || []).map(f => ({
              filename: f.filename,
              additions: f.additions,
              deletions: f.deletions
            }))
          };
        } else {
          commitFilesCache[key] = { message: p.message || "Commit details unavailable", files: [] };
        }
      } catch {
        commitFilesCache[key] = { message: p.message || "Error fetching files", files: [] };
      }
    }
    return { ...p, ...commitFilesCache[key] };
  }));

  const html = results.map(r => {
    const filesList = r.files.length > 0
      ? r.files.map(f => `
          <div style="font-family:'JetBrains Mono',monospace; font-size:12px; padding:2px 0 2px 10px;">
            📄 <strong>${f.filename}</strong>
            <span style="color:#16A34A;">+${f.additions}</span>
            <span style="color:#EF4444;">-${f.deletions}</span>
          </div>
        `).join("")
      : `<div style="font-size:12px; opacity:0.7; padding-left:10px;">(No file diff available)</div>`;

    return `
      <div style="margin-top:12px; text-align:left;">
        <div style="font-weight:700; font-size:13px;">[${r.repoName}] ${r.message}</div>
        ${filesList}
      </div>
    `;
  }).join("");

  $("modal-author").innerHTML = html;
}

// ============================================================
// GLOBAL CLOUD SYNC (JSONBIN.IO)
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
          config = { ...structuredClone(DEFAULT_CONFIG), ...remoteData };
          if (!Array.isArray(config.contributions) || config.contributions.length !== 196) {
            config.contributions = generateSeedContributions();
          }
          if (!Array.isArray(config.contributionDetails)) {
            config.contributionDetails = [];
          }
          localStorage.setItem("custom_portfolio_cfg", JSON.stringify(config));
        }
      }
    } catch (err) {
      console.warn("Using local/default config:", err);
    }
  }

  renderPortfolio();

  if (config.autoSyncGithub && config.githubUsername) {
    await fetchGithubContributions(config.githubUsername);
  }

  if (isUnlocked) renderAllEditors();
}

async function publishGlobalConfig() {
  if (!isUnlocked) return;
  if (!JSONBIN_BIN_ID || JSONBIN_BIN_ID.includes("PASTE_YOUR")) {
    showToast("Add your JSONBin ID & Master Key in script.js first!");
    return;
  }

  const btn = $("publish-global-btn");
  const originalText = btn.textContent;
  btn.textContent = "Publishing globally...";
  btn.disabled = true;

  try {
    const res = await fetch(JSONBIN_URL, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Master-Key": JSONBIN_MASTER_KEY
      },
      body: JSON.stringify(config)
    });
    if (!res.ok) throw new Error("Publish failed");
    showToast("Published globally! Everyone sees your changes 🌐");
  } catch (err) {
    showToast("Error publishing — check your JSONBin keys.");
    console.error(err);
  } finally {
    btn.textContent = originalText;
    btn.disabled = false;
  }
}

// ============================================================
// RENDER PUBLIC PORTFOLIO
// ============================================================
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
      if (info.notes && info.notes.length > 0) {
        tooltip += `\n${info.notes.slice(0, 4).join("\n")}\n(Click to inspect files)`;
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
  $("cta-headline").textContent = config.ctaHeadline;
  $("cta-primary-btn").href = config.calLink;
  $("cta-email-btn").href = `mailto:${config.email}`;
  $("footer-email-link").href = `mailto:${config.email}`;
  $("footer-email-link").textContent = config.email;
  $("footer-last-updated").textContent = config.lastUpdated;
  $("fun-fact").textContent = config.funFact;
  $("archive-count").textContent = config.archiveTotalCount;

  renderContributionGrid();

  // Marquee Days Calculation
  const lastDate = new Date(config.lastUpdated);
  const diffDays = Math.max(0, Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24)));
  const dayText = isNaN(diffDays) ? "?" : diffDays;
  const itemHTML = `<span>i haven't updated this sh*t in a while, ${dayText} days since i last touched this. ✎</span>`;
  $("marquee-track").innerHTML = itemHTML.repeat(10);

  // Featured Projects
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

  // Archived Projects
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

  // Experience Timeline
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

  // Testimonials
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

  // Scrapbook
  $("scrapbook-grid").innerHTML = config.scrapbook.map(s => `
    <div class="polaroid">
      <div class="polaroid-img" style="background: ${s.gradient};">
        <span style="opacity:0.85;">[ snapshot ]</span>
        <span style="margin-top:4px; font-weight:700;">${s.subtext}</span>
      </div>
      <div class="polaroid-caption">${s.caption}</div>
    </div>
  `).join("");

  // Socials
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
  $("cfg-email").value = config.email;
  $("cfg-cal").value = config.calLink;
  $("cfg-cta").value = config.ctaHeadline;
  $("cfg-updated").value = config.lastUpdated;
  $("cfg-accent").value = config.accentColor;
  $("cfg-bio").value = config.bioHTML;
  $("cfg-fact").value = config.funFact;
  $("cfg-archive-count").value = config.archiveTotalCount;

  renderContribEditorGrid();

  // Socials Repeater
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

  // Featured Projects Repeater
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

  // Archived Projects Repeater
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

  // Experience Repeater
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

  // Testimonials Repeater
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

  // Scrapbook Repeater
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
  "go ship something!",
  "ipswich calling ☕",
  "stop poking me lol",
  "locked in 24/7"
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
  const ctx = canvas.getContext("2d");
  let drawing = false;
  let strokeColor = "#18181B";

  ctx.lineWidth = 3.5;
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
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  }

  function moveDraw(e) {
    if (!drawing) return;
    e.preventDefault();
    const pos = getPos(e);
    ctx.strokeStyle = strokeColor;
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

  document.querySelectorAll(".swatch").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".swatch").forEach(s => s.classList.remove("active"));
      btn.classList.add("active");
      strokeColor = btn.dataset.color;
    });
  });

  $("wall-clear-btn").addEventListener("click", () => ctx.clearRect(0, 0, canvas.width, canvas.height));
  $("wall-save-btn").addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = "my-wall-sketch.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Saved sketch as PNG!");
  });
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

  $("copy-email-btn").addEventListener("click", () => {
    navigator.clipboard.writeText(config.email);
    showToast(`Copied ${config.email}`);
  });

  $("wall-toggle-btn").addEventListener("click", () => $("wall-drawer").classList.toggle("open"));

  // Click Contribution Square to Inspect Changed Repo & Files
  $("contrib-grid").addEventListener("click", (e) => {
    const cell = e.target.closest(".contrib-cell");
    if (!cell) return;
    const info = (config.contributionDetails || [])[Number(cell.dataset.dayIdx)];
    if (info) openContributionModal(info);
  });

  // Full Testimonial Modal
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

  // Secret Keyboard Easter Egg ("67")
  window.addEventListener("keydown", (e) => {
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

  // Customizer Open / Close / Password Gate
  $("open-customizer-btn").addEventListener("click", () => {
    updateLockStateUI();
    $("customizer-panel").classList.add("open");
    if (!isUnlocked) $("owner-password-input").focus();
  });

  $("close-customizer-btn").addEventListener("click", () => {
    $("customizer-panel").classList.remove("open");
  });

  $("customizer-lock-view").addEventListener("submit", (e) => {
    e.preventDefault();
    const entered = $("owner-password-input").value;
    if (entered === ADMIN_PASSWORD) {
      isUnlocked = true;
      sessionStorage.setItem("portfolio_owner_unlocked", "true");
      $("owner-password-input").value = "";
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
    updateLockStateUI();
    showToast("Editor locked 🔒");
  });

  // Editor Tabs
  document.querySelectorAll(".editor-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".editor-tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      $(tab.dataset.tab).classList.add("active");
    });
  });

  // Buttonless Debounced GitHub Username Auto-Sync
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

  // Manual Contribution Grid Cell Clicks (Cycles 0 -> 1 -> 2 -> 3 -> 4 -> 0)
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

  // Single Profile Field Bindings (guarded by isUnlocked)
  const profileFields = [
    ["cfg-name", "name"],
    ["cfg-role", "role"],
    ["cfg-city", "city"],
    ["cfg-tz", "timezone"],
    ["cfg-email", "email"],
    ["cfg-cal", "calLink"],
    ["cfg-cta", "ctaHeadline"],
    ["cfg-updated", "lastUpdated"],
    ["cfg-accent", "accentColor"],
    ["cfg-bio", "bioHTML"],
    ["cfg-fact", "funFact"],
    ["cfg-archive-count", "archiveTotalCount"]
  ];

  profileFields.forEach(([elId, key]) => {
    $(elId).addEventListener("input", (e) => {
      if (!isUnlocked) return;
      config[key] = key === "archiveTotalCount" ? Number(e.target.value) : e.target.value;
      saveConfig();
    });
  });

  // Repeater Live Input Delegation (Socials, Projects, Experience, Testimonials, Scrapbook)
  $("customizer-editor-view").addEventListener("input", (e) => {
    if (!isUnlocked) return;
    const { arr, idx, key } = e.target.dataset;
    if (!arr || idx === undefined || !key) return;
    const val = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    config[arr][Number(idx)][key] = val;
    saveConfig();
  });

  // Add Item Buttons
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

  // Delete Repeater Item Delegation
  $("customizer-editor-view").addEventListener("click", (e) => {
    const delBtn = e.target.closest(".delete-item-btn");
    if (!delBtn || !isUnlocked) return;
    const { delType, delIdx } = delBtn.dataset;
    config[delType].splice(Number(delIdx), 1);
    saveConfig();
    renderAllEditors();
  });

  // Publish Globally, Copy Config & Reset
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
setupDrawingWall();
bindEvents();
updateLockStateUI();
