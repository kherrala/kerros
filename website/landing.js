/** Shared, framework-free behavior for the development entry and the published manual home. */

const DSL_EXAMPLES = {
  castle: {
    caption: 'Olavinlinna · Savonlinna (1475)',
    badge: 'real island footprint · 4 storeys',
    source: `project "Olavinlinna · Savonlinna (1475)" {
  origin (28.9011, 61.8639, -21.38)
  basemap map
  city-buildings off
  lighting day
  view 3d
  initial site
}

building olavinlinna "Olavinlinna" exterior limestone

template bell_tower(prefix, label) {
  wall "{prefix}_chord" (-28.5, 23) (-14.5, 23) thickness 1.1m material stone
  wall "{prefix}_arc" (-28.5, 23) arc (-14.5, 23)
    radius 7.8m cw major segments 28 thickness 1.1m material stone
  room "{prefix}_tower" "{label}" enclose (-21.5, 26.4) material stone
  door on "{prefix}_chord" at 50% width 1.3m
}

floor ground "Courtyard Level" elevation 0m height 5.0m {
  use bell_tower("g", "Kellotorni")
  stair bell_stair at (-21.5, 27.5) size 3.4m x 3.4m model spiral serves [ground..towers]
  room palace "Linnantupa" at (-12.5, 9.5) size 20.5m x 20m material stone
  room bastion "Paksu bastioni" polygon (32.5, -24.5) (39.5, -31) (52.5, -27) (47, -11) (35.5, -11)
  door between palace and bastion width 1.6m swing into bastion
}

roof on olavinlinna floor towers color "#2e3844" {
  cone at (-21.5, 26.44) radius 9.2m eave 18.35m peak 28.8m segments 32
  section at (-13.4, 8.6) size 22.3m x 21.8m ridge (-10.5, 19.5) (6.5, 19.5) eave 14.15m peak 20.2m
}

expect total.area >= 7000m2
expect all-reachable
expect lint-clean`,
    metrics: [
      ['Net area', '7,280 m²'],
      ['Round towers', '3 × 28-seg'],
      ['Roof sections', '14 cones & gables'],
    ],
    checks: ['all-reachable', 'lint-clean', 'total.area >= 7000m2'],
    svg: `<svg viewBox="0 0 360 250" role="img" aria-label="Olavinlinna castle compiled floor plan with three round towers, courtyard, and star bastions">
      <defs>
        <pattern id="lp-grid-castle" width="15" height="15" patternUnits="userSpaceOnUse">
          <path d="M 15 0 L 0 0 0 15" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="0.6"/>
        </pattern>
      </defs>
      <rect width="360" height="250" fill="url(#lp-grid-castle)"/>
      <polygon points="84,116 254,116 268,162 246,192 98,192 78,154" fill="var(--lp-plan-fill)" opacity="0.65"/>
      <path d="M 48 92 A 24 24 0 1 1 88 92 L 128 92 A 24 24 0 1 1 168 92 L 246 92 A 24 24 0 1 1 286 92 L 304 150 L 292 198 L 252 214 L 184 202 L 154 226 L 116 204 L 62 186 L 34 134 Z M 94 114 L 246 114 L 258 164 L 236 184 L 112 184 L 92 150 Z" fill="var(--lp-poche)" fill-rule="evenodd" stroke="var(--lp-poche)" stroke-width="0.6" stroke-linejoin="round"/>
      <circle cx="68" cy="78" r="10" fill="var(--lp-paper)" stroke="var(--lp-ink)" stroke-width="1"/>
      <circle cx="148" cy="78" r="10" fill="var(--lp-paper)" stroke="var(--lp-ink)" stroke-width="1"/>
      <circle cx="266" cy="78" r="10" fill="var(--lp-paper)" stroke="var(--lp-ink)" stroke-width="1"/>
      <circle cx="68" cy="78" r="2.2" fill="var(--lp-accent)"/>
      <circle cx="148" cy="78" r="2.2" fill="var(--lp-accent)"/>
      <circle cx="266" cy="78" r="2.2" fill="var(--lp-accent)"/>
      <text x="176" y="152" text-anchor="middle" fill="var(--lp-ink)" font-size="11" font-weight="600">Iso linnanpiha</text>
      <text x="176" y="165" text-anchor="middle" fill="var(--lp-muted)" font-size="8.5" class="lp-svg-dim">Open Courtyard · 0.0 m</text>
      <text x="68" y="42" text-anchor="middle" fill="var(--lp-muted)" font-size="8" class="lp-svg-dim">Kijlin torni</text>
      <text x="148" y="42" text-anchor="middle" fill="var(--lp-muted)" font-size="8" class="lp-svg-dim">Kellotorni</text>
      <text x="266" y="42" text-anchor="middle" fill="var(--lp-muted)" font-size="8" class="lp-svg-dim">Kirkkotorni</text>
      <text x="278" y="228" text-anchor="middle" fill="var(--lp-muted)" font-size="8" class="lp-svg-dim">Paksu bastioni</text>
      <text x="144" y="241" text-anchor="middle" fill="var(--lp-muted)" font-size="8" class="lp-svg-dim">Pikkuportin bastioni</text>
    </svg>`,
  },
  grid: {
    caption: 'Nordic Courtyard Studio',
    badge: 'structural grid · relationship doors',
    source: `project "Nordic Courtyard Studio" {
  origin (24.942, 60.168)
  facing south
  basemap plan
  lighting day
  view 3d
}

building main "Studio" exterior brick

floor ground "Ground Floor" elevation 0m height 3.4m {
  grid x [0, 6m, 11m] y [0, 4.5m, 8.5m]

  room studio "Main Studio" grid (0..1, 0..2) material oak
  room kitchen "Kitchen" grid (1..2, 1..2) material tile
  room bath "Bath" grid (1..2, 0..1) material tile

  door between studio and kitchen width 1.2m swing into kitchen
  door between studio and bath width 0.9m swing into bath
  door entry "Entry" on studio.south at 50% width 1.2m type double swing into studio

  window on studio.north at 35% width 2.2m sill 0.9m
  window on studio.north at 72% width 2.2m sill 0.9m
  fixture dining "Work Table" in studio against north at 50% size 2.6m x 1.1m
}

expect all-reachable
expect lint-clean profile residential
expect studio.area >= 48m2`,
    metrics: [
      ['Net area', '93.5 m²'],
      ['Grid axes', '3 × 3'],
      ['Exterior', 'Brick · lime mortar'],
    ],
    checks: ['all-reachable', 'lint-clean (residential)', 'studio.area >= 48m2'],
    svg: `<svg viewBox="0 0 360 250" role="img" aria-label="Grid-aligned architectural studio floor plan with structural axes A B C and 1 2 3">
      <g stroke="var(--lp-accent)" stroke-opacity="0.35" stroke-width="0.8" stroke-dasharray="4 3">
        <line x1="60" y1="24" x2="60" y2="218"/>
        <line x1="196" y1="24" x2="196" y2="218"/>
        <line x1="304" y1="24" x2="304" y2="218"/>
        <line x1="36" y1="48" x2="328" y2="48"/>
        <line x1="36" y1="126" x2="328" y2="126"/>
        <line x1="36" y1="204" x2="328" y2="204"/>
      </g>
      <g fill="var(--lp-accent)" font-size="8.5" class="lp-svg-dim">
        <circle cx="60" cy="18" r="8" fill="none" stroke="var(--lp-accent)" stroke-width="0.9"/><text x="60" y="21" text-anchor="middle">A</text>
        <circle cx="196" cy="18" r="8" fill="none" stroke="var(--lp-accent)" stroke-width="0.9"/><text x="196" y="21" text-anchor="middle">B</text>
        <circle cx="304" cy="18" r="8" fill="none" stroke="var(--lp-accent)" stroke-width="0.9"/><text x="304" y="21" text-anchor="middle">C</text>
      </g>
      <rect x="60" y="48" width="136" height="156" fill="var(--lp-plan-fill-alt)"/>
      <rect x="196" y="48" width="108" height="156" fill="var(--lp-plan-fill)"/>
      <path d="M 55 43 H 309 V 209 H 55 Z M 65 53 V 199 H 191 V 53 Z M 201 53 V 121 H 299 V 53 Z M 201 131 V 199 H 299 V 131 Z" fill="var(--lp-poche)" fill-rule="evenodd" stroke-linejoin="round"/>
      <rect x="190" y="76" width="12" height="24" fill="var(--lp-paper)"/>
      <line x1="201" y1="76" x2="224" y2="76" stroke="var(--lp-ink)" stroke-width="1.3"/>
      <path d="M 201 100 A 24 24 0 0 0 224 76" fill="none" stroke="var(--lp-accent)" stroke-width="1" stroke-dasharray="3 2"/>
      <rect x="190" y="152" width="12" height="20" fill="var(--lp-paper)"/>
      <line x1="201" y1="152" x2="220" y2="152" stroke="var(--lp-ink)" stroke-width="1.3"/>
      <path d="M 201 172 A 20 20 0 0 0 220 152" fill="none" stroke="var(--lp-accent)" stroke-width="1" stroke-dasharray="3 2"/>
      <rect x="114" y="198" width="28" height="12" fill="var(--lp-paper)"/>
      <path d="M 128 198 A 14 14 0 0 0 114 184 M 128 198 A 14 14 0 0 1 142 184" fill="none" stroke="var(--lp-accent)" stroke-width="1" stroke-dasharray="3 2"/>
      <rect x="92" y="64" width="68" height="22" rx="2" fill="var(--lp-paper)" stroke="var(--lp-muted)" stroke-width="1"/>
      <g stroke="var(--lp-accent)" stroke-width="1.5">
        <line x1="88" y1="48" x2="124" y2="48"/>
        <line x1="142" y1="48" x2="176" y2="48"/>
      </g>
      <text x="128" y="130" text-anchor="middle" fill="var(--lp-ink)" font-size="11" font-weight="600">Main Studio</text>
      <text x="128" y="143" text-anchor="middle" fill="var(--lp-muted)" font-size="8.5" class="lp-svg-dim">51.0 m² · oak</text>
      <text x="250" y="88" text-anchor="middle" fill="var(--lp-ink)" font-size="10.5" font-weight="600">Kitchen</text>
      <text x="250" y="100" text-anchor="middle" fill="var(--lp-muted)" font-size="8.5" class="lp-svg-dim">20.0 m²</text>
      <text x="250" y="166" text-anchor="middle" fill="var(--lp-ink)" font-size="10.5" font-weight="600">Bath</text>
      <text x="250" y="178" text-anchor="middle" fill="var(--lp-muted)" font-size="8.5" class="lp-svg-dim">22.5 m²</text>
      <text x="182" y="232" text-anchor="middle" fill="var(--lp-muted)" font-size="8.5" class="lp-svg-dim">11.00 m × 8.50 m</text>
    </svg>`,
  },
  house: {
    caption: 'Two-Storey Villa · Floor Inheritance',
    badge: 'extends ground · loops & roof',
    source: `project "Timber Courtyard Villa" {
  origin (24.942, 60.168)
  basemap plan
  view 3d
  initial site
}

building villa "Villa" exterior timber

floor ground "Ground Floor" elevation 0m height 3.0m code "1" {
  room living "Living & Dining" at (0, 0) size 8m x 6m material oak
  room study "Study" right-of living size 4m x 6m material oak
  opening between living and study at 50% width 2.2m
  door entry on living.south at 35% width 1.1m swing into living
  stair main_stair "Stair" in living against west at 50% size 2.2m x 3.2m model switchback serves [ground, upper]

  for i in 1..3 {
    window on living.north at (i * 25)% width 1.4m sill 0.9m
  }
}

floor upper "Upper Floor" extends ground elevation 3.0m height 2.9m code "2" {
  room gallery "Gallery" at (0, 0) size 8m x 6m material oak
  room master "Primary Suite" right-of gallery size 4m x 6m material carpet
  door between gallery and master width 1.0m swing into master
}

roof on villa floor upper color "#3b4554" {
  section at (-0.6, -0.6) size 13.2m x 7.2m ridge (0.8, 3.0) (11.2, 3.0) eave 6.05m peak 8.6m
}

expect connected ground.living and upper.master
expect all-reachable
expect lint-clean`,
    metrics: [
      ['Floors', '2 (extends)'],
      ['Total area', '144.0 m²'],
      ['Roof peak', '8.60 m'],
    ],
    checks: ['connected ground.living ↔ upper.master', 'all-reachable', 'lint-clean'],
    svg: `<svg viewBox="0 0 360 250" role="img" aria-label="Two-storey timber villa cutaway showing inherited floor stack, switchback stair, and gabled roof">
      <g transform="translate(0, 8)">
        <polygon points="48,162 214,126 312,158 146,194" fill="var(--lp-plan-fill-alt)" stroke="var(--lp-poche)" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="154" y1="139" x2="252" y2="171" stroke="var(--lp-poche)" stroke-width="1.6" stroke-dasharray="4 3"/>
        <polygon points="48,112 214,76 312,108 146,144" fill="var(--lp-plan-fill)" fill-opacity="0.92" stroke="var(--lp-poche)" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="154" y1="89" x2="252" y2="121" stroke="var(--lp-poche)" stroke-width="2"/>
        <line x1="48" y1="112" x2="48" y2="162" stroke="var(--lp-poche)" stroke-width="1.5"/>
        <line x1="146" y1="144" x2="146" y2="194" stroke="var(--lp-poche)" stroke-width="1.5"/>
        <line x1="312" y1="108" x2="312" y2="158" stroke="var(--lp-poche)" stroke-width="1.5"/>
        <polygon points="42,74 214,36 318,70 146,108" fill="var(--lp-accent)" fill-opacity="0.14" stroke="var(--lp-accent)" stroke-width="1.6" stroke-linejoin="round"/>
        <line x1="94" y1="54" x2="266" y2="54" stroke="var(--lp-accent)" stroke-width="1.8"/>
        <line x1="42" y1="74" x2="94" y2="54" stroke="var(--lp-accent)" stroke-width="1.3"/>
        <line x1="146" y1="108" x2="94" y2="54" stroke="var(--lp-accent)" stroke-width="1.3"/>
        <line x1="214" y1="36" x2="266" y2="54" stroke="var(--lp-accent)" stroke-width="1.3"/>
        <line x1="318" y1="70" x2="266" y2="54" stroke="var(--lp-accent)" stroke-width="1.3"/>
        <path d="M 96 154 L 116 149 L 116 106 L 96 111" fill="none" stroke="var(--lp-brick)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="106" cy="151" r="3" fill="var(--lp-brick)"/>
        <circle cx="106" cy="108" r="3" fill="var(--lp-brick)"/>
        <text x="34" y="164" text-anchor="end" fill="var(--lp-muted)" font-size="8.5" class="lp-svg-dim">L1</text>
        <text x="34" y="114" text-anchor="end" fill="var(--lp-muted)" font-size="8.5" class="lp-svg-dim">L2</text>
        <text x="34" y="72" text-anchor="end" fill="var(--lp-accent)" font-size="8.5" class="lp-svg-dim">ROOF</text>
        <text x="180" y="220" text-anchor="middle" fill="var(--lp-muted)" font-size="8.5" class="lp-svg-dim">floor upper extends ground · switchback shaft linked</text>
      </g>
    </svg>`,
  },
};

