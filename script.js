(() => {
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // Smooth scroll for internal links
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href^='#']");
    if (!a) return;
    const id = a.getAttribute("href");
    if (!id || id === "#") return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    // "Über uns" und Logo: ganz nach oben
    if (id === "#top" || id === "#about") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    // Abschnitt knapp unter dem festen Header anzeigen
    const bar = document.querySelector(".topbar");
    const offset = (bar ? bar.offsetHeight : 0) + 16;
    const y = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  });

  const toast = document.getElementById("toast");
  let toastTimer = null;

  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1700);
  }

  // Demo buttons (Media)
  document.querySelectorAll("[data-toast]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      showToast(btn.getAttribute("data-toast") || "OK");
    });
  });

  // Copy discord link
  const copyBtn = document.getElementById("copyDiscord");
  const hint = document.getElementById("copyHint");

  function getDiscordLink() {
    // Reads from the top button (single source of truth)
    const top = document.getElementById("discordTop");
    return top ? top.getAttribute("href") : "";
  }

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const link = getDiscordLink();
      try {
        await navigator.clipboard.writeText(link || "");
        if (hint) hint.textContent = "Discord-Link kopiert ✅";
        showToast("Discord-Link kopiert ✅");
      } catch {
        if (hint) hint.textContent = "Kopieren nicht möglich — Link manuell kopieren.";
        showToast("Kopieren nicht möglich.");
      }
      setTimeout(() => { if (hint) hint.textContent = ""; }, 2000);
    });
  }
})();
// ===== Wallpaper Gallery (mit Pagination) =====
const grid = document.getElementById("wallpaperGrid");
const filterButtons = document.querySelectorAll("[data-filter]");

let wallpapers = [];
let activeFilter = "all";

// Pagination
function getPageSize(){
  return window.innerWidth <= 768 ? 3 : 6;
}

let currentPage = 1;

// Pagination UI Container (wird automatisch unter dem Grid erstellt)
let pager = document.getElementById("wallpaperPager");
if (!pager && grid) {
  pager = document.createElement("div");
  pager.id = "wallpaperPager";
  pager.className = "wallPager";
  grid.insertAdjacentElement("afterend", pager);
}

function getFilteredWallpapers() {
  return wallpapers.filter(w => {
    if (activeFilter === "all") return true;
    if (activeFilter.startsWith("brand:")) return w.brand === activeFilter.slice(6);
    return w.tag === activeFilter;
  });
}

