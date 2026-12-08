/* Navigationsleiste unten (nur Handy, siehe appnav.css).
   Einbinden mit <script src="appnav.js" data-page="clan|games|pixelbro" defer></script>
   Auf den Test-Seiten (test-*.html) zeigen die Links auf die anderen Test-Seiten. */
(function () {
  const me = document.currentScript || document.querySelector('script[data-page]');
  const page = me && me.dataset.page;
  const test = /^test-/.test(location.pathname.split('/').pop());
  const url = (real, t) => (test ? t : real);
  const P = { clan: url('index.html', 'test-start.html'), games: url('games.html', 'test-games.html'), pixelbro: url('pixel-bro.html', 'test-pixelbro.html') };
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
    games: [['home', 'Start', '#top'], ['pad', 'Spiele', '#first-strike'], ['clan', 'Clan', P.clan], ['pixel', 'Pixel Bro', P.pixelbro]],
    pixelbro: [['home', 'Start', '#top'], ['down', 'Download', '#downloads'], ['clan', 'Clan', P.clan], ['pad', 'Studio', P.games]],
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