function highlightDsl(source) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const kw =
    /\b(project|building|floor|site|roof|cone|section|room|wall|door|window|opening|fixture|stair|elevator|portal|zone|template|use|for|in|if|else|let|grid|expect|between|and|on|at|extends|arc|cw|ccw|major|minor|segments|polygon|enclose|serves|right-of|left-of|above|below|against|swing|into|all-reachable|lint-clean|connected)\b/g;
  const prop =
    /\b(origin|facing|basemap|city-buildings|lighting|view|initial|exterior|elevation|height|code|size|width|depth|radius|thickness|material|model|type|sill|eave|peak|ridge|color|profile)\b/g;
  return source
    .split('\n')
    .map(line => {
      const commentIdx = line.indexOf('#');
      const head = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
      const tail = commentIdx >= 0 ? `<span class="tk-cmt">${esc(line.slice(commentIdx))}</span>` : '';
      const tokens = [];
      let safe = esc(head).replace(/"([^"]*)"/g, m => {
        tokens.push(`<span class="tk-str">${m}</span>`);
        return `\u0000${tokens.length - 1}\u0000`;
      });
      safe = safe
        .replace(kw, '<span class="tk-kw">$1</span>')
        .replace(prop, '<span class="tk-prop">$1</span>')
        .replace(/\b(-?\d+(?:\.\d+)?(?:m2|cm|mm|m|%|deg)?)\b/g, '<span class="tk-num">$1</span>');
      safe = safe.replace(/\u0000(\d+)\u0000/g, (_, idx) => tokens[Number(idx)]);
      return safe + tail;
    })
    .join('\n');
}