function renderPager(totalItems) {
  if (!pager) return;

  const pageSize = getPageSize();
const totalPages = Math.ceil(totalItems / pageSize);


  // Wenn <= 1 Seite, Pager ausblenden
  if (totalPages <= 1) {
    pager.innerHTML = "";
    pager.style.display = "none";
    return;
  }

  pager.style.display = "flex";

  const prevDisabled = currentPage <= 1 ? "disabled" : "";
  const nextDisabled = currentPage >= totalPages ? "disabled" : "";

  // Numbers
  let nums = "";
  for (let i = 1; i <= totalPages; i++) {
    const active = i === currentPage ? "is-active" : "";
    nums += `<button class="btn btn--chip ${active}" data-page="${i}">${i}</button>`;
  }

  pager.innerHTML = `
    <button class="btn btn--chip" data-action="prev" ${prevDisabled}>←</button>
    <div class="wallPager__nums">${nums}</div>
    <button class="btn btn--chip" data-action="next" ${nextDisabled}>→</button>
  `;

  // Events
  pager.querySelectorAll("[data-page]").forEach(b => {
    b.addEventListener("click", () => {
      currentPage = Number(b.dataset.page);
      renderWallpapers();
      // optional: nach oben zum Grid scrollen
      grid?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  pager.querySelector("[data-action='prev']")?.addEventListener("click", () => {
    if (currentPage > 1) {
      currentPage--;
      renderWallpapers();
      grid?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  pager.querySelector("[data-action='next']")?.addEventListener("click", () => {
    if (currentPage < totalPages) {
      currentPage++;
      renderWallpapers();
      grid?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

function renderWallpapers() {
  if (!grid) return;

  grid.innerHTML = "";

  const filtered = getFilteredWallpapers();

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="panel card">
        <h3>Keine Wallpapers</h3>
      </div>
    `;
    renderPager(0);
    return;
  }

  const pageSize = getPageSize();
const totalPages = Math.ceil(filtered.length / pageSize);
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * pageSize;
const pageItems = filtered.slice(start, start + pageSize);

  function isNewWallpaper(dateStr){
  if(!dateStr) return false;

  const added = new Date(dateStr);
  const now = new Date();

  const diffDays = (now - added) / (1000 * 60 * 60 * 24);

  return diffDays <= 7; // 7 Tage = neu
}


  pageItems.forEach(w => {
    const url = `assets/wallpapers/${w.file}`;

    const item = document.createElement("div");
    item.className = "wallItem";

  const isNew = isNewWallpaper(w.date);

item.innerHTML = `
  <div class="wallThumbWrap">
    <button class="wallThumbBtn js-preview" type="button"
            data-src="${url}" data-title="${w.title}">
      <img class="wallThumb" src="${url}" alt="${w.title}" loading="lazy">
    </button>
    ${isNew ? `<span class="badge-new">NEU</span>` : ""}
  </div>

  <div class="wallMeta">
    <div>
      <h4>${w.title}</h4>
      <div class="small">${w.tag} • ${w.resolution}</div>
    </div>

    <div class="wallBtns">
      <button class="btn js-preview" type="button"
              data-src="${url}" data-title="${w.title}">
        Preview
      </button>
      <a class="btn btn--primary" href="${url}" download>Download</a>
    </div>
  </div>
`;


    grid.appendChild(item);
  });

  renderPager(filtered.length);
}

async function loadWallpapers() {
  try {
    const res = await fetch("assets/wallpapers/wallpapers.json", { cache: "no-store" });
    wallpapers = await res.json();
    currentPage = 1;
    renderWallpapers();
  } catch (e) {
    if (grid) {
      grid.innerHTML = `
        <div class="panel card">
          <h3>Fehler</h3>
          <p class="small">Wallpapers konnten nicht geladen werden.</p>
        </div>
      `;
    }
    renderPager(0);
  }
}

filterButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    filterButtons.forEach(b => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    activeFilter = btn.dataset.filter;

    // wichtig: beim Filterwechsel wieder Seite 1
    currentPage = 1;

    renderWallpapers();
  });
});

loadWallpapers();
// ===== Preview Modal =====
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".js-preview");
  if (!btn) return;

  const src = btn.dataset.src;
  const title = btn.dataset.title;

  openPreview(src, title);
});
function openPreview(src, title) {
  document.querySelector(".previewModal")?.remove();
  const modal = document.createElement("div");
  modal.className = "previewModal";

  modal.innerHTML = `
    <div class="previewOverlay"></div>
    <div class="previewContent">
      <button class="previewClose">✕</button>
      <img src="${src}" alt="${title}">
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector(".previewOverlay").onclick = () => modal.remove();
  modal.querySelector(".previewClose").onclick = () => modal.remove();
}

// Resize-Fix für Mobile (verhindert Zurückspringen auf Seite 1)
let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);

  resizeTimer = setTimeout(() => {
    const totalPages = Math.ceil(
      getFilteredWallpapers().length / getPageSize()
    );

    // Seite nur korrigieren, wenn sie ungültig wäre
    if (currentPage > totalPages) {
      currentPage = totalPages;
    }

    renderWallpapers();
  }, 200);
});

// Mail-Adresse dynamisch generieren (Spam-Schutz)
(() => {
  const user = "info";
  const domain = "bro-kartell.com";
  const email = `${user}@${domain}`;

  const btn = document.getElementById("mailBtn");
  if (btn) {
    btn.href = `mailto:${email}`;
  }
})();
// Mail für Impressum / Datenschutz
(() => {
  const user = "info";
  const domain = "bro-kartell.com";
  const email = `${user}@${domain}`;

  const btnLegal = document.getElementById("mailBtnLegal");
  if (btnLegal) {
    btnLegal.href = `mailto:${email}`;
  }
})();

/* Navigationsleiste unten wie in einer App (nur Handy, Aussehen in style.css unter „.appnav“).
   Welche Punkte: <body data-appnav="clan|games|pixelbro|fxbro">. Ohne das Attribut keine Leiste (z. B. Impressum).
   Auf den Test-Seiten (Ordner test/) zeigen die Links auf die anderen Test-Seiten. */
(function () {
  const page = document.body && document.body.dataset.appnav;
  const test = /\/test\//.test(location.pathname);
  const url = (real, t) => (test ? t : real);
  const P = { clan: url('index.html', 'test/start.html'), games: url('games.html', 'test/games.html'), pixelbro: url('pixel-bro.html', 'test/pixel-bro.html') };
  const I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    pad: '<path d="M6.5 6.5h11a4.5 4.5 0 0 1 4.4 3.6l1 5.2a2.7 2.7 0 0 1-4.6 2.4L16 15.5H8l-2.3 2.2a2.7 2.7 0 0 1-4.6-2.4l1-5.2a4.5 4.5 0 0 1 4.4-3.6z"/><path d="M7.5 9.5v4M5.5 11.5h4"/><circle cx="15.2" cy="12.6" r="1.25" fill="currentColor" stroke="none"/><circle cx="18" cy="10.2" r="1.25" fill="currentColor" stroke="none"/>',
    pixel: '<rect x="4" y="4" width="5" height="5"/><rect x="9" y="9" width="5" height="5"/><rect x="14" y="4" width="5" height="5"/><rect x="4" y="14" width="5" height="5"/><rect x="14" y="14" width="5" height="5"/>',
    wall: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    yt: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
    clan: '<circle cx="12" cy="7" r="3"/><path d="M6 20v-1a6 6 0 0 1 12 0v1"/><circle cx="4.5" cy="9.5" r="2"/><path d="M1.5 18a4 4 0 0 1 4.5-4"/><circle cx="19.5" cy="9.5" r="2"/><path d="M22.5 18a4 4 0 0 0-4.5-4"/>',
    down: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  };
  const NAV = {
    clan: [['home', 'Start', '#top'], ['wall', 'Wallpaper', '#media'], ['yt', 'YouTube', 'https://www.youtube.com/@Bro-Kartell'], ['pad', 'Studio', P.games]],
    games: [['home', 'Start', '#top'], ['pad', 'Spiele', '#first-strike'], ['pixel', 'Software', '#software'], ['clan', 'Clan', P.clan]],
    pixelbro: [['home', 'Start', '#top'], ['down', 'Download', '#downloads'], ['pad', 'Studio', P.games], ['clan', 'Clan', P.clan]],
    fxbro: [['home', 'Start', '#top'], ['down', 'Download', '#downloads'], ['pad', 'Studio', P.games], ['clan', 'Clan', P.clan]],
  };
  const items = NAV[page];
  if (!items) return;
  const nav = document.createElement('nav');
  nav.className = 'appnav'; nav.setAttribute('aria-label', 'App-Navigation');
  nav.innerHTML = items.map(([ic, label, href]) => {
    const ext = /^https?:/.test(href);
    return `<a href="${href}"${ext ? ' target="_blank" rel="noreferrer"' : ''}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[ic]}</svg><span>${label}</span></a>`;
  }).join('');
  document.body.appendChild(nav);
  document.body.classList.add('has-appnav');
  const links = [...nav.querySelectorAll('a')];
  const start = links[0];
  start.addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  // Orange markieren: „Start“ oben, ein Abschnitt (z. B. Wallpaper), sobald er im Bild ist
  const spots = links.filter((a) => a !== start && a.getAttribute('href').startsWith('#'))
    .map((a) => [a, document.querySelector(a.getAttribute('href'))]).filter(([, s]) => s);
  const mark = () => {
    let on = start;
    for (const [a, s] of spots) if (s.getBoundingClientRect().top < innerHeight * 0.45) on = a;
    links.forEach((a) => a.classList.toggle('on', a === on));
  };
  addEventListener('scroll', mark, { passive: true }); addEventListener('resize', mark); mark();
})();

/* Web-App: Service Worker (sw.js) – zeigt ohne Internet schon besuchte Seiten bzw. die Offline-Seite (offline.html).
   Gilt für die ganze Seite (seit 09.12.2026, von izec313 getestet). */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
}

/* Glas-Knöpfe: Lichtfleck folgt der Maus. Merkt sich die Position im Knopf als --px/--py, den Rest macht glas.css */
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener('pointermove', (e) => {
    const b = e.target.closest?.('.btn:not(.btn--chip)');
    if (!b) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty('--px', `${e.clientX - r.left}px`);
    b.style.setProperty('--py', `${e.clientY - r.top}px`);
  }, { passive: true });
  document.addEventListener('pointerout', (e) => {
    const b = e.target.closest?.('.btn:not(.btn--chip)');
    if (b && !b.contains(e.relatedTarget)) { b.style.removeProperty('--px'); b.style.removeProperty('--py'); }
  });
}