const CHECK_ICON =
  '<svg viewBox="0 0 14 14" width="12" height="12" fill="none" aria-hidden="true"><path d="M2.8 7.3L5.6 10.1L11.2 4.3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function mountLanding() {
  const root = document.querySelector('.landing');
  if (!root) return () => {};
  const theme = root.querySelector('.lp-theme');
  const applyTheme = dark => {
    document.documentElement.classList.toggle('dark', dark);
    theme?.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    theme?.setAttribute('aria-pressed', String(dark));
  };
  try {
    const saved = localStorage.getItem('kerros:dark');
    applyTheme(saved === null ? matchMedia('(prefers-color-scheme: dark)').matches : saved === '1');
  } catch {
    applyTheme(false);
  }
  const toggle = () => {
    const dark = !document.documentElement.classList.contains('dark');
    applyTheme(dark);
    try {
      localStorage.setItem('kerros:dark', dark ? '1' : '0');
    } catch {
      /* storage is optional */
    }
  };
  theme?.addEventListener('click', toggle);

  // Interactive Floorplan DSL workbench
  const workbench = root.querySelector('[data-dsl-workbench]');
  const tabs = [...root.querySelectorAll('[data-dsl-tab]')];
  const codeEl = root.querySelector('[data-dsl-code]');
  const linesEl = root.querySelector('[data-dsl-lines]');
  const svgEl = root.querySelector('[data-dsl-svg]');
  const captionEl = root.querySelector('[data-dsl-caption]');
  const badgeEl = root.querySelector('[data-dsl-badge]');
  const metricsEl = root.querySelector('[data-dsl-metrics]');
  const checksEl = root.querySelector('[data-dsl-checks]');
  const copyBtn = root.querySelector('[data-dsl-copy]');
  const panelEl = root.querySelector('#panel-dsl');
  let activeKey = 'castle';
  let copyTimer = 0;

  const renderExample = key => {
    const ex = DSL_EXAMPLES[key];
    if (!ex || !codeEl || !linesEl || !svgEl) return;
    activeKey = key;
    for (const tab of tabs) {
      const selected = tab.dataset.dslTab === key;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && panelEl) panelEl.setAttribute('aria-labelledby', tab.id);
    }
    const lineCount = ex.source.split('\n').length;
    linesEl.innerHTML = Array.from({ length: lineCount }, (_, i) => `<div>${i + 1}</div>`).join('');
    codeEl.innerHTML = highlightDsl(ex.source);
    if (captionEl) captionEl.textContent = ex.caption;
    if (badgeEl) badgeEl.textContent = ex.badge;
    svgEl.innerHTML = ex.svg;
    if (metricsEl) {
      metricsEl.innerHTML = ex.metrics.map(([k, v]) => `<div><span>${k}</span><strong>${v}</strong></div>`).join('');
    }
    if (checksEl) {
      checksEl.innerHTML = ex.checks
        .map(label => `<span class="lp-check-pill">${CHECK_ICON}${label}</span>`)
        .join('');
    }
  };

  const onTabClick = e => {
    const key = e.currentTarget.dataset.dslTab;
    if (key) renderExample(key);
  };
  const onTabKey = e => {
    const idx = tabs.indexOf(e.currentTarget);
    if (idx < 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      next.focus();
      renderExample(next.dataset.dslTab);
    }
  };
  const onCopy = async () => {
    const ex = DSL_EXAMPLES[activeKey];
    if (!ex || !copyBtn) return;
    const label = copyBtn.querySelector('span');
    try {
      await navigator.clipboard.writeText(ex.source);
      if (label) label.textContent = 'Copied';
      clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        if (label) label.textContent = 'Copy DSL';
      }, 1600);
    } catch {
      if (label) label.textContent = 'Copy failed';
    }
  };

  if (workbench) {
    for (const tab of tabs) {
      tab.addEventListener('click', onTabClick);
      tab.addEventListener('keydown', onTabKey);
    }
    copyBtn?.addEventListener('click', onCopy);
    renderExample('castle');
  }

  // Video showcases
  const videos = [...root.querySelectorAll('video')];
  const mediaBase = import.meta.env.VITE_MEDIA_BASE_URL?.trim().replace(/\/+$/, '');
  for (const video of videos) {
    const source = video.querySelector('source[data-media-file]');
    if (mediaBase && source) {
      source.src = `${mediaBase}/${source.dataset.mediaFile}`;
      video.load();
    } else {
      video.controls = false;
    }
  }
  if (!mediaBase) root.querySelector('.lp-recording-note')?.setAttribute('hidden', '');
  const playing = e => {
    for (const video of videos) if (video !== e.target) video.pause();
  };
  for (const video of videos) video.addEventListener('play', playing);

  return () => {
    theme?.removeEventListener('click', toggle);
    clearTimeout(copyTimer);
    for (const tab of tabs) {
      tab.removeEventListener('click', onTabClick);
      tab.removeEventListener('keydown', onTabKey);
    }
    copyBtn?.removeEventListener('click', onCopy);
    for (const video of videos) {
      video.removeEventListener('play', playing);
      video.pause();
    }
  };
}
