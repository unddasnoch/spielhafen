/*!
 * snowflakes.js – Comic-Schneefall mit Schneedecke, Schneemann und Schnee auf Kästen
 * Ersatz für hcodes/snowflakes (gleiche Einbindung, gleiche Methoden), ohne Abhängigkeiten.
 *
 * Einbindung (wie bisher):
 *   <script src="//www.data-load.me/misc/snowflake/snowflakes.min.js"></script>
 *   <script> var sf = new Snowflakes({ color: "#ffffff", minSize: 4, maxSize: 5 }); </script>
 *
 * Das Skript darf im <head> (document.body fehlt noch -> wartet auf DOMContentLoaded)
 * oder irgendwo im <body> geladen werden.
 *
 * Öffentliche API (kompatibel):
 *   new Snowflakes(optionen)   startet sofort
 *   sf.start() / sf.stop()     Animation fortsetzen / anhalten (letztes Bild bleibt stehen)
 *   sf.show() / sf.hide()      Effekt ein-/ausblenden (ausgeblendet wird nichts berechnet)
 *   sf.destroy()               alles entfernen (Canvas, Schalter, Listener)
 *   Snowflakes.hasSupport()    true, wenn Canvas 2D und requestAnimationFrame vorhanden sind
 *
 * Optionen (alle optional):
 *   color      Grundfarbe des Schnees (Standard "#ffffff")
 *   minSize,   Durchmesser-Bereich (px) einer Flocke in mittlerer Tiefe. Ferne Flocken werden
 *   maxSize    kleiner (bis ca. 0,45x), nahe größer (bis ca. 2x). Standard 4 / 7.
 *   count      Anzahl Flocken. Ohne Angabe automatisch nach Fenstergröße (mobil weniger).
 *   speed      Fallgeschwindigkeit, Faktor (Standard 1)
 *   wind       true/false oder Faktor (Standard 1 = sanfter, langsam wechselnder Wind)
 *   zIndex     z-index des Canvas (Standard 9998), der Schalter liegt eins darüber
 *   snowman    Schneemann anzeigen (Standard true)
 *   accumulate Schnee bleibt liegen (Standard true)
 *   maxDrift   max. Höhe der Schneedecke in px (Standard 90, unter 700 px Breite 50)
 *   toggle     schwebender Schalter „Schnee aus/an“ unten links (Standard false = unsichtbar)
 *   storm      Schneesturm alle n Sekunden (Standard 300, false/0 = aus). Der Sturm verteilt die
 *              Schneedecke neu (Dünen statt Schiebehaufen); der Schneemann stemmt sich derweil
 *              gegen den Wind. Der Zeitpunkt wird seitenübergreifend
 *              in localStorage gemerkt (auch über mehrere Tabs nur ein Sturm pro Intervall).
 *
 * Im Forum eingebauter Schalter:
 *   Jedes Element mit dem Attribut data-snow-toggle schaltet den Schnee per Klick aus/an
 *   (Wahl bleibt in localStorage, wirkt in allen Tabs). Das Skript setzt darauf
 *   aria-pressed, title/aria-label und die Klasse is-snowOff, auf <html> die Klasse
 *   sf-snow-off; ein Kindelement mit data-snow-label bekommt den Text „Schnee: an/aus“.
 *   Eigene Tooltip-Texte (z. B. je Sprache): data-snow-title-on / data-snow-title-off.
 *   Ohne ein solches Element auf der Seite wird eine gespeicherte Aus-Wahl ignoriert.
 *   persist    Schneedecke seitenübergreifend in localStorage merken (Standard true)
 *   platforms  CSS-Selektor für Kästen, auf denen Schnee liegt und der Schneemann laufen kann.
 *              Standard ".message, .block-container, .node, .mv-featured-item". false = aus.
 *              Kästen ohne sichtbare Oberkante (transparenter Hintergrund, kein Rahmen oben)
 *              werden übersprungen, damit kein Schnee in der Luft schwebt.
 *   covers     Teilmenge von platforms, die als schmale Cover behandelt wird (nur Schnee, der
 *              öfter abrutscht; der Schneemann läuft dort nicht). Standard ".mv-featured-item".
 *   clip       Scroll-Container, dessen sichtbarer Ausschnitt die Plattformen beschneidet.
 *              Standard ".mv-featured-scroll-container".
 *   ceiling    Klebende Kopfleiste; Kästen darunter werden nicht beschneit. Standard ".p-navSticky".
 *   overlays   Selektor für offene Dialoge/Lightboxen; solange einer passt, wird der Effekt sanft
 *              ausgeblendet. Standard ".overlay-container.is-active, .fancybox-container,
 *              .lg-container.lg-show, .lbContainer.is-active". false = aus.
 *
 * Weitere Automatiken:
 *   - Mobil (Breite < 700, kürzere Seite < 500 oder Touch-Zeiger): weniger Flocken, niedrigere
 *     Schneedecke (zusätzlich max. 12 % der Fensterhöhe), kleinerer Schneemann. Auf Touch-Geräten
 *     wird der Effekt ausgeblendet, solange ein Eingabefeld fokussiert ist (Bildschirmtastatur).
 *     Auf dem Desktop bleibt er beim Tippen sichtbar (er liegt ja nicht über dem Editor).
 *   - Canvas höchstens ca. 4 Mio. Pixel (DPR wird notfalls bis 0,5 abgesenkt).
 *   - Nach 5 Fehlern in Folge beendet sich der Effekt selbst (einmal console.warn).
 *   figure     Eigene (lizenzierte) Grafik statt des eingebauten Schneemanns, z. B.
 *                figure: { src: 'figur.png', width: 80, height: 100, footY: 1.0,
 *                          frames: { walk: [0, 1, 2, 3], idle: [4], hit: [5], jump: [2] },
 *                          shovel: true }
 *              src     Bild-URL (PNG/WebP/SVG). Die Figur muss nach RECHTS blicken.
 *              width,  Zeichengröße in CSS-px auf dem Desktop (Standard 80 x 100); mobil und bei
 *              height  niedrigen Fenstern wird sie wie der eingebaute Schneemann verkleinert.
 *              footY   Höhe der Fußlinie im Bild als Anteil der Bildhöhe (1.0 = Unterkante).
 *              frames  optional: Sprite-Sheet mit gleich großen Frames NEBENEINANDER. Die Zahl
 *                      der Frames ergibt sich aus dem größten Index + 1. Listen: walk (beim
 *                      Laufen), idle (Stehen), hit (nach einem Treffer), jump (in der Luft);
 *                      fehlende Listen fallen auf idle bzw. Frame 0 zurück.
 *              shovel  Schaufel weiterhin vom Skript dazuzeichnen (Standard true).
 *              Die Figur wird mit denselben Transformationen animiert (Wippen beim Laufen,
 *              Squash & Stretch, Spiegeln beim Umdrehen, Wackeln nach einem Treffer).
 *              Sternchen und Schnee auf dem Kopf zeichnet das Skript darüber. Solange das Bild
 *              nicht geladen ist oder nicht geladen werden kann, erscheint der eingebaute
 *              Schneemann.
 *
 * prefers-reduced-motion: reduce
 *   Entscheidung: KEINE Animation. Es wird nur ein einziges, statisches Bild gezeichnet:
 *   eine flache Schneedecke mit sanften Hügeln und der stehende Schneemann. Keine fallenden
 *   Flocken, kein Schnee auf Kästen, keine Schleife. Der Schalter bleibt bedienbar.
 *
 * Debug-Hooks (nur für Tests/Vorschau; das normale Verhalten hängt nicht davon ab):
 *   sf._debug.timeScale      Simulationstempo (1 = normal, max. 20)
 *   sf._debug.accumulateMul  Faktor für liegenbleibenden Schnee (Zeitraffer z. B. 10)
 *   sf._debug.windOverride   null = automatischer Wind, sonst Wind in px/s (negativ = nach links)
 *   sf._debug.onFrame        function (frameMs, dtSek) – wird nach jedem Frame aufgerufen
 *   sf._debug.lastFrameMs    Rechenzeit des letzten Frames in ms
 *   sf._setCount(n|null)     Flockenzahl setzen (null = automatisch)
 *   sf._setSnowman(bool)     Schneemann an/aus
 *   sf._resetSnow()          Schneedecke, Kästen-Schnee und gespeicherten Zustand zurücksetzen
 *   sf._fillSnow(anteil)     Schneedecke sofort auf anteil * maxDrift füllen (0..1)
 *   sf._trigger(name)        Aktion auslösen: "jump", "bonk", "tongue", "sneeze", "wave", "slide"
 *                            Geschichte Teil 3: "mini", "fight", "photo", "love", "valentine", "robin"
 *                            Werbeauftritt: "promo" (Show am ddownload-Weihnachtsbanner, nur wenn sichtbar)
 *   sf._getStats()           kleine Statistik (Flocken, Höhe, Zustand des Schneemanns, Kästen …)
 */
;(function (window, document) {
  'use strict';

  if (!window || !document) { return; }

  /* ======================================================================
   * Konstanten
   * ====================================================================== */
  var TAU = Math.PI * 2;
  var OUTLINE = '#1a1d24';      // Comic-Kontur
  var ACCENT = '#f2930d';       // Forum-Akzent (Schal, Hutband)
  var ACCENT_DARK = '#b86500';
  var CARROT = '#f07a1d';
  var COAL = '#22252c';
  var WOOD = '#8a5a2e';         // Arme aus Ästen
  var HANDLE = '#c08a4e';       // Schaufelstiel
  var BLADE = '#d9483b';        // Schaufelblatt
  var BLADE_HI = '#f28a7c';
  var HAT = '#3a4766';          // Zylinder
  var HAT_HI = '#62769f';
  var STAR = '#ffd23f';
  var BLUSH = 'rgba(255,130,120,0.45)';
  var MOUTH = '#4a1f2a';
  var TONGUE = '#ff7b8f';

  var STORE_SNOW = 'sfComic.snow.v1';
  var STORE_OFF = 'sfComic.off.v1';
  var STORE_STORM = 'sfComic.storm.v1';
  var TOGGLE_SEL = '[data-snow-toggle]';
  var STORM_DUR = 9;        // Dauer eines Schneesturms (s)
  var DEF_PLATFORMS = '.message, .block-container, .node, .mv-featured-item';
  var DEF_COVERS = '.mv-featured-item';
  var DEF_CLIP = '.mv-featured-scroll-container';
  var DEF_CEILING = '.p-navSticky';
  // Kästen in diesen Bereichen werden nie beschneit
  var EXCLUDE_IN = '.overlay-container, .menu, .p-navSticky, .lbContainer, .fancybox-container, .lg-container';
  // Ist eines davon offen, wird der Effekt ausgeblendet (kein Schnee über Dialogen)
  var DEF_OVERLAYS = '.overlay-container.is-active, .fancybox-container, .lg-container.lg-show, .lbContainer.is-active';

  var COL_W = 4;            // Spaltenbreite der Bodenschneedecke (CSS-px)
  var NEAR_Z = 0.78;        // ab dieser Tiefe werden Flocken VOR dem Schneemann gezeichnet
  var LAND_Z = 0.3;         // ab dieser Tiefe bleiben Flocken liegen (ferne fallen „dahinter“)
  var SOFT_Z = 0.3;         // ferne Flocken ohne Kontur und blasser
  var SETTLE = 1 / 450;     // Setzen/Schmelzen: Zeitkonstante 450 s
  var DIFFUSE = 0.9;        // Verrunden der Schneedecke (Spalten²/s)
  var MAX_SLOPE = 0.45;     // max. Höhenunterschied benachbarter Spalten relativ zur Spaltenbreite
  var SNOW_FLOOR = 1.5;     // so viel lässt die Schaufel liegen
  var LAND_AREA = 20;       // Schneefläche (px²) pro gelandeter Flocke mittlerer Größe
  var PLAT_LAND_P = 0.6;    // Wahrscheinlichkeit, dass eine Flocke auf einer Kastenkante liegen bleibt
  var DT_MAX = 0.05;        // Deckel für Delta-Zeit (s)
  var GRAV = 700;           // Schwerkraft für Brocken (px/s²)
  var SM_GRAV = 800;        // Schwerkraft für den fallenden Schneemann (sanfter)
  var MAX_PLATS = 40;       // höchstens so viele Kästen verwalten
  var BUCKETS = [2, 3, 4, 5.5, 7, 9, 11.5, 14.5, 18, 23, 29, 37, 46]; // Sprite-Größen (Durchmesser)
  var SHAPES = 5;           // Anzahl unregelmäßiger Schneeball-Formen
  var POOL = 120;           // Partikel-Pool (Brocken, Puff-Wölkchen …)
  var GLITTER = 10;
  var SM_UNITS = 100;       // Zeichenhöhe des Schneemanns in Einheiten (Fuß bis Hutspitze)

  var instances = [];

  /* ======================================================================
   * Hilfsfunktionen
   * ====================================================================== */
  var perf = window.performance;
  function now() { return (perf && perf.now) ? perf.now() : new Date().getTime(); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function num(v, def) {
    if (typeof v === 'string' && v !== '') { v = parseFloat(v); }
    return (typeof v === 'number' && isFinite(v)) ? v : def;
  }
  function rand(a, b) { return a + Math.random() * (b - a); }

  // Kleiner, reproduzierbarer Zufallsgenerator (xorshift32) für die Flockenformen
  function prng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function parseColor(c) {
    var s = String(c == null ? '' : c).replace(/\s+/g, '').toLowerCase(), m;
    if ((m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(s))) {
      return [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16)];
    }
    if ((m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/.exec(s))) {
      return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
    }
    if ((m = /^rgba?\((\d+),(\d+),(\d+)/.exec(s))) {
      return [clamp(+m[1], 0, 255), clamp(+m[2], 0, 255), clamp(+m[3], 0, 255)];
    }
    if (s === 'white') { return [255, 255, 255]; }
    return null;
  }
  function mixColor(a, b, t) {
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * t) + ',' +
      Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }

  function storeGet(k) {
    try { return window.localStorage ? window.localStorage.getItem(k) : null; } catch (e) { return null; }
  }
  function storeSet(k, v) {
    try {
      if (!window.localStorage) { return; }
      if (v === null) { window.localStorage.removeItem(k); } else { window.localStorage.setItem(k, v); }
    } catch (e) { /* privater Modus, Speicher voll … egal */ }
  }
  function mediaQuery(q) {
    try { return window.matchMedia ? window.matchMedia(q) : null; } catch (e) { return null; }
  }
  function docHidden() {
    return !!(document.hidden || document.visibilityState === 'hidden');
  }
  function matches(el, sel) {
    if (!el || el.nodeType !== 1) { return false; }
    var fn = el.matches || el.webkitMatchesSelector || el.msMatchesSelector;
    try { return fn ? fn.call(el, sel) : false; } catch (e) { return false; }
  }
  function closest(el, sel) {
    while (el && el.nodeType === 1) {
      if (matches(el, sel)) { return el; }
      el = el.parentNode;
    }
    return null;
  }
  // Alpha-Wert einer berechneten CSS-Farbe (0 = unsichtbar)
  function colorAlpha(c) {
    var m;
    if (!c || c === 'transparent') { return 0; }
    m = /rgba?\(([^)]*)\)/.exec(c);
    if (!m) { return 1; }
    m = m[1].split(/[\s,\/]+/);
    return m.length >= 4 ? num(m[3], 1) : 1;
  }
  // Hat das Element eine sichtbare Oberkante (Hintergrund oder Rahmen oben)?
  function hasVisibleTop(cs) {
    if (!cs) { return true; }
    if (colorAlpha(cs.backgroundColor) > 0.15) { return true; }
    if (cs.backgroundImage && cs.backgroundImage !== 'none') { return true; }
    if (parseFloat(cs.borderTopWidth) >= 1 && cs.borderTopStyle !== 'none' && cs.borderTopStyle !== 'hidden' &&
        colorAlpha(cs.borderTopColor) > 0.15) { return true; }
    return false;
  }
  function isConnected(el) {
    if (!el) { return false; }
    if (typeof el.isConnected === 'boolean') { return el.isConnected; }
    return !!(document.documentElement && document.documentElement.contains(el));
  }
  // Eingabefeld, bei dem auf Touch-Geräten die Bildschirmtastatur aufgeht?
  function isEditable(el) {
    if (!el || el.nodeType !== 1) { return false; }
    if (el.isContentEditable) { return true; }
    var tag = el.tagName, type;
    if (tag === 'TEXTAREA' || tag === 'SELECT') { return true; }
    if (tag !== 'INPUT') { return false; }
    type = String(el.type || 'text').toLowerCase();
    return !/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/.test(type);
  }

  function bucketFor(d) {
    for (var i = 0; i < BUCKETS.length; i++) {
      if (BUCKETS[i] >= d - 0.01) { return i; }
    }
    return BUCKETS.length - 1;
  }

  /* ----------------------------------------------------------------------
   * Unregelmäßige Schneeball-Formen (einmalig erzeugt)
   * ---------------------------------------------------------------------- */
  var SHAPE_DATA = (function () {
    var rnd = prng(20241224), list = [], s, k, K, a, m, ux, uy, rot;
    for (s = 0; s < SHAPES; s++) {
      K = 7 + (s % 3);
      ux = []; uy = [];
      rot = rnd() * TAU;
      for (k = 0; k < K; k++) {
        a = rot + k / K * TAU;
        m = 1.05 + (rnd() - 0.5) * (s === 0 ? 0.1 : 0.22);
        ux.push(Math.cos(a) * m);
        uy.push(Math.sin(a) * m);
      }
      list.push({ ux: ux, uy: uy });
    }
    return list;
  })();

  // Weiche, geschlossene Kurve durch die Mittelpunkte der Formpunkte
  function blobPath(g, sh, r, ox, oy) {
    var K = sh.ux.length, i, j, cx, cy, nx, ny;
    g.beginPath();
    g.moveTo(ox + (sh.ux[K - 1] + sh.ux[0]) * 0.5 * r, oy + (sh.uy[K - 1] + sh.uy[0]) * 0.5 * r);
    for (i = 0; i < K; i++) {
      j = (i + 1) % K;
      cx = ox + sh.ux[i] * r; cy = oy + sh.uy[i] * r;
      nx = ox + sh.ux[j] * r; ny = oy + sh.uy[j] * r;
      g.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5);
    }
    g.closePath();
  }

  /**
   * Erzeugt ein vorgerendertes Schneeball-Sprite (Offscreen-Canvas).
   * Flache Farbe, Cel-Schatten unten rechts, Glanzpunkt oben links, Comic-Kontur.
   */
  function makeSprite(d, shapeIdx, outlined, dpr, col) {
    var r = d / 2;
    var lw = outlined ? clamp(d * 0.11, 1, 3.4) : 0;
    var half = r * 1.12 + lw + 1;
    var px = Math.max(2, Math.ceil(half * 2 * dpr));
    half = px / dpr / 2;
    var c = document.createElement('canvas');
    c.width = px; c.height = px;
    var g = c.getContext('2d');
    var sh = SHAPE_DATA[shapeIdx % SHAPES];
    if (!g) { c._half = half; return c; }
    g.setTransform(dpr, 0, 0, dpr, half * dpr, half * dpr);
    g.save();
    blobPath(g, sh, r, 0, 0);
    g.clip();
    if (d >= 3.5) {
      g.fillStyle = col.shade;
      g.fillRect(-half, -half, half * 2, half * 2);
      blobPath(g, sh, r * 0.84, -r * 0.13, -r * 0.15);
      g.fillStyle = col.body;
      g.fill();
    } else {
      g.fillStyle = col.body;
      g.fillRect(-half, -half, half * 2, half * 2);
    }
    g.restore();
    if (d >= 5) {
      g.save();
      g.translate(-r * 0.36, -r * 0.4);
      g.rotate(-0.7);
      g.scale(1, 0.6);
      g.beginPath();
      g.arc(0, 0, r * 0.24, 0, TAU);
      g.fillStyle = col.hi;
      g.fill();
      g.restore();
      if (d >= 12) {
        g.beginPath();
        g.arc(-r * 0.05, -r * 0.62, r * 0.07, 0, TAU);
        g.fillStyle = col.hi;
        g.fill();
      }
    }
    if (outlined) {
      blobPath(g, sh, r, 0, 0);
      g.lineWidth = lw;
      g.lineJoin = 'round';
      g.strokeStyle = OUTLINE;
      g.stroke();
    }
    c._half = half;
    return c;
  }

  /* ----------------------------------------------------------------------
   * Zeichen-Bausteine für den Schneemann (lokale Einheiten)
   * ---------------------------------------------------------------------- */
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // Kugel mit Cel-Schatten; fs = Blickrichtung, damit das Licht immer von oben links kommt
  function ball(ctx, cx, cy, r, col, fs) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.fillStyle = col.shade; ctx.fill();
    ctx.beginPath(); ctx.arc(cx - r * 0.1 * fs, cy - r * 0.11, r * 0.85, 0, TAU);
    ctx.fillStyle = col.body; ctx.fill();
    ctx.beginPath(); ctx.arc(cx - r * 0.42 * fs, cy - r * 0.44, r * 0.13, 0, TAU);
    ctx.fillStyle = col.hi; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.lineWidth = 2.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
  }

  function coal(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = COAL; ctx.fill();
  }

  // Schneeklumpen-Füßchen (Ellipse)
  function foot(ctx, x, y, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.62);
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, TAU);
    ctx.restore();
    ctx.fillStyle = col.body; ctx.fill();
    ctx.lineWidth = 1.9; ctx.strokeStyle = OUTLINE; ctx.stroke();
  }

  // Ast-Arm mit automatisch nach unten geknicktem Ellbogen und drei Zweig-Fingern
  function arm(ctx, x0, y0, x1, y1, bend) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / L, ny = dx / L;
    if (ny < 0) { nx = -nx; ny = -ny; }
    var ex = (x0 + x1) * 0.5 + nx * bend, ey = (y0 + y1) * 0.5 + ny * bend;
    var ux = (x1 - ex), uy = (y1 - ey), ul = Math.sqrt(ux * ux + uy * uy) || 1;
    ux /= ul; uy /= ul;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(ex, ey);
    ctx.lineTo(x1, y1);
    // kleiner Seitenzweig am Oberarm
    ctx.moveTo((x0 + ex) * 0.5, (y0 + ey) * 0.5);
    ctx.lineTo((x0 + ex) * 0.5 + 1.5, (y0 + ey) * 0.5 - 3.5);
    // Finger
    ctx.moveTo(x1, y1); ctx.lineTo(x1 + ux * 3.2 - uy * 2.2, y1 + uy * 3.2 + ux * 2.2);
    ctx.moveTo(x1, y1); ctx.lineTo(x1 + ux * 3.4 + uy * 2.2, y1 + uy * 3.4 - ux * 2.2);
    ctx.moveTo(x1, y1); ctx.lineTo(x1 + ux * 3.8, y1 + uy * 3.8);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4.4; ctx.stroke();
    ctx.strokeStyle = WOOD; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = OUTLINE;
  }

  // Schneeschaufel, gedreht um die vordere Hand (Drehpunkt liegt im Bild bei 24/-28)
  function shovel(ctx, pvx, pvy, sa) {
    ctx.save();
    ctx.translate(pvx, pvy);
    ctx.rotate(sa);
    ctx.translate(-24, 28);
    ctx.beginPath();
    ctx.moveTo(12, -46); ctx.lineTo(36, -10);
    ctx.moveTo(9.84, -44.56); ctx.lineTo(14.16, -47.44);
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4.6; ctx.stroke();
    ctx.strokeStyle = HANDLE; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(32.5, -14);
    ctx.lineTo(42, -17.5);
    ctx.quadraticCurveTo(46.5, -8.5, 49, -0.5);
    ctx.lineTo(35.5, 0.5);
    ctx.quadraticCurveTo(34, -7, 32.5, -14);
    ctx.closePath();
    ctx.fillStyle = BLADE; ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(36.5, -12.5); ctx.quadraticCurveTo(38, -7, 38.5, -2.5);
    ctx.strokeStyle = BLADE_HI; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    ctx.restore();
  }

  function star(ctx, x, y, r, rot) {
    var i, a, rr;
    ctx.beginPath();
    for (i = 0; i < 10; i++) {
      a = rot + i * Math.PI / 5 - Math.PI / 2;
      rr = (i % 2) ? r * 0.45 : r;
      if (i === 0) { ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      else { ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    }
    ctx.closePath();
    ctx.fillStyle = STAR; ctx.fill();
    ctx.lineWidth = 1.1; ctx.strokeStyle = OUTLINE; ctx.stroke();
  }

  // Großes, ausdrucksstarkes Auge. mode: open | blink | happy | squeeze | dazed
  function eye(ctx, cx, cy, rx, ry, mode, lx, ly, t, brow, idx) {
    var px, py, a, dir;
    ctx.strokeStyle = OUTLINE;
    if (mode === 'open' || mode === 'dazed') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TAU);
      ctx.restore();
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.lineWidth = 1.3; ctx.stroke();
      if (mode === 'open') {
        px = cx + lx * (rx - 1.9);
        py = cy + ly * (ry - 2.2) + 0.6;
        ctx.beginPath(); ctx.arc(px, py, 2.1, 0, TAU);
        ctx.fillStyle = COAL; ctx.fill();
        ctx.beginPath(); ctx.arc(px - 0.7, py - 0.8, 0.7, 0, TAU);
        ctx.fillStyle = '#ffffff'; ctx.fill();
      } else {
        a = t * 9 + idx * 2;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(cx, cy, 2.4, a, a + 4.2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 1.1, a + 3, a + 6.5); ctx.stroke();
      }
    } else if (mode === 'tipsy') {
      // glasig, halb geschlossen: unteres Augenweiß, Pupille sackt nach unten, schweres Lid
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI);
      ctx.closePath();
      ctx.restore();
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.lineWidth = 1.3; ctx.stroke();
      px = cx + lx * (rx - 1.9) * 0.6;
      py = cy + ry * 0.42;
      ctx.beginPath(); ctx.arc(px, py, 1.8, 0, TAU);
      ctx.fillStyle = COAL; ctx.fill();
      ctx.beginPath(); ctx.arc(px - 0.6, py - 0.6, 0.6, 0, TAU);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.1, cy - 0.3); ctx.lineTo(cx + rx * 1.1, cy + 0.3);
      ctx.lineWidth = 1.7; ctx.stroke();
    } else if (mode === 'happy') {
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy + 1);
      ctx.quadraticCurveTo(cx, cy - ry * 1.1, cx + rx, cy + 1);
      ctx.lineWidth = 1.6; ctx.stroke();
    } else if (mode === 'squeeze') {
      dir = idx ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(cx - rx * dir, cy - 2);
      ctx.lineTo(cx + rx * 0.6 * dir, cy);
      ctx.lineTo(cx - rx * dir, cy + 2);
      ctx.lineWidth = 1.6; ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy + 0.5);
      ctx.quadraticCurveTo(cx, cy + 2.2, cx + rx, cy + 0.5);
      ctx.lineWidth = 1.5; ctx.stroke();
    }
    // Augenbraue
    var by = cy - ry - 2 - brow * 2;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.9, by + (idx ? 0.6 : 0.2));
    ctx.quadraticCurveTo(cx, by - 1.4 - brow * 0.8, cx + rx * 0.9, by + (idx ? 0.2 : 0.6));
    ctx.lineWidth = 1.5; ctx.strokeStyle = COAL; ctx.stroke();
    ctx.strokeStyle = OUTLINE;
  }

  function drawMouth(ctx, m) {
    ctx.strokeStyle = OUTLINE;
    if (m === 'smile') {
      ctx.beginPath();
      ctx.moveTo(3, -53);
      ctx.quadraticCurveTo(8, -49.2, 12.5, -53.2);
      ctx.lineWidth = 1.7; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2.3, -54); ctx.lineTo(3.6, -52.3);
      ctx.lineWidth = 1.2; ctx.stroke();
    } else if (m === 'open' || m === 'tongue') {
      ctx.beginPath();
      ctx.moveTo(3, -53.5);
      ctx.quadraticCurveTo(8, -54.5, 12.5, -54);
      ctx.quadraticCurveTo(9.5, -45.5, 3, -53.5);
      ctx.closePath();
      ctx.fillStyle = MOUTH; ctx.fill();
      ctx.lineWidth = 1.5; ctx.stroke();
      if (m === 'open') {
        ctx.beginPath(); ctx.arc(8.3, -50.6, 1.8, 0, TAU);
        ctx.fillStyle = TONGUE; ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(9, -53.2);
        ctx.quadraticCurveTo(14.5, -58.5, 17.5, -56);
        ctx.quadraticCurveTo(16.5, -51.5, 11.5, -51.8);
        ctx.closePath();
        ctx.fillStyle = TONGUE; ctx.fill();
        ctx.lineWidth = 1.2; ctx.stroke();
      }
    } else {
      // „o“
      ctx.beginPath(); ctx.arc(8.5, -51.8, 2.2, 0, TAU);
      ctx.fillStyle = MOUTH; ctx.fill();
      ctx.lineWidth = 1.4; ctx.stroke();
    }
  }

  // Winkel auf (-π, π] bringen bzw. mit begrenzter Geschwindigkeit nachführen
  function wrapA(a) {
    a = (a + Math.PI) % TAU;
    if (a < 0) { a += TAU; }
    return a - Math.PI;
  }
  function turnTo(a, b, step) {
    var d = wrapA(b - a);
    return wrapA(a + clamp(d, -step, step));
  }

  // Bier-Requisiten und Rausch vom Schneemann nehmen (gefahrlos jederzeit aufrufbar)
  function soberUp(sm) {
    sm.drunk = 0; sm.sip = 0; sm.hold = 0; sm.can = 0; sm.canOpen = false;
  }

  // Aussehen der Schneeleute
  var STY_MAN = { hat: 'top', scarf: ACCENT, scarfDark: ACCENT_DARK, shovel: true };
  var STY_MAN_R = { hat: 'top', scarf: ACCENT, scarfDark: ACCENT_DARK, shovel: true, ring: true };
  var STY_WIFE = { hat: 'bobble', hatCol: '#d4537e', hatBand: '#f4c0d1', scarf: '#2bb3a6', scarfDark: '#14786f', lashes: true, flower: true };
  var STY_WIFE_R = { hat: 'bobble', hatCol: '#d4537e', hatBand: '#f4c0d1', scarf: '#2bb3a6', scarfDark: '#14786f', lashes: true, flower: true, ring: true };
  var STY_KID = [
    // Erstes Kind: Junge (blaue Mütze mit Schirm, roter Schal)
    { hat: 'bobble', hatCol: '#3f7fe0', hatBand: '#cfe0ff', scarf: '#e5483b', scarfDark: '#a92a20', kid: true, peak: true },
    // Zweites Kind: Mädchen (rosa Mütze mit Schleife, Wimpern, Blümchen-Knopf)
    { hat: 'bobble', hatCol: '#ff8fc0', hatBand: '#ffe0ee', scarf: '#9b6ee8', scarfDark: '#6a43b5', kid: true, lashes: true, flower: true, bow: '#e0317a' }
  ];

  /**
   * Schneeleute in lokalen Einheiten, räumlich gedreht (yaw: 0 = schaut zum Betrachter,
   * +π/2 = schaut nach rechts, π = Rücken). Ursprung = Boden in der Mitte, y nach oben negativ.
   * Gesicht, Knöpfe, Schal und Arme wandern mit der Drehung um die Kugeln.
   */
  function drawSnowfolk(ctx, f, col, t, sty) {
    var yaw = f.yaw || 0, sy = Math.sin(yaw), cy = Math.cos(yaw);
    var ph = f.walk || 0, mv = f.moveAmt || 0, i, a, z, x, dy, rho, e, g;
    var sg = (sy < 0 || (sy === 0 && f.dir < 0)) ? -1 : 1;
    var flap = Math.sin(t * 7.5) * 2.4 * mv + Math.sin(t * 1.7) * 0.8;
    var k = f.shoulder || 0, hasSh = !!sty.shovel;
    var pvx = 24 + (12 - 24) * k, pvy = -28 + (-42 + 28) * k;
    var sa = (f.sa || 0) * (1 - k) + (-3.4) * k;
    var ca = Math.cos(sa), sn = Math.sin(sa);
    var bhx = pvx + (-7.7) * ca - (-11.5) * sn;
    var bhy = pvy + (-7.7) * sn + (-11.5) * ca;
    var sw = Math.sin(ph) * 2 * mv + Math.sin(t * 2.3) * 0.6;
    // Hand-/Schaufelebene: seitlich rechts vom Körper, in Blickrichtung verkürzt
    // Bei sin(yaw) ≈ 0 während einer Drehung klappt die Ebene kurz zusammen statt umzuspringen;
    // in Ruhe (exakt 0 bzw. ±π) bleibt sie mit 0,3 lesbar
    var asy = Math.abs(sy), ax = sg * Math.max(0.3, asy) * (asy < 1e-6 ? 1 : Math.min(1, asy / 0.12)), sOff = -6 * cy;
    var shR = { x: -14 * cy, z: 14 * sy }, shL = { x: 14 * cy, z: -14 * sy };
    var outR = shR.x >= 0 ? 1 : -1, outL = shL.x >= 0 ? 1 : -1;
    var hR, hL, bR = 4 + sw * 0.5, bL = 4 + sw, shovZ = 30 * cy + 6 * sy;
    var swing = Math.sin(ph) * 4 * mv, w, wv, rch = f.reach || 0, nose, nz, n, tailZ, kx, kz;
    var drk = f.drunk || 0, ty;

    if (hasSh) {
      hR = { x: pvx * ax + sOff, y: pvy };
      hL = { x: bhx * ax + sOff, y: bhy };
    } else {
      hR = { x: shR.x + outR * 7 + swing * sy, y: -22 };
      hL = { x: shL.x + outL * 7 - swing * sy, y: -22 };
      bR = -3; bL = -3;
    }
    if (rch > 0) {
      x = 24 * sy - 2 * cy; ty = -40;
      // Schluck aus der Dose: Hand wandert vor den Mund
      if (f.sip > 0) { x += (17 * sy + 2 * sg - x) * f.sip; ty += (-54 - ty) * f.sip; }
      hR = { x: hR.x + (x - hR.x) * rch, y: hR.y + (ty - hR.y) * rch }; bR = 3;
    }
    if (f.wave > 0.01) {
      w = f.wave; wv = Math.sin(t * 13) * 5 * w;
      hL = { x: shL.x + outL * 9 + wv, y: -44 - 22 * w }; bL = -4;
    }
    if (f.hold > 0.01) {
      // hält sich den (brummenden) Kopf
      w = f.hold; hL = { x: hL.x + (shL.x * 1.05 - hL.x) * w, y: hL.y + (-66 - hL.y) * w }; bL = -5;
    }
    if (f.rub > 0.01) {
      // poliert mit dem Handschuh die Kante unter seinen Füßen (Hand hin und her)
      w = f.rub; x = shL.x + outL * 8 + Math.sin(t * 13) * 6;
      hL = { x: hL.x + (x - hL.x) * w, y: hL.y + (-5 - hL.y) * w }; bL = 4;
    }
    if (f.holdUp > 0.01) {
      // hält ein Schild hoch (ruhige Hand neben dem Kopf)
      w = f.holdUp; hL = { x: hL.x + (shL.x + outL * 5 - hL.x) * w, y: hL.y + (-84 - hL.y) * w }; bL = -3;
    }
    f.hx = hL.x; f.hy = hL.y; f.rx = hR.x; f.ry = hR.y;

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUTLINE;

    function drawShovel() {
      ctx.save();
      ctx.transform(ax, 0, 0, 1, sOff, 0);
      shovel(ctx, pvx, pvy, sa);
      ctx.restore();
    }
    function drawRing(hx, hy) {
      ctx.beginPath(); ctx.arc(hx, hy, 2.2, 0, TAU);
      ctx.lineWidth = 2.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = STAR; ctx.stroke();
      ctx.strokeStyle = OUTLINE;
    }
    function drawArmR() { arm(ctx, shR.x, -36, hR.x, hR.y, bR); if (f.ringR) { drawRing(hR.x, hR.y); } }
    function drawArmL() { arm(ctx, shL.x, -36, hL.x, hL.y, bL); if (sty.ring || f.ringL) { drawRing(hL.x, hL.y); } }
    // Schalende hinten (flattert vom Rücken weg)
    function backTail() {
      var bx = -13 * sy, ext = -sy * (15 + flap), dr = (1 - Math.abs(sy)) * 9, wd = 5 * (1 - Math.abs(sy));
      ctx.beginPath();
      ctx.moveTo(bx - wd * 0.5, -49);
      ctx.quadraticCurveTo(bx + ext * 0.45, -47 + dr * 0.4, bx + ext - wd, -41 + dr);
      ctx.lineTo(bx + ext * 0.9 + wd, -36.5 + dr);
      ctx.quadraticCurveTo(bx + ext * 0.4, -42 + dr * 0.5, bx + 2 + wd * 0.5, -44);
      ctx.closePath();
      ctx.fillStyle = sty.scarf; ctx.fill();
      ctx.lineWidth = 1.8; ctx.strokeStyle = OUTLINE; ctx.stroke();
    }
    // Schalende am Knoten: oben am Schal (r 13), unten auf dem Bauch (r 20,5), seitlich schmal –
    // so wechselt es genau am Körperrand die Ebene, ohne aufzublitzen
    function knotTail() {
      var xb = 20.5 * kx / 13 + flap * 0.3 * sy, ws = Math.max(0.35, Math.abs(kz));
      ctx.beginPath();
      ctx.moveTo(kx - 2.8 * ws, -44.5);
      ctx.lineTo(kx + 2.8 * ws, -45);
      ctx.lineTo(xb + 3.2 * ws, -31);
      ctx.lineTo(xb - 2.3 * ws, -30.5);
      ctx.closePath();
      ctx.fillStyle = sty.scarf; ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    }
    // Merkmal auf der Kopfkugel (Winkel th, Höhe d zur Kopfmitte, halbe Breite hw): Mitte und Stauchung k
    // aus den einzeln projizierten Rändern – so legt es sich um die Kugel und ragt nie über den Umriss
    function feat(th, d, hw) {
      var r = Math.sqrt(Math.max(0, 15.5 * 15.5 - d * d)), u = wrapA(yaw + th), q = hw / r, hp = Math.PI / 2;
      var x0 = r * Math.sin(clamp(u - q, -hp, hp)), x1 = r * Math.sin(clamp(u + q, -hp, hp));
      return { x: (x0 + x1) * 0.5, z: Math.cos(u), k: (x1 - x0) / (2 * hw) };
    }
    // Karotte als Kegel: Grundfläche (Ellipse, in Blickrichtung gestaucht) und Spitze 12,5 vor der Wurzel –
    // geht stufenlos von „Kreis von vorn“ in „Dreieck von der Seite“ über
    function drawNose() {
      var R = 2.1 + cy * cy, ex = R * Math.max(0.15, Math.abs(cy)), tx = 12.5 * sy;
      var dl = tx < 0 ? -1 : 1, tp = dl * Math.max(ex, Math.abs(tx));
      ctx.save();
      ctx.translate(n.x + (f.carDx || 0) * sg, -58 + (f.carDy || 0));
      ctx.rotate((f.carRot || 0) * sg);
      ctx.beginPath();
      ctx.moveTo(0, -R);
      ctx.quadraticCurveTo(dl * ex, -R, tp, 0.2);
      ctx.quadraticCurveTo(dl * ex, R, 0, R);
      ctx.ellipse(0, 0, ex, R, 0, Math.PI / 2, Math.PI * 1.5, dl < 0);
      ctx.closePath();
      ctx.fillStyle = CARROT; ctx.fill();
      if (drk > 0.05) { ctx.fillStyle = 'rgba(214,38,44,' + (0.62 * drk).toFixed(2) + ')'; ctx.fill(); }   // Schnapsnase
      ctx.lineWidth = 1.4; ctx.stroke();
      if (Math.abs(tx) > ex + 3) {
        ctx.beginPath();
        ctx.moveTo(tx * 0.32, -1.4); ctx.lineTo(tx * 0.37, 0.4);
        ctx.moveTo(tx * 0.61, -0.8); ctx.lineTo(tx * 0.64, 0.5);
        ctx.lineWidth = 0.9; ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(0.3 * sg, -0.3, 1, 0, TAU); ctx.fillStyle = '#ffb067'; ctx.fill();
      }
      ctx.restore();
    }

    // 1) Alles, was hinter dem Körper liegt
    tailZ = -cy;
    kx = 13 * Math.sin(yaw + 0.45); kz = Math.cos(yaw + 0.45);
    if (hasSh && shovZ < 0) { drawShovel(); }
    if (shR.z < 0) { drawArmR(); }
    if (shL.z < 0) { drawArmL(); }
    if (tailZ <= 0) { backTail(); }
    if (kz < 0) { knotTail(); }

    // 2) Füßchen (gehen abwechselnd)
    var l1 = Math.max(0, Math.sin(ph)) * 3.5 * mv, l2 = Math.max(0, Math.sin(ph + Math.PI)) * 3.5 * mv;
    var f1 = Math.cos(ph) * 3 * mv;
    foot(ctx, f1 * sy + 7 * cy, -3.6 - l1, col);
    foot(ctx, -f1 * sy - 7 * cy, -3.6 - l2, col);

    // 3) Körper mit Kohleknöpfen (nur sichtbar, wenn sie zum Betrachter zeigen)
    ball(ctx, 0, -27, 22, col, 1);
    if (cy > 0.08) {
      for (i = -1; i <= 1; i++) {
        dy = i * 10; rho = Math.sqrt(22 * 22 - dy * dy) * 0.9;
        ctx.save();
        ctx.translate(rho * sy, -27 + dy);
        ctx.scale(Math.max(0.25, cy), 1);
        if (sty.flower && i === -1) {
          for (a = 0; a < 5; a++) {
            ctx.beginPath(); ctx.arc(Math.cos(a * 1.257) * 2.6, Math.sin(a * 1.257) * 2.6, 1.8, 0, TAU);
            ctx.fillStyle = '#ffffff'; ctx.fill();
          }
          ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, TAU); ctx.fillStyle = STAR; ctx.fill();
        } else {
          coal(ctx, 0, 0, 2.1);
        }
        ctx.restore();
      }
    }

    // 4) Kopf (neigt sich um den Hals)
    ctx.save();
    ctx.translate(0, -46);
    ctx.rotate((f.headRot || 0) * sg);   // headRot gilt für „Blick nach rechts“ → mit Blickseite spiegeln
    ctx.translate(0, 46);
    // Nasenwurzel auf der Kugel; liegt sie hinten, verdeckt der Kopf sie (nur die Spitze ragt vor)
    n = { x: 15.21 * sy }; nz = cy;
    if (nz < 0) { drawNose(); }
    ball(ctx, 0, -61, 15.5, col, 1);
    // Bäckchen
    for (i = -1; i <= 1; i += 2) {
      g = (sty.lashes ? 3 : 2.6) * (1 + 0.45 * drk);
      e = feat(i * 0.8, 5.5, g);
      if (e.k > 0.1) {
        ctx.save(); ctx.translate(e.x, -55.5); ctx.scale(e.k, 1);
        ctx.beginPath(); ctx.arc(0, 0, g, 0, TAU);
        ctx.fillStyle = BLUSH; ctx.fill();
        if (drk > 0.05) { ctx.fillStyle = 'rgba(232,48,58,' + (0.5 * drk).toFixed(2) + ')'; ctx.fill(); }   // rote Wangen
        ctx.restore();
      }
    }
    var eyesMode = (f.blink > 0 && f.eyes === 'open') ? 'blink' : (f.eyes || 'open');
    var lx = clamp(f.lookX || 0, -1, 1), ly = clamp(f.lookY || 0, -1, 1);
    for (i = 0; i < 2; i++) {
      e = feat(i ? 0.36 : -0.36, -4, 3.4);
      if (e.k > 0.12) {
        ctx.save();
        ctx.translate(e.x, -65);
        ctx.scale(e.k, 1);
        // Zwinkern: das zweite Auge kneift lachend zu
        eye(ctx, 0, 0, 3.4, 4.7, (f.wink > 0 && i === 1) ? 'happy' : eyesMode, lx, ly, t, f.brow || 0, i);
        if (sty.lashes && eyesMode === 'open') {
          ctx.beginPath();
          g = i ? 1 : -1;
          ctx.moveTo(g * 2.6, -3.6); ctx.lineTo(g * 4.6, -5.4);
          ctx.moveTo(g * 1, -4.5); ctx.lineTo(g * 2.2, -6.6);
          ctx.lineWidth = 1.1; ctx.strokeStyle = COAL; ctx.stroke(); ctx.strokeStyle = OUTLINE;
        }
        ctx.restore();
      }
    }
    // Mund: lokal +x = Blickrichtung (Grübchen hinten, Zunge vorn) → mit sg spiegeln
    e = feat(0, 9, 4.75);
    if (e.k > 0.15) {
      ctx.save();
      ctx.translate(e.x, -52);
      ctx.scale(e.k * sg, 1);
      ctx.translate(-7.75, 52);
      drawMouth(ctx, f.mouth || 'smile');
      ctx.restore();
    }
    if (nz >= 0) { drawNose(); }
    // Hut bzw. Bommelmütze
    ctx.save();
    ctx.translate((f.hatDx || 0) * sg, (sty.hat === 'top' ? -78 : -70) + (f.hatDy || 0));
    ctx.rotate((f.hatRot || 0) * sg - 0.06 * sy);
    if (sty.hat === 'top') {
      rrect(ctx, -8.5, -19, 17, 18, 2);
      ctx.fillStyle = HAT; ctx.fill();
      ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-5.2, -16); ctx.lineTo(-5.2, -8);
      ctx.strokeStyle = HAT_HI; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = OUTLINE;
      rrect(ctx, -8.5, -6.5, 17, 4, 0.8);
      ctx.fillStyle = ACCENT; ctx.fill();
      ctx.lineWidth = 1.4; ctx.stroke();
      rrect(ctx, -14, -2.2, 28, 4.4, 2.2);
      ctx.fillStyle = HAT; ctx.fill();
      ctx.lineWidth = 2; ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-14.5, 2); ctx.quadraticCurveTo(-15, -15, 0, -16); ctx.quadraticCurveTo(15, -15, 14.5, 2);
      ctx.closePath();
      ctx.fillStyle = sty.hatCol; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, -13); ctx.quadraticCurveTo(-8, -6, -7, 0);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.strokeStyle = OUTLINE;
      rrect(ctx, -15.5, -1, 31, 5.5, 2.5);
      ctx.fillStyle = sty.hatBand; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(Math.sin(t * 3) * 0.8, -19, 5, 0, TAU);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
      // Schirm (Junge): zeigt in Blickrichtung, von hinten verdeckt
      if (sty.peak && cy > -0.35) {
        ctx.beginPath();
        ctx.ellipse(11 * sy, 4.5, 13 - 3 * Math.abs(sy), 2.6 + 1.4 * Math.max(0, cy), 0, 0, TAU);
        ctx.fillStyle = sty.hatCol; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
      }
      // Schleife (Mädchen) an der linken Mützenseite
      if (sty.bow && -sy * 13 > -9) {
        ctx.save();
        ctx.translate(13 * cy, -3);
        ctx.scale(Math.max(0.35, Math.abs(sy) * 0.6 + 0.4), 1);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-6, -4.5); ctx.lineTo(-6, 4.5); ctx.closePath();
        ctx.moveTo(0, 0); ctx.lineTo(6, -4.5); ctx.lineTo(6, 4.5); ctx.closePath();
        ctx.fillStyle = sty.bow; ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 1.9, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    if (f.hatSnow > 0.01) {
      var hs = 7 * f.hatSnow, ht = sty.hat === 'top' ? -18 : -16;
      ctx.beginPath();
      ctx.moveTo(-10.5, ht);
      ctx.quadraticCurveTo(-11, ht - hs * 0.9, -3, ht - hs);
      ctx.quadraticCurveTo(3, ht - hs * 1.25, 7, ht - hs * 0.8);
      ctx.quadraticCurveTo(11.5, ht - hs * 0.6, 10.5, ht);
      ctx.closePath();
      ctx.fillStyle = col.body; ctx.fill();
      ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.restore();
    if (f.stars > 0.01) {
      for (i = 0; i < 3; i++) {
        a = t * 5 + i * TAU / 3;
        star(ctx, Math.cos(a) * 18, -86 + Math.sin(a) * 4.5, 3.3 * f.stars, a);
      }
    }
    ctx.restore();

    // 5) Schal um den Hals
    ctx.beginPath();
    ctx.moveTo(-14, -50.5);
    ctx.quadraticCurveTo(0, -45.5, 14, -50.5);
    ctx.lineTo(14, -44);
    ctx.quadraticCurveTo(0, -39.5, -14, -44);
    ctx.closePath();
    ctx.fillStyle = sty.scarf; ctx.fill();
    ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath();
    for (i = -1; i <= 1; i += 2) {
      if (Math.cos(yaw + i * 0.55) > 0.05) {
        x = 13.5 * Math.sin(yaw + i * 0.55);
        ctx.moveTo(x, -48.4); ctx.lineTo(x, -42.6);
      }
    }
    ctx.strokeStyle = sty.scarfDark; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    if (tailZ > 0) { backTail(); }
    if (kz >= 0) { knotTail(); }

    // 6) Was vor dem Körper liegt
    if (hasSh && shovZ >= 0) { drawShovel(); }
    if (shR.z >= 0) { drawArmR(); }
    if (shL.z >= 0) { drawArmL(); }
  }

  // Frame-Index aus einer Liste wählen (fällt auf ersatz bzw. 0 zurück)
  function pickFrame(list, alt, phase) {
    var l = (list && list.length) ? list : ((alt && alt.length) ? alt : null);
    if (!l) { return 0; }
    var i = Math.floor(phase) % l.length;
    if (i < 0) { i += l.length; }
    return l[i];
  }

  /**
   * Eigene Figur (Option „figure“) in lokalen Einheiten zeichnen. Gleiches Koordinaten-
   * system wie drawSnowmanLocal: Blick nach +x, Ursprung an den Füßen.
   */
  function drawFigureLocal(ctx, sm, col, fs, t, fig) {
    var wU = fig.wU, hU = fig.hU, top = -hU * fig.footY, i, a, fr, fw, img = fig.img, list;
    var k = sm.shoulder, pvx, pvy, sa;
    // Frame wählen
    if (fig.count > 1) {
      if (sm.state === 'bonk') { list = fig.frames.hit; }
      else if (sm.mode === 'air' || sm.state === 'crouch') { list = fig.frames.jump; }
      else if (sm.moveAmt > 0.3) { list = fig.frames.walk; }
      else { list = fig.frames.idle; }
      fr = pickFrame(list, fig.frames.idle, (list === fig.frames.walk) ? sm.walk / (Math.PI / 2) : t * 4);
      fr = clamp(fr | 0, 0, fig.count - 1);
      fw = img.naturalWidth / fig.count;
      ctx.drawImage(img, fr * fw, 0, fw, img.naturalHeight, -wU / 2, top, wU, hU);
    } else {
      ctx.drawImage(img, -wU / 2, top, wU, hU);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUTLINE;
    if (fig.shovel) {
      pvx = 24 + (12 - 24) * k; pvy = -28 + (-42 + 28) * k;
      sa = sm.sa * (1 - k) + (-3.4) * k;
      shovel(ctx, pvx, pvy, sa);
    }
    // Schnee auf dem Kopf
    if (sm.hatSnow > 0.01) {
      var hs = 7 * sm.hatSnow;
      ctx.beginPath();
      ctx.moveTo(-10.5, top + 1);
      ctx.quadraticCurveTo(-11, top + 1 - hs * 0.9, -3, top + 1 - hs);
      ctx.quadraticCurveTo(3, top + 1 - hs * 1.25, 7, top + 1 - hs * 0.8);
      ctx.quadraticCurveTo(11.5, top + 1 - hs * 0.6, 10.5, top + 1);
      ctx.closePath();
      ctx.fillStyle = col.body; ctx.fill();
      ctx.lineWidth = 1.6; ctx.stroke();
    }
    if (sm.stars > 0.01) {
      for (i = 0; i < 3; i++) {
        a = t * 5 + i * TAU / 3;
        star(ctx, Math.cos(a) * 18, top - 6 + Math.sin(a) * 4.5, 3.3 * sm.stars, a);
      }
    }
  }

  /* ======================================================================
   * Datenobjekte (monomorph, werden wiederverwendet)
   * ====================================================================== */
  function Flake() {
    this.x = 0; this.y = 0; this.rx = 0; this.z = 0; this.d = 4; this.vy = 0;
    this.swayAmp = 0; this.swaySpd = 0; this.swayPh = 0;
    this.rot = 0; this.wob = 0; this.wobSpd = 0;
    this.alpha = 1; this.fi = 1; this.soft = false; this.lands = false; this.near = false;
    this.shape = 0; this.spr = null; this.k = 1;
  }

  // kind: 0 = Schnee (Brocken/Sprühschnee), 1 = Puff-Wölkchen, 2 = Zungen-Flocke
  function Particle() {
    this.alive = false; this.kind = 0;
    this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
    this.d = 4; this.rot = 0; this.vr = 0; this.area = 0;
    this.dep = false; this.big = false; this.hit = false;
    this.life = 0; this.maxLife = 1; this.spr = null; this.k = 1; this.skip = null;
  }

  // Ein Kasten (Plattform) mit eigenem kleinen Höhenfeld
  function Plat(el) {
    var a = rand(0.08, 0.92), b = rand(0.08, 0.92), c = rand(0.08, 0.92), t;
    if (a > b) { t = a; a = b; b = t; }
    if (b > c) { t = b; b = c; c = t; }
    if (a > b) { t = a; a = b; b = t; }
    this.el = el; this.cover = false;
    this.h = null; this.n = 0; this.cw = COL_W; this.w = 0;
    this.rx = 0; this.ry = 0; this.rsx = 0; this.rsy = 0;
    this.x = 0; this.y = 0; this.cl = 0; this.cr = 0;
    this.clipEl = null; this.crl = 0; this.crr = 0; this.rsl = 0;
    this.visible = false; this.on = false; this.seen = 0; this.scan = -1;
    this.lastUpd = -1; this.hMax = 0;
    this.slideNext = rand(2, 8); this.wob = 0; this.wobA = 0; this.wobB = 0;
    this.wobSide = 1; this.wobHit = false; this.hitX = 0;
    this.drip = [a, b, c];
  }

  /* ======================================================================
   * Schalter „Schnee aus/an“ (gemeinsam für alle Instanzen)
   * ====================================================================== */
  var Toggle = {
    el: null, icon: null, slash: null, css: null, owners: [], off: storeGet(STORE_OFF) === '1',
    bottom: -1, hover: false, extFound: false, extQ: -1e9, onDoc: null,

    // Im Forum eingebaute Schalter (data-snow-toggle): Klick per Delegation
    bind: function () {
      if (this.onDoc) { return; }
      var self = this;
      this.onDoc = function (e) {
        var t = e && e.target, el;
        if (t && t.nodeType !== 1) { t = t.parentNode; }
        el = closest(t, TOGGLE_SEL);
        if (!el) { return; }
        if (e.preventDefault) { e.preventDefault(); }
        self.extFound = true;
        self.set(!self.off);
      };
      document.addEventListener('click', this.onDoc, false);
    },
    unbind: function () {
      if (this.onDoc) { document.removeEventListener('click', this.onDoc, false); this.onDoc = null; }
    },
    // Gibt es auf der Seite einen eingebauten Schalter? (höchstens alle 2 s nachsehen)
    hasExt: function () {
      var t;
      if (this.extFound) { return true; }
      t = now();
      if (t - this.extQ > 2000) {
        this.extQ = t;
        try { this.extFound = !!document.querySelector(TOGGLE_SEL); } catch (e) { this.extFound = false; }
      }
      return this.extFound;
    },
    renderExt: function () {
      var root = document.documentElement, els, i, el, lab, txt;
      if (root && root.classList) {
        if (this.off) { root.classList.add('sf-snow-off'); } else { root.classList.remove('sf-snow-off'); }
      }
      try { els = document.querySelectorAll(TOGGLE_SEL); } catch (e) { els = []; }
      for (i = 0; i < els.length; i++) {
        el = els[i];
        txt = el.getAttribute(this.off ? 'data-snow-title-off' : 'data-snow-title-on') ||
          (this.off ? 'Schnee einschalten' : 'Schnee ausschalten');
        el.setAttribute('aria-pressed', this.off ? 'false' : 'true');
        el.setAttribute('title', txt);
        el.setAttribute('aria-label', txt);
        if (el.classList) {
          if (this.off) { el.classList.add('is-snowOff'); } else { el.classList.remove('is-snowOff'); }
        }
        lab = el.querySelector ? el.querySelector('[data-snow-label]') : null;
        if (lab) { lab.textContent = this.off ? 'Schnee: aus' : 'Schnee: an'; }
      }
    },

    attach: function (inst) {
      if (this.owners.indexOf(inst) < 0) { this.owners.push(inst); }
      if (!this.el && document.body) { this.create(inst.o.zIndex + 1); }
      this.render();
    },
    detach: function (inst) {
      var i = this.owners.indexOf(inst);
      if (i >= 0) { this.owners.splice(i, 1); }
      if (!this.owners.length && this.el) {
        if (this.el.parentNode) { this.el.parentNode.removeChild(this.el); }
        if (this.css && this.css.parentNode) { this.css.parentNode.removeChild(this.css); }
        this.el = null; this.icon = null; this.slash = null; this.css = null; this.bottom = -1; this.hover = false;
      }
    },
    // Trefferfläche 44 x 44 px (transparent), sichtbares Icon 32 px in der Mitte.
    // Fokusring nur bei Tastaturbedienung über :focus-visible; die transparente Outline
    // wird im Kontrastmodus (forced-colors) sichtbar.
    create: function (z) {
      var css = document.createElement('style');
      css.setAttribute('data-sf-comic', '');
      css.textContent = '.sf-comic-toggle:focus{outline:none !important}' +
        '.sf-comic-toggle:focus-visible{outline:2px solid transparent !important;outline-offset:2px !important}' +
        '.sf-comic-toggle:focus-visible .sf-comic-toggle-i{opacity:1 !important;box-shadow:0 0 0 3px rgba(242,147,13,.9) !important}';
      (document.head || document.body).appendChild(css);
      this.css = css;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sf-comic-toggle';
      b.setAttribute('title', 'Schnee aus/an');
      b.setAttribute('aria-label', 'Schneeeffekt');
      b.style.cssText = 'all:initial;position:fixed;left:4px;bottom:4px;width:44px;height:44px;' +
        'box-sizing:border-box;margin:0;padding:6px;border:0;background:transparent;display:block;' +
        'cursor:pointer;z-index:' + z + ';line-height:0;font-size:0;pointer-events:auto;' +
        'transition:bottom .4s;-webkit-tap-highlight-color:transparent;';
      b.innerHTML = '<span class="sf-comic-toggle-i" style="all:initial;box-sizing:border-box;display:flex;' +
        'width:32px;height:32px;border-radius:50%;border:2px solid rgba(255,255,255,.4);' +
        'background:rgba(29,31,34,.75);color:#ffffff;align-items:center;justify-content:center;' +
        'box-shadow:0 2px 0 #000000;opacity:.6;transition:opacity .2s;pointer-events:none;">' +
        '<svg viewBox="-12 -12 24 24" width="18" height="18" aria-hidden="true" focusable="false" style="display:block">' +
        '<g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">' +
        '<path d="M0-10V10M-8.66-5L8.66 5M-8.66 5L8.66-5"/>' +
        '<path d="M-3-8.5L0-5.5L3-8.5M-3 8.5L0 5.5L3 8.5"/></g>' +
        '<path d="M-10 10L10-10" stroke="#f2930d" stroke-width="2.8" stroke-linecap="round"/></svg></span>';
      var self = this;
      b.addEventListener('click', function (e) {
        if (e && e.preventDefault) { e.preventDefault(); }
        self.set(!self.off);
      }, false);
      b.addEventListener('mouseenter', function () { self.hover = true; self.render(); }, false);
      b.addEventListener('mouseleave', function () { self.hover = false; self.render(); }, false);
      document.body.appendChild(b);
      this.el = b;
      this.icon = b.firstChild;
      var paths = b.getElementsByTagName('path');
      this.slash = paths.length ? paths[paths.length - 1] : null;
      this.bottom = -1;
    },
    render: function () {
      this.renderExt();
      if (!this.el) { return; }
      if (this.icon && this.icon.style) { this.icon.style.opacity = this.hover ? '1' : (this.off ? '0.4' : '0.6'); }
      if (this.slash) { this.slash.style.display = this.off ? '' : 'none'; }
      this.el.setAttribute('aria-pressed', this.off ? 'false' : 'true');
    },
    // px = gewünschter Abstand des sichtbaren Icons von der Unterkante
    setBottom: function (px) {
      if (!this.el) { return; }
      px = Math.round(px - 6);
      if (!isFinite(px)) { px = 4; }
      if (px !== this.bottom) { this.bottom = px; this.el.style.bottom = px + 'px'; }
    },
    // Wahl übernehmen; save=false, wenn sie aus einem anderen Tab kommt (storage-Event)
    set: function (off, noSave) {
      this.off = !!off;
      if (!noSave) { storeSet(STORE_OFF, this.off ? '1' : null); }
      var list = instances.slice(), i;
      for (i = 0; i < list.length; i++) { list[i]._applyVisibility(); }
      this.render();
    }
  };

  /* ======================================================================
   * Konstruktor
   * ====================================================================== */
  function Snowflakes(options) {
    if (!(this instanceof Snowflakes)) { return new Snowflakes(options); }
    var o = (options && typeof options === 'object') ? options : {};
    var self = this;
    var minS = clamp(num(o.minSize, 4), 1, 40), maxS = clamp(num(o.maxSize, 7), 1, 40), t;
    if (maxS < minS) { t = minS; minS = maxS; maxS = t; }

    var windOpt = 1;
    if (o.wind === false) { windOpt = 0; }
    else if (typeof o.wind === 'number' || typeof o.wind === 'string') { windOpt = clamp(num(o.wind, 1), 0, 5); }

    function sel(v, def) {
      if (v === false || v === null) { return null; }
      return (typeof v === 'string' && v.replace(/\s+/g, '') !== '') ? v : def;
    }

    this.o = {
      minSize: minS,
      maxSize: maxS,
      count: (o.count != null && isFinite(num(o.count, NaN))) ? clamp(Math.round(num(o.count, 0)), 0, 800) : null,
      speed: clamp(num(o.speed, 1), 0, 10),
      wind: windOpt,
      zIndex: Math.round(num(o.zIndex, 9998)),
      snowman: o.snowman !== false,
      accumulate: o.accumulate !== false,
      maxDrift: (num(o.maxDrift, 0) > 0) ? clamp(num(o.maxDrift, 90), 10, 400) : null,
      toggle: o.toggle === true,
      persist: o.persist !== false,
      storm: (o.storm === false || o.storm === null || num(o.storm, 300) <= 0) ? 0 : clamp(num(o.storm, 300), 20, 86400),
      story: o.story !== false,
      container: (o.container && o.container.appendChild) ? o.container : null
    };
    this._platSel = sel(o.platforms, DEF_PLATFORMS);
    this._coverSel = this._platSel ? sel(o.covers, DEF_COVERS) : null;
    this._clipSel = sel(o.clip, DEF_CLIP);
    this._ceilSel = sel(o.ceiling, DEF_CEILING);
    this._ovSel = sel(o.overlays, DEF_OVERLAYS);

    var rgb = parseColor(o.color) || [255, 255, 255];
    this._col = {
      body: mixColor(rgb, [214, 228, 243], 0.32),
      shade: mixColor(rgb, [127, 166, 209], 0.42),
      hi: mixColor(rgb, rgb, 0),
      deep: mixColor(rgb, [168, 192, 222], 0.55),   // bläulicher Schnee in der Tiefe
      glow: 'rgba(255,255,255,0.85)'
    };

    // Debug-Hooks (siehe Kopfkommentar)
    this._debug = { timeScale: 1, accumulateMul: 1, windOverride: null, onFrame: null, lastFrameMs: 0 };

    // Zustand
    this._dead = false; this._destroyed = false; this._mounted = false; this._waiting = false;
    this._stopped = false; this._hidden = false; this._running = false; this._inFrame = false;
    this._reduced = false; this._raf = 0; this._resizeRaf = 0; this._last = -1;
    this._time = 0; this._fade = 0;
    this._W = 0; this._H = 0; this._dpr = 1; this._mobile = false;
    this._canvas = null; this._ctx = null;
    this._flakes = []; this._active = 0; this._countOverride = null;
    this._h = null; this._n = 0; this._maxH = 90; this._hMax = 0; this._relaxDir = 0;
    this._spr = [];
    this._wind = 0; this._windTarget = 0; this._windT = 0; this._gust = 0;
    this._saveAcc = 0; this._uiAcc = 0; this._smRestore = null;
    this._snowmanOn = this.o.snowman;
    this._st = null;
    this._storm = null; this._stormChk = 0; this._stormMem = new Date().getTime();
    this._mq = null;
    this._mx = 0; this._my = 0; this._mt = 0;

    // Plattformen
    this._plats = []; this._vis = []; this._nVis = 0;
    this._plMap = null; this._nestMap = null; this._scanId = 0;
    this._scanAcc = 0; this._refAcc = 0; this._scrollT = 0;
    this._ceil = 0; this._ceilEl = null; this._capMax = 16;
    this._platOn = false;
    this._platHide = 0; this._lastSy = 0;

    // Robustheit / Umgebung
    this._needResize = false; this._errCount = 0;
    this._typing = false; this._overlay = false; this._ovAcc = 1; this._suppressed = false;
    this._coarse = false; this._pmq = null; this._dprMq = null; this._dprRaw = 0;

    // Werbeauftritt am Weihnachtsbanner (ohne Geschichte: eigene sichtbare Zeit, nur im Speicher)
    this._promo = null; this._pmT = 0; this._pmNext = 0; this._pmN = 0; this._pmChk = 3; this._pmOff = false;
    this._bn = null; this._bnChk = 0; this._bnRef = 0; this._bnAcc = 0;

    var i;
    this._parts = [];
    for (i = 0; i < POOL; i++) { this._parts.push(new Particle()); }
    this._glit = [];
    for (i = 0; i < GLITTER; i++) {
      this._glit.push({ u: Math.random(), edge: (i % 2) === 0, ph: rand(0, TAU), sp: rand(0.7, 1.6), vis: false });
    }

    this._sm = {
      on: false, mode: 'ground', plat: null, px: 0,
      x: 0, dir: 1, flip: 1, s: 1, gy: 0, bob: 0, tilt: 0, baseTilt: 0, sqx: 1, sqy: 1,
      state: 'move', stateT: 0, stateDur: 0, thrown: false, caught: false, caughtT: 0,
      pile: 0, pileMax: 600, pileX: 0, speed: 34, nextEvt: 8, jumpT: 15, bonkT: 3, lastBonk: -1e9,
      blink: 0, blinkT: 2, moveAmt: 0, bounceT: 0, walk: 0, lastStep: 0, t: 0,
      sa: 0, wave: 0, shoulder: 0, lastBx: 0, reachF: 40, reachB: 20, width: 60, sprayAcc: 0,
      vy: 0, jPl: null, jPx: 0, jGx: 0, jx0: 0, jy0: 0, jex: 0, jey: 0, jDur: 0.6, jArc: 50,
      eyes: 'open', mouth: 'smile', brow: 0, lookX: 1, lookY: 0, headRot: 0,
      carDx: 0, carDy: 0, carRot: 0, hatDx: 0, hatDy: 0, hatRot: 0, hatSnow: 0, hatSnowT: 0, stars: 0,
      headU: 72, mouthU: 56, topU: 98, rub: 0, holdUp: 0, wink: 0, hx: null, hy: null
    };

    // Eigene Figur (optional)
    this._fig = null;
    var fo = o.figure;
    if (fo && typeof fo === 'object' && typeof fo.src === 'string' && fo.src !== '') {
      var fr = (fo.frames && typeof fo.frames === 'object') ? fo.frames : null, fcount = 1, key, arr, fi;
      var frames = { walk: null, idle: null, hit: null, jump: null };
      if (fr) {
        for (key in frames) {
          if (Object.prototype.hasOwnProperty.call(frames, key) && fr[key] && fr[key].length) {
            arr = [];
            for (fi = 0; fi < fr[key].length; fi++) {
              if (isFinite(num(fr[key][fi], NaN)) && num(fr[key][fi], 0) >= 0) {
                arr.push(Math.floor(num(fr[key][fi], 0)));
                if (arr[arr.length - 1] + 1 > fcount) { fcount = arr[arr.length - 1] + 1; }
              }
            }
            frames[key] = arr.length ? arr : null;
          }
        }
      }
      var fw = clamp(num(fo.width, 80), 10, 400), fh = clamp(num(fo.height, 100), 10, 400);
      var fig = {
        img: null, ready: false, frames: frames, count: Math.min(fcount, 64),
        wU: fw * SM_UNITS / 82, hU: fh * SM_UNITS / 82,
        footY: clamp(num(fo.footY, 1), 0.2, 1.5), shovel: fo.shovel !== false
      };
      try {
        var img = new window.Image();
        img.onload = function () {
          fig.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
          if (fig.ready && !self._running && self._isVisible()) { self._draw(); }
        };
        img.onerror = function () { fig.ready = false; };
        img.src = fo.src;
        fig.img = img;
        this._fig = fig;
      } catch (e) { this._fig = null; }
    }

    // Gebundene Handler (einmal erzeugt, damit sie sauber entfernt werden können)
    this._onFrameB = function (ts) { self._frame(ts); };
    this._onResize = function () { self._scheduleResize(); };
    this._onVis = function () { self._visibility(); };
    this._onPageHide = function () { self._saveSnow(); };
    this._onReady = function () { self._mount(); };
    this._onMotion = function () { self._motionChanged(); };
    this._onScroll = function () { self._scrollT = now(); };
    this._onMouse = function (e) { self._mx = e.clientX; self._my = e.clientY; self._mt = now(); };
    this._onDprChange = function () { self._scheduleResize(); };
    this._onFocusIn = function (e) { self._typing = isEditable(e && e.target); };
    this._onFocusOut = function (e) { self._typing = isEditable(e && e.relatedTarget); };
    this._onStorage = function (e) {
      if (e && e.key === STORE_OFF) { Toggle.set(e.newValue === '1', true); }
    };
    this._onPageShow = function (e) { if (e && e.persisted) { self._reload(); } };
    this._onDomDone = function () { self._domDone(); };

    if (!Snowflakes.hasSupport()) { this._dead = true; return; }

    instances.push(this);
    if (document.body) {
      this._mount();
    } else {
      this._waiting = true;
      document.addEventListener('DOMContentLoaded', this._onReady, false);
    }
  }

  Snowflakes.hasSupport = function () {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext && c.getContext('2d')) &&
        typeof window.requestAnimationFrame === 'function' &&
        typeof window.cancelAnimationFrame === 'function';
    } catch (e) {
      return false;
    }
  };

  var proto = Snowflakes.prototype;

  /* ======================================================================
   * Aufbau, Größe, Sichtbarkeit
   * ====================================================================== */
  proto._mount = function () {
    if (this._destroyed || this._mounted || this._dead) { return; }
    if (this._waiting) {
      document.removeEventListener('DOMContentLoaded', this._onReady, false);
      this._waiting = false;
    }
    var parent = this.o.container || document.body;
    if (!parent) { return; }
    var c = document.createElement('canvas');
    var ctx = c.getContext('2d');
    if (!ctx) { return; }
    c.className = 'sf-comic-canvas';
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;' +
      'display:block;margin:0;padding:0;border:0;background:transparent;opacity:1;' +
      'transition:opacity .35s;z-index:' + this.o.zIndex + ';';
    parent.appendChild(c);
    this._canvas = c;
    this._ctx = ctx;
    this._mounted = true;

    if (this._platSel && typeof WeakMap === 'function') {
      this._plMap = new WeakMap();
      this._nestMap = new WeakMap();
    } else {
      this._platSel = null;
    }

    var m = this._mq = mediaQuery('(prefers-reduced-motion: reduce)');
    this._reduced = !!(m && m.matches);
    this._pmq = mediaQuery('(pointer: coarse)');
    this._coarse = !!(this._pmq && this._pmq.matches);

    this._resize();
    this._restoreSnow();
    this._initSnowman(false);
    if (this._smRestore) {
      var sm = this._sm, lo = sm.reachF + 4, hi = this._W - sm.reachF - 4;
      sm.dir = this._smRestore.d === -1 ? -1 : 1;
      sm.flip = sm.dir; sm.yaw = sm.dir * 1.25;
      if (hi > lo) { sm.x = clamp(this._smRestore.x * this._W, lo, hi); }
      sm.gy = this._H - this._hAvg(sm.x, 12 * sm.s);
      sm.lastBx = sm.x + sm.dir * sm.reachF;
      this._smRestore = null;
    }
    this._setupFlakes(true);
    this._platOn = !!this._platSel && !this._reduced;
    if (this._platOn) { this._rescanPlats(); }

    window.addEventListener('resize', this._onResize, false);
    window.addEventListener('pagehide', this._onPageHide, false);
    window.addEventListener('pageshow', this._onPageShow, false);
    window.addEventListener('storage', this._onStorage, false);
    document.addEventListener('visibilitychange', this._onVis, false);
    document.addEventListener('focusin', this._onFocusIn, false);
    document.addEventListener('focusout', this._onFocusOut, false);
    if (window.visualViewport && window.visualViewport.addEventListener) {
      window.visualViewport.addEventListener('resize', this._onResize, false);
    }
    if (this._pmq) {
      if (this._pmq.addEventListener) { this._pmq.addEventListener('change', this._onResize); }
      else if (this._pmq.addListener) { this._pmq.addListener(this._onResize); }
    }
    try {
      document.addEventListener('scroll', this._onScroll, { capture: true, passive: true });
      document.addEventListener('mousemove', this._onMouse, { passive: true });
    } catch (e) {
      document.addEventListener('scroll', this._onScroll, true);
      document.addEventListener('mousemove', this._onMouse, false);
    }
    if (m) {
      if (m.addEventListener) { m.addEventListener('change', this._onMotion); }
      else if (m.addListener) { m.addListener(this._onMotion); }
    }
    // Geschichte zuerst laden, damit das Standbild (reduzierte Bewegung) sie schon kennt
    if (this.o.story && !this._st) { this._storyLoad(); this._storyLayout(); }
    if (this._reduced) { this._prepareStatic(); }
    if (this.o.toggle) { Toggle.attach(this); }
    Toggle.bind();
    // Eingebaute Schalter (z. B. im Footer) stehen evtl. erst nach dem Parsen im DOM
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', this._onDomDone, false);
    }
    this._applyVisibility();
  };

  // Seite fertig geparst: jetzt nach eingebautem Schalter suchen und Zustand anzeigen
  proto._domDone = function () {
    document.removeEventListener('DOMContentLoaded', this._onDomDone, false);
    if (this._destroyed || !this._mounted) { return; }
    Toggle.extQ = -1e9;
    this._applyVisibility();
  };

  // Läuft die Animation, erledigt der nächste Frame das Resize direkt vor dem Zeichnen
  // (sonst wäre ein Frame leer, weil das Setzen der Canvas-Größe den Inhalt löscht).
  proto._scheduleResize = function () {
    if (this._destroyed || !this._mounted) { return; }
    if (this._pmq) { this._coarse = !!this._pmq.matches; }
    if (this._running) { this._needResize = true; return; }
    this._resize();
  };

  // Auf DPR-Wechsel (Zoom, anderer Monitor) per matchMedia lauschen
  proto._watchDpr = function () {
    var raw = num(window.devicePixelRatio, 1), m;
    if (raw === this._dprRaw && this._dprMq) { return; }
    this._unwatchDpr();
    this._dprRaw = raw;
    m = mediaQuery('(resolution: ' + raw + 'dppx)');
    if (m) {
      if (m.addEventListener) { m.addEventListener('change', this._onDprChange); }
      else if (m.addListener) { m.addListener(this._onDprChange); }
    }
    this._dprMq = m;
  };
  proto._unwatchDpr = function () {
    var m = this._dprMq;
    if (m) {
      if (m.removeEventListener) { m.removeEventListener('change', this._onDprChange); }
      else if (m.removeListener) { m.removeListener(this._onDprChange); }
    }
    this._dprMq = null;
  };

  proto._resize = function () {
    var de = document.documentElement, vv = window.visualViewport, ih = num(window.innerHeight, 0), H, cw, ch;
    var W = Math.max(0, Math.round((de && de.clientWidth) || window.innerWidth || 0));
    if (this._pmq) { this._coarse = !!this._pmq.matches; }
    if (this._coarse && vv && vv.height > 0) {
      // Touch: sichtbarer Bereich (Bildschirmtastatur, Adressleiste), Zoom herausrechnen
      H = Math.min(ih || 1e9, vv.height * (vv.scale || 1));
    } else {
      H = (de && de.clientHeight) || ih;
      if (ih && H > ih + 5) { H = ih; }   // Quirks-Modus o. Ä.
    }
    H = Math.max(0, Math.round(num(H, 0)));
    // DPR: höchstens 2 und höchstens ca. 4 Mio. Canvas-Pixel; nach unten bis 0,5
    var dpr = clamp(num(window.devicePixelRatio, 1), 0.5, 2);
    if (W * H > 0) { dpr = Math.max(0.5, Math.min(dpr, Math.sqrt(4e6 / (W * H)))); }
    dpr = Math.round(dpr * 100) / 100;
    var oldW = this._W, oldH = this._H, i, f;
    var dprChanged = dpr !== this._dpr || !this._spr.length;
    this._W = W; this._H = H; this._dpr = dpr;
    this._mobile = W < 700 || Math.min(W, H) < 500 || this._coarse;
    this._capMax = this._mobile ? 10 : 16;
    this._watchDpr();

    // Canvas-Größe nur setzen, wenn sie sich wirklich ändert (Setzen löscht den Inhalt)
    var c = this._canvas;
    cw = Math.max(1, Math.round(W * dpr)); ch = Math.max(1, Math.round(H * dpr));
    if (c.width !== cw) { c.width = cw; }
    if (c.height !== ch) { c.height = ch; }
    c.style.width = W + 'px';
    c.style.height = H + 'px';

    // Maximalhöhe: zusätzlich höchstens 12 % der Fensterhöhe (Handy quer, Tastatur offen)
    var mh = this.o.maxDrift != null ? this.o.maxDrift : (this._mobile ? 50 : 90);
    this._maxH = Math.max(4, Math.min(mh, Math.max(10, H * 0.12)));

    // Höhenfeld auf die neue Breite umrechnen (Form bleibt erhalten)
    var n = Math.max(2, Math.ceil(W / COL_W) + 1);
    if (!this._h || n !== this._n) {
      var old = this._h, on = this._n, h = new Float32Array(n), u, i0, i1, fr;
      if (old && on > 1) {
        for (i = 0; i < n; i++) {
          u = i / (n - 1) * (on - 1);
          i0 = Math.floor(u); i1 = Math.min(on - 1, i0 + 1); fr = u - i0;
          h[i] = old[i0] * (1 - fr) + old[i1] * fr;
        }
      }
      this._h = h; this._n = n;
    }
    for (i = 0; i < this._n; i++) { if (this._h[i] > this._maxH) { this._h[i] = this._maxH; } }
    this._calcMax();

    if (dprChanged) {
      this._spr = [];
      for (i = 0; i < this._flakes.length; i++) { this._assignSprite(this._flakes[i]); }
      for (i = 0; i < this._parts.length; i++) {
        if (this._parts[i].alive) { this._partSprite(this._parts[i], this._parts[i].d >= 4.5); }
      }
    }

    // Schneemann mitskalieren
    var sm = this._sm;
    if (oldW > 0 && W > 0 && sm.mode === 'ground') { sm.x = sm.x * W / oldW; }
    this._initSnowman(true);
    if (this._st && oldW > 0 && W !== oldW) { this._beerAbort(); }
    // Werbeauftritt: Layout hat sich geändert -> sauber abbrechen (Schneemann auf den Boden)
    if (this._promo && (W !== oldW || Math.abs(H - oldH) > 60)) { this._promoEnd(true); }

    // Flocken: Anzahl anpassen, Ausreißer zurückholen (ohne „Landung“).
    // Beim allerersten Aufbau sind die Flocken sofort da (der globale Fade blendet ein);
    // später hinzukommende Flocken (Regler, größeres Fenster) blenden einzeln ein.
    this._setupFlakes(this._active === 0 && this._time === 0);
    for (i = 0; i < this._active; i++) {
      f = this._flakes[i];
      if (f.x > W + 30 || f.x < -30) { f.x = Math.random() * W; f.rx = f.x; }
      if (f.y > H) { f.y = Math.random() * H * 0.8; }
    }

    if (this._platOn) { this._rescanPlats(); }
    if (this._reduced) { this._prepareStatic(); }
    // Immer sofort neu zeichnen (innerhalb eines Frames zeichnet der Frame selbst)
    if (this._mounted && !this._inFrame && this._isVisible()) { this._draw(); }
  };

  // Seite kam aus dem Back/Forward-Cache zurück: Zustand aus localStorage neu laden
  proto._reload = function () {
    var i;
    if (this._destroyed || !this._mounted) { return; }
    Toggle.off = storeGet(STORE_OFF) === '1';
    this._restoreSnow();
    this._storySave();            // Geschichte mit dem Stand anderer Tabs abgleichen
    this._smRestore = null;
    this._promoEnd(true);
    for (i = 0; i < this._parts.length; i++) { this._parts[i].alive = false; }
    if (this._sm.mode === 'ground') { this._sm.pile = 0; }
    this._last = -1;
    this._typing = false;
    this._needResize = true;
    if (!this._running) { this._needResize = false; this._resize(); }
    Toggle.set(Toggle.off, true);
  };

  proto._isVisible = function () {
    return this._mounted && !this._destroyed && !this._hidden && !this._userOff();
  };
  // Gespeichertes „aus“ gilt nur, wenn es einen Schalter gibt. Solange die Seite noch lädt,
  // ist der Footer-Schalter evtl. noch nicht da -> bis dahin aus lassen (kein Aufblitzen).
  proto._userOff = function () {
    return !!(Toggle.off && (this.o.toggle || document.readyState === 'loading' || Toggle.hasExt()));
  };

  proto._applyVisibility = function () {
    if (!this._mounted || this._destroyed) { return; }
    var visible = this._isVisible();
    var run = visible && !this._stopped && !this._reduced && !docHidden();
    this._canvas.style.display = visible ? 'block' : 'none';
    if (run) {
      if (!this._running) { this._running = true; this._last = -1; }
      if (!this._raf && !this._inFrame) { this._raf = window.requestAnimationFrame(this._onFrameB); }
    } else {
      this._running = false;
      if (this._raf) { window.cancelAnimationFrame(this._raf); this._raf = 0; }
      // ohne laufende Schleife kann das Ausblenden (Overlay/Tippen) nicht enden
      if (this._suppressed) { this._suppressed = false; this._canvas.style.opacity = '1'; }
    }
    if (visible && !run) { this._draw(); }
    if (Toggle.owners[0] === this) { Toggle.setBottom(visible ? 10 + this._hAt(26) : 10); }
    Toggle.render();
  };

  proto._visibility = function () {
    if (docHidden()) { this._saveSnow(); }
    else { this._storySave(); }   // wieder sichtbar: Lesezeit anderer Tabs sofort übernehmen
    this._applyVisibility();
  };

  proto._motionChanged = function () {
    if (this._destroyed || !this._mounted) { return; }
    this._reduced = !!(this._mq && this._mq.matches);
    this._platOn = !!this._platSel && !this._reduced;
    if (this._reduced) {
      this._prepareStatic();
    } else {
      if (this._sm.mode !== 'air') { this._smState('move'); }
      if (this._platOn) { this._rescanPlats(); }
    }
    this._applyVisibility();
  };

  // Reduzierte Bewegung: Geschichte als ruhiges Standbild – Hof freigeschaufelt (Iglu steht
  // auf dem Boden statt im Schnee), Familie und Hund sichtbar, keine eingefrorenen Effekte
  proto._storyStatic = function () {
    var st = this._st, L, s, i, f, d;
    if (!st) { return; }
    L = this._storyLayout(); s = L.s;
    if (st.fly) { st.b = Math.min(IG_BLOCKS, st.b + 1); st.fly = null; }
    st.b = Math.max(st.b, this._storyNeed());
    st.fx.length = 0; st.fw.length = 0; st.fsp.length = 0; st.flash.length = 0;
    if (st.ftr) { st.ftr.length = 0; }
    if (st.fsm) { st.fsm.length = 0; }
    st.fwN = 0;
    if (st.t >= T_BUILD && this._h) { this._storyYard(10); this._calcMax(); }
    if (st.w >= 2 && !this._folkGet('wife')) { st.folk.push(this._newFolk('wife', L.cx + L.R + 40 * s, 0.93, STY_WIFE_R)); }
    for (i = 0; i < st.k; i++) {
      if (!this._folkGet('kid' + i)) { st.folk.push(this._newFolk('kid' + i, L.cx + L.R + (60 + 20 * i) * s, 0.5, STY_KID[i])); }
    }
    for (i = 0; i < st.folk.length; i++) {
      f = st.folk[i];
      f.moveAmt = 0; f.bob = 0; f.hop = 0; f.tilt = 0; f.wave = 0; f.blink = 0; f.yaw = 0.3;
      f.gy = this._H - this._hAvg(f.x, 10 * s * f.k);
    }
    if (!st.life) { this._lifeInit(); }
    this._lifeStatic();                              // Teich/Bank/Hügel freiräumen, Familie beim Eisangeln
    if (st.dog && !st.dogE) { st.dogE = this._newDog(L.cx + L.R + 30 * s, 'follow'); }
    d = st.dogE;
    if (d) {
      d.x = clamp(d.x, 20, Math.max(20, this._W - 20));
      d.mv = 0; d.sit = 1; d.up = 0; d.lie = 0;
      d.gy = this._H - this._hAvg(d.x, 10 * s) + 1;
    }
  };

  // Statisches Bild für prefers-reduced-motion
  proto._prepareStatic = function () {
    var h = this._h, n = this._n, m = this._maxH, i, sm = this._sm;
    if (!h) { return; }
    this._calcMax();
    if (this._hMax < 6) {
      for (i = 0; i < n; i++) {
        h[i] = Math.min(m, m * (0.22 + 0.07 * Math.sin(i * 0.045 + 0.5) + 0.05 * Math.sin(i * 0.11 + 2)));
      }
      this._calcMax();
    }
    for (i = 0; i < this._parts.length; i++) { this._parts[i].alive = false; }
    this._nVis = 0;
    this._promoEnd(true);
    if (sm.mode !== 'ground') { sm.mode = 'ground'; sm.plat = null; sm.jPl = null; }
    if (sm.pile > 0) { this._leavePile(); }
    sm.state = 'pause'; sm.stateT = 0; sm.stateDur = 1e9;
    sm.hidden = false; sm.alpha = 1; sm.letter = false; sm.shelter = false;
    // Geschichte: nichts im Flug einfrieren, Hund sichtbar
    if (this._st) {
      this._st.fly = null; this._st.ball = null;
      if (this._st.dogE) { this._st.dogE.hidden = false; }
    }
    sm.moveAmt = 0; sm.bob = 0; sm.sa = 0; sm.wave = 0; sm.blink = 0; sm.shoulder = 0;
    sm.flip = sm.dir; sm.sqx = 1; sm.sqy = 1; sm.headRot = 0; sm.eyes = 'open'; sm.mouth = 'smile';
    sm.brow = 0; sm.lookX = 0; sm.lookY = 0.2; sm.carDx = 0; sm.carDy = 0; sm.carRot = 0;
    sm.hatDx = 0; sm.hatDy = 0; sm.hatRot = 0; sm.hatSnow = 0; sm.stars = 0;
    sm.reach = 0; sm.restSh = false; soberUp(sm);
    this._storm = null;
    this._storyStatic();
    sm.gy = this._H - this._hAvg(sm.x, 12 * sm.s);
    sm.tilt = clamp(Math.atan2(this._hAt(sm.x - 14 * sm.s) - this._hAt(sm.x + 14 * sm.s), 28 * sm.s) * 0.8, -0.35, 0.35);
    this._fade = 1;
  };

  /* ======================================================================
   * Flocken
   * ====================================================================== */
  proto._targetCount = function () {
    var c;
    if (this._countOverride != null) { c = this._countOverride; }
    else if (this.o.count != null) { c = this.o.count * (this._mobile ? 0.6 : 1); }
    else { c = clamp(this._W * this._H / 11000, 24, 160) * (this._mobile ? 0.75 : 1); }
    if (this._storm) { c *= 1 + 1.4 * this._storm.env; }
    if (!isFinite(c)) { c = 0; }
    return Math.max(0, Math.round(c));
  };

  proto._setupFlakes = function (initial) {
    var target = this._targetCount(), fl = this._flakes, i, f;
    for (i = this._active; i < target; i++) {
      f = fl[i];
      if (!f) { f = new Flake(); fl.push(f); }
      this._initFlake(f, true);
      f.fi = initial ? 1 : 0;
    }
    this._active = target;
  };

  proto._initFlake = function (f, spread) {
    var z = Math.pow(Math.random(), 1.3);
    var base = rand(this.o.minSize, this.o.maxSize);
    f.z = z;
    f.d = clamp(base * (0.45 + 1.55 * Math.pow(z, 1.6)), 1.5, 46);
    f.vy = (26 + 64 * z) * (0.85 + Math.random() * 0.3);
    f.swayAmp = (4 + 16 * z) * rand(0.6, 1.2);
    f.swaySpd = rand(0.5, 1.2);
    f.swayPh = rand(0, TAU);
    f.rot = rand(-0.35, 0.35);
    f.wob = rand(0, TAU);
    f.wobSpd = rand(1.2, 2.6);
    f.alpha = z < SOFT_Z ? 0.45 + z : 1;
    f.soft = z < SOFT_Z || f.d < 4.5;
    f.lands = z >= LAND_Z;
    f.near = z >= NEAR_Z;
    f.shape = (Math.random() * SHAPES) | 0;
    f.x = Math.random() * (this._W + 40) - 20;
    f.rx = f.x;
    f.y = spread ? Math.random() * (this._H + 40) - 40 : -f.d - Math.random() * 60;
    f.fi = 1;
    this._assignSprite(f);
  };

  proto._respawn = function (f) {
    f.x = Math.random() * (this._W + 40) - 20;
    f.rx = f.x;
    f.y = -f.d - Math.random() * 40;
    f.swayPh = rand(0, TAU);
  };

  proto._sprite = function (b, shape, outlined) {
    outlined = false;   // natürlicher Schnee: keine Comic-Kontur
    var key = (b * SHAPES + shape) * 2 + (outlined ? 1 : 0);
    var s = this._spr[key];
    if (!s) { s = this._spr[key] = makeSprite(BUCKETS[b], shape, outlined, this._dpr, this._col); }
    return s;
  };

  proto._assignSprite = function (f) {
    var b = bucketFor(f.d);
    f.spr = this._sprite(b, f.shape, !f.soft);
    f.k = f.d / BUCKETS[b];
  };

  proto._partSprite = function (p, outlined) {
    var b = bucketFor(p.d);
    p.spr = this._sprite(b, (Math.random() * SHAPES) | 0, outlined);
    p.k = p.d / BUCKETS[b];
  };

  /* ======================================================================
   * Schneedecke am Boden (Höhenfeld)
   * ====================================================================== */
  proto._initialLayer = function () {
    var h = this._h, i;
    if (!h) { return; }
    for (i = 0; i < this._n; i++) { h[i] = Math.min(this._maxH, 3 + Math.random() * 1.2); }
    this._calcMax();
  };

  proto._calcMax = function () {
    var h = this._h, top = 0, i;
    if (h) { for (i = 0; i < this._n; i++) { if (h[i] > top) { top = h[i]; } } }
    this._hMax = top;
  };

  proto._hAt = function (x) {
    if (!this._h) { return 0; }
    var i = (x / COL_W) | 0;
    if (i < 0) { i = 0; } else if (i >= this._n) { i = this._n - 1; }
    return this._h[i];
  };

  proto._hAvg = function (x, r) {
    if (!this._h) { return 0; }
    var n = this._n, i0 = Math.floor((x - r) / COL_W), i1 = Math.floor((x + r) / COL_W), i, s = 0, c = 0;
    if (!(i0 >= 0)) { i0 = 0; }
    if (!(i1 < n)) { i1 = n - 1; }
    for (i = i0; i <= i1; i++) { s += this._h[i]; c++; }
    return c ? s / c : this._hAt(x);
  };

  // Schnee glockenförmig verteilt auf das Bodenfeld legen
  proto._deposit = function (x, area, spread) {
    var h = this._h, n = this._n, maxH = this._maxH;
    if (!h || !(area > 0)) { return; }
    var c = x / COL_W, R = Math.max(1, spread / COL_W);
    var i0 = Math.max(0, Math.floor(c - 2 * R)), i1 = Math.min(n - 1, Math.ceil(c + 2 * R));
    var i, d, sum = 0, k, v;
    for (i = i0; i <= i1; i++) { d = (i + 0.5 - c) / R; sum += Math.exp(-d * d); }
    if (!(sum > 0)) { return; }
    k = area / (COL_W * sum);
    for (i = i0; i <= i1; i++) {
      d = (i + 0.5 - c) / R;
      v = h[i] + k * Math.exp(-d * d);
      h[i] = v > maxH ? maxH : v;
    }
  };

  // Rutschen (max. Steigung), Verrunden, Setzen, Begrenzen
  proto._updateField = function (dt) {
    var h = this._h, n = this._n, i, d;
    if (!h) { return; }
    var m = MAX_SLOPE * COL_W, k = Math.min(1, dt * 30);
    var keep = Math.exp(-SETTLE * dt), D = Math.min(0.2, DIFFUSE * dt), maxH = this._maxH, top = 0;
    this._relaxDir ^= 1;
    if (this._relaxDir) {
      for (i = 0; i < n - 1; i++) {
        d = h[i] - h[i + 1];
        if (d > m) { d = (d - m) * 0.5 * k; h[i] -= d; h[i + 1] += d; }
        else if (d < -m) { d = (-d - m) * 0.5 * k; h[i] += d; h[i + 1] -= d; }
      }
    } else {
      for (i = n - 2; i >= 0; i--) {
        d = h[i] - h[i + 1];
        if (d > m) { d = (d - m) * 0.5 * k; h[i] -= d; h[i + 1] += d; }
        else if (d < -m) { d = (-d - m) * 0.5 * k; h[i] += d; h[i + 1] -= d; }
      }
    }
    var prevOld = h[0], cur, nxt, prv, v;
    for (i = 0; i < n; i++) {
      cur = h[i];
      nxt = (i + 1 < n) ? h[i + 1] : cur;
      prv = i > 0 ? prevOld : cur;
      v = (cur + D * (prv + nxt - 2 * cur)) * keep;
      prevOld = cur;
      if (!(v > 0)) { v = 0; } else if (v > maxH) { v = maxH; }
      h[i] = v;
      if (v > top) { top = v; }
    }
    this._hMax = top;
  };

  /* ----------------------------------------------------------------------
   * Speichern / Wiederherstellen (damit die Decke beim Seitenwechsel bleibt)
   * ---------------------------------------------------------------------- */
  proto._saveSnow = function () {
    this._storySave();
    if (!this.o.persist || !this._h || this._reduced || this._destroyed && !this._h) { return; }
    var h = this._h, n = this._n, M = Math.min(n, 240), out = [], j, u, i0, i1, f, v, sm0 = this._sm, b, a;
    if (n < 2) { return; }
    // Schiebehaufen virtuell auf eine Kopie des Höhenfeldes legen (sonst ginge er verloren)
    if (sm0.on && sm0.mode === 'ground' && sm0.pile > 0) {
      var orig = this._h;
      h = new Float32Array(orig);
      b = Math.sqrt(sm0.pile / 1.9); a = b * 1.25 + 3;
      this._h = h;
      this._deposit(sm0.pileX, sm0.pile, a * 0.6 + 2);
      this._h = orig;
    }
    for (j = 0; j < M; j++) {
      u = j / (M - 1) * (n - 1);
      i0 = Math.floor(u); i1 = Math.min(n - 1, i0 + 1); f = u - i0;
      v = h[i0] * (1 - f) + h[i1] * f;
      out.push(Math.round(v * 2));
    }
    var sm = this._sm;
    var data = {
      v: 1, t: new Date().getTime(), m: Math.round(this._maxH), h: out.join(','),
      x: this._W > 0 ? Math.round(sm.x / this._W * 1000) / 1000 : 0.5, d: sm.dir
    };
    try { storeSet(STORE_SNOW, JSON.stringify(data)); } catch (e) { /* egal */ }
  };

  proto._restoreSnow = function () {
    var raw = this.o.persist ? storeGet(STORE_SNOW) : null, ok = false;
    var h = this._h, n = this._n, i, o, age, src, M, keep, scale, u, j, j2, f, v;
    if (raw && h && n > 1) {
      try {
        o = JSON.parse(raw);
        age = o ? (new Date().getTime() - num(o.t, 0)) / 1000 : -1;
        if (o && o.v === 1 && typeof o.h === 'string' && age >= 0 && age < 6 * 3600) {
          src = o.h.split(',');
          M = src.length;
          if (M >= 2) {
            keep = Math.exp(-SETTLE * age);
            scale = (num(o.m, 0) > this._maxH) ? this._maxH / num(o.m, 1) : 1;
            for (i = 0; i < n; i++) {
              u = i / (n - 1) * (M - 1);
              j = Math.floor(u); j2 = Math.min(M - 1, j + 1); f = u - j;
              v = (num(src[j], 0) * (1 - f) + num(src[j2], 0) * f) / 2 * keep * scale;
              h[i] = clamp(v, 0, this._maxH);
            }
            ok = true;
            if (isFinite(num(o.x, NaN))) { this._smRestore = { x: clamp(num(o.x, 0.5), 0, 1), d: o.d }; }
          }
        }
      } catch (e) { ok = false; }
    }
    if (!ok) { this._initialLayer(); }
    for (i = 0; i < n; i++) { if (h[i] < 1.5) { h[i] = 1.5; } }
    this._calcMax();
  };

  /* ======================================================================
   * Plattformen (Kästen): Erkennung, Position, eigener Schnee
   * ====================================================================== */
  // Kasten ungeeignet? (enthält selbst Kästen, liegt in Menü/Overlay/Kopfleiste oder ist
  // fixed/sticky). Ergebnis wird 8 s pro Element zwischengespeichert.
  proto._isExcluded = function (el, cover) {
    var t = now(), c = this._nestMap.get(el), v = false, cs;
    if (c && t - c.t < 8000) { return c.v; }
    try {
      if (!cover && el.querySelector(this._platSel)) { v = true; }
    } catch (e) { v = false; }
    if (!v && closest(el, EXCLUDE_IN)) { v = true; }
    if (!v && window.getComputedStyle) {
      try {
        cs = window.getComputedStyle(el);
        if (cs && (cs.position === 'fixed' || cs.position === 'sticky')) { v = true; }
        else if (cs && !cover && !hasVisibleTop(cs)) { v = true; }
      } catch (e2) { /* egal */ }
    }
    this._nestMap.set(el, { t: t, v: v });
    return v;
  };

  proto._updateCeiling = function () {
    var el = this._ceilEl, r;
    this._ceil = 0;
    if (!el || !isConnected(el)) { return; }
    r = el.getBoundingClientRect();
    if (r.height > 0 && r.top <= 2 && r.bottom > 0) { this._ceil = r.bottom; }
  };

  // Vollständige Suche (gedrosselt, ca. alle 0,6–1,5 s)
  proto._rescanPlats = function () {
    if (!this._platSel || !this._plMap) { return; }
    var list, i, j, el, r, rj, cover, pl, cx, cy, blocked, max, t0 = now(), keep = [], k, dist;
    var W = this._W, H = this._H, sx = window.pageXOffset || 0, sy = window.pageYOffset || 0;
    var candE = [], candR = [], candC = [];
    try { list = document.querySelectorAll(this._platSel); } catch (e) {
      this._platSel = null; this._platOn = false; this._plats.length = 0; this._nVis = 0; return;
    }
    this._scanId++;
    if (this._ceilSel) {
      try { this._ceilEl = document.querySelector(this._ceilSel); } catch (e2) { this._ceilEl = null; this._ceilSel = null; }
    }
    this._updateCeiling();
    // Erst billig nach Lage filtern (Rechteck), teure Prüfungen nur für Kandidaten in
    // Viewport-Nähe. Großzügiges Limit plus Zeitbudget, damit riesige Seiten nicht bremsen.
    max = Math.min(list.length, 3000);
    for (i = 0; i < max; i++) {
      if ((i & 63) === 63 && now() - t0 > 8) { break; }
      el = list[i];
      r = el.getBoundingClientRect();
      if (!(r.width >= 40) || !(r.height >= 10)) { continue; }
      if (r.bottom < -H * 0.5 || r.top > H * 1.5 || r.right < -W || r.left > 2 * W) { continue; }
      cover = !!(this._coverSel && matches(el, this._coverSel));
      if (!cover && r.width < 60) { continue; }
      if (this._isExcluded(el, cover)) { continue; }
      candE.push(el); candR.push(r); candC.push(cover);
    }
    // Die Oberkante muss frei sein (kein anderer Kasten direkt darüber)
    for (i = 0; i < candE.length; i++) {
      r = candR[i];
      blocked = false;
      if (!candC[i]) {
        cx = r.left + r.width / 2; cy = r.top - 3;
        for (j = 0; j < candE.length; j++) {
          if (j === i) { continue; }
          rj = candR[j];
          if (cx >= rj.left && cx <= rj.right && cy >= rj.top && cy <= rj.bottom) { blocked = true; break; }
        }
      }
      if (blocked) { continue; }
      // Abstand zum Viewport (0 = sichtbar), dann Nähe zur Bildmitte
      dist = r.bottom < 0 ? -r.bottom : (r.top > H ? r.top - H : 0);
      keep.push({ i: i, d: dist * 10 + Math.abs((r.top + r.bottom) / 2 - H / 2) });
    }
    // Nur die besten MAX_PLATS anlegen, damit neue nicht sofort wieder verworfen werden
    keep.sort(function (a, b) { return a.d - b.d; });
    if (keep.length > MAX_PLATS) { keep.length = MAX_PLATS; }
    for (k = 0; k < keep.length; k++) {
      i = keep[k].i;
      r = candR[i];
      el = candE[i];
      pl = this._plMap.get(el);
      if (!pl) {
        pl = new Plat(el);
        pl.cover = candC[i];
        pl.clipEl = this._clipSel ? closest(el.parentNode, this._clipSel) : null;
        this._plMap.set(el, pl);
        this._plats.push(pl);
      }
      pl.seen = this._time;
      pl.scan = this._scanId;
      this._setPlatRect(pl, r, sx, sy);
    }
    // Nicht gefundene ausblenden, abgehängte entfernen, Anzahl begrenzen
    for (i = this._plats.length - 1; i >= 0; i--) {
      pl = this._plats[i];
      if (pl.scan !== this._scanId) {
        pl.visible = false;
        if (!isConnected(pl.el)) { this._dropPlat(i); }
      }
    }
    if (this._plats.length > MAX_PLATS) {
      this._plats.sort(function (a, b) { return (b.scan - a.scan) || (b.seen - a.seen); });
      while (this._plats.length > MAX_PLATS) { this._dropPlat(this._plats.length - 1); }
    }
  };

  proto._dropPlat = function (i) {
    var pl = this._plats[i];
    if (!pl) { return; }
    if (this._plMap) { this._plMap['delete'](pl.el); }
    pl.visible = false; pl.on = false;
    this._plats.splice(i, 1);
  };

  // Schnelle Aktualisierung der bekannten Kästen (beim Scrollen häufiger)
  proto._refreshPlats = function () {
    var i, pl, sx = window.pageXOffset || 0, sy = window.pageYOffset || 0;
    this._updateCeiling();
    for (i = 0; i < this._plats.length; i++) {
      pl = this._plats[i];
      if (pl.scan !== this._scanId) { continue; }
      if (!isConnected(pl.el)) { pl.visible = false; continue; }
      this._setPlatRect(pl, pl.el.getBoundingClientRect(), sx, sy);
    }
  };

  proto._setPlatRect = function (pl, r, sx, sy) {
    var w = r.width, c;
    if (w > 0.5 && Math.abs(w - pl.w) > 0.5) { this._resamplePlat(pl, w); }
    pl.rx = r.left; pl.ry = r.top; pl.rsx = sx; pl.rsy = sy;
    pl.visible = !!pl.h && w > 0.5 && r.height > 0.5 && r.bottom > 0 && r.top < this._H &&
      r.right > 0 && r.left < this._W;
    if (pl.clipEl) {
      if (!isConnected(pl.clipEl)) { pl.clipEl = null; return; }
      c = pl.clipEl.getBoundingClientRect();
      pl.crl = c.left; pl.crr = c.right; pl.rsl = pl.clipEl.scrollLeft || 0;
      if (c.width < 1 || r.top < c.top - 2 || r.top > c.bottom) { pl.visible = false; }
    }
  };

  proto._resamplePlat = function (pl, w) {
    var n = Math.max(2, Math.round(w / COL_W)), nh = new Float32Array(n), old = pl.h, on = pl.n, i, u, i0, i1, f;
    if (old && on > 1) {
      for (i = 0; i < n; i++) {
        u = i / (n - 1) * (on - 1);
        i0 = Math.floor(u); i1 = Math.min(on - 1, i0 + 1); f = u - i0;
        nh[i] = old[i0] * (1 - f) + old[i1] * f;
      }
    }
    pl.h = nh; pl.n = n; pl.w = w; pl.cw = w / n;
    pl.wob = 0; pl.wobHit = false;
  };

  proto._capAt = function (pl, x) {
    if (!pl.h) { return 0; }
    var i = ((x - pl.x) / pl.cw) | 0;
    if (i < 0) { i = 0; } else if (i >= pl.n) { i = pl.n - 1; }
    return pl.h[i];
  };

  proto._depositPlat = function (pl, x, area, spread) {
    var h = pl.h, n = pl.n, cw = pl.cw, maxC = this._capMax;
    if (!h || !(area > 0)) { return; }
    var c = (x - pl.x) / cw, R = Math.max(1, spread / cw);
    var i0 = Math.max(0, Math.floor(c - 2 * R)), i1 = Math.min(n - 1, Math.ceil(c + 2 * R));
    var i, d, sum = 0, k, v;
    for (i = i0; i <= i1; i++) { d = (i + 0.5 - c) / R; sum += Math.exp(-d * d); }
    if (!(sum > 0)) { return; }
    k = area / (cw * sum);
    for (i = i0; i <= i1; i++) {
      d = (i + 0.5 - c) / R;
      v = h[i] + k * Math.exp(-d * d);
      h[i] = v > maxC ? maxC : v;
    }
  };

  // Positionen pro Frame (Scroll-Ausgleich ohne Layout-Abfrage) + Liste sichtbarer Kästen
  proto._placePlats = function () {
    var plats = this._plats, i, pl, sx, sy, W = this._W, H = this._H, ceil = this._ceil;
    var lastClip = null, lastSL = 0, dl, cl, cr, nv = 0, off;
    this._nVis = 0;
    if (!this._platOn || !plats.length) { return; }
    sx = window.pageXOffset || 0; sy = window.pageYOffset || 0;
    // Sehr schnelles Scrollen: Kappen (und den Schneemann darauf) kurz ausblenden statt zittern
    if (Math.abs(sy - this._lastSy) > 30) { this._platHide = 0.25; }
    this._lastSy = sy;
    for (i = 0; i < plats.length; i++) {
      pl = plats[i];
      pl.on = false;
      if (!pl.visible || !pl.h) { continue; }
      off = sx - pl.rsx;
      pl.x = pl.rx - off;
      pl.y = pl.ry - (sy - pl.rsy);
      cl = pl.x; cr = pl.x + pl.w;
      if (pl.clipEl) {
        if (pl.clipEl !== lastClip) { lastClip = pl.clipEl; lastSL = pl.clipEl.scrollLeft || 0; }
        dl = lastSL - pl.rsl;
        pl.x -= dl; cl = pl.x; cr = pl.x + pl.w;
        if (cl < pl.crl - off) { cl = pl.crl - off; }
        if (cr > pl.crr - off) { cr = pl.crr - off; }
      }
      if (cl < 0) { cl = 0; }
      if (cr > W) { cr = W; }
      pl.cl = cl; pl.cr = cr;
      if (cr - cl < 4 || pl.y <= ceil + 2 || pl.y >= H - 4) { continue; }
      pl.on = true;
      this._vis[nv++] = pl;
    }
    this._nVis = nv;
  };

  proto._updatePlats = function (dt) {
    var vis = this._vis, nv = this._nVis, i, j, pl, h, n, d, m, k, keep, maxC = this._capMax, edge, top, v, gap;
    for (j = 0; j < nv; j++) {
      pl = vis[j]; h = pl.h; n = pl.n;
      m = MAX_SLOPE * pl.cw; k = Math.min(1, dt * 30);
      keep = Math.exp(-SETTLE * dt);
      gap = pl.lastUpd >= 0 ? this._time - pl.lastUpd : 0;
      if (gap > 0.5) { keep *= Math.exp(-SETTLE * gap); }
      pl.lastUpd = this._time;
      edge = maxC * 0.6;
      if (this._relaxDir) {
        for (i = 0; i < n - 1; i++) {
          d = h[i] - h[i + 1];
          if (d > m) { d = (d - m) * 0.5 * k; h[i] -= d; h[i + 1] += d; }
          else if (d < -m) { d = (-d - m) * 0.5 * k; h[i] += d; h[i + 1] -= d; }
        }
      } else {
        for (i = n - 2; i >= 0; i--) {
          d = h[i] - h[i + 1];
          if (d > m) { d = (d - m) * 0.5 * k; h[i] -= d; h[i + 1] += d; }
          else if (d < -m) { d = (-d - m) * 0.5 * k; h[i] += d; h[i + 1] -= d; }
        }
      }
      top = 0;
      for (i = 0; i < n; i++) {
        v = h[i] * keep;
        if (!(v > 0)) { v = 0; } else if (v > maxC) { v = maxC; }
        if ((i === 0 || i === n - 1) && v > edge) { v = edge; }   // abgerundete Enden
        h[i] = v;
        if (v > top) { top = v; }
      }
      pl.hMax = top;

      // Abrutschen: kurzes Zittern, dann fällt ein Brocken
      if (pl.wob > 0) {
        pl.wob -= dt;
        if (pl.wob <= 0) { pl.wob = 0; this._detach(pl); }
      } else {
        pl.slideNext -= dt;
        if (pl.slideNext <= 0) {
          pl.slideNext = pl.cover ? rand(3, 7) : rand(12, 30);
          this._maybeSlide(pl);
        }
      }
    }
  };

  proto._maybeSlide = function (pl) {
    var n = pl.n, h = pl.h, R, i, sl = 0, sr = 0, side, thr;
    R = pl.cover ? Math.max(3, Math.round(n * 0.35)) : Math.max(3, Math.min(8, Math.round(n * 0.25)));
    if (R > n) { R = n; }
    for (i = 0; i < R; i++) { sl += h[i]; sr += h[n - 1 - i]; }
    sl /= R; sr /= R;
    side = sr > sl ? 1 : -1;
    thr = this._capMax * (pl.cover ? 0.45 : 0.7);
    if (Math.max(sl, sr) < thr) { return; }
    if (!pl.cover && Math.random() < 0.5) { return; }   // Kästen seltener
    pl.wob = 0.7;
    pl.wobHit = false;
    pl.wobSide = side;
    if (side < 0) { pl.wobA = 0; pl.wobB = R - 1; } else { pl.wobA = n - R; pl.wobB = n - 1; }
  };

  // Brocken vom Kasten lösen
  proto._detach = function (pl) {
    var a = Math.max(0, pl.wobA), b = Math.min(pl.n - 1, pl.wobB), i, take, area = 0, x;
    for (i = a; i <= b; i++) { take = pl.h[i] * 0.75; pl.h[i] -= take; area += take * pl.cw; }
    if (pl.wobHit) {
      pl.wobHit = false;
      this._dropChunk(pl.x + pl.hitX, pl.y - 4, Math.max(area, 60), true, true, 0, 0);
      return;
    }
    if (area < 10) { return; }
    x = pl.wobSide < 0 ? pl.x + 3 : pl.x + pl.w - 3;
    if (x < pl.cl - 2 || x > pl.cr + 2) { return; }   // außerhalb des sichtbaren Ausschnitts
    this._dropChunk(x, pl.y - 4, area, true, false, pl.wobSide * rand(15, 45), -rand(15, 45));
  };

  /* ======================================================================
   * Partikel (Brocken, Sprühschnee, Puff-Wölkchen, Zungen-Flocke)
   * ====================================================================== */
  proto._spawn = function () {
    var ps = this._parts, i, p;
    for (i = 0; i < ps.length; i++) {
      p = ps[i];
      if (!p.alive) {
        p.alive = true; p.kind = 0; p.dep = false; p.big = false; p.hit = false;
        p.vx = 0; p.vy = 0; p.rot = 0; p.vr = 0; p.area = 0; p.life = 1; p.maxLife = 1;
        return p;
      }
    }
    return null;
  };

  proto._dropChunk = function (x, y, area, big, hit, vx, vy) {
    var p = this._spawn();
    if (!p) { return null; }
    p.kind = 0; p.dep = true; p.big = !!big; p.hit = !!hit; p.area = area; p.skip = null;
    p.d = clamp(Math.sqrt(area) * 1.1, big ? 7 : 3, 20);
    p.x = x; p.y = y; p.vx = vx || 0; p.vy = vy || 0;
    p.rot = rand(0, TAU); p.vr = rand(-5, 5);
    this._partSprite(p, p.d >= 4.5);
    return p;
  };

  proto._puff = function (x, y, n, size) {
    var i, p, a, sp;
    for (i = 0; i < n; i++) {
      p = this._spawn();
      if (!p) { return; }
      a = rand(-Math.PI, 0);
      sp = rand(25, 70);
      p.kind = 1;
      p.x = x + rand(-3, 3); p.y = y + rand(-2, 2);
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp * 0.6;
      p.d = clamp(size * rand(0.6, 1), 4, 14);
      p.rot = rand(0, TAU); p.vr = rand(-2, 2);
      p.life = p.maxLife = rand(0.35, 0.55);
      this._partSprite(p, true);
    }
  };

  proto._updateParticles = function (dt) {
    var ps = this._parts, i, k, p, pl, oy, damp, sy, surf, W = this._W, H = this._H;
    var sm = this._sm, s = sm.s, canBonk = this._canBonk();
    var hx = sm.x + sm.flip * 2 * s, hy = sm.gy + sm.bob - sm.headU * s, hr = 20 * s, rr, dx, dy, my;
    var vis = this._vis, nv = this._nVis;
    for (i = 0; i < ps.length; i++) {
      p = ps[i];
      if (!p.alive) { continue; }
      if (p.kind === 1) {
        damp = Math.max(0, 1 - 4 * dt);
        p.vx *= damp; p.vy *= damp;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        p.life -= dt;
        if (p.life <= 0) { p.alive = false; }
        continue;
      }
      if (p.kind === 2) {
        p.life += dt;
        p.y += p.vy * dt;
        p.x += Math.sin(p.life * 6) * 6 * dt;
        p.rot += p.vr * dt;
        my = sm.gy + sm.bob - sm.mouthU * s;
        if (p.y >= my - 2 || p.life > 4 || !sm.on) {
          p.alive = false;
          if (p.y >= my - 2 && sm.state === 'tongue' && !sm.caught) { sm.caught = true; sm.caughtT = sm.stateT; }
        }
        continue;
      }
      oy = p.y;
      p.vy += GRAV * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.x < -40 || p.x > W + 40 || p.y > H + 40) { p.alive = false; continue; }
      if (!p.dep) {
        p.life -= dt;
        if (p.life <= 0) { p.alive = false; continue; }
      }
      // Treffer am Kopf des Schneemanns
      if (p.big && canBonk && p.vy > 0) {
        dx = p.x - hx; dy = p.y - hy; rr = hr + p.d * 0.4;
        if (dx * dx + dy * dy < rr * rr) {
          p.alive = false;
          this._puff(p.x, p.y, 6, p.d * 0.6);
          this._smBonk();
          canBonk = false;
          continue;
        }
      }
      // Landung auf einem Kasten
      if (p.dep && !p.hit && p.vy > 0) {
        for (k = 0; k < nv; k++) {
          pl = vis[k];
          if (pl === p.skip || p.x < pl.cl || p.x > pl.cr) { continue; }
          sy = pl.y - this._capAt(pl, p.x);
          if (oy + p.d * 0.3 < sy && p.y + p.d * 0.3 >= sy) {
            this._depositPlat(pl, p.x, p.area, Math.max(4, p.d));
            if (p.big) { this._puff(p.x, sy, 5, p.d * 0.6); }
            p.alive = false;
            break;
          }
        }
        if (!p.alive) { continue; }
      }
      // Landung auf dem Boden
      surf = H - this._hAt(p.x);
      if (p.y + p.d * 0.3 >= surf && p.vy > 0) {
        if (p.dep && !(p.x >= this._iceA && p.x <= this._iceB)) {
          this._deposit(p.x, p.area, Math.max(6, p.d * 1.2));
          if (p.big) { this._puff(p.x, surf, 6, p.d * 0.7); }
        }
        p.alive = false;
      }
    }
  };

  /* ======================================================================
   * Wind und Flocken-Bewegung
   * ====================================================================== */
  proto._updateWind = function (dt) {
    var maxW = 22 * this.o.wind * (this._mobile ? 0.7 : 1), ov = this._debug.windOverride, target;
    this._windT -= dt;
    if (this._windT <= 0) {
      this._windT = rand(5, 13);
      this._windTarget = (Math.random() * 2 - 1) * maxW;
      if (Math.random() < 0.3) { this._windTarget *= 0.2; }
    }
    var st = this._storm, rate = 3;
    target = this._windTarget;
    if (st) { target = st.dir * 300 * (this._mobile ? 0.7 : 1) * st.env + this._windTarget * (1 - st.env); rate = 0.5; }
    if (ov !== null && ov !== undefined && isFinite(ov)) { target = +ov; }
    this._wind += (target - this._wind) * Math.min(1, dt / rate);
    this._gust = Math.sin(this._time * 0.7) * 0.25 + Math.sin(this._time * 1.9) * 0.1;
    if (st) { this._gust += st.env * (Math.sin(this._time * 3.1) * 0.25 + Math.sin(this._time * 7.3) * 0.1); }
  };

  proto._updateFlakes = function (dt) {
    var fl = this._flakes, n = this._active, W = this._W, H = this._H, h = this._h, hn = this._n;
    var wind = this._wind * (1 + this._gust), spd = this.o.speed;
    var acc = this.o.accumulate, mul = clamp(num(this._debug.accumulateMul, 1), 0, 100);
    var vis = this._vis, nv = this._nVis, i, k, f, rx, ci, oldY, area, pl, sy, landed;
    var turb = this._storm ? this._storm.env * 70 : 0;
    if (!h) { return; }
    for (i = 0; i < n; i++) {
      f = fl[i];
      oldY = f.y;
      f.y += f.vy * spd * dt;
      if (turb) { f.y += Math.sin(f.wob * 1.7 + f.x * 0.013) * turb * (0.4 + f.z) * dt; }
      f.x += wind * (0.35 + 0.9 * f.z) * dt;
      f.swayPh += f.swaySpd * dt;
      f.wob += f.wobSpd * dt;
      if (f.fi < 1) { f.fi = Math.min(1, f.fi + dt * 1.5); }
      if (f.x < -30) { f.x += W + 60; } else if (f.x > W + 30) { f.x -= W + 60; }
      rx = f.x + Math.sin(f.swayPh) * f.swayAmp;
      f.rx = rx;
      if (f.lands) {
        area = LAND_AREA * clamp(f.d / 7, 0.6, 1.5) * mul;
        // Kastenkanten kreuzen?
        landed = false;
        if (nv > 0) {
          for (k = 0; k < nv; k++) {
            pl = vis[k];
            if (rx < pl.cl || rx > pl.cr) { continue; }
            sy = pl.y - this._capAt(pl, rx);
            if (oldY + f.d * 0.3 < sy && f.y + f.d * 0.3 >= sy) {
              if (Math.random() < PLAT_LAND_P) {
                if (acc) { this._depositPlat(pl, rx, area, f.d * 0.8 + 3); }
                this._respawn(f);
                landed = true;
              }
              break;
            }
          }
        }
        if (landed) { continue; }
        ci = (rx / COL_W) | 0;
        if (ci < 0) { ci = 0; } else if (ci >= hn) { ci = hn - 1; }
        if (f.y + f.d * 0.3 >= H - h[ci]) {
          if (acc && rx >= 0 && rx <= W && !(rx >= this._iceA && rx <= this._iceB)) { this._deposit(rx, area, f.d * 0.9 + 4); }
          this._respawn(f);
        }
      } else {
        ci = (rx / COL_W) | 0;
        if (ci < 0) { ci = 0; } else if (ci >= hn) { ci = hn - 1; }
        if (f.y - f.d >= H - h[ci]) { this._respawn(f); }
      }
    }
  };

  /* ======================================================================
   * Schneesturm (verteilt die Schneedecke neu, der Schneemann stemmt sich dagegen)
   * ====================================================================== */
  proto._stormDue = function () {
    var iv = this.o.storm, t, raw, last;
    if (!iv) { return false; }
    // Wohnt er im Iglu (ab 30 min Lesezeit), stürmt es seltener: höchstens alle 12,5 min
    if (this._st && this._st.t >= T_HOME) { iv = Math.max(iv, 750); }
    t = new Date().getTime();
    raw = num(storeGet(STORE_STORM), NaN);
    if (isFinite(raw) && raw <= t) { last = raw; }
    else { last = this._stormMem; storeSet(STORE_STORM, String(last)); }
    return t - last >= iv * 1000;
  };

  proto._startStorm = function () {
    var sm = this._sm, h = this._h, i, sum = 0, t = new Date().getTime(), m = this._maxH;
    this._stormMem = t;
    storeSet(STORE_STORM, String(t));
    if (!h || this._reduced || !this._n) { return false; }
    if (sm.on && sm.mode === 'ground' && sm.pile > 0) { this._leavePile(); }
    for (i = 0; i < this._n; i++) { sum += h[i]; }
    this._storm = {
      t: 0, env: 0, acc: 0,
      dir: sm.on ? (sm.x < this._W / 2 ? 1 : -1) : (Math.random() < 0.5 ? -1 : 1),
      level: clamp(sum / this._n * 1.15, m * 0.2, m * 0.55),
      ph: rand(0, TAU), ph2: rand(0, TAU)
    };
    return true;
  };

  proto._stormEnv = function () {
    var st = this._storm, t, e;
    if (!st) { return 0; }
    t = st.t;
    e = t < 1.5 ? t / 1.5 : (t > STORM_DUR - 2.5 ? (STORM_DUR - t) / 2.5 : 1);
    e = clamp(e, 0, 1);
    return e * e * (3 - 2 * e);
  };

  proto._applyCount = function () {
    var t = this._targetCount();
    if (t > this._active) { this._setupFlakes(false); }
    else if (t < this._active) { this._active = t; }
  };

  // Pulverschnee, der dicht über dem Boden mit dem Sturm davonfegt
  proto._drift = function (dir) {
    var p = this._spawn(), x;
    if (!p) { return; }
    x = rand(0, this._W);
    p.kind = 1;
    p.x = x; p.y = this._H - this._hAt(x) - rand(0, 8);
    p.vx = dir * rand(160, 320); p.vy = -rand(15, 60);
    p.d = rand(5, 11);
    p.rot = rand(0, TAU); p.vr = rand(-4, 4);
    p.life = p.maxLife = rand(0.4, 0.8);
    this._partSprite(p, false);
  };

  proto._updateStorm = function (dt) {
    var st = this._storm, sm = this._sm, h = this._h, i, j, k, tgt, pl, mean, st0;
    if (!st) {
      this._stormChk -= dt;
      if (this._stormChk <= 0) {
        this._stormChk = 1;
        if (this._time > 8 && !this._reduced && !this._promo && !this._storyBusy() && this._stormDue()) { this._startStorm(); }
      }
      return;
    }
    st.t += dt;
    st.env = this._stormEnv();
    // Schneedecke zu Dünen umverteilen (auch auf den Kästen glätten)
    if (h && st.t > 1 && st.t < STORM_DUR - 1) {
      k = Math.min(1, dt * 0.7);
      for (i = 0; i < this._n; i++) {
        mean = (i + 0.5) * COL_W;
        if (mean >= this._iceA && mean <= this._iceB) { continue; }   // Eisfläche bleibt frei
        tgt = st.level * (0.8 + 0.12 * Math.sin(i * 0.07 + st.ph) + 0.08 * Math.sin(i * 0.23 + st.ph2));
        if (tgt > this._maxH) { tgt = this._maxH; }
        h[i] += (tgt - h[i]) * k;
      }
      for (i = 0; i < this._plats.length; i++) {
        pl = this._plats[i];
        if (!pl.h || !pl.n) { continue; }
        mean = 0;
        for (j = 0; j < pl.n; j++) { mean += pl.h[j]; }
        mean /= pl.n;
        for (j = 0; j < pl.n; j++) { pl.h[j] += (mean - pl.h[j]) * k * 0.5; }
      }
    }
    // Schneefegen
    st.acc += dt * 16 * st.env;
    while (st.acc >= 1) { st.acc -= 1; this._drift(st.dir); }
    // Schneemann stemmt sich gegen den Wind, bis der Sturm nachlässt
    if (sm.on && sm.mode !== 'air') {
      st0 = sm.state;
      if (st.t > 0.2 && st.t < STORM_DUR - 1.5 &&
          (st0 === 'move' || st0 === 'pause' || st0 === 'wave' || st0 === 'lookup')) {
        if (sm.mode === 'ground' && sm.pile > 0) { this._leavePile(); }
        if (!this._storyShelter()) { this._smState('brace'); }
      }
    }
    if (st.t >= STORM_DUR) {
      this._storm = null;
      this._calcMax();
    }
    this._applyCount();
  };

  /* ======================================================================
   * Schneemann
   * ====================================================================== */
  proto._initSnowman = function (keep) {
    var sm = this._sm, W = this._W, H = this._H, lo, hi, b, a;
    sm.s = Math.min(this._mobile ? 55 : 82, Math.max(34, H * 0.14)) / SM_UNITS;
    sm.reachF = 47 * sm.s;   // projizierte Blattkante im Gehen: 44,6 (nach rechts) bzw. 48,4 (nach links)
    sm.reachB = 28 * sm.s;
    sm.width = 64 * sm.s;
    sm.speed = this._mobile ? 26 : 34;
    sm.pileMax = Math.max(150, 0.18 * this._maxH * this._maxH);
    sm.on = !!this._snowmanOn && W >= 260 && H >= 220;
    lo = sm.reachF + 4; hi = W - sm.reachF - 4;
    if (!keep) {
      sm.mode = 'ground'; sm.plat = null; sm.jPl = null;
      sm.x = hi > lo ? rand(lo, hi) : W / 2;
      sm.dir = Math.random() < 0.5 ? 1 : -1;
      sm.pile = 0; sm.state = 'move'; sm.stateT = 0;
      sm.nextEvt = rand(6, 14); sm.jumpT = rand(12, 25); sm.bonkT = rand(3, 6);
      sm.blinkT = rand(1, 4); sm.blink = 0; sm.sa = 0; sm.wave = 0; sm.moveAmt = 0;
      sm.shoulder = 0; sm.hatSnow = 0; sm.stars = 0; sm.hatDx = 0; sm.hatDy = 0; sm.hatRot = 0;
      sm.carDx = 0; sm.carDy = 0; sm.carRot = 0; sm.headRot = 0;
      sm.hidden = false; sm.alpha = 1; sm.letter = false; sm.shelter = false; sm.hurry = false;
      sm.yaw = sm.dir * 1.25; sm.reach = 0; sm.ringR = false; sm.yawGoal = null;
      soberUp(sm);
    }
    if (sm.mode === 'ground') {
      sm.x = hi > lo ? clamp(sm.x, lo, hi) : W / 2;
      sm.gy = H - this._hAvg(sm.x, 12 * sm.s);
    }
    if (sm.state !== 'turn') { sm.flip = sm.dir; }
    if (sm.pile > sm.pileMax) { sm.pile = sm.pileMax; }
    sm.lastBx = sm.x + sm.dir * sm.reachF;
    b = Math.sqrt(sm.pile / 1.9); a = b * 1.25 + 3;
    sm.pileX = clamp(sm.x + sm.dir * (sm.reachF + a * 0.7), a, Math.max(a, W - a));
  };

  proto._smState = function (st) {
    var sm = this._sm;
    if ((st === 'turn' || st === 'crouch') && sm.mode === 'ground' && sm.pile > 0) { this._leavePile(); }
    sm.state = st; sm.stateT = 0; sm.thrown = false; sm.caught = false;
    // Außerhalb der Geschichte ist er nie versteckt (Sprung, Reduced Motion, Debug …)
    if (!STORY_ST[st]) { sm.hidden = false; sm.alpha = 1; sm.letter = false; sm.shelter = false; }
    if (st === 'turn') {
      // Drehung meist über die Vorderseite, manchmal zeigt er dabei den Rücken
      sm.turnY0 = sm.yaw || 0;
      sm.turnY1 = -sm.dir * 1.25 + (Math.random() < 0.35 ? sm.dir * TAU : 0);
    }
    if (st === 'pause') { sm.stateDur = rand(1.8, 3.5); }
    else if (st === 'wave') { sm.stateDur = rand(1.6, 2.4); }
    else if (st === 'move') { sm.lastBx = sm.x + sm.dir * sm.reachF; }
  };

  proto._leavePile = function () {
    var sm = this._sm, b = Math.sqrt(sm.pile / 1.9), a = b * 1.25 + 3;
    this._deposit(sm.pileX, sm.pile, a * 0.6 + 2);
    sm.pile = 0;
  };

  proto._canBonk = function () {
    var sm = this._sm, st = sm.state;
    if (sm.hidden || STORY_ST[st] || st === 'promo') { return false; }
    return sm.on && sm.mode !== 'air' && st !== 'bonk' && st !== 'crouch' && st !== 'land' &&
      st !== 'jump' && st !== 'fall';
  };

  // Schaufel schiebt: Spalten, die die Schaufelkante überstreicht, werden abgetragen
  proto._scrape = function () {
    var sm = this._sm, h = this._h, n = this._n, bx, a, b, i0, i1, i, e, got = 0;
    if (!h) { return; }
    bx = sm.x + sm.dir * sm.reachF;
    a = Math.min(sm.lastBx, bx); b = Math.max(sm.lastBx, bx);
    sm.lastBx = bx;
    i0 = Math.max(0, Math.floor(a / COL_W)); i1 = Math.min(n - 1, Math.floor(b / COL_W));
    for (i = i0; i <= i1; i++) {
      e = h[i] - SNOW_FLOOR;
      if (e > 0) { e *= 0.85; h[i] -= e; got += e; }
    }
    sm.pile += got * COL_W;
  };

  proto._spray = function () {
    var sm = this._sm, p = this._spawn(), b;
    if (!p) { return; }
    b = Math.sqrt(sm.pile / 1.9);
    p.kind = 0; p.dep = false;
    p.x = sm.pileX + rand(-b * 0.5, b * 0.5);
    p.y = this._H - this._hAt(p.x) - b * 0.9;
    p.vx = sm.dir * rand(20, 70); p.vy = -rand(50, 120);
    p.d = rand(2, 3.5);
    p.life = p.maxLife = rand(0.35, 0.6);
    this._partSprite(p, false);
  };

  proto._throwPile = function (back) {
    var sm = this._sm, s = sm.s, total = sm.pile, n, each, i, p, ox, oy;
    if (total <= 0) { return; }
    sm.pile = 0;
    n = clamp(Math.round(total / 80), 3, 14);
    each = total / n;
    ox = sm.x + sm.dir * 40 * s; oy = sm.gy - 22 * s;
    for (i = 0; i < n; i++) {
      p = this._dropChunk(ox + rand(-5, 5), oy + rand(-5, 5), each, false, false,
        sm.dir * (back ? -rand(40, 120) : rand(50, 150)),
        -(back ? rand(260, 340) : rand(180, 280)));
      if (!p) { this._deposit(ox, each * (n - i), 12); break; }
      p.vr = rand(-7, 7);
    }
  };

  // Ziel für einen Sprung auf eine Kastenkante suchen
  proto._findJumpTarget = function () {
    var sm = this._sm, vis = this._vis, nv = this._nVis, i, pl, lo, hi, top, rise, tx, dist, score;
    var best = null, bestScore = 1e9, bestPx = 0, gTop = this._H - this._hAt(sm.x) - 50;
    for (i = 0; i < nv; i++) {
      pl = vis[i];
      if (pl === sm.plat || pl.cover || pl.bn) { continue; }
      lo = Math.max(0, -pl.x) + sm.reachB;
      hi = Math.min(pl.w, this._W - pl.x) - sm.reachB;
      if (hi - lo < 2 * sm.width) { continue; }
      tx = clamp(sm.x + sm.dir * 60, pl.x + lo, pl.x + hi);
      top = pl.y - this._capAt(pl, tx);
      rise = sm.gy - top;
      if (rise > 240 || rise < -500) { continue; }
      if (top - 100 * sm.s < this._ceil + 4 || top > gTop) { continue; }
      dist = Math.abs(tx - sm.x);
      if (dist > 360) { continue; }
      score = dist + Math.random() * 80;
      if (score < bestScore) { bestScore = score; best = pl; bestPx = tx - pl.x; }
    }
    if (!best) { return false; }
    sm.jPl = best; sm.jPx = bestPx;
    return true;
  };

  proto._smJumpFrom = function () {
    var sm = this._sm, lo, hi, gx;
    if (!sm.on || sm.mode === 'air') { return false; }
    if (sm.mode === 'plat' && Math.random() < 0.6) {
      lo = sm.reachF + 4; hi = this._W - sm.reachF - 4;
      gx = sm.x + sm.dir * rand(40, 90);
      sm.jPl = null; sm.jGx = hi > lo ? clamp(gx, lo, hi) : this._W / 2;
    } else if (!this._findJumpTarget()) {
      if (sm.mode !== 'plat') { return false; }
      lo = sm.reachF + 4; hi = this._W - sm.reachF - 4;
      sm.jPl = null; sm.jGx = hi > lo ? clamp(sm.x + sm.dir * 60, lo, hi) : this._W / 2;
    }
    var ex = sm.jPl ? sm.jPl.x + sm.jPx : sm.jGx;
    if (Math.abs(ex - sm.x) > 4) { sm.dir = ex > sm.x ? 1 : -1; sm.flip = sm.dir; }
    this._smState('crouch');
    return true;
  };

  proto._jumpEnd = function () {
    var sm = this._sm;
    if (sm.jPl) {
      if (!sm.jPl.on) { return false; }
      sm.jex = sm.jPl.x + sm.jPx;
      sm.jey = sm.jPl.y - this._capAt(sm.jPl, sm.jex) + 1;
    } else {
      sm.jex = sm.jGx;
      sm.jey = this._H - this._hAvg(sm.jGx, 12 * sm.s);
    }
    return true;
  };

  proto._beginJump = function () {
    var sm = this._sm, dx, dy, rise;
    sm.mode = 'air';
    sm.plat = null;
    sm.jx0 = sm.x; sm.jy0 = sm.gy;
    if (!this._jumpEnd()) { this._smFall(); return; }
    dx = sm.jex - sm.jx0; dy = sm.jey - sm.jy0;
    sm.jDur = clamp(0.5 + Math.sqrt(dx * dx + dy * dy) / 900, 0.5, 1.1);
    rise = sm.jy0 - sm.jey;
    sm.jArc = 45 + Math.max(0, rise) * 0.55 + (rise < 0 ? 40 : 0);
    this._smState('jump');
  };

  proto._land = function () {
    var sm = this._sm;
    if (sm.jPl && sm.jPl.on) {
      sm.mode = 'plat'; sm.plat = sm.jPl; sm.px = sm.jPx;
      sm.jumpT = rand(6, 14);
    } else {
      sm.mode = 'ground'; sm.plat = null;
      sm.jumpT = rand(20, 45);
    }
    sm.x = sm.jex; sm.gy = sm.jey;
    sm.jPl = null;
    this._puff(sm.x, sm.gy, 4, 6);
    this._smState('land');
  };

  proto._smFall = function () {
    var sm = this._sm;
    sm.mode = 'air'; sm.plat = null; sm.jPl = null; sm.vy = 0;
    this._smState('fall');
  };

  proto._footprint = function () {
    var sm = this._sm, pl = sm.plat, i, fx, side, R, take, area = 0, j, n;
    if (!pl || !pl.h) { return; }
    n = pl.n;
    fx = sm.x + rand(-6, 6) * sm.s;
    i = ((fx - pl.x) / pl.cw) | 0;
    if (i < 0) { i = 0; } else if (i >= n) { i = n - 1; }
    pl.h[i] *= 0.55;
    if (i > 0) { pl.h[i - 1] *= 0.8; }
    if (i < n - 1) { pl.h[i + 1] *= 0.8; }
    // In Randnähe etwas Schnee seitlich herunterschieben
    if ((sm.px < 30 || sm.px > pl.w - 30) && Math.random() < 0.4) {
      side = sm.px < pl.w / 2 ? -1 : 1;
      R = Math.min(3, n);
      for (j = 0; j < R; j++) {
        i = side < 0 ? j : n - 1 - j;
        take = pl.h[i] * 0.6; pl.h[i] -= take; area += take * pl.cw;
      }
      if (area > 4) {
        this._dropChunk(side < 0 ? pl.x + 2 : pl.x + pl.w - 2, pl.y - 3, area, false, false,
          side * rand(20, 50), -rand(30, 70));
      }
    }
  };

  proto._smBonk = function () {
    var sm = this._sm;
    this._smState('bonk');
    sm.lastBonk = this._time;
    sm.hatSnow = 1;
    sm.hatSnowT = 6;
  };

  // Gezielt einen Brocken über dem Schneemann lösen (oder ihn notfalls „vom Himmel“ fallen lassen)
  proto._planBonk = function (force) {
    var sm = this._sm, s = sm.s, hx, hy, best = null, i, pl, c;
    if (!sm.on || !this._canBonk()) { return false; }
    hx = sm.x + sm.flip * 2 * s; hy = sm.gy - sm.headU * s;
    for (i = 0; i < this._nVis; i++) {
      pl = this._vis[i];
      if (pl === sm.plat || pl.wob > 0) { continue; }
      if (hx < pl.cl + 4 || hx > pl.cr - 4) { continue; }
      if (pl.y > hy - 60) { continue; }
      if (!best || pl.y > best.y) { best = pl; }
    }
    if (best && (force || this._capAt(best, hx) >= 2.5)) {
      c = ((hx - best.x) / best.cw) | 0;
      best.wob = 0.6; best.wobHit = true; best.hitX = hx - best.x;
      best.wobA = Math.max(0, c - 4); best.wobB = Math.min(best.n - 1, c + 4);
    } else if (force) {
      this._dropChunk(hx, Math.max(this._ceil + 10, hy - 280), 90, true, true, 0, 0);
    } else {
      return false;
    }
    if (sm.mode === 'ground' && sm.pile > 0 && sm.state === 'move') { /* Haufen bleibt vor der Schaufel */ }
    this._smState('lookup');
    return true;
  };

  proto._smEvents = function (dt) {
    var sm = this._sm, r;
    sm.nextEvt -= dt;
    sm.jumpT -= dt;
    if (sm.jumpT <= 0) {
      sm.jumpT = sm.mode === 'plat' ? rand(6, 14) : rand(20, 45);
      if (this._platOn && this._smJumpFrom()) { return; }
    }
    if (sm.nextEvt <= 0) {
      sm.nextEvt = rand(7, 18);
      r = Math.random();
      if (sm.mode === 'ground' && r < 0.25 && sm.pile > sm.pileMax * 0.3) { this._smState('toss'); }
      else if (r < 0.45) { this._smState('pause'); }
      else if (r < 0.6) { this._smState('wave'); }
      else if (r < 0.72) { this._smState('turn'); }
      else if (r < 0.86) { this._smState('tongue'); }
      else { this._smState('sneeze'); }
    }
  };

  // Wohin schaut der Schneemann (räumliche Drehung) in welchem Zustand?
  proto._yawTarget = function () {
    var sm = this._sm, d = sm.dir;
    switch (sm.state) {
      case 'pause': return d * 0.45;
      case 'wave': return d * 0.12;
      case 'tongue': case 'sneeze': return d * 0.4;
      case 'bonk': case 'lookup': return d * 0.35;
      case 'enter': case 'inside': return Math.PI;
      case 'exit': return d * 0.15;
      case 'mail': return d * 0.8;
      case 'watch': case 'wed': case 'birth': return sm.yawGoal != null ? sm.yawGoal : 0;
      case 'ev': case 'life': case 'promo': return sm.yawGoal != null ? sm.yawGoal : d * 0.45;
      default: return d * 1.25;
    }
  };

  proto._updateSnowman = function (dt) {
    var sm = this._sm;
    if (!sm.on) { return; }
    var W = this._W, H = this._H, s = sm.s, pl = sm.plat, p, moving = 0, lean = 0, hop = 0;
    var sa = 0, wave = 0, sqx = 1, sqy = 1, shake = 0, stars = 0;
    var eyes = 'open', mouth = 'smile', brow = 0, lookX = sm.dir * 0.6, lookY = 0.1, headRot = 0;
    var carDx = 0, carDy = 0, carRot = 0, hatDx = 0, hatDy = 0, hatRot = 0, freeLook = true;
    var lo, hi, dx, front, speed, gY, hc, slope, wb, sq, b, a, st, hx, hy, d2, d, ov;

    sm.t += dt; sm.stateT += dt;

    // Kopf-/Mundhöhe für Treffer und Zungen-Gag (eigene Figur oder eingebauter Schneemann)
    if (this._fig && this._fig.ready) {
      sm.topU = this._fig.hU * this._fig.footY;
      sm.headU = sm.topU * 0.85;
      sm.mouthU = sm.topU * 0.6;
    } else {
      sm.headU = 72; sm.mouthU = 56; sm.topU = 98;
    }

    // Blinzeln (manchmal doppelt)
    if (sm.blink > 0) { sm.blink -= dt; }
    sm.blinkT -= dt;
    if (sm.blinkT <= 0) { sm.blink = 0.13; sm.blinkT = Math.random() < 0.2 ? 0.3 : rand(2.2, 5.5); }

    // Steht er auf einem Kasten, der weg ist, aus dem Bild scrollt oder unter die Schneedecke rutscht?
    if (sm.mode === 'plat') {
      if (!pl || !pl.on) {
        this._smFall();
      } else {
        lo = Math.max(0, -pl.x) + sm.reachB;
        hi = Math.min(pl.w, W - pl.x) - sm.reachB;
        if (pl.y - this._capAt(pl, pl.x + sm.px) >= H - this._hAt(pl.x + sm.px) - 4) {
          sm.mode = 'ground'; sm.plat = null; sm.x = pl.x + sm.px;
          this._smState('land');
        } else if (hi - lo < 10 || pl.y - 100 * s < this._ceil) {
          this._smFall();
        } else if (sm.px < lo || sm.px > hi) {
          sm.px = clamp(sm.px, lo, hi);
        }
      }
      pl = sm.plat;
    }

    switch (sm.state) {
      case 'move':
        if (sm.mode === 'air') { this._smFall(); break; }
        moving = 1;
        if (sm.mode === 'ground') {
          speed = sm.speed * (1 - 0.35 * Math.min(1, sm.pile / sm.pileMax));
          dx = sm.dir * speed * dt;
          sm.x += dx;
          sm.walk += Math.abs(dx) / (5 * s);
          // Sperrzonen (Teich, Bank, Hügel, Spielplätze der Familie): umdrehen oder ohne Schaufeln durchgehen
          b = this._st ? this._shovelZone() : 0;
          if (b === 2) { this._smState('turn'); }
          else if (b === 1 && sm.pile > 0) { this._smState('toss'); }
          else {
            if (b === 1) { sm.lastBx = sm.x + sm.dir * sm.reachF; } else { this._scrape(); }
            front = sm.x + sm.dir * sm.reachF;
            if ((sm.dir > 0 && front >= W - 2) || (sm.dir < 0 && front <= 2)) { this._smState('turn'); }
            else if (sm.pile >= sm.pileMax) { this._smState(Math.random() < 0.5 ? 'throw' : 'toss'); }
            else { this._smEvents(dt); }
          }
        } else if (sm.mode === 'plat' && pl) {
          dx = sm.dir * sm.speed * 0.85 * dt;
          sm.px += dx;
          sm.walk += Math.abs(dx) / (5 * s);
          st = Math.floor(sm.walk / Math.PI);
          if (st !== sm.lastStep) { sm.lastStep = st; this._footprint(); }
          lo = Math.max(0, -pl.x) + sm.reachB;
          hi = Math.min(pl.w, W - pl.x) - sm.reachB;
          if ((sm.dir > 0 && sm.px >= hi) || (sm.dir < 0 && sm.px <= lo)) {
            sm.px = clamp(sm.px, lo, hi);
            sm.x = pl.x + sm.px;
            if (!(Math.random() < 0.45 && this._smJumpFrom())) { this._smState('turn'); }
          } else {
            this._smEvents(dt);
          }
        }
        break;

      case 'pause':
        lookX = Math.sin(sm.stateT * 1.4) * 0.9; lookY = 0.2;
        if (sm.stateT >= sm.stateDur) { this._smState('move'); }
        break;

      case 'wave':
        wave = Math.min(1, sm.stateT / 0.25, Math.max(0, sm.stateDur - sm.stateT) / 0.25);
        mouth = 'open'; lookX = 0; lookY = 0.3;
        if (sm.stateT >= sm.stateDur) { this._smState('move'); }
        break;

      case 'throw':
      case 'toss':
        p = Math.min(1, sm.stateT / 0.9);
        sa = -(sm.state === 'toss' ? 1.9 : 1.15) * Math.sin(Math.PI * p);
        lean = -0.12 * Math.sin(Math.PI * p);
        eyes = p > 0.25 && p < 0.6 ? 'squeeze' : 'open';
        mouth = 'o';
        if (!sm.thrown && p >= 0.45) { sm.thrown = true; this._throwPile(sm.state === 'toss'); }
        if (p >= 1) { this._smState(sm.state === 'throw' ? 'turn' : 'move'); }
        break;

      case 'turn':
        p = Math.min(1, sm.stateT / 0.6);
        sm.flip = sm.dir * Math.cos(Math.PI * p);
        lookX = sm.flip * 0.6;
        sm.yaw = sm.turnY0 + (sm.turnY1 - sm.turnY0) * (p * p * (3 - 2 * p));
        hop = Math.sin(Math.PI * p) * 7 * s;
        if (p >= 1) { sm.dir = -sm.dir; sm.flip = sm.dir; sm.yaw = wrapA(sm.turnY1); this._smState('move'); }
        break;

      case 'tongue':
        // Kopf in den Nacken, Zunge raus, eine Flocke fällt genau hinein
        freeLook = false;
        headRot = -0.35 * Math.min(1, sm.stateT / 0.3);
        lookX = 0.3 * sm.dir; lookY = -1; brow = 0.6;
        mouth = 'tongue';
        if (!sm.thrown && sm.stateT >= 0.35) {
          sm.thrown = true;
          p = this._spawn();
          if (p) {
            p.kind = 2;
            p.x = sm.x + sm.flip * 9 * s;
            p.y = Math.max(0, sm.gy - sm.mouthU * s - 110);
            p.vy = 75; p.life = 0; p.d = 7; p.rot = 0; p.vr = 1.5;
            this._partSprite(p, true);
          }
        }
        if (sm.caught) {
          headRot = -0.35 * Math.max(0, 1 - (sm.stateT - sm.caughtT) / 0.4);
          eyes = 'happy'; mouth = 'smile'; brow = 0;
          if (sm.stateT - sm.caughtT > 1) { this._smState('move'); }
        } else if (sm.stateT > 3.4) {
          this._smState('move');
        }
        break;

      case 'sneeze':
        // „Haa… haa… TSCHI!“ – die Karotte fliegt hoch und landet wieder im Gesicht
        freeLook = false;
        st = sm.stateT;
        if (st < 0.75) {
          headRot = -0.3 * (st / 0.75); eyes = 'squeeze'; mouth = 'o'; brow = 1;
          carDx = Math.sin(st * 60) * 0.4;
        } else if (st < 0.95) {
          headRot = 0.22; eyes = 'squeeze'; mouth = 'open'; sqy = 0.86; sqx = 1.1;
          if (!sm.thrown) {
            sm.thrown = true;
            this._puff(sm.x + sm.flip * 16 * s, sm.gy - 56 * s, 5, 8);
          }
        }
        if (st >= 0.75 && st < 1.75) {
          p = (st - 0.75) / 1;
          carDx = 9 * p; carDy = -42 * Math.sin(Math.PI * p); carRot = p * TAU * 2;
          if (st >= 0.95) { eyes = 'open'; mouth = 'o'; brow = 1; lookX = 0.4 * sm.dir; lookY = -0.9; }
        } else if (st >= 1.75) {
          eyes = 'happy'; mouth = 'smile';
          if (st >= 2.3) { this._smState('move'); }
        }
        break;

      case 'lookup':
        // Hat etwas über sich gehört …
        freeLook = false;
        lookX = 0.2 * sm.dir; lookY = -1; brow = 0.8; mouth = 'o'; headRot = -0.12;
        if (sm.stateT > 3.5) { this._smState('move'); }
        break;

      case 'bonk':
        freeLook = false;
        st = sm.stateT;
        if (st < 0.15) { sqy = 0.82; sqx = 1.12; eyes = 'squeeze'; mouth = 'o'; }
        if (st < 0.7) {
          p = st / 0.7;
          hatDy = -28 * Math.sin(Math.PI * p);
          hatRot = Math.sin(st * 20) * 0.35 * (1 - p);
          hatDx = -4 * Math.sin(Math.PI * p);
        } else {
          hatRot = 0.12 * clamp(1 - (st - 1.9) / 0.4, 0, 1);
        }
        if (st >= 0.15 && st < 1.9) {
          eyes = 'dazed'; mouth = 'o'; brow = 0.5;
          headRot = Math.sin(st * 6) * 0.1;
          stars = Math.min(1, (st - 0.15) / 0.2) * Math.min(1, (1.9 - st) / 0.2);
        } else if (st >= 1.9 && st < 2.6) {
          eyes = 'squeeze'; mouth = 'smile';
          shake = Math.sin(st * 40) * 0.12 * Math.sin(Math.PI * (st - 1.9) / 0.7);
        } else if (st >= 2.6) {
          eyes = 'open'; brow = 0.4; lookX = 0; lookY = -0.6;
          if (st >= 3) { this._smState('move'); }
        }
        break;

      case 'brace':
        // Stemmt sich gegen den Sturm
        freeLook = false;
        lean = -0.24 * (this._storm ? this._storm.dir : sm.dir) * sm.dir * Math.min(1, sm.stateT / 0.4);
        shake = Math.sin(sm.stateT * 31) * 0.03;
        eyes = 'squeeze'; mouth = 'o'; brow = 1;
        hatDx = (this._storm ? this._storm.dir : sm.dir) * sm.dir * 3 * Math.min(1, sm.stateT / 0.4);   // Wind schiebt den Hut mit
        hatRot = Math.sin(sm.stateT * 23) * 0.1;
        if (!this._storm || this._storm.t > STORM_DUR - 1.5 || sm.stateT > STORM_DUR) { this._smState('move'); }
        break;

      case 'crouch':
        sqy = 1 - 0.22 * Math.min(1, sm.stateT / 0.2); sqx = 2 - sqy;
        brow = 0.6;
        if (sm.stateT >= 0.2) { this._beginJump(); }
        break;

      case 'jump':
        p = Math.min(1, sm.stateT / sm.jDur);
        if (!this._jumpEnd()) { this._smFall(); break; }
        sm.x = sm.jx0 + (sm.jex - sm.jx0) * p;
        sm.gy = sm.jy0 + (sm.jey - sm.jy0) * p - sm.jArc * 4 * p * (1 - p);
        sqy = 1 + 0.18 * Math.cos(Math.PI * p); sqx = 1 - 0.12 * Math.cos(Math.PI * p);
        wave = 1; mouth = 'open'; brow = 0.6;
        if (p >= 1) { this._land(); }
        break;

      case 'land':
        p = Math.min(1, sm.stateT / 0.22);
        sqy = 0.78 + 0.22 * p; sqx = 2 - sqy;
        if (p >= 1) { this._smState('move'); }
        break;

      case 'fall':
        sm.vy = Math.min(700, sm.vy + SM_GRAV * dt);
        sm.gy += sm.vy * dt;
        lo = sm.reachF + 4; hi = W - sm.reachF - 4;
        sm.x = hi > lo ? clamp(sm.x, lo, hi) : W / 2;
        wave = 1; mouth = 'o'; brow = 1; lookY = 1; freeLook = false;
        sqy = 1.08; sqx = 0.94;
        gY = H - this._hAvg(sm.x, 12 * s);
        if (sm.gy >= gY) {
          sm.gy = gY; sm.mode = 'ground'; sm.plat = null;
          this._puff(sm.x, gY, 5, 7);
          this._smState('land');
        }
        break;

      case 'goto': case 'build': case 'play': case 'enter': case 'inside': case 'exit': case 'mail':
      case 'dig': case 'watch': case 'wed': case 'birth': case 'ev': case 'life': case 'promo':
        ov = sm.state === 'promo' ? this._promoSm(dt) : this._storySm(dt);
        if (ov) {
          moving = ov.mv || 0; sa = ov.sa || 0; lean = ov.lean || 0; wave = ov.wave || 0; hop = ov.hop || 0;
          if (ov.sq) { sqy = ov.sq; sqx = 2 - ov.sq; }
          if (ov.eyes) { eyes = ov.eyes; }
          if (ov.mouth) { mouth = ov.mouth; }
          if (ov.lx != null) { lookX = ov.lx; lookY = ov.ly; freeLook = false; }
          if (ov.hr) { headRot = ov.hr; }
          if (ov.hatRot) { hatRot = ov.hatRot; }
          if (ov.hatDx) { hatDx = ov.hatDx; }
          if (ov.brow) { brow = ov.brow; }
        }
        break;

      default:
        this._smState('move');
    }

    if (sm.state !== 'turn') {
      sm.flip = sm.dir;
      sm.yaw = turnTo(sm.yaw || 0, this._yawTarget(), dt * 7);
    }

    // Position je nach Untergrund
    if (sm.mode === 'ground') {
      lo = sm.reachF - 4; hi = W - sm.reachF + 4;
      sm.x = hi > lo ? clamp(sm.x, lo, hi) : W / 2;
      hc = this._hAvg(sm.x, 12 * s);
      sm.gy += (H - hc - sm.gy) * Math.min(1, dt * 12);
      slope = Math.atan2(this._hAt(sm.x - 14 * s) - this._hAt(sm.x + 14 * s), 28 * s);
      sm.baseTilt += (clamp(slope * 0.8, -0.35, 0.35) - sm.baseTilt) * Math.min(1, dt * 8);
    } else if (sm.mode === 'plat' && sm.plat) {
      sm.x = sm.plat.x + sm.px;
      sm.gy = sm.plat.y - this._capAt(sm.plat, sm.x) + 1;
      sm.baseTilt += (0 - sm.baseTilt) * Math.min(1, dt * 8);
    }

    // Blick zur Maus, wenn sie nah ist
    if (freeLook && this._mt && now() - this._mt < 3000) {
      hx = sm.x; hy = sm.gy - 64 * s;
      dx = this._mx - hx; d2 = this._my - hy;
      d = dx * dx + d2 * d2;
      if (d < 260 * 260 && d > 1) { d = Math.sqrt(d); lookX = dx / d; lookY = d2 / d; }
    }

    // Schnee auf dem Hut rutscht nach einer Weile herunter
    if (sm.hatSnow > 0 && sm.state !== 'bonk') {
      sm.hatSnowT -= dt;
      if (sm.hatSnowT <= 0) {
        sm.hatSnow = 0;
        this._dropChunk(sm.x, sm.gy - sm.topU * s, 25, false, false, -sm.dir * rand(20, 40), -rand(40, 80));
      }
    }

    // Präsentation
    // Beim Schaufeln auf dem Banner hat er die Schaufel in der Hand (nicht geschultert)
    var bnDig = sm.state === 'promo' && this._promo && (this._promo.ph === 'shovel' || this._promo.ph === 'pitch');
    var shoulderTarget = (!bnDig && (sm.mode !== 'ground' || sm.state === 'crouch' || sm.state === 'land' || (sm.restSh && sm.state === 'life'))) ? 1 : 0;
    sm.shoulder += (shoulderTarget - sm.shoulder) * Math.min(1, dt * 8);
    sm.moveAmt += (moving - sm.moveAmt) * Math.min(1, dt * 6);
    sm.bounceT += dt * 9 * (0.3 + 0.7 * sm.moveAmt);
    wb = Math.sin(sm.bounceT);
    sm.tilt = sm.baseTilt + wb * 0.07 * sm.moveAmt + lean * sm.dir + shake;
    sm.bob = -Math.abs(wb) * 2 * s * sm.moveAmt - hop;
    sq = Math.sin(sm.bounceT * 2) * 0.03 * sm.moveAmt + Math.sin(sm.t * 2.2) * 0.01;
    sm.sqx = sqx * (1 - sq); sm.sqy = sqy * (1 + sq);
    sm.sa = sa; sm.wave = wave;
    sm.eyes = eyes; sm.mouth = mouth; sm.brow = brow;
    sm.lookX += (lookX - sm.lookX) * Math.min(1, dt * 10);
    sm.lookY += (lookY - sm.lookY) * Math.min(1, dt * 10);
    sm.headRot += (headRot - sm.headRot) * Math.min(1, dt * 14);
    sm.carDx = carDx; sm.carDy = carDy; sm.carRot = carRot;
    sm.hatDx = hatDx; sm.hatDy = hatDy; sm.hatRot = hatRot; sm.stars = stars;

    // Schiebehaufen vor der Schaufel
    b = Math.sqrt(sm.pile / 1.9); a = b * 1.25 + 3;
    sm.pileX = clamp(sm.x + sm.dir * (sm.reachF + a * 0.7), a, Math.max(a, W - a));
    if (moving && sm.mode === 'ground' && sm.pile > 30) {
      sm.sprayAcc += dt * 5;
      while (sm.sprayAcc >= 1) { sm.sprayAcc -= 1; this._spray(); }
    }

    // Ab und zu „zufällig“ einen Brocken auf den Kopf bekommen
    sm.bonkT -= dt;
    if (sm.bonkT <= 0) {
      sm.bonkT = rand(1.5, 3);
      if (this._platOn && this._time - sm.lastBonk > 60 && (sm.state === 'move' || sm.state === 'pause') &&
          Math.random() < 0.08) {
        this._planBonk(false);
      }
    }
  };

  /* ======================================================================
   * Zeichnen
   * ====================================================================== */
  proto._blit = function (ctx, spr, k, x, y, rot, sx, sy) {
    var dpr = this._dpr, c = Math.cos(rot), s = Math.sin(rot), half = spr._half;
    ctx.setTransform(dpr * k * sx * c, dpr * k * sx * s, -dpr * k * sy * s, dpr * k * sy * c, dpr * x, dpr * y);
    ctx.drawImage(spr, -half, -half, half * 2, half * 2);
  };

  proto._drawFlakes = function (ctx, near) {
    var fl = this._flakes, n = this._active, fade = this._fade, i, f, q;
    for (i = 0; i < n; i++) {
      f = fl[i];
      if (f.near !== near || !f.spr) { continue; }
      q = Math.sin(f.wob * 1.7) * 0.06;
      ctx.globalAlpha = f.alpha * f.fi * fade;
      this._blit(ctx, f.spr, f.k, f.rx, f.y, f.rot + Math.sin(f.wob) * 0.2, 1 + q, 1 - q);
    }
    ctx.globalAlpha = 1;
  };

  // Oberkante der Bodenschneedecke als glatte Kurve (ein Pfad)
  proto._traceTop = function (ctx, yOff) {
    var h = this._h, n = this._n, H = this._H + yOff, cw = COL_W, i, cx, cy, nx, ny;
    ctx.moveTo(-4, H - h[0]);
    ctx.lineTo(0.5 * cw, H - h[0]);
    for (i = 1; i < n - 1; i++) {
      cx = (i + 0.5) * cw; cy = H - h[i];
      nx = cx + cw; ny = H - h[i + 1];
      ctx.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5);
    }
    ctx.lineTo((n - 0.5) * cw, H - h[n - 1]);
    ctx.lineTo(this._W + 4, H - h[n - 1]);
  };

  proto._drawSnow = function (ctx) {
    if (!this._h || this._hMax < 0.4) { return; }
    var W = this._W, H = this._H, col = this._col, band = this._mobile ? 5 : 7, fade = this._fade;
    var G = this._glit, h = this._h, n = this._n, i, g, a, idx, hh, x, y, L;
    // Füllung mit Verlauf: oben hell, in der Tiefe leicht bläulich – keine Kontur
    var grad = this._snowGrad(ctx);
    ctx.beginPath();
    this._traceTop(ctx, 0);
    ctx.lineTo(W + 4, H + 10); ctx.lineTo(-4, H + 10); ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    // weiche, helle Oberkante (Licht von oben)
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    this._traceTop(ctx, 1.2);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = col.glow;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
    // Glitzer
    ctx.fillStyle = col.hi;
    for (i = 0; i < G.length; i++) {
      g = G[i];
      a = Math.sin(this._time * g.sp + g.ph);
      if (a < 0) { if (g.vis) { g.vis = false; g.u = Math.random(); } continue; }
      if (a < 0.55) { continue; }
      g.vis = true;
      a = (a - 0.55) / 0.45;
      idx = (g.u * (n - 1)) | 0;
      hh = h[idx];
      if (hh < (g.edge ? 3 : 14)) { continue; }
      x = (idx + 0.5) * COL_W;
      y = g.edge ? H - hh - 0.5 : H - hh + band + 2.5;
      L = 1 + 2.6 * a;
      ctx.globalAlpha = fade * a;
      ctx.fillRect(x - L, y - 0.6, 2 * L, 1.2);
      ctx.fillRect(x - 0.6, y - L, 1.2, 2 * L);
    }
    ctx.globalAlpha = fade;
  };

  // Gemeinsamer Verlauf für Bodenschnee und Schiebehaufen
  proto._snowGrad = function (ctx) {
    var H = this._H, top = H - Math.max(this._hMax, 8) - 2, col = this._col, g;
    g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, col.hi);
    g.addColorStop(0.3, col.body);
    g.addColorStop(1, col.deep);
    return g;
  };

  proto._capY = function (pl, i, amp) {
    var v = pl.y + 0.5 - pl.h[i];
    if (amp > 0 && i >= pl.wobA && i <= pl.wobB) { v += Math.sin(this._time * 55 + i * 1.7) * amp; }
    return v;
  };

  // Schneekappe auf einem Kasten: über der Oberkante, runde Überhänge, kleine Tropfnasen
  proto._drawPlats = function (ctx) {
    var vis = this._vis, nv = this._nVis, i, pl, clipped, col = this._col;
    ctx.lineJoin = 'round';
    for (i = 0; i < nv; i++) {
      pl = vis[i];
      if (pl.hMax < 0.6) { continue; }
      clipped = pl.cl > pl.x + 0.5 || pl.cr < pl.x + pl.w - 0.5;
      if (clipped) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(pl.cl, pl.y - 40, pl.cr - pl.cl, 60);
        ctx.clip();
      }
      ctx.fillStyle = col.body;
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = col.glow;    // nur Lichtkante, keine Kontur
      this._drawCaps(ctx, pl);
      this._capShade(ctx, pl);
      if (clipped) { ctx.restore(); }
    }
  };

  // Schneekappe auf einem Kasten: nur dort, wo wirklich Schnee liegt (zusammenhängende
  // Abschnitte), mit runden Enden und kleinen Tropfnasen. Die Unterkante wird NICHT
  // umrandet – sonst zöge sich ein dunkler Strich über die ganze Kastenbreite.
  proto._drawCaps = function (ctx, pl) {
    var h = pl.h, n = pl.n, cw = pl.cw, x0 = pl.x, y0 = pl.y + 0.5, over = 2.5, MIN = 1.5;
    var amp = pl.wob > 0 ? 1.4 : 0, i, a, b, k, cx, cy, nx, ny, xs, xe, u, dx, hh, len, r, idx, top;
    // Tropfnasen zuerst (die Kappe deckt ihren Ansatz ab)
    for (k = 0; k < 3; k++) {
      u = pl.drip[k];
      idx = (u * (n - 1)) | 0;
      hh = h[idx];
      if (hh < 4) { continue; }
      dx = x0 + u * pl.w;
      len = Math.min(6, hh * 0.45);
      r = 1.6 + len * 0.3;
      ctx.beginPath();
      ctx.moveTo(dx + r, y0 - 1);
      ctx.quadraticCurveTo(dx + r, y0 + len, dx, y0 + len);
      ctx.quadraticCurveTo(dx - r, y0 + len, dx - r, y0 - 1);
      ctx.fill();
    }
    i = 0;
    while (i < n) {
      if (h[i] < MIN) { i++; continue; }
      a = i; top = 0;
      while (i < n && h[i] >= MIN) { if (h[i] > top) { top = h[i]; } i++; }
      b = i - 1;
      xs = a === 0 ? x0 - over : x0 + a * cw;
      xe = b === n - 1 ? x0 + pl.w + over : x0 + (b + 1) * cw;
      ctx.beginPath();
      ctx.moveTo(xs, y0);
      cy = this._capY(pl, a, amp);
      cx = x0 + (a + 0.5) * cw;
      ctx.quadraticCurveTo(xs, cy, cx, cy);
      for (k = a + 1; k <= b; k++) {
        nx = x0 + (k + 0.5) * cw; ny = this._capY(pl, k, amp);
        ctx.quadraticCurveTo(cx, cy, (cx + nx) * 0.5, (cy + ny) * 0.5);
        cx = nx; cy = ny;
      }
      ctx.lineTo(cx, cy);
      ctx.quadraticCurveTo(xe, cy, xe, y0);
      ctx.fill();     // schließt intern entlang der Oberkante des Kastens
      if (top >= 2.5) {
        // helle Oberkante, nur innerhalb der Kappe
        ctx.save(); ctx.clip();
        ctx.translate(0, 1); ctx.stroke();
        ctx.restore();
      }
    }
  };

  // Hellblaue Schattenkante unten in der Kappe – nur dort, wo genug Schnee liegt (kein clip)
  proto._capShade = function (ctx, pl) {
    var h = pl.h, n = pl.n, cw = pl.cw, y = pl.y - 1.6, i, run = false, any = false;
    ctx.beginPath();
    for (i = 0; i < n; i++) {
      if (h[i] >= 4.5) {
        if (!run) { ctx.moveTo(pl.x + i * cw + 1.5, y); run = true; any = true; }
        else { ctx.lineTo(pl.x + (i + 1) * cw, y); }
      } else if (run) {
        ctx.lineTo(pl.x + i * cw - 1.5, y);
        run = false;
      }
    }
    if (run) { ctx.lineTo(pl.x + n * cw - 1.5, y); }
    if (!any) { return; }
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = this._col.shade;
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
  };

  // Schiebehaufen als weicher Hügel, der fließend in die Schneedecke übergeht:
  // Glockenkurve auf die Bodenhöhe addiert (zur Schaufel hin steiler), gleicher Verlauf.
  proto._drawPile = function (ctx) {
    var sm = this._sm, b = Math.sqrt(sm.pile / 1.9), a = b * 1.25 + 3, cx = sm.pileX, d = sm.dir;
    var H = this._H, W = this._W, sb = a * 0.5, sf = a * 0.75, x0, x1, x, dx, u, y, step = 2, first = true;
    var grad = this._snowGrad(ctx);
    x0 = Math.max(-4, cx - 2.6 * Math.max(sb, sf));
    x1 = Math.min(W + 4, cx + 2.6 * Math.max(sb, sf));
    ctx.beginPath();
    for (x = x0; x <= x1 + 0.01; x += step) {
      dx = x - cx;
      u = dx / ((dx * d < 0) ? sb : sf);          // Seite zum Schneemann (-d) steiler
      y = H - this._hAvg(x, 3) - b * Math.exp(-u * u) * (1 + 0.05 * Math.sin(dx * 0.35));
      if (first) { ctx.moveTo(x, y); first = false; } else { ctx.lineTo(x, y); }
    }
    ctx.lineTo(x1, H + 10); ctx.lineTo(x0, H + 10); ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    // weiche Lichtkante oben (nur innerhalb des Hügels)
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    first = true;
    for (x = x0; x <= x1 + 0.01; x += step) {
      dx = x - cx;
      u = dx / ((dx * d < 0) ? sb : sf);
      y = H - this._hAvg(x, 3) - b * Math.exp(-u * u) * (1 + 0.05 * Math.sin(dx * 0.35));
      if (first) { ctx.moveTo(x, y + 1.2); first = false; } else { ctx.lineTo(x, y + 1.2); }
    }
    ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.strokeStyle = this._col.glow; ctx.stroke();
    ctx.restore();
  };

  proto._drawSnowman = function (ctx) {
    var sm = this._sm;
    if (!sm.on) { return; }
    if (this._platHide > 0 && (sm.mode === 'plat' || (sm.mode === 'air' && sm.jPl))) { return; }
    if (sm.hidden) { return; }
    var fl = sm.flip, fs = fl < 0 ? -1 : 1;
    if (fl > -0.06 && fl < 0.06) { fl = 0.06 * fs; }
    if (sm.mode === 'ground' && sm.pile > 2) { this._drawPile(ctx); }
    ctx.save();
    if (sm.alpha != null && sm.alpha < 1) { ctx.globalAlpha = this._fade * Math.max(0, sm.alpha); }
    ctx.translate(sm.x, sm.gy + sm.bob);
    ctx.rotate(sm.tilt);
    if (this._fig && this._fig.ready) {
      ctx.scale(fl * sm.s * sm.sqx, sm.s * sm.sqy);
      drawFigureLocal(ctx, sm, this._col, fs, sm.t, this._fig);
    } else {
      ctx.scale(sm.s * sm.sqx, sm.s * sm.sqy);
      drawSnowfolk(ctx, sm, this._col, sm.t, (this._st && this._st.w >= 2) ? STY_MAN_R : STY_MAN);
    }
    if (sm.can && this._st) { this._beerHand(ctx, sm); }
    ctx.restore();
  };

  proto._drawParticles = function (ctx) {
    var ps = this._parts, i, p, fade = this._fade, k;
    for (i = 0; i < ps.length; i++) {
      p = ps[i];
      if (!p.alive || !p.spr) { continue; }
      k = p.k;
      if (p.kind === 1) {
        ctx.globalAlpha = fade * clamp(p.life / p.maxLife, 0, 1);
        k *= 1 + (1 - p.life / p.maxLife) * 0.8;
      } else if (p.kind === 0 && !p.dep) {
        ctx.globalAlpha = fade * clamp(p.life / p.maxLife, 0, 1);
      } else {
        ctx.globalAlpha = fade;
      }
      this._blit(ctx, p.spr, k, p.x, p.y, p.rot, 1, 1);
    }
    ctx.globalAlpha = 1;
  };

  proto._draw = function () {
    var ctx = this._ctx, dpr = this._dpr;
    if (!ctx || !this._canvas) { return; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    if (this._W < 1 || this._H < 1) { return; }
    if (!this._reduced) { this._drawFlakes(ctx, false); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = this._fade;
    if (!this._reduced && this._nVis && this._platHide <= 0) { this._drawPlats(ctx); }
    this._drawSnow(ctx);
    if (this._st) {
      try { this._drawStoryBack(ctx); } catch (e1) { this._storyFail(e1, ctx); }
    }
    if (this._promo) {
      try { this._drawPromo(ctx, false); } catch (e3) { this._promoFail(e3, ctx); }
    }
    this._drawSnowman(ctx);
    if (this._st) {
      try { this._drawStoryFront(ctx); } catch (e2) { this._storyFail(e2, ctx); }
    }
    if (this._promo) {
      try { this._drawPromo(ctx, true); } catch (e4) { this._promoFail(e4, ctx); }
    }
    ctx.globalAlpha = 1;
    if (!this._reduced) {
      this._drawParticles(ctx);
      this._drawFlakes(ctx, true);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  };

  /* ======================================================================
   * Hauptschleife
   * ====================================================================== */
  proto._update = function (dt) {
    this._time += dt;
    this._updateStorm(dt);
    this._updateWind(dt);
    if (this._platOn) { this._updatePlats(dt); }
    this._updateFlakes(dt);
    this._updateField(dt);
    this._updateSnowman(dt);
    if (this._promo) {
      try { this._updatePromo(dt); } catch (e0) { this._promoFail(e0, null); }
    }
    if (this._st) {
      try { this._updateStory(dt); } catch (e) { this._storyFail(e, null); }
    }
    this._updateParticles(dt);
  };

  // Sicherheitsnetz: Ein Fehler in der Geschichte schaltet nur die Geschichte (für diesen
  // Seitenaufruf) ab – Schnee und Schneemann laufen weiter, der gespeicherte Stand bleibt.
  proto._storyFail = function (err, ctx) {
    var sm = this._sm;
    this._st = null;
    try {
      if (window.console && window.console.warn) { window.console.warn('Snowflakes: Geschichte wegen eines Fehlers pausiert.', err); }
    } catch (e) { /* egal */ }
    if (sm) {
      sm.hidden = false; sm.alpha = 1; sm.letter = false; sm.shelter = false; sm.ringR = false; sm.reach = 0;
      sm.restSh = false; soberUp(sm);
      if (STORY_ST[sm.state]) { this._smState('move'); }
    }
    if (ctx) {
      // Zeichenzustand kann mitten in save/transform stehen: vollständig zurücksetzen
      try { this._canvas.width = this._canvas.width; } catch (e3) { /* egal */ }
      this._needResize = true;
    }
  };

  proto._frame = function (ts) {
    this._raf = 0;
    if (this._destroyed || !this._running) { return; }
    var dbg = this._debug, t0 = now(), realDt, scale, dt, steps, sub, i, scrolling, ms;
    if (typeof ts !== 'number' || !isFinite(ts)) { ts = t0; }
    realDt = this._last < 0 ? 0 : (ts - this._last) / 1000;
    this._last = ts;
    if (!(realDt > 0)) { realDt = 0; } else if (realDt > DT_MAX) { realDt = DT_MAX; }
    scale = clamp(num(dbg.timeScale, 1), 0, 20);
    dt = realDt * scale;
    steps = Math.min(12, Math.max(1, Math.ceil(dt / DT_MAX - 1e-9)));
    sub = dt / steps;

    this._inFrame = true;
    var ok = false, err = null, sup;
    try {
      if (this._needResize) { this._needResize = false; this._resize(); }

      // Offene Overlays/Lightboxen (gedrosselt) oder Tippen auf Touch-Geräten: sanft ausblenden
      this._ovAcc += realDt;
      if (this._ovAcc >= 0.5) {
        this._ovAcc = 0;
        this._overlay = false;
        if (this._ovSel) {
          try { this._overlay = !!document.querySelector(this._ovSel); } catch (e1) { this._ovSel = null; }
        }
      }
      sup = this._overlay || (this._typing && this._mobile);
      if (sup && this._promo) { this._promoEnd(true); }
      if (sup !== this._suppressed) {
        this._suppressed = sup;
        this._canvas.style.opacity = sup ? '0' : '1';
      }
      if (sup) { ok = true; return; }

      if (this._platHide > 0) { this._platHide -= realDt; }
      // Kästen: Rechtecke gedrosselt abfragen, beim Scrollen häufiger
      if (this._platOn) {
        scrolling = now() - this._scrollT < 300;
        this._scanAcc += realDt; this._refAcc += realDt;
        if (this._scanAcc >= (scrolling ? 0.6 : 1.5)) {
          this._scanAcc = 0; this._refAcc = 0;
          this._rescanPlats();
        } else if (this._refAcc >= (scrolling ? 0.06 : 0.25)) {
          this._refAcc = 0;
          this._refreshPlats();
        }
        this._placePlats();
        try { this._bnTrack(realDt); } catch (eB) { this._bn = null; }
      }
      // Werbeauftritt: Banner nachführen (gedrosselt) bzw. gelegentlich prüfen, ob er fällig ist
      if (this._promo) { this._promoPlace(realDt); } else if (!this._pmOff) { this._promoTick(realDt); }
      for (i = 0; i < steps; i++) { this._update(sub); }
      this._fade = Math.min(1, this._fade + realDt / 1.2);
      this._saveAcc += realDt;
      if (this._saveAcc >= 5) { this._saveAcc = 0; this._saveSnow(); }
      this._uiAcc += realDt;
      if (this._uiAcc >= 0.25) {
        this._uiAcc = 0;
        if (Toggle.owners[0] === this) { Toggle.setBottom(10 + this._hAt(26)); }
      }
      this._draw();
      ok = true;
    } catch (e2) {
      err = e2;
    } finally {
      this._inFrame = false;
      // Fehler zählen; nach 5 Fehlern in Folge gibt sich der Effekt geordnet auf
      if (ok) { this._errCount = 0; } else { this._errCount++; }
      if (this._running && !this._destroyed && this._errCount < 5) {
        this._raf = window.requestAnimationFrame(this._onFrameB);
      }
    }
    if (!ok && this._errCount >= 5) {
      try {
        if (window.console && window.console.warn) { window.console.warn('Snowflakes: Effekt nach wiederholten Fehlern beendet.', err); }
      } catch (e3) { /* egal */ }
      this.destroy();
      return;
    }
    if (!ok || this._suppressed) { return; }
    ms = now() - t0;
    dbg.lastFrameMs = ms;
    if (typeof dbg.onFrame === 'function') {
      try { dbg.onFrame(ms, realDt); } catch (e) { /* Debug-Callback darf nichts kaputt machen */ }
    }
  };

  /* ======================================================================
   * Geschichte: Iglu, Hund und ein ganzes Leben (Fortschritt = Lesezeit)
   * ====================================================================== */
  var STORE_STORY = 'sfComic.story.v1';
  var T_BUILD = 600;        // ab 10 min Lesezeit: Iglu bauen
  var BUILD_STEP = 20;      // alle 20 s ein Block
  var IG_ROWS = [5, 4, 3, 2];
  var IG_BLOCKS = 14;
  var T_DOG = 1200;         // ab 20 min: Hund
  var T_HOME = 1800;        // ab 30 min: eingezogen
  var T_TREE = 2700;        // ab 45 min: ein ganzes Leben …
  var T_HOUSE = 3300;
  var T_MAIL = 3900;
  var T_LAMP = 4500;
  var DOG = '#c98d54', DOG_DARK = '#8d5a2f', DOG_LIGHT = '#ecc596';
  var FW_COLS = ['#ffd23f', '#f2930d', '#7fc8ff', '#ff7bb0', '#9dff8a'];
  var STORY_ST = { 'goto': 1, 'build': 1, 'enter': 1, 'inside': 1, 'exit': 1, 'play': 1, 'mail': 1, 'dig': 1, 'watch': 1, 'wed': 1, 'birth': 1, 'ev': 1, 'life': 1 };

  function storyRead() {
    var raw = storeGet(STORE_STORY), d = null;
    try { d = raw ? JSON.parse(raw) : null; } catch (e) { d = null; }
    if (!d || typeof d !== 'object') { d = {}; }
    return {
      t: Math.max(0, num(d.t, 0)), b: clamp(Math.round(num(d.b, 0)), 0, IG_BLOCKS), dog: num(d.dog, 0) > 0 ? 1 : 0,
      w: clamp(Math.round(num(d.w, 0)), 0, 2), k: clamp(Math.round(num(d.k, 0)), 0, 2),
      kb: [num(d.kb && d.kb[0], 0), num(d.kb && d.kb[1], 0)], wt: num(d.wt, 0),
      mini: num(d.mini, 0) > 0 ? 1 : 0, an: clamp(Math.round(num(d.an, 0)), 0, 9999), vd: Math.round(num(d.vd, 0)),
      lf: Math.max(0, num(d.lf, 0)), lp: Math.max(0, num(d.lp, 0)), pd: num(d.pd, 0) > 0 ? 1 : 0,
      bp: Math.max(0, num(d.bp, 0)),
      pn: Math.max(0, num(d.pn, 0)), pc: clamp(Math.round(num(d.pc, 0)), 0, 1e6)
    };
  }

  function heartPath(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.8, y - r * 1.4, x, y - r * 0.5);
    ctx.bezierCurveTo(x + r * 0.8, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
    ctx.closePath();
  }

  // Hund in lokalen Einheiten (schaut nach rechts, Pfoten bei y = 0)
  function drawDogLocal(ctx, d, t) {
    var mv = d.mv, ph = d.walk, sit = d.sit, up = d.up * (1 - mv);
    var wag = Math.sin(d.wagT) * (0.35 + 0.65 * d.happy);
    var hy = -24 - sit * 7 - up * 3, hx = 14 - sit * 2;
    var l1 = Math.sin(ph) * 3.2 * mv, l2 = Math.sin(ph + Math.PI) * 3.2 * mv;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (d.headOnly) { hy = -10 + (d.nod || 0); hx = 4; }

    function leg(x0, y0, x1, y1) {
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
      ctx.lineWidth = 5.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.lineWidth = 3.4; ctx.strokeStyle = DOG; ctx.stroke();
    }
    if (d.headOnly) {
      // nur Vorderpfoten und Kopf (Hund liegt in der Hütte und schaut heraus)
      ctx.beginPath(); ctx.ellipse(hx + 6, -2, 4.2, 2.6, 0, 0, TAU); ctx.ellipse(hx - 4, -2, 4.2, 2.6, 0, 0, TAU);
      ctx.fillStyle = DOG; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    } else {
    // Schwanz
    ctx.beginPath();
    ctx.moveTo(-12, -15 + sit * 8);
    ctx.quadraticCurveTo(-20, -18 + sit * 9, -19 + wag * 5, -28 + sit * 10);
    ctx.lineWidth = 4.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.lineWidth = 2.6; ctx.strokeStyle = DOG; ctx.stroke();
    // hintere Beine (beim Sitzen gefaltet)
    if (sit < 0.5) { leg(-9, -9, -9 + l1, 0); leg(-5, -9, -5 + l2, 0); }
    // Körper
    ctx.save();
    ctx.translate(-2, -12 - sit * 2);
    ctx.rotate(-0.5 * sit);
    ctx.beginPath(); ctx.ellipse(2, -2, 14, 8, 0, 0, TAU);
    ctx.fillStyle = DOG; ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(5, 2.5, 7, 3, 0, 0, TAU);
    ctx.fillStyle = DOG_LIGHT; ctx.fill();
    ctx.restore();
    if (sit >= 0.5) {
      ctx.beginPath(); ctx.ellipse(-9, -5, 7, 5.5, 0, 0, TAU);
      ctx.fillStyle = DOG; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-5, -1, 4, 1.8, 0, 0, TAU);
      ctx.fillStyle = DOG_DARK; ctx.fill();
    }
    // vordere Beine
    leg(7, -9 - sit * 4, 8 + l2 - sit * 1, 0);
    leg(11, -9 - sit * 4, 12 + l1 - sit * 1, 0);
    }
    // Halsband
    ctx.beginPath(); ctx.moveTo(hx - 5, hy + 6); ctx.quadraticCurveTo(hx - 1, hy + 9, hx + 3, hy + 7.5);
    ctx.lineWidth = 2.6; ctx.strokeStyle = BLADE; ctx.stroke();
    ctx.beginPath(); ctx.arc(hx, hy + 9.6, 1.6, 0, TAU); ctx.fillStyle = STAR; ctx.fill();
    // Kopf
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(-0.35 * up + Math.sin(t * 2.1) * 0.04 + (d.hRot || 0));
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU);
    ctx.fillStyle = DOG; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(7, 3, 6, 4.2, 0, 0, TAU);
    ctx.fillStyle = DOG_LIGHT; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(12.4, 1.6, 2, 0, TAU); ctx.fillStyle = COAL; ctx.fill();
    if (d.ball) {
      ctx.beginPath(); ctx.arc(13, 7, 4, 0, TAU); ctx.fillStyle = '#f4f8fd'; ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
    } else if (d.yawn > 0.15) {
      ctx.beginPath(); ctx.ellipse(8, 6.5, 2.6, 1 + 3.2 * d.yawn, 0.15, 0, TAU); ctx.fillStyle = '#5a2a2a'; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
    } else if (d.happy > 0.3) {
      ctx.beginPath(); ctx.ellipse(8.5, 7.5, 2, 3, 0.2, 0, TAU); ctx.fillStyle = TONGUE; ctx.fill();
    }
    // Auge
    if (d.blink > 0 || d.squint) {
      ctx.beginPath(); ctx.moveTo(1.6, -2.4); ctx.lineTo(4.4, -2.2);
      ctx.lineWidth = 1.5; ctx.strokeStyle = COAL; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(3, -2.4 - up, 1.7, 0, TAU); ctx.fillStyle = COAL; ctx.fill();
      ctx.beginPath(); ctx.arc(3.5, -3 - up, 0.55, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
    }
    // Schlappohr
    ctx.save();
    ctx.translate(-3, -5);
    ctx.rotate(0.35 + Math.sin(t * 3 + d.walk) * 0.12 * (0.3 + mv) + d.earFlap);
    ctx.beginPath(); ctx.ellipse(0, 5, 3.4, 7, 0, 0, TAU);
    ctx.fillStyle = DOG_DARK; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  proto._storyLoad = function () {
    var d = storyRead();
    this._st = {
      t: d.t, b: d.b, dog: d.dog, w: d.w, k: d.k, kb: d.kb, wt: d.wt, uns: 0, L: null, by: {}, byK: 1,
      folk: [], mound: null, wed: null, birth: null, visitT: rand(20, 60), fsp: [], flash: [],
      cool: 6, homeT: rand(30, 80), playT: rand(15, 45), mailT: rand(60, 160), mail: false,
      fly: null, ball: null, dogE: null, fx: [], fw: [], fwT: 1, clk: 0,
      hour: 12, mon: 0, day: 1, yr: 2000,
      mini: d.mini, an: d.an, vd: d.vd, lf: d.lf, lp: d.lp, pd: d.pd, bp: d.bp, pn: d.pn, pc: d.pc, life: null,
      ev: null, evForce: null, sb: null, bird: null, birdT: rand(15, 45), miniF: null
    };
    this._storyClock();
  };

  proto._storySave = function () {
    var st = this._st, cur;
    if (!st || !this.o.persist) { return; }
    cur = storyRead();
    // Delta anderer Tabs übernehmen, aber nie hinter die eigene Lesezeit zurückfallen
    // (Speicher blockiert/voll/gelöscht -> cur.t wäre 0)
    st.t = Math.max(st.t, cur.t + st.uns);
    st.uns = 0;
    st.b = Math.max(st.b, Math.min(cur.b, this._storyNeed()));
    st.dog = Math.max(st.dog, cur.dog);
    if (cur.w > st.w) { st.w = cur.w; st.wt = cur.wt; }
    if (cur.k > st.k) { st.k = cur.k; st.kb = cur.kb; }
    st.mini = Math.max(st.mini || 0, cur.mini); st.an = Math.max(st.an || 0, cur.an); st.vd = Math.max(st.vd || 0, cur.vd);
    st.lf = Math.max(st.lf || 0, cur.lf); st.lp = Math.max(st.lp || 0, cur.lp);
    st.pd = Math.max(st.pd || 0, cur.pd);
    st.bp = Math.max(st.bp || 0, cur.bp);
    // Werbeauftritt: späterer Termin bzw. höhere Anzahl gewinnt (auch über Tabs hinweg)
    st.pn = Math.max(st.pn || 0, cur.pn); st.pc = Math.max(st.pc || 0, cur.pc);
    this._storyWrite();
  };

  proto._storyWrite = function () {
    var st = this._st;
    storeSet(STORE_STORY, JSON.stringify({
      v: 1, t: Math.round(st.t), b: st.b, dog: st.dog, w: st.w, k: st.k,
      kb: [Math.round(st.kb[0] || 0), Math.round(st.kb[1] || 0)], wt: Math.round(st.wt || 0),
      mini: st.mini ? 1 : 0, an: st.an || 0, vd: st.vd || 0, lf: Math.round(st.lf || 0), lp: Math.round(st.lp || 0),
      pd: st.pd ? 1 : 0, bp: Math.round(st.bp || 0), pn: Math.round(st.pn || 0), pc: st.pc || 0
    }));
  };

  proto._storyClock = function () {
    var st = this._st, dc = this._debug && this._debug.clock, d = dc ? new Date(dc) : new Date();
    st.hour = d.getHours(); st.mon = d.getMonth(); st.day = d.getDate(); st.yr = d.getFullYear();
    st.clk = 20;
  };

  proto._storyNeed = function () {
    var st = this._st;
    if (!st || st.t < T_BUILD) { return 0; }
    return Math.min(IG_BLOCKS, 1 + Math.floor((st.t - T_BUILD) / BUILD_STEP));
  };

  proto._storyEvening = function () { var h = this._st.hour; return h >= 17 || h < 7; };
  proto._storyXmas = function () { return this._st.mon === 11 && this._st.day <= 26; };
  proto._storyNewYear = function () {
    var st = this._st;
    return (st.mon === 11 && st.day === 31 && st.hour >= 18) || (st.mon === 0 && st.day === 1 && st.hour < 2);
  };

  // Aufteilung der Szene unten links
  proto._storyLayout = function () {
    var st = this._st, sm = this._sm, s = sm.s || 0.8, W = this._W, L = st.L || (st.L = {}), x;
    L.s = s;
    L.R = 64 * s; L.Hd = L.R * 0.86;
    L.cx = Math.max(L.R + 12, (sm.reachF || 40) + 10);
    L.small = this._mobile || W < 640;
    L.annex = st.w >= 2 ? L.R * 0.55 : 0;
    L.treeX = W >= 360 ? L.cx - L.R * 0.62 : -1;          // seitlich vor dem Iglu
    x = L.cx + L.R + L.annex;
    L.houseX = L.small ? -1 : x + 64 * s;
    L.mailX = L.small ? -1 : x + 150 * s;
    L.lampX = L.small ? -1 : x + 218 * s;
    L.sceneEnd = L.small ? x + 10 * s : L.lampX + 20 * s;
    L.doorX = L.cx;
    L.buildX = L.cx + L.R + (sm.reachF || 40) * 0.7;
    L.mailStand = L.mailX + 30 * s;
    L.archX = Math.min(W - 50 * s, L.sceneEnd + 90 * s - L.annex);   // Bogen springt nicht, wenn der Anbau kommt
    L.birthX = L.cx + 4 * s;
    this._extLayout(L);
    this._lifeLayout(L);
    return L;
  };

  // Bodenhöhe unter einem Objekt (sanft nachgeführt, damit nichts zappelt)
  // Feste Bodenhöhe der Szene: Schnee und Schieben verschieben nichts
  proto._storyBase = function () {
    var s = this._st.L ? this._st.L.s : 1;
    return this._H - 4 * s + 1;
  };

  // Der Platz rund ums Iglu bleibt freigeschaufelt (flache Schneeschicht auf fester Höhe)
  proto._storyYard = function (dt) {
    var st = this._st, L = st.L, h = this._h, s = L.s, y = 4 * s, end = L.sceneEnd, i, i1, k = Math.min(1, dt * 0.8);
    if (!h) { return; }
    if (st.wed || (st.w >= 2 && st.t - st.wt < 3600)) { end = Math.max(end, L.archX + 40 * s); }
    i1 = Math.min(this._n - 1, Math.ceil(end / COL_W));
    for (i = 0; i <= i1; i++) {
      if (h[i] > y) { h[i] -= (h[i] - y) * k; }
    }
  };

  // Schneewall vor dem Fuß eines Objekts: es steht im Schnee statt darauf
  proto._snowBank = function (ctx, x, hw, base) {
    var s = this._st.L.s, col = this._col;
    ctx.beginPath(); ctx.ellipse(x, base + 1, hw * 1.08 + 3, 5 * s + 1.5, 0, Math.PI, TAU); ctx.closePath();
    ctx.fillStyle = col.body; ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, base + 2, hw * 1.08 + 1, 5 * s, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineWidth = 1.8; ctx.strokeStyle = col.glow; ctx.stroke();
  };

  // Block k des Iglus: Rechteck im Bildschirm
  proto._storySlot = function (k, base) {
    var L = this._st.L, r = 0, i = k, n, rh = L.Hd / IG_ROWS.length, hw, bw;
    while (r < IG_ROWS.length && i >= IG_ROWS[r]) { i -= IG_ROWS[r]; r++; }
    if (r >= IG_ROWS.length) { r = IG_ROWS.length - 1; i = 0; }
    n = IG_ROWS[r];
    hw = L.R * Math.sqrt(Math.max(0, 1 - (r / IG_ROWS.length) * (r / IG_ROWS.length))) + 2;
    bw = 2 * hw / n;
    return { x: L.cx - hw + i * bw, y: base - (r + 1) * rh, w: bw, h: rh };
  };

  proto._storyGo = function (x, after, hurry) {
    var sm = this._sm, lo = sm.reachF - 4, hi = this._W - sm.reachF + 4;
    if (sm.pile > 0) { this._leavePile(); }
    sm.tx = hi > lo ? clamp(x, lo, hi) : this._W / 2;
    sm.after = after; sm.hurry = !!hurry;
    this._smState('goto');
  };

  // Sturm: ab ins Iglu (wenn es fertig und nicht zu weit weg ist)
  proto._storyShelter = function () {
    var st = this._st, sm = this._sm;
    if (!st || !st.L || st.t < T_HOME || st.b < IG_BLOCKS || sm.mode !== 'ground') { return false; }
    if (Math.abs(sm.x - st.L.doorX) > 520) { return false; }
    sm.shelter = true;
    this._storyGo(st.L.doorX, 'enter', true);
    return true;
  };

  proto._storyArrive = function () {
    var sm = this._sm, st = this._st, L = st.L;
    sm.hurry = false;
    if (sm.after === 'build' && st.b < this._storyNeed() && !st.fly) {
      sm.dir = L.cx < sm.x ? -1 : 1; sm.flip = sm.dir;
      this._smState('build');
    } else if (sm.after === 'enter') {
      this._smState('enter');
    } else if (sm.after === 'mail') {
      sm.dir = L.mailX < sm.x ? -1 : 1; sm.flip = sm.dir;
      this._smState('mail');
    } else if (sm.after === 'dig' && st.mound) {
      sm.dir = st.mound.x > sm.x ? 1 : -1; sm.flip = sm.dir;
      this._smState('dig');
    } else if (sm.after === 'wed' && st.wed) {
      sm.dir = 1; sm.flip = 1;
      this._smState('wed');
    } else if (sm.after === 'ev' && st.ev) {
      this._extArrive();
    } else if (sm.after === 'birth' && st.birth) {
      sm.dir = 1; sm.flip = 1;
      this._smState('birth');
    } else if (sm.after === 'life' && st.life && st.life.da) {
      this._smState('life');
    } else {
      this._smState('move');
    }
  };

  // Zustände des Schneemanns, die zur Geschichte gehören; gibt Darstellungswerte zurück
  proto._storySm = function (dt) {
    var sm = this._sm, st = this._st, s = sm.s, p, dx, sp, L, sl;
    if (!st || !st.L || sm.mode !== 'ground') {
      sm.hidden = false; sm.alpha = 1; sm.letter = false; sm.shelter = false;
      this._smState('move');
      return null;
    }
    L = st.L;
    if (sm.state === 'ev') { return this._extSm(dt); }
    if (sm.state === 'life') { return this._lifeSm(dt); }
    if (sm.state === 'dig' || sm.state === 'watch' || sm.state === 'wed' || sm.state === 'birth') {
      return this._familySm(dt);
    }
    switch (sm.state) {
      case 'goto':
        // Ziel im erreichbaren Bereich halten (Fenster kann kleiner geworden sein)
        sm.tx = clamp(sm.tx, sm.reachF - 4, Math.max(sm.reachF - 4, this._W - sm.reachF + 4));
        dx = sm.tx - sm.x;
        sp = sm.speed * (sm.hurry ? 2.8 : 1.15);
        // Notbremse nach Fensterbreite statt fester 30 s (sonst Teleport auf breiten Fenstern)
        if (Math.abs(dx) <= sp * dt + 0.5 || sm.stateT > 20 + this._W / sp) {
          sm.x = sm.tx; this._storyArrive();
          return { mv: 0 };
        }
        sm.dir = dx > 0 ? 1 : -1; sm.flip = sm.dir;
        sm.x += sm.dir * sp * dt;
        sm.walk += sp * dt / (5 * s);
        return { mv: 1, sa: -0.35, lean: sm.hurry ? 0.1 : 0, mouth: sm.hurry ? 'o' : 'smile', eyes: sm.hurry ? 'squeeze' : null };

      case 'build':
      case 'play':
        p = Math.min(1, sm.stateT / 0.9);
        if (!sm.thrown && p >= 0.45) {
          sm.thrown = true;
          if (sm.state === 'build' && st.b < IG_BLOCKS) {
            sl = this._storySlot(st.b, this._storyBase('ig', L.cx, L.R));
            st.fly = {
              x0: sm.x + sm.dir * sm.reachF * 0.9, y0: sm.gy - 30 * s,
              x1: sl.x + sl.w / 2, y1: sl.y + sl.h / 2, w: sl.w, h: sl.h, t: 0, dur: 0.6
            };
          } else if (sm.state === 'play') {
            st.ball = {
              x: sm.x + sm.dir * 30 * s, y: sm.gy - 50 * s, vx: sm.dir * rand(170, 260), vy: -rand(230, 300),
              landed: false, carried: false
            };
          }
        }
        if (p >= 1) {
          if (sm.state === 'build') { this._smState('pause'); sm.stateDur = 1.2; sm.dir = -sm.dir; }
          else { this._smState('pause'); sm.stateDur = 2.5; }
        }
        return {
          sa: -1.9 * Math.sin(Math.PI * p), lean: -0.12 * Math.sin(Math.PI * p),
          eyes: p > 0.25 && p < 0.6 ? 'squeeze' : null, mouth: 'o'
        };

      case 'enter':
        p = Math.min(1, sm.stateT / 0.7);
        sm.alpha = 1 - p;
        sm.x += (L.doorX - sm.x) * Math.min(1, dt * 6);
        if (p >= 1) {
          sm.hidden = true; sm.alpha = 0;
          this._smState('inside');
          sm.stateDur = this._storyEvening() ? rand(16, 30) : rand(7, 15);
        }
        return { mv: 0.5, eyes: 'happy', mouth: 'smile' };

      case 'inside':
        sm.hidden = true; sm.alpha = 0;
        sm.x = L.doorX;                          // bleibt an der Tür (auch nach Resize)
        if (this._storm) { sm.shelter = true; }  // Sturm kommt, während er drin ist: drinbleiben
        if (sm.shelter ? (!this._storm && sm.stateT > 1.2) : sm.stateT >= sm.stateDur) {
          sm.shelter = false; sm.hidden = false;
          sm.dir = 1; sm.flip = 1;
          this._smState('exit');
        }
        return { mv: 0 };

      case 'exit':
        p = Math.min(1, sm.stateT / 0.7);
        sm.hidden = false; sm.alpha = p;
        sm.x += sm.dir * sm.speed * 0.8 * dt;
        sm.walk += sm.speed * 0.8 * dt / (5 * s);
        if (p >= 1) { sm.alpha = 1; this._smState('wave'); }
        return { mv: 1, eyes: 'happy', mouth: 'smile' };

      case 'mail':
        sm.letter = sm.stateT > 0.5 && sm.stateT < 3;
        if (!sm.thrown && sm.stateT > 1.2) {
          sm.thrown = true; st.mail = false;
          this._storyHeart(sm.x, sm.gy - 95 * s);
        }
        if (sm.stateT > 3.2) { sm.letter = false; this._smState('move'); }
        return {
          sa: -0.5, eyes: sm.stateT > 1 ? 'happy' : null, mouth: sm.stateT > 1 ? 'open' : 'o',
          lx: 0.5 * sm.dir, ly: 0.5
        };
    }
    this._smState('move');
    return null;
  };

  proto._storyHeart = function (x, y) {
    var fx = this._st.fx, i, n = 0;
    for (i = 0; i < fx.length; i++) { if (fx[i].k === 'heart') { n++; } }   // Konfetti/Bellen zählen nicht mit
    if (n < 12) { fx.push({ k: 'heart', x: x, y: y, t: 0, vx: rand(-8, 8) }); }
  };

  proto._updateStory = function (dt) {
    var st = this._st, sm = this._sm, L, need, f, i, p, s, gy, b;
    if (!st) { return; }
    st.t += dt; st.uns += dt;
    st.byK = Math.min(1, dt * 2);
    st.clk -= dt;
    if (st.clk <= 0) { this._storyClock(); }
    L = this._storyLayout();
    s = L.s;
    if (!st.life) { this._lifeInit(); }
    if (st.t >= T_BUILD) { this._storyYard(dt); }
    need = this._storyNeed();
    // weit im Rückstand (Schneemann aus/lange auf Kästen): nachholen
    if (!sm.on) { st.b = Math.max(st.b, need); }
    else if (need - st.b > 3) { st.b = need - 2; }

    st.homeT -= dt; st.playT -= dt; st.mailT -= dt; st.cool -= dt;
    if (st.t >= T_MAIL && !st.mail && st.mailT <= 0) { st.mail = true; st.mailT = rand(150, 300); }

    if (sm.on && sm.mode === 'ground' && sm.state === 'move' && !this._storm && st.cool <= 0 && !this._storyBusy()) {
      if (st.life.daForce && this._lifeOn()) {
        this._lifeDadStart();
      } else if (st.b < need && !st.fly) {
        this._storyGo(L.buildX, 'build'); st.cool = 3;
      } else if (st.t >= T_HOME && st.b >= IG_BLOCKS && st.homeT <= 0) {
        this._storyGo(L.doorX, 'enter'); st.cool = 8;
        st.homeT = this._storyEvening() ? rand(45, 90) : rand(80, 160);
        // Familie kommt abends immer mit, tagsüber nur manchmal (sonst spielt sie weiter)
        st.life.inJoin = this._storyEvening() || Math.random() < 0.5;
      } else if (st.t >= T_MAIL && st.mail && L.mailX > 0 && st.mailT < 140) {
        this._storyGo(L.mailStand, 'mail'); st.cool = 8;
      } else if (st.t >= T_TREE && st.dogE && st.dogE.st === 'follow' && !st.ball && st.playT <= 0) {
        st.playT = rand(50, 110); st.cool = 8;
        if (sm.pile > 0) { this._leavePile(); }
        if ((sm.dir > 0 && sm.x > this._W - 260) || (sm.dir < 0 && sm.x < 260)) { sm.dir = -sm.dir; sm.flip = sm.dir; }
        this._smState('play');
      } else if (st.life.dadT <= 0 && this._lifeOn()) {
        this._lifeDadStart();                           // Papas eigene Pause (Bank, Iglu flicken, Teich)
      }
    }

    // fliegender Iglu-Block
    f = st.fly;
    if (f) {
      f.t += dt;
      if (f.t >= f.dur) {
        st.fly = null;
        st.b = Math.min(IG_BLOCKS, st.b + 1);
        this._puff(f.x1, f.y1, 3, 6);
        if (st.b === IG_BLOCKS) {
          this._storyHeart(L.cx, this._storyBase('ig', L.cx, L.R) - L.Hd - 10 * s);
          this._storySave();
        }
      }
    }

    // Schneeball fürs Hundespiel
    b = st.ball;
    if (b && !b.carried && !b.landed) {
      b.vy += GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < 6) { b.x = 6; b.vx = Math.abs(b.vx) * 0.4; }
      if (b.x > this._W - 6) { b.x = this._W - 6; b.vx = -Math.abs(b.vx) * 0.4; }
      gy = this._H - this._hAt(b.x) - 3;
      if (b.y >= gy && b.vy > 0) { b.y = gy; b.landed = true; this._puff(b.x, gy, 2, 5); }
    }
    if (b && !st.dogE) { st.ball = null; }

    this._updateDog(dt);

    // Herzchen, Bellen, Feuerwerk
    for (i = st.fx.length - 1; i >= 0; i--) {
      p = st.fx[i]; p.t += dt;
      if (p.k === 'conf') {
        p.vx *= Math.pow(0.4, dt); p.vy = p.vy * Math.pow(0.4, dt) + 260 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.t > 3.2) { st.fx.splice(i, 1); }
        continue;
      }
      p.y -= dt * (p.k === 'heart' ? 28 : (p.up || 0)); p.x += (p.vx || 0) * dt;
      if (p.t > (p.k === 'heart' ? 1.4 : (p.life || 0.5))) { st.fx.splice(i, 1); }
    }
    this._updateFamily(dt);
    this._updateExt(dt);
    this._updateLife(dt);
    this._updateFireworks(dt);
  };

  proto._updateDog = function (dt) {
    var st = this._st, sm = this._sm, L = st.L, s = L.s, d = st.dogE, lf = st.life, tx, dx, sp, near, b, side, o, lie = false;
    if (!d) {
      if (st.dog) {
        d = st.dogE = this._newDog(L.cx + L.R + 30 * s, 'follow');
      } else if (st.t >= T_DOG && sm.on && sm.mode === 'ground' && !sm.hidden) {
        side = sm.x < this._W / 2 ? 1 : -1;
        d = st.dogE = this._newDog(side > 0 ? this._W + 30 : -30, 'arrive');
        d.dir = -side;
      } else {
        return;
      }
    }
    d.t += dt; d.stT += dt;
    d.wagT += dt * (6 + 10 * d.happy);
    d.happy = Math.max(0, d.happy - dt * 0.25);
    if (d.blink > 0) { d.blink -= dt; }
    d.blinkT -= dt;
    if (d.blinkT <= 0) { d.blink = 0.12; d.blinkT = rand(2, 5); }
    d.squint = !!this._storm;
    d.earFlap = this._storm ? Math.sin(d.t * 25) * 0.3 : 0;
    d.up = 0; d.ball = false;
    b = st.ball;

    // Ziel bestimmen
    if (d.st === 'arrive') {
      tx = sm.x - d.dir * 0; near = sm.width * 0.6 + 26 * s;
      if (Math.abs(sm.x - d.x) < near && sm.mode === 'ground') {
        d.st = 'sniff'; d.stT = 0;
        if (sm.state === 'move') { this._smState('wave'); }
      }
    } else if (d.st === 'sniff') {
      tx = d.x;
      if (d.stT > 0.6 && !d.loved) { d.loved = true; d.happy = 1; this._storyHeart(d.x, d.gy - 40 * s); st.dog = 1; this._storySave(); }
      if (d.stT > 2.4) { d.st = 'follow'; }
    } else if (b && !b.carried && b.landed !== undefined && d.st !== 'inside') {
      d.st = 'chase'; tx = b.x;
      if (b.landed && Math.abs(b.x - d.x) < 10 * s) { b.carried = true; d.happy = 1; d.st = 'return'; }
    } else if (b && b.carried) {
      d.ball = true; d.st = 'return';
      o = b.own ? this._folkGet(b.own) : null;          // Ball eines Kindes: zurück zum Kind
      if (o && !o.hidden) { tx = o.x + (o.x > d.x ? -1 : 1) * 14 * s; }
      else { tx = sm.hidden ? L.doorX + 26 * s : sm.x + sm.dir * (sm.reachF + 8 * s); }
      if (Math.abs(tx - d.x) < 14 * s) { st.ball = null; d.ball = false; d.happy = 1; this._storyHeart(d.x, d.gy - 40 * s); d.st = 'follow'; }
    } else if (st.wed && st.wed.ph !== 'gather') {
      d.st = 'follow'; tx = L.archX - 70 * s; d.happy = Math.max(d.happy, 0.6);
    } else if (st.birth && st.birth.ph !== 'gather') {
      d.st = 'follow'; tx = st.birth.x - 62 * s;
    } else if (sm.hidden || sm.state === 'enter') {
      d.st = 'follow';
      tx = L.doorX + (this._storm || sm.shelter ? 0 : 26 * s);
    } else if (lf && lf.dogVT > 0) {
      d.st = 'visit'; tx = lf.dogVX; d.fx = L.holeX;     // schnuppert am Eisloch
    } else if (!sm.on) {
      d.st = 'follow'; tx = L.cx + L.R + 30 * s;
    } else if (sm.state === 'life' && lf && lf.da && lf.da.k === 'six' && lf.da.ph === 'sleep') {
      d.st = 'visit'; tx = lf.da.dogX; d.fx = sm.x; lie = true;   // legt sich zum schlafenden Papa
    } else if (sm.state === 'life' && lf && lf.da && lf.da.k === 'bench' && L.benchX >= 0) {
      d.st = 'visit'; tx = L.benchX + 36 * s; d.fx = sm.x;  // sitzt neben der Bank
    } else if (this._kennelOk(d)) {
      d.st = 'kennel'; tx = this._kennelStep(d, dt);
    } else {
      d.st = 'follow';
      tx = sm.mode === 'ground' ? sm.x - sm.dir * (sm.width * 0.72 * (this._lifeOn() ? 1 : st.folk.length + 1) + 16 * s) : sm.x;
      if (sm.mode !== 'ground') { d.up = 1; }
    }
    if (d.kn && d.st !== 'kennel') { this._kennelExit(d, true); }
    if (d.knT == null) { d.knT = rand(90, 240); }
    if (!d.kn && d.st === 'follow') { d.knT -= dt; }
    tx = clamp(tx, 14 * s, this._W - 14 * s);

    // Hineinschlüpfen, wenn der Schneemann im Iglu Schutz sucht
    if (sm.hidden && (this._storm || sm.shelter) && Math.abs(d.x - L.doorX) < 6 * s) { d.hidden = true; }
    else if (!sm.hidden) { d.hidden = false; }

    dx = tx - d.x;
    sp = (Math.abs(dx) > 120 || d.st === 'chase' || this._storm) ? 150 : 70;
    if (Math.abs(dx) > 4 * s && d.st !== 'sniff') {
      d.dir = dx > 0 ? 1 : -1;
      d.x += d.dir * Math.min(Math.abs(dx), sp * dt);
      d.walk += sp * dt / (4 * s);
      d.mv += (1 - d.mv) * Math.min(1, dt * 8);
      d.sit += (0 - d.sit) * Math.min(1, dt * 10);
    } else {
      d.mv += (0 - d.mv) * Math.min(1, dt * 8);
      d.sit += (1 - d.sit) * Math.min(1, dt * 4);
      if (d.st === 'follow' && sm.on && !sm.hidden) { d.dir = sm.x > d.x ? 1 : -1; }
      if (d.st === 'sniff') { d.dir = sm.x > d.x ? 1 : -1; d.sit = Math.max(0, d.sit - dt * 8); }
      if (d.st === 'visit' && d.fx != null) { d.dir = d.fx > d.x ? 1 : -1; }
    }
    // Bellen, wenn der Schneemann oben auf einem Kasten steht
    if (d.up && d.mv < 0.2) {
      d.barkT -= dt;
      if (d.barkT <= 0) { d.barkT = rand(1.5, 4); st.fx.push({ k: 'bark', x: d.x + d.dir * 22 * s, y: d.gy - 34 * s, t: 0, d: d.dir }); }
    }
    d.lie = (d.lie || 0) + ((lie && d.mv < 0.3 ? 1 : 0) - (d.lie || 0)) * Math.min(1, dt * 3);
    if (d.lie > 0.5) { d.squint = true; }
    if (d.kn) { this._kennelPose(d, dt); }
    d.gy = this._H - this._hAvg(d.x, 10 * s) + 1;
    if (L.hillX0 >= 0 && d.x > L.hillX0 && d.x < L.hillX1) { d.gy = Math.min(d.gy, this._hillY(d.x) + 1); }
  };

  /* Hund in der Hütte: hingehen, schnuppern, hineinkriechen, Kopf herausstrecken,
   * einschlafen (Zzz), aufwachen, gähnen, wieder herauskommen.
   * Jedes Ereignis mit Vorrang (Sturm, Ball, Familie, Iglu …) holt ihn sofort heraus. */
  proto._kennelOk = function (d) {
    var st = this._st, sm = this._sm, L = st.L;
    if (st.t < T_HOUSE || !(L.houseX > 0) || this._storm || st.ev || st.wed || st.birth || !sm.on || sm.hidden || st.ball) { return false; }
    if (d.kn) { return true; }
    if (d.st !== 'follow' || d.knT == null || d.knT > 0 || sm.mode !== 'ground') { return false; }
    d.kn = { ph: 'go', t: 0, dur: 0, z: 0, look: 0, fast: false }; d.inH = 0;
    return true;
  };

  proto._kennelStep = function (d, dt) {
    var L = this._st.L, s = L.s, k = d.kn, hx = L.houseX;
    k.t += dt;
    switch (k.ph) {
      case 'go':
        if (Math.abs(d.x - hx) < 5 * s) { k.ph = 'sniff'; k.t = 0; }
        else if (k.t > 25) { this._kennelExit(d, true); }
        break;
      case 'sniff':
        if (k.t > 1) { k.ph = 'in'; k.t = 0; }
        break;
      case 'in':
        d.inH = clamp(k.t / 0.9, 0, 1);
        if (k.t >= 0.9) { k.ph = 'rest'; k.t = 0; k.dur = k.fast ? 4 : rand(8, 16); }
        break;
      case 'rest':
        if (k.t > k.dur) { k.ph = 'sleep'; k.t = 0; k.dur = k.fast ? 10 : rand(45, 120); k.z = 0.8; }
        break;
      case 'sleep':
        k.z -= dt;
        if (k.z <= 0) { k.z = 1.7; this._beerFx('zzz', hx + d.dir * 12 * s, d.gy - 20 * s); }
        if (k.t > k.dur) { k.ph = 'wake'; k.t = 0; }
        break;
      case 'wake':
        if (k.t > 2) { k.ph = 'out'; k.t = 0; }
        break;
      case 'out':
        d.inH = clamp(1 - k.t / 0.8, 0, 1);
        if (k.t >= 0.8) { this._kennelExit(d, false); }
        break;
    }
    return hx;
  };

  // Kopf, Augen, Ohren je nach Phase (nach der Bewegung)
  proto._kennelPose = function (d, dt) {
    var k = d.kn, sm = this._sm, s = this._st.L.s;
    d.nod = 0; d.hRot = 0; d.yawn = 0;
    if (k.ph === 'sniff') {
      d.sit = 0; d.hRot = 0.3 + 0.12 * Math.sin(k.t * 16); d.happy = Math.max(d.happy, 0.5);
    } else if (k.ph === 'rest') {
      if (sm.on && !sm.hidden && Math.abs(sm.x - d.x) < 70 * s) {
        d.happy = Math.max(d.happy, 0.7); d.dir = sm.x > d.x ? 1 : -1; d.hRot = -0.15;   // Papa kommt vorbei
      } else {
        k.look -= dt;
        if (k.look <= 0) { k.look = rand(1.5, 3.5); d.dir = -d.dir; }
      }
      d.earFlap = Math.sin(d.t * 0.8) > 0.9 ? Math.sin(d.t * 22) * 0.35 : 0;
    } else if (k.ph === 'sleep') {
      d.squint = true; d.nod = 2 + Math.sin(d.t * 1.6) * 0.6; d.hRot = 0.12; d.happy = 0;
    } else if (k.ph === 'wake') {
      d.yawn = k.t < 1.2 ? Math.sin(k.t / 1.2 * Math.PI) : 0; d.squint = k.t < 1; d.hRot = -0.35 * d.yawn;
    }
  };

  proto._kennelExit = function (d, quick) {
    if (d.kn && d.inH > 0.5) { this._puff(d.x, d.gy, 2, 4); d.happy = Math.max(d.happy, quick ? 0.4 : 0.8); }
    d.kn = null; d.inH = 0; d.nod = 0; d.hRot = 0; d.yawn = 0;
    d.knT = rand(150, 360);
  };

  // im Eingang liegend: nur Kopf und Vorderpfoten, etwas kleiner (Tiefe)
  proto._drawKennelDog = function (ctx, d, x, base, s) {
    var sc = s * 0.95 * 0.9;
    ctx.save();
    ctx.globalAlpha = this._fade * d.inH;
    ctx.translate(x, base);
    ctx.scale(d.dir * sc, sc);
    d.headOnly = true;
    drawDogLocal(ctx, d, d.t);
    d.headOnly = false;
    ctx.restore();
    ctx.globalAlpha = this._fade;
  };

  proto._newDog = function (x, state) {
    return {
      x: x, gy: this._H, dir: 1, st: state, stT: 0, t: 0, walk: 0, mv: 0, sit: 0, up: 0, happy: 0,
      wagT: 0, blink: 0, blinkT: 2, squint: false, earFlap: 0, barkT: 2, hidden: false, ball: false, loved: false, lie: 0
    };
  };

  // Hinter dem Schneemann: Iglu, Baum, Hundehütte, Briefkasten, Laterne, Hund, Feuerwerk
  proto._drawStoryBack = function (ctx) {
    var st = this._st, sm = this._sm, L, s, base, i, fw, k, a, r, d;
    if (!st) { return; }
    L = this._storyLayout();
    s = L.s;
    this._drawFireworks(ctx);
    if (st.t < T_BUILD) { return; }
    base = this._storyBase('ig', L.cx, L.R * 0.9);
    if (L.annex) { this._drawAnnex(ctx, L, base); }
    this._drawIgloo(ctx, L, base);
    this._snowBank(ctx, L.cx + (L.annex ? L.R * 0.3 : 0), L.R + (L.annex ? L.R * 0.3 : 0), base);
    if (st.t >= T_HOUSE && L.houseX > 0) { r = this._storyBase('dh', L.houseX, 22 * s); this._drawDogHouse(ctx, L.houseX, r, s); this._snowBank(ctx, L.houseX, 24 * s, r); if (st.dogE && st.dogE.kn && st.dogE.inH > 0) { this._drawKennelDog(ctx, st.dogE, L.houseX, r, s); } }
    if (st.t >= T_MAIL && L.mailX > 0) { r = this._storyBase('mb', L.mailX, 4 * s); this._drawMailbox(ctx, L.mailX, r, s, st.mail); this._snowBank(ctx, L.mailX, 6 * s, r); }
    if (st.t >= T_LAMP && L.lampX > 0) { r = this._storyBase('lp', L.lampX, 4 * s); this._drawLamp(ctx, L.lampX, r, s); this._snowBank(ctx, L.lampX, 6 * s, r); }
    if (st.t >= T_TREE && L.treeX > 0) { r = this._storyBase('tr', L.treeX, 6 * s); this._drawTree(ctx, L.treeX, r, s); this._snowBank(ctx, L.treeX, 9 * s, r); }
    this._drawLifeBack(ctx);
    this._drawExtBack(ctx);
    this._drawFamilyBack(ctx);
    this._drawFolk(ctx);
    // Hund
    d = st.dogE;
    if (d && !d.hidden && !(d.kn && d.inH >= 1)) {
      if (d.gy >= this._H && st.L) { d.gy = this._H - this._hAvg(d.x, 10 * s) + 1; }
      if (d.kn && d.inH > 0) { ctx.globalAlpha = this._fade * (1 - d.inH); }
      ctx.save();
      ctx.translate(d.x, d.gy);
      ctx.scale(d.dir * s * 0.95, s * 0.95);
      if (d.kn && d.inH > 0) { ctx.scale(1 - 0.25 * d.inH, 1 - 0.25 * d.inH); }   // kriecht in die Hütte
      if (d.lie > 0.02) { ctx.scale(1, 1 - 0.35 * d.lie); }   // liegt flach im Schnee
      drawDogLocal(ctx, d, d.t);
      ctx.restore();
      ctx.globalAlpha = this._fade;
    }
    // Schneeball am Boden / im Flug
    if (st.ball && !st.ball.carried) {
      ctx.beginPath(); ctx.arc(st.ball.x, st.ball.y, 4 * s + 1, 0, TAU);
      ctx.fillStyle = '#f4f8fd'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
    }
  };

  proto._drawIgloo = function (ctx, L, base) {
    var st = this._st, col = this._col, s = L.s, R = L.R, Hd = L.Hd, cx = L.cx, i, sl, dw, dh, glow, sm = this._sm;
    var done = st.b >= IG_BLOCKS;
    // geplanter Umriss während des Baus
    if (!done) {
      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.ellipse(cx, base, R, Hd, 0, Math.PI, TAU);
      ctx.lineWidth = 1.4; ctx.strokeStyle = col.deep; ctx.globalAlpha = this._fade * 0.45; ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = this._fade;
    }
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, base, R, Hd, 0, Math.PI, TAU); ctx.closePath();
    ctx.clip();
    for (i = 0; i < st.b; i++) {
      sl = this._storySlot(i, base);
      rrect(ctx, sl.x + 0.8, sl.y + 0.8, sl.w - 1.6, sl.h - 1.6, 2.5);
      ctx.fillStyle = col.body; ctx.fill();
      ctx.lineWidth = 1.3; ctx.strokeStyle = col.deep; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sl.x + 3, sl.y + 2.4); ctx.lineTo(sl.x + sl.w - 3, sl.y + 2.4);
      ctx.lineWidth = 1.6; ctx.strokeStyle = col.glow; ctx.stroke();
    }
    ctx.restore();
    if (done) {
      ctx.beginPath(); ctx.ellipse(cx, base, R, Hd, 0, Math.PI, TAU);
      ctx.lineWidth = 1.6; ctx.strokeStyle = col.deep; ctx.stroke();
      // Eingang
      dw = R * 0.26; dh = Hd * 0.52;
      glow = (st.t >= T_HOME && this._storyEvening()) || (sm.hidden && !this._storm);
      if (glow) {
        ctx.globalAlpha = this._fade * (0.22 + 0.05 * Math.sin((sm.t || 0) * 3));
        ctx.beginPath(); ctx.ellipse(cx, base - dh * 0.4, dw * 2.4, dh * 1.1, 0, 0, TAU);
        ctx.fillStyle = '#ffc861'; ctx.fill();
        ctx.globalAlpha = this._fade;
      }
      ctx.beginPath();
      ctx.moveTo(cx - dw, base); ctx.lineTo(cx - dw, base - dh + dw);
      ctx.arc(cx, base - dh + dw, dw, Math.PI, TAU);
      ctx.lineTo(cx + dw, base); ctx.closePath();
      ctx.fillStyle = glow ? '#f5b041' : '#2b3545'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = col.deep; ctx.stroke();
      // Augenpaare in der Tür beim Sturm
      if (sm.hidden && (this._storm || sm.shelter)) {
        ctx.fillStyle = glow ? COAL : '#ffffff';
        ctx.beginPath(); ctx.arc(cx - dw * 0.35, base - dh * 0.55, 1.6 * s + 0.6, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + dw * 0.05, base - dh * 0.57, 1.6 * s + 0.6, 0, TAU); ctx.fill();
        if (st.dogE && st.dogE.hidden) {
          ctx.beginPath(); ctx.arc(cx + dw * 0.5, base - dh * 0.25, 1.3 * s + 0.5, 0, TAU); ctx.fill();
        }
      }
      // Lichtkante oben
      ctx.beginPath(); ctx.ellipse(cx, base, R - 2.5, Hd - 2.5, 0, Math.PI * 1.15, Math.PI * 1.7);
      ctx.lineWidth = 2.2; ctx.strokeStyle = col.glow; ctx.stroke();
    }
  };

  proto._drawTree = function (ctx, x, base, s) {
    var st = this._st, i, w, y, h = 64 * s, xmas = this._storyXmas(), t = this._sm.t || 0, lc;
    rrect(ctx, x - 3.5 * s, base - 10 * s, 7 * s, 11 * s, 1.5);
    ctx.fillStyle = WOOD; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    for (i = 0; i < 3; i++) {
      w = (22 - i * 5) * s; y = base - 8 * s - i * 16 * s;
      ctx.beginPath();
      ctx.moveTo(x - w, y); ctx.lineTo(x, y - 24 * s); ctx.lineTo(x + w, y); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#2f7a3b' : '#286a33'; ctx.fill();
      ctx.lineWidth = 1.8; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - w * 0.55, y - 24 * s * 0.45); ctx.quadraticCurveTo(x, y - 24 * s * 1.02, x + w * 0.55, y - 24 * s * 0.45);
      ctx.quadraticCurveTo(x, y - 24 * s * 0.6, x - w * 0.55, y - 24 * s * 0.45);
      ctx.fillStyle = this._col.body; ctx.fill();
    }
    if (xmas) {
      for (i = 0; i < 7; i++) {
        lc = FW_COLS[i % FW_COLS.length];
        ctx.globalAlpha = this._fade * (0.55 + 0.45 * Math.sin(t * 3 + i * 1.7));
        ctx.beginPath();
        ctx.arc(x + Math.sin(i * 2.3) * (14 - i * 1.6) * s, base - 12 * s - i * 6.5 * s, 1.8 * s + 0.4, 0, TAU);
        ctx.fillStyle = lc; ctx.fill();
      }
      ctx.globalAlpha = this._fade;
      star(ctx, x, base - h + 1 * s, 5.5 * s, 0);
      if (st.day >= 24) {
        rrect(ctx, x + 10 * s, base - 9 * s, 11 * s, 9 * s, 1.5); ctx.fillStyle = BLADE; ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
        ctx.fillStyle = STAR; ctx.fillRect(x + 14.6 * s, base - 9 * s, 1.8 * s, 9 * s);
        rrect(ctx, x - 22 * s, base - 7 * s, 9 * s, 7 * s, 1.5); ctx.fillStyle = HAT_HI; ctx.fill(); ctx.stroke();
        ctx.fillStyle = STAR; ctx.fillRect(x - 18.4 * s, base - 7 * s, 1.6 * s, 7 * s);
      }
    }
  };

  proto._drawDogHouse = function (ctx, x, base, s) {
    var w = 22 * s, h = 24 * s;
    rrect(ctx, x - w, base - h, 2 * w, h, 2);
    ctx.fillStyle = WOOD; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 7 * s, base); ctx.lineTo(x - 7 * s, base - 11 * s);
    ctx.arc(x, base - 11 * s, 7 * s, Math.PI, TAU); ctx.lineTo(x + 7 * s, base); ctx.closePath();
    ctx.fillStyle = '#2b2118'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - w - 5 * s, base - h + 1); ctx.lineTo(x, base - h - 16 * s); ctx.lineTo(x + w + 5 * s, base - h + 1); ctx.closePath();
    ctx.fillStyle = BLADE; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - w - 4 * s, base - h - 1); ctx.lineTo(x, base - h - 18 * s); ctx.lineTo(x + w + 4 * s, base - h - 1);
    ctx.quadraticCurveTo(x, base - h - 9 * s, x - w - 4 * s, base - h - 1);
    ctx.fillStyle = this._col.body; ctx.fill();
    // Knochen-Schild
    rrect(ctx, x - 6 * s, base - h + 3 * s, 12 * s, 4 * s, 2); ctx.fillStyle = '#f4ead8'; ctx.fill();
  };

  proto._drawMailbox = function (ctx, x, base, s, mail) {
    ctx.fillStyle = WOOD; ctx.fillRect(x - 1.8 * s, base - 26 * s, 3.6 * s, 26 * s);
    rrect(ctx, x - 9 * s, base - 37 * s, 18 * s, 12 * s, 4 * s);
    ctx.fillStyle = HAT; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.beginPath();
    if (mail) { ctx.moveTo(x + 9 * s, base - 30 * s); ctx.lineTo(x + 9 * s, base - 44 * s); ctx.lineTo(x + 15 * s, base - 41 * s); ctx.lineTo(x + 9 * s, base - 38 * s); }
    else { ctx.moveTo(x + 9 * s, base - 30 * s); ctx.lineTo(x + 17 * s, base - 30 * s); ctx.lineTo(x + 15 * s, base - 34 * s); }
    ctx.lineWidth = 2; ctx.strokeStyle = BLADE; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, base - 37 * s, 8 * s, 2.5 * s, 0, Math.PI, TAU);
    ctx.fillStyle = this._col.body; ctx.fill();
  };

  proto._drawLamp = function (ctx, x, base, s) {
    var on = this._storyEvening(), t = this._sm.t || 0;
    ctx.fillStyle = '#2c2f36'; ctx.fillRect(x - 1.6 * s, base - 44 * s, 3.2 * s, 44 * s);
    if (on) {
      ctx.globalAlpha = this._fade * (0.25 + 0.04 * Math.sin(t * 5));
      ctx.beginPath(); ctx.arc(x, base - 48 * s, 18 * s, 0, TAU); ctx.fillStyle = '#ffc861'; ctx.fill();
      ctx.globalAlpha = this._fade;
    }
    rrect(ctx, x - 5 * s, base - 54 * s, 10 * s, 11 * s, 1.5);
    ctx.fillStyle = on ? '#ffd77a' : '#5a6270'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 7 * s, base - 54 * s); ctx.lineTo(x, base - 59 * s); ctx.lineTo(x + 7 * s, base - 54 * s); ctx.closePath();
    ctx.fillStyle = '#2c2f36'; ctx.fill(); ctx.stroke();
  };

  // Vor dem Schneemann: fliegender Block, Brief, Herzchen, Bellen
  proto._drawStoryFront = function (ctx) {
    var st = this._st, sm = this._sm, f, p, x, y, i, e, s, a, r;
    if (!st || !st.L) { return; }
    s = st.L.s;
    this._drawFamilyFront(ctx);
    this._drawExtFront(ctx);
    this._drawLifeFront(ctx);
    f = st.fly;
    if (f) {
      p = Math.min(1, f.t / f.dur);
      x = f.x0 + (f.x1 - f.x0) * p;
      y = f.y0 + (f.y1 - f.y0) * p - 70 * s * 4 * p * (1 - p);
      ctx.save();
      ctx.translate(x, y); ctx.rotate((1 - p) * 2.4 * -sm.dir);
      rrect(ctx, -f.w / 2 + 0.8, -f.h / 2 + 0.8, f.w - 1.6, f.h - 1.6, 2.5);
      ctx.fillStyle = this._col.body; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = this._col.deep; ctx.stroke();
      ctx.restore();
    }
    if (sm.letter && !sm.hidden) {
      x = sm.x + sm.dir * 20 * sm.s; y = sm.gy - 48 * sm.s;
      rrect(ctx, x - 9 * sm.s, y - 6 * sm.s, 18 * sm.s, 12 * sm.s, 1.5);
      ctx.fillStyle = '#fbf6ea'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 9 * sm.s, y - 6 * sm.s); ctx.lineTo(x, y + 1 * sm.s); ctx.lineTo(x + 9 * sm.s, y - 6 * sm.s);
      ctx.stroke();
      heartPath(ctx, x, y + 2.5 * sm.s, 2.2 * sm.s); ctx.fillStyle = BLADE; ctx.fill();
    }
    for (i = 0; i < st.fx.length; i++) {
      e = st.fx[i];
      if (e.k === 'heart') {
        a = clamp(1 - (e.t - 0.8) / 0.6, 0, 1) * Math.min(1, e.t / 0.15);
        ctx.globalAlpha = this._fade * a;
        heartPath(ctx, e.x, e.y, (5 + 2 * Math.sin(e.t * 9)) * s + 1.5);
        ctx.fillStyle = '#ff5d73'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
      } else if (e.k === 'conf') {
        ctx.globalAlpha = this._fade * clamp((3.2 - e.t) / 0.6, 0, 1);
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot); ctx.scale(1, Math.cos(e.rot * 1.7));
        ctx.fillStyle = e.c; ctx.fillRect(-2.6 * s, -1.4 * s, 5.2 * s, 2.8 * s);
        ctx.restore();
      } else if (e.k === 'spark') {
        ctx.globalAlpha = this._fade * clamp(1 - e.t / 0.5, 0, 1);
        star(ctx, e.x, e.y - e.t * 16 * s, Math.max(0.5, (3.4 - 3 * e.t) * s + 0.6), e.t * 5);
      } else if (e.k === 'bark') {
        ctx.globalAlpha = this._fade * clamp(1 - e.t / 0.5, 0, 1);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - 4 * s); ctx.lineTo(e.x + e.d * 6 * s, e.y - 9 * s);
        ctx.moveTo(e.x + e.d * 1 * s, e.y); ctx.lineTo(e.x + e.d * 8 * s, e.y - 1 * s);
        ctx.moveTo(e.x, e.y + 4 * s); ctx.lineTo(e.x + e.d * 6 * s, e.y + 8 * s);
        // Comic-Kontur unter dem hellen Strich: lesbar auf hellem und dunklem Design
        ctx.lineWidth = 3.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
        ctx.lineWidth = 1.8; ctx.strokeStyle = this._col.hi; ctx.stroke();
      } else if (e.k === 'hic' || e.k === 'note' || e.k === 'zzz') {
        a = clamp((e.life - e.t) / 0.4, 0, 1) * Math.min(1, e.t / 0.12);
        ctx.globalAlpha = this._fade * a;
        this._drawBeerFx(ctx, e, s);
      }
    }
    ctx.globalAlpha = this._fade;
  };

  /* ======================================================================
   * Geschichte, Teil 2: Familie (Rettung, Verliebt, Hochzeit, Kinder)
   * ====================================================================== */
  var T_RESCUE = 3600;      // ab 1 h: Rettung im Schneesturm
  var T_LOVE = 5400;        // ab 1,5 h: Besuche
  var T_WED = 7200;         // ab 2 h: Hochzeit
  var T_KID1 = 10800;       // ab 3 h: erstes Kind
  var T_KID2 = 14400;       // ab 4 h: zweites Kind
  var CONF_COLS = ['#ffd23f', '#ff7bb0', '#7fc8ff', '#9dff8a', '#f2930d', '#b07cff'];   // kein Weiß: auf hellem Design unsichtbar

  proto._storyBusy = function () {
    var st = this._st;
    return !!(st && (st.wed || st.birth || st.ev || (st.mound && (st.mound.ph !== 'storm' || !this._storm)) ||
      (st.life && st.life.da && st.life.da.k === 'six')));
  };

  proto._newFolk = function (id, x, k, sty) {
    return {
      id: id, x: x, gy: this._H, dir: -1, yaw: -1.25, k: k, sty: sty, st: 'follow', stT: 0, t: rand(0, 9),
      walk: 0, moveAmt: 0, bob: 0, tilt: 0, lean: 0, hop: 0, eyes: 'open', mouth: 'smile', brow: 0,
      lookX: 0, lookY: 0, blink: 0, blinkT: rand(1, 4), wave: 0, reach: 0, ringR: false, ringL: false,
      stars: 0, hidden: false, yawGoal: null, sa: 0, shoulder: 0, headRot: 0, hatSnow: 0,
      carDx: 0, carDy: 0, carRot: 0, hatDx: 0, hatDy: 0, hatRot: 0, hx: 0, hy: 0, rx: 0, ry: 0
    };
  };

  proto._folkGet = function (id) {
    var fl = this._st.folk, i;
    for (i = 0; i < fl.length; i++) { if (fl[i].id === id) { return fl[i]; } }
    return null;
  };
  proto._folkDrop = function (id) {
    var fl = this._st.folk, i;
    for (i = fl.length - 1; i >= 0; i--) { if (fl[i].id === id) { fl.splice(i, 1); } }
  };

  // Ein Familienmitglied läuft zu tx (oder bleibt stehen) und schaut sich um
  proto._folkStep = function (f, dt, tx, run) {
    var sm = this._sm, s = this._st.L.s, dx = tx - f.x, sp, mvT = 0, yt, b, L;
    f.t += dt; f.stT += dt;
    sp = (run || Math.abs(dx) > 150 ? 100 : 44) * (f.k < 0.8 ? 1.15 : 1);
    if (Math.abs(dx) > 3) {
      f.dir = dx > 0 ? 1 : -1;
      f.x += f.dir * Math.min(Math.abs(dx), sp * dt);
      f.walk += sp * dt / (5 * s * f.k);
      mvT = 1;
    }
    f.moveAmt += (mvT - f.moveAmt) * Math.min(1, dt * 6);
    if (mvT) { yt = f.dir * 1.25; }
    else if (f.yawGoal != null) { yt = f.yawGoal; }
    else if (sm.on && !sm.hidden) { yt = (sm.x > f.x ? 1 : -1) * 0.5; }
    else { yt = 0.2; }
    f.yaw = turnTo(f.yaw, yt, dt * 7);
    if (f.blink > 0) { f.blink -= dt; }
    f.blinkT -= dt;
    if (f.blinkT <= 0) { f.blink = 0.13; f.blinkT = rand(2.2, 5.5); }
    f.lookX += ((mvT ? f.dir * 0.6 : (sm.x > f.x ? 0.5 : -0.5)) - f.lookX) * Math.min(1, dt * 8);
    f.lookY += (0.1 - f.lookY) * Math.min(1, dt * 8);
    b = Math.sin(f.walk);
    f.bob = -Math.abs(b) * (f.k < 0.8 ? 4 : 2) * s * f.k * f.moveAmt - f.hop;
    f.tilt = b * 0.07 * f.moveAmt + f.lean;
    f.gy = this._H - this._hAvg(f.x, 10 * s * f.k);
    // fester Rodelhügel / Eisfläche: dort stehen sie auf dem Hügel bzw. mitten auf dem Eis
    L = this._st.L;
    if (L.hillX0 >= 0 && f.x > L.hillX0 && f.x < L.hillX1) { f.gy = Math.min(f.gy, this._hillY(f.x)); }
    else if (L.iceOn && f.x > L.pondX0 + 6 * s && f.x < L.pondX1 - 6 * s) { f.gy = this._H - 3 * s; }
  };

  proto._drawFolk = function (ctx) {
    var st = this._st, fl = st.folk, i, f, s = st.L.s, sq;
    for (i = fl.length - 1; i >= 0; i--) {
      f = fl[i];
      if (f.hidden) { continue; }
      ctx.save();
      if (f.alpha != null && f.alpha < 1) { ctx.globalAlpha = this._fade * Math.max(0, f.alpha); }
      ctx.translate(f.x, f.gy + f.bob - (f.lift || 0));
      ctx.rotate(f.tilt);
      sq = f.sq || 1;                                   // gestaucht = sitzt/hockt
      ctx.scale(s * f.k * (2 - sq), s * f.k * sq);
      if (f.act) { this._lifeProp(ctx, f, 0); }
      drawSnowfolk(ctx, f, this._col, f.t, f.sty);
      if (f.act) { this._lifeProp(ctx, f, 1); }
      ctx.restore();
    }
  };

  // Familie: Ziele, Besuche, Hochzeit, Geburten
  proto._updateFamily = function (dt) {
    var st = this._st, sm = this._sm, L = st.L, s = L.s, W = this._W, fl, i, f, tx, slot, w, isKid, m, side, w0, life, inside;
    fl = st.folk;

    // Schneemann aus oder Bildschirm zu schmal für die Rettungsszene: Kapitel still nachholen
    // (wie Teil 1 beim Iglu) – sonst bliebe die Geschichte für immer bei „allein“ stehen
    if ((!sm.on || W < 300) && st.w === 0 && st.t >= T_LOVE && !st.mound) {
      st.w = 1; st.visitT = rand(20, 60); this._storySave();
    }
    if (!sm.on && !st.wed && !st.birth) {
      if (st.w === 1 && st.t >= T_WED) {
        st.w = 2; st.wt = st.t;
        w0 = this._folkGet('wife');
        if (w0) { w0.st = 'follow'; w0.ctl = false; w0.hidden = false; }
        this._storySave();
      }
      if (st.w === 2 && ((st.k === 0 && st.t >= T_KID1) || (st.k === 1 && st.t >= T_KID2))) {
        st.kb[st.k] = st.t; st.k++; this._storySave();
      }
    }

    // Ehefrau und Kinder sind nach Hochzeit/Geburt immer da
    if (st.w >= 2 && !this._folkGet('wife')) {
      fl.push(this._newFolk('wife', L.cx + L.R + 40 * s, 0.93, STY_WIFE_R));
    }
    for (i = 0; i < st.k; i++) {
      if (!this._folkGet('kid' + i)) { fl.push(this._newFolk('kid' + i, L.cx + L.R + (60 + 20 * i) * s, 0.5, STY_KID[i])); }
    }
    for (i = 0; i < fl.length; i++) {
      f = fl[i];
      if (f.id.charAt(0) === 'k') { f.k = 0.45 + 0.2 * clamp((st.t - (st.kb[+f.id.charAt(3)] || st.t)) / 10800, 0, 1); }
      if (f.id === 'wife') { f.sty = st.w >= 2 ? STY_WIFE_R : STY_WIFE; }
    }

    // Rettung: im Sturm steckt jemand in einer Schneewehe
    m = st.mound;
    if (!m && st.w === 0 && st.t >= T_RESCUE && st.b >= IG_BLOCKS && !this._storm && sm.on &&
        sm.mode === 'ground' && sm.state === 'move' && st.cool <= 0 && W >= 300) {
      if (this._startStorm()) {
        st.mound = m = { x: clamp(Math.max(W * 0.72, L.sceneEnd + 140 * s), 60, W - 50), h: 0, t: 0, ph: 'storm' };
        st.cool = 4;
      }
    }
    if (m) {
      m.t += dt;
      if (!sm.on && !this._storm) {
        // Schneemann ausgeschaltet: Rettung still abschließen, die Wehe verschwindet
        st.mound = m = null;
        if (st.w === 0) { st.w = 1; st.visitT = rand(60, 120); this._storySave(); }
      } else if (m.ph === 'storm') {
        m.h = Math.min(1, m.h + dt / 3);
        if (!this._storm && sm.state === 'move' && sm.mode === 'ground' && !sm.hidden) {
          m.ph = 'go';
          this._storyGo(m.x - sm.reachF * 0.95, 'dig');
        }
      } else if (m.ph === 'dig' && sm.state !== 'dig') {
        m.ph = 'go';                                    // Graben unterbrochen: später neu anlaufen
      } else if (m.ph === 'go' && sm.state === 'move' && sm.mode === 'ground' && !sm.hidden) {
        this._storyGo(m.x - sm.reachF * 0.95, 'dig');
      }
    }

    // Besuche der Schneefrau (vor der Hochzeit)
    w = this._folkGet('wife');
    st.visitT -= dt;
    if (!w && st.w === 1 && st.t >= T_LOVE && !this._storm && sm.on && sm.mode === 'ground' && !sm.hidden &&
        (st.visitT <= 0 || (st.t >= T_WED && !st.wed))) {
      side = sm.x < W / 2 ? 1 : -1;
      w = this._newFolk('wife', side > 0 ? W + 30 : -30, 0.93, STY_WIFE);
      w.st = 'visit'; w.dateT = st.t >= T_WED ? 999 : rand(35, 55);
      fl.push(w);
      st.visitT = rand(120, 240);
    }

    // Hochzeit starten, sobald sie da ist
    if (w && st.w === 1 && st.t >= T_WED && !st.wed && w.st === 'follow' && sm.on && sm.mode === 'ground' &&
        (sm.state === 'move' || sm.state === 'pause') && !this._storm) {
      st.wed = { ph: 'gather', t: 0 };
      this._storyGo(L.archX - 26 * s, 'wed');
    }
    // Geburt starten
    if (w && st.w === 2 && !st.birth && !st.wed && ((st.k === 0 && st.t >= T_KID1) || (st.k === 1 && st.t >= T_KID2)) &&
        sm.on && sm.mode === 'ground' && sm.state === 'move' && !this._storm && st.cool <= 0 && !w.hidden && w.st === 'follow') {
      st.birth = { ph: 'gather', t: 0, x: L.birthX };
      this._storyGo(L.birthX - 24 * s, 'birth');
    }
    if (st.wed) { this._updateWedding(dt); }
    if (st.birth) { this._updateBirth(dt); }

    // Ziele der Familie
    slot = 0;
    for (i = 0; i < fl.length; i++) {
      f = fl[i];
      if (f.st === 'dazed') {
        f.stars = Math.min(1, f.stT / 0.3) * clamp((2.2 - f.stT) / 0.3, 0, 1);
        f.eyes = 'dazed'; f.mouth = 'o';
        if (f.stT > 2.2) { f.st = 'thank'; f.stT = 0; f.stars = 0; this._storyHeart(f.x, f.gy - 100 * s * f.k); }
        this._folkStep(f, dt, f.x, false);
        continue;
      }
      if (f.st === 'thank') {
        f.eyes = 'happy'; f.mouth = 'open'; f.wave = Math.min(1, f.stT / 0.3);
        f.yawGoal = (sm.x > f.x ? 1 : -1) * 0.4;
        if (f.stT > 0.8 && f.stT - dt <= 0.8) { this._storyHeart((f.x + sm.x) / 2, f.gy - 110 * s); }
        if (f.stT > 3.2) { f.st = 'leave'; f.stT = 0; f.wave = 0; f.yawGoal = null; f.eyes = 'open'; f.mouth = 'smile'; }
        this._folkStep(f, dt, f.x, false);
        continue;
      }
      if (f.st === 'leave') {
        f.hidden = false; f.ctl = false;                // kommt sichtbar heraus und geht
        tx = f.x > W / 2 ? W + 60 : -60;
        this._folkStep(f, dt, tx, false);
        if (f.x > W + 40 || f.x < -40) { this._folkDrop(f.id); i--; }
        continue;
      }
      if (f.st === 'visit') {
        if (Math.abs(f.x - sm.x) < sm.width * 1.6) { f.st = 'follow'; f.stT = 0; this._storyHeart(f.x, f.gy - 100 * s * f.k); }
      }
      if (f.id === 'wife' && st.w === 1 && f.st === 'follow') {
        // ab der Hochzeitszeit bleibt sie; mit im Iglu läuft die Besuchszeit nicht ab
        if (st.t >= T_WED) { f.dateT = 999; }
        else if (!f.hidden) { f.dateT = (f.dateT || 40) - dt; }
        if (f.dateT <= 0 && !st.wed) { f.st = 'leave'; continue; }
        if (Math.random() < dt * 0.12) { this._storyHeart((f.x + sm.x) / 2, f.gy - 105 * s); }
      }
      if (f.ctl) { if (f.act) { this._lifeStop(f); } continue; }   // Hochzeit/Geburt/Ereignis steuern selbst
      slot++;
      isKid = f.id.charAt(0) === 'k';
      // winkt mit, wenn der Schneemann winkt (sanft ein- und ausgeblendet)
      f.wave += ((sm.state === 'wave' && !sm.hidden && f.moveAmt < 0.3 ? 1 : 0) - f.wave) * Math.min(1, dt * 8);
      // Ins Iglu: bei Sturm immer; geht Papa hinein, kommt die Familie (nach der Hochzeit) nur manchmal mit
      life = this._lifeOn();
      inside = !!this._storm || ((sm.hidden || sm.state === 'enter') && (!life || sm.shelter || st.life.inJoin));
      if (!inside && life) {
        f.eyes = 'open'; f.mouth = 'smile'; f.yawGoal = null;
        if (this._lifeFolk(f, dt, isKid)) { continue; }  // Eigenleben: eigene Aktivität
      }
      if (f.act) { this._lifeStop(f); }
      f.eyes = this._storm ? 'squeeze' : 'open'; f.mouth = this._storm ? 'o' : 'smile';
      f.yawGoal = null;
      if (inside) {
        tx = L.doorX;                                   // mit ins Iglu – bei Sturm immer
      } else if (isKid && st.ball && !st.ball.carried && st.dogE) {
        tx = st.ball.x + (slot % 2 ? 1 : -1) * 22 * s;  // Kinder rennen mit dem Hund dem Ball nach
      } else if (!sm.on) {
        tx = L.cx + L.R + (30 + 24 * slot) * s;
      } else if (sm.mode !== 'ground') {
        tx = sm.x + (slot % 2 ? 1 : -1) * 18 * s * slot;
      } else {
        tx = sm.x - sm.dir * (sm.width * 0.72 * slot + 6 * s);
      }
      tx = clamp(tx, 14 * s, W - 14 * s);
      this._folkStep(f, dt, f.st === 'visit' ? sm.x : tx, f.st === 'visit' ? false : (!!this._storm || (isKid && !!st.ball)));
      // mit ins Iglu (auch bei Sturm, wenn er selbst draußen bleibt)
      if ((sm.hidden || this._storm) && Math.abs(f.x - L.doorX) < 6 * s + 3) { f.hidden = true; }
      else if (!sm.hidden && !this._storm) { f.hidden = false; }
      if (f.k < 0.8 && f.moveAmt < 0.2 && !this._storm && Math.random() < dt * 0.15) { f.hop = 0.01; }
      if (f.hop > 0) { f.hopT = (f.hopT || 0) + dt; f.hop = Math.sin(Math.min(1, f.hopT / 0.45) * Math.PI) * 9 * s * f.k; if (f.hopT >= 0.45) { f.hop = 0; f.hopT = 0; } }
    }
  };

  proto._updateWedding = function (dt) {
    var st = this._st, sm = this._sm, L = st.L, s = L.s, wd = st.wed, w = this._folkGet('wife'), p, i, k;
    if (!w) { st.wed = null; return; }
    wd.t += dt;
    w.ctl = true;
    if (wd.ph === 'gather') {
      this._folkStep(w, dt, L.archX + 26 * s, false);
      if (sm.state === 'wed' && Math.abs(w.x - (L.archX + 26 * s)) < 3 && w.moveAmt < 0.1) { wd.ph = 'face'; wd.t = 0; }
      if (wd.t > 40) { wd.ph = 'party'; wd.t = 2.9; }
      return;
    }
    sm.yawGoal = Math.PI / 2; w.yawGoal = -Math.PI / 2;
    this._folkStep(w, dt, w.x, false);
    if (wd.ph === 'face') {
      if (wd.t > 1.2) { wd.ph = 'ringA'; wd.t = 0; }
    } else if (wd.ph === 'ringA' || wd.ph === 'ringB') {
      p = Math.min(1, wd.t / 2);
      k = Math.min(1, p * 3);
      sm.reach = k; w.reach = k;
      if (wd.t >= 0.6 && !wd.fly) {
        wd.fly = { a: wd.ph === 'ringA' ? 'sm' : 'w', t: 0 };
      }
      if (wd.fly) { wd.fly.t += dt; }
      if (wd.t >= 2) {
        if (wd.ph === 'ringA') { w.ringR = true; wd.ph = 'ringB'; }
        else { sm.ringR = true; wd.ph = 'kiss'; this._storyHeart((sm.x + w.x) / 2, sm.gy - 110 * s); }
        wd.t = 0; wd.fly = null;
      }
    } else if (wd.ph === 'kiss') {
      sm.reach = Math.max(0, sm.reach - dt * 3); w.reach = sm.reach;
      w.lean = -0.14 * Math.min(1, wd.t / 0.4); w.eyes = 'happy'; w.mouth = 'smile';
      if (wd.t > 0.5 && wd.t - dt <= 0.5) {
        this._storyHeart((sm.x + w.x) / 2, sm.gy - 105 * s);
        this._storyHeart((sm.x + w.x) / 2 - 10, sm.gy - 95 * s);
      }
      if (wd.t > 2.2) {
        wd.ph = 'party'; wd.t = 0; w.lean = 0;
        for (i = 0; i < 46; i++) {
          st.fx.push({
            k: 'conf', x: (sm.x + w.x) / 2 + rand(-20, 20), y: sm.gy - 110 * s, vx: rand(-160, 160), vy: -rand(120, 320),
            c: CONF_COLS[i % CONF_COLS.length], rot: rand(0, TAU), vr: rand(-9, 9), t: 0
          });
        }
      }
    } else if (wd.ph === 'party') {
      w.eyes = 'happy'; w.mouth = 'open';
      w.hop = Math.abs(Math.sin(wd.t * 6)) * 6 * s;
      if (wd.t > 3.2) {
        w.hop = 0; w.ctl = false; w.yawGoal = null; w.reach = 0; w.ringR = false;
        sm.reach = 0; sm.ringR = false; sm.yawGoal = null;
        st.wed = null; st.w = 2; st.wt = st.t;
        this._puff(L.cx + L.R, this._storyBase('ig', L.cx, L.R) - L.Hd * 0.3, 6, 8);
        this._storySave();
        if (sm.state === 'wed') { this._smState('wave'); }
      }
    }
  };

  proto._updateBirth = function (dt) {
    var st = this._st, sm = this._sm, L = st.L, s = L.s, bi = st.birth, w = this._folkGet('wife'), kid, id;
    if (!w) { st.birth = null; return; }
    // Schon zwei Kinder (z. B. anderer Tab, Debug-Sprung): Geburt sauber abbrechen
    if (st.k >= 2 && bi.ph !== 'pop') {
      w.ctl = false; w.yawGoal = null; sm.yawGoal = null; st.birth = null;
      if (sm.state === 'birth' || (sm.state === 'goto' && sm.after === 'birth')) { sm.after = null; this._smState('move'); }
      return;
    }
    bi.t += dt;
    w.ctl = true;
    if (bi.ph === 'gather') {
      this._folkStep(w, dt, bi.x + 24 * s, false);
      if (sm.state === 'birth' && Math.abs(w.x - (bi.x + 24 * s)) < 3 && w.moveAmt < 0.1) { bi.ph = 'glow'; bi.t = 0; }
      if (bi.t > 40) { bi.ph = 'glow'; bi.t = 0; }
      return;
    }
    sm.yawGoal = 0.6; w.yawGoal = -0.6;
    this._folkStep(w, dt, w.x, false);
    if (bi.ph === 'glow') {
      w.eyes = 'open'; w.mouth = 'o';
      if (bi.t > 2.6) {
        bi.ph = 'pop'; bi.t = 0;
        id = 'kid' + st.k;
        st.kb[st.k] = st.t;
        kid = this._newFolk(id, bi.x, 0.2, STY_KID[Math.min(st.k, 1)]);
        kid.ctl = true; kid.yaw = 0; kid.yawGoal = 0; kid.eyes = 'happy';
        st.folk.push(kid);
        st.k++;
        this._puff(bi.x, sm.gy - 10 * s, 5, 7);
        this._storyHeart(bi.x, sm.gy - 60 * s);
      }
    } else if (bi.ph === 'pop') {
      kid = this._folkGet('kid' + (st.k - 1));
      w.eyes = 'happy'; w.mouth = 'open';
      if (kid) {
        this._folkStep(kid, dt, kid.x, false);
        kid.k = 0.2 + 0.25 * Math.min(1, bi.t / 1.2);
        kid.hop = Math.abs(Math.sin(bi.t * 5)) * 5 * s * (bi.t > 1.2 ? 1 : 0);
        kid.eyes = bi.t > 0.6 ? 'happy' : 'open';
      }
      if (bi.t > 1.0 && bi.t - dt <= 1.0) {
        this._storyHeart(sm.x, sm.gy - 105 * s);
        this._storyHeart(w.x, w.gy - 100 * s);
      }
      if (bi.t > 3) {
        if (kid) { kid.ctl = false; kid.hop = 0; kid.yawGoal = null; }
        w.ctl = false; w.yawGoal = null; sm.yawGoal = null;
        st.birth = null; st.cool = 25;
        this._storySave();
        if (sm.state === 'birth') { this._smState('wave'); }
      }
    }
  };

  // Schneemann-Zustände der Familien-Kapitel
  proto._familySm = function (dt) {
    var sm = this._sm, st = this._st, m = st.mound, s = sm.s, p, wd = st.wed, bi = st.birth, w;
    switch (sm.state) {
      case 'dig':
        if (!m) { this._smState('move'); return null; }
        m.ph = 'dig';
        sm.dir = m.x > sm.x ? 1 : -1;
        p = Math.abs(Math.sin(sm.stateT * 5));
        if (Math.floor(sm.stateT * 2.5) !== Math.floor((sm.stateT - dt) * 2.5)) {
          this._puff(m.x + rand(-10, 10), sm.gy - 6 * s, 3, 6);
        }
        m.h = Math.max(0, 1 - sm.stateT / 3.6);
        if (sm.stateT >= 3.6) {
          if (!this._folkGet('wife')) {
            w = this._newFolk('wife', m.x, 0.93, STY_WIFE);
            w.st = 'dazed'; w.stT = 0; w.yaw = -0.3;
            st.folk.push(w);
          }
          st.mound = null; st.w = Math.max(st.w, 1); st.visitT = rand(90, 150); this._storySave();
          this._puff(m.x, sm.gy - 20 * s, 7, 9);
          sm.yawGoal = 0.9 * sm.dir;
          this._smState('watch'); sm.stateDur = 5.6;
        }
        return { sa: -1.5 * p, lean: -0.1 * p, mouth: 'o', eyes: p > 0.6 ? 'squeeze' : null };
      case 'watch':
        if (sm.stateT >= (sm.stateDur || 3)) { sm.yawGoal = null; this._smState('move'); }
        return { eyes: sm.stateT > 2.2 ? 'happy' : null, mouth: sm.stateT > 2.2 ? 'open' : 'o', wave: sm.stateT > 2.6 && sm.stateT < 4.6 ? 1 : 0 };
      case 'wed':
        if (!wd) { sm.yawGoal = null; sm.reach = 0; sm.ringR = false; this._smState('move'); return null; }
        if (wd.ph === 'kiss') { return { lean: 0.14 * Math.min(1, wd.t / 0.4), eyes: 'happy', mouth: 'smile' }; }
        if (wd.ph === 'party') { return { hop: Math.abs(Math.sin(wd.t * 6)) * 6 * s, eyes: 'happy', mouth: 'open', wave: 1 }; }
        return { eyes: wd.ph === 'face' ? 'happy' : null, mouth: 'smile' };
      case 'birth':
        if (!bi) { sm.yawGoal = null; this._smState('move'); return null; }
        return { eyes: bi.ph === 'pop' ? 'happy' : null, mouth: bi.ph === 'glow' ? 'o' : 'open', wave: bi.ph === 'pop' && bi.t > 1.2 ? 1 : 0 };
    }
    return null;
  };

  // Zeichnen: Schneewehe mit Mütze, Hochzeitsbogen, Anbau, fliegender Ring, Glitzerkugel
  proto._drawFamilyBack = function (ctx) {
    var st = this._st, sm = this._sm, L = st.L, s = L.s, col = this._col, m = st.mound, x, y, b, r, i, a, wd = st.wed, bi = st.birth, t = sm.t || 0;
    if (m && m.h > 0.02) {
      b = this._H - this._hAvg(m.x, 30 * s) + 2;
      r = 34 * s * m.h;
      a = m.ph !== 'storm' ? Math.sin(t * 18) * 1.5 * m.h : 0;
      // Bommel schaut heraus
      ctx.beginPath(); ctx.arc(m.x + 6 * s + a, b - r * 0.95 - 3 * s, 5 * s, 0, TAU);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(m.x + 4 * s + a, b - r * 0.9 + 2 * s, 9 * s, 5 * s, 0, Math.PI, TAU);
      ctx.fillStyle = '#d4537e'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(m.x, b, r * 1.5, r, 0, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = this._snowGrad(ctx); ctx.fill();
      ctx.beginPath(); ctx.ellipse(m.x, b + 1, Math.max(0.5, r * 1.5 - 2), Math.max(0.5, r - 2), 0, Math.PI * 1.15, Math.PI * 1.6);
      ctx.lineWidth = 2; ctx.strokeStyle = col.glow; ctx.stroke();
    }
    // Hochzeitsbogen (während und eine Stunde nach der Hochzeit)
    if (wd || (st.w >= 2 && st.t - st.wt < 3600)) {
      x = L.archX; b = this._storyBase('ar', x, 30 * s);
      ctx.lineWidth = 3.2 * s + 1; ctx.strokeStyle = OUTLINE;
      ctx.beginPath(); ctx.moveTo(x - 30 * s, b); ctx.lineTo(x - 30 * s, b - 70 * s);
      ctx.arc(x, b - 70 * s, 30 * s, Math.PI, TAU); ctx.lineTo(x + 30 * s, b); ctx.stroke();
      ctx.lineWidth = 2 * s + 0.6; ctx.strokeStyle = '#2f7a3b'; ctx.stroke();
      for (i = 0; i <= 10; i++) {
        a = Math.PI + i / 10 * Math.PI;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 30 * s, b - 70 * s + Math.sin(a) * 30 * s, 2.4 * s + 0.4, 0, TAU);
        ctx.fillStyle = i % 2 ? '#ff7bb0' : '#ffffff'; ctx.fill();
      }
      heartPath(ctx, x, b - 104 * s, 6 * s + 1); ctx.fillStyle = '#ff5d73'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
    }
    // Glitzerkugel vor der Geburt
    if (bi && bi.ph === 'glow') {
      x = bi.x; y = this._H - this._hAvg(x, 6 * s) - 8 * s;
      r = 3 + 7 * s * Math.min(1, bi.t / 2.2);
      ctx.globalAlpha = this._fade * 0.35;
      ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, TAU); ctx.fillStyle = '#fff4c2'; ctx.fill();
      ctx.globalAlpha = this._fade;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = col.body; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
      for (i = 0; i < 4; i++) {
        a = t * 3 + i * TAU / 4;
        star(ctx, x + Math.cos(a) * r * 2, y + Math.sin(a) * r * 1.4 - 4 * s, 2.6 * s + 0.4, a);
      }
    }
  };

  proto._drawAnnex = function (ctx, L, base) {
    var col = this._col, s = L.s, R = L.R * 0.6, Hd = L.Hd * 0.62, cx = L.cx + L.R * 0.92, rows = 3, r, i, n, rh = Hd / rows, hw, bw, y, glow;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, base, R, Hd, 0, Math.PI, TAU); ctx.closePath();
    ctx.fillStyle = col.body; ctx.fill();
    ctx.clip();
    ctx.beginPath();
    for (r = 0; r < rows; r++) {
      y = base - (r + 1) * rh; n = 4 - r;
      hw = R * Math.sqrt(Math.max(0, 1 - (r / rows) * (r / rows))) + 2; bw = 2 * hw / n;
      ctx.moveTo(cx - R, y); ctx.lineTo(cx + R, y);
      for (i = 1; i < n; i++) { ctx.moveTo(cx - hw + i * bw, y); ctx.lineTo(cx - hw + i * bw, y + rh); }
    }
    ctx.lineWidth = 1.2; ctx.strokeStyle = col.deep; ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(cx, base, R, Hd, 0, Math.PI, TAU);
    ctx.lineWidth = 1.6; ctx.strokeStyle = col.deep; ctx.stroke();
    // rundes Fenster
    glow = this._storyEvening();
    ctx.beginPath(); ctx.arc(cx + R * 0.25, base - Hd * 0.5, 5 * s + 1, 0, TAU);
    ctx.fillStyle = glow ? '#f5b041' : '#2b3545'; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, base, R - 2.5, Hd - 2.5, 0, Math.PI * 1.2, Math.PI * 1.7);
    ctx.lineWidth = 2; ctx.strokeStyle = col.glow; ctx.stroke();
  };

  proto._drawFamilyFront = function (ctx) {
    var st = this._st, sm = this._sm, s = st.L.s, wd = st.wed, w, x0, y0, x1, y1, p, x, y, sc;
    if (wd && wd.fly) {
      w = this._folkGet('wife');
      if (w) {
        sc = sm.s;
        // eigene Figur setzt keine Handposition: Hand ungefähr vorn auf Brusthöhe annehmen
        x0 = sm.x + (sm.rx != null ? sm.rx : 24 * sm.dir) * sc; y0 = sm.gy + (sm.ry != null ? sm.ry : -40) * sc;
        x1 = w.x + w.rx * s * w.k; y1 = w.gy + w.ry * s * w.k;
        if (wd.fly.a === 'w') { x = x0; y = y0; x0 = x1; y0 = y1; x1 = x; y1 = y; }
        p = Math.min(1, wd.fly.t / 1.1);
        x = x0 + (x1 - x0) * p; y = y0 + (y1 - y0) * p - 26 * s * Math.sin(Math.PI * p);
        ctx.globalAlpha = this._fade * 0.4;
        ctx.beginPath(); ctx.arc(x, y, 7 * s, 0, TAU); ctx.fillStyle = '#fff4c2'; ctx.fill();
        ctx.globalAlpha = this._fade;
        ctx.beginPath(); ctx.arc(x, y, 3.2 * s + 0.6, 0, TAU);
        ctx.lineWidth = 3; ctx.strokeStyle = OUTLINE; ctx.stroke();
        ctx.lineWidth = 1.8; ctx.strokeStyle = STAR; ctx.stroke();
        star(ctx, x + 4 * s, y - 4 * s, 2.4 * s + 0.4, sm.t * 4);
      }
    }
  };

  /* ======================================================================
   * Silvester-Feuerwerk: Raketen mit Funkenspur und leichtem Wackeln, kugelförmige
   * Schalen, die von weiß-heiß zur Farbe abkühlen und als Glut verlöschen (Funken
   * erlöschen einzeln), Luftwiderstand (Math.pow, dt-unabhängig), Schwerkraft,
   * Goldregen, schräge Ringe, Doppelkugeln mit Pistill, Knistern, Glitzer, kurzer
   * Lichtblitz und Rauchschwaden.
   * Gezeichnet wird je Schale gebündelt (ein Pfad je Schale statt ein stroke() je
   * Funke) – wenige Zeichenaufrufe auch auf schwachen Handys. Auf hellem Forum-Design
   * ohne additive Mischung und mit dunkleren Farben, damit es sichtbar bleibt.
   * ====================================================================== */
  var FW_PAL = [
    [255, 196, 70], [255, 64, 52], [80, 255, 110], [80, 160, 255],
    [190, 110, 255], [255, 120, 180], [60, 230, 230], [255, 140, 50]
  ];
  var FW_GOLD = [255, 190, 90];
  var FW_G = 260;
  var FW_SPR = {};

  // Weicher runder Lichtfleck je Farbe (einmal erzeugt) für Blitz, Raketenkopf und Rauch
  function fwGlow(rgb) {
    var key = rgb.join(','), c = FW_SPR[key], g, x;
    if (c !== undefined) { return c; }
    try {
      c = document.createElement('canvas');
      c.width = c.height = 64;
      x = c.getContext('2d');
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(' + key + ',1)');
      g.addColorStop(0.35, 'rgba(' + key + ',0.45)');
      g.addColorStop(1, 'rgba(' + key + ',0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    } catch (e) { c = null; }
    FW_SPR[key] = c;
    return c;
  }

  // Helles Forum-Design? Hintergrund unter der Himmelsmitte prüfen (der Canvas lässt Treffer durch)
  proto._fwPageLight = function () {
    var el = null, cs, c, rgb, n = 0;
    try { el = document.elementFromPoint(this._W * 0.5, this._H * 0.25); } catch (e) { el = null; }
    while (el && el.nodeType === 1 && n++ < 40) {
      cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
      c = cs && cs.backgroundColor;
      if (colorAlpha(c) > 0.5 && (rgb = parseColor(c))) {
        return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 150;
      }
      el = el.parentNode;
    }
    return true;    // nichts Deckendes gefunden: weißer Browser-Hintergrund
  };

  // Eine Schale aus n Funken; kind: peony | willow | ring | crackle | glitter | pistil
  proto._fwShell = function (x, y, rgb, kind, sp, n, ang) {
    var st = this._st, lt = !!st.fwLight, ps = [], i, a, u, v, q, c = Math.cos(ang), s = Math.sin(ang), cs;
    var ring = kind === 'ring', wil = kind === 'willow', pis = kind === 'pistil';
    for (i = 0; i < n; i++) {
      if (ring) {
        a = i / n * TAU; u = Math.cos(a) * sp; v = Math.sin(a) * sp * 0.42;   // schräg gesehener Ring
      } else {
        // gleichmäßig auf der Kugel, in die Bildebene projiziert
        a = rand(0, TAU); q = rand(-1, 1); q = sp * Math.sqrt(1 - q * q) * rand(0.92, 1.04);
        u = Math.cos(a) * q; v = Math.sin(a) * q;
      }
      ps.push({ x: x, y: y, tx: x, ty: y, vx: u * c - v * s, vy: u * s + v * c - (ring ? 0 : 8), e: rand(0.72, 1) });
    }
    if (lt) {
      cs = [mixColor(rgb, [0, 0, 0], 0.12), mixColor(rgb, [0, 0, 0], 0.22), mixColor(rgb, [0, 0, 0], 0.3), mixColor(rgb, [110, 40, 10], 0.55)];
    } else {
      // weiß-heiß -> hell getönt -> Farbe -> orange Glut
      cs = ['#fffaf0', mixColor(rgb, [255, 255, 255], 0.55), mixColor(rgb, rgb, 0), mixColor(rgb, [255, 80, 20], 0.55)];
    }
    st.fsp.push({
      t: 0, max: wil ? rand(2.6, 3.4) : (pis ? rand(0.9, 1.2) : (kind === 'crackle' ? rand(1.6, 2.1) : rand(1.3, 1.8))),
      ps: ps, cs: cs, w: wil ? 1.3 : (pis ? 1.5 : 1.9), drag: wil ? 0.22 : (pis ? 0.3 : 0.42),
      g: wil ? 70 : 48, tl: wil ? 2.2 : (pis ? 9 : 7), cr: kind === 'crackle', gl: kind === 'glitter'
    });
    st.fwN = (st.fwN || 0) + n;
  };

  proto._fwExplode = function (r) {
    var st = this._st, mob = this._mobile, room = (mob ? 420 : 760) - (st.fwN || 0), u, kind, rgb, rgb2, sp, n, k = 0;
    var sm = st.fsm || (st.fsm = []);
    u = Math.random();
    kind = u < 0.3 ? 'peony' : (u < 0.46 ? 'willow' : (u < 0.6 ? 'ring' : (u < 0.74 ? 'crackle' : (u < 0.88 ? 'double' : 'glitter'))));
    rgb = (kind === 'willow' || kind === 'crackle') ? FW_GOLD : FW_PAL[(Math.random() * FW_PAL.length) | 0];
    sp = rand(105, 165) * clamp(this._W / 1200, 0.6, 1.15);
    n = (kind === 'ring' ? 56 : rand(80, 120)) * (mob ? 0.6 : 1);
    if (kind === 'double') { k = Math.round(n * 0.3); n -= k; }
    n = Math.min(Math.round(n), room - k);
    // ein Ring wird nur vollständig gezeigt (Funken gleichmäßig verteilt, nie abgeschnitten)
    if (n >= 12) { this._fwShell(r.x, r.y, rgb, kind === 'double' ? 'peony' : kind, sp, n, kind === 'ring' ? rand(-0.6, 0.6) : 0); }
    if (k > 0 && room - Math.max(0, n) >= k) {
      rgb2 = FW_PAL[(Math.random() * FW_PAL.length) | 0];
      this._fwShell(r.x, r.y, rgb2 === rgb ? [255, 248, 230] : rgb2, 'pistil', sp * 0.45, k, 0);
    }
    if (!st.fwLight) { st.flash.push({ x: r.x, y: r.y, t: 0, c: rgb, r: sp * 1.1 }); }
    if (sm.length < 8) { sm.push({ x: r.x, y: r.y, t: 0, r: sp * 0.45, g: sp * 0.12 }); }
  };

  proto._updateFireworks = function (dt) {
    var st = this._st, W = this._W, H = this._H, sh = st.fsp, tr = st.ftr || (st.ftr = []), sm = st.fsm || (st.fsm = []);
    var mob = this._mobile, i, j, r, s, p, k, x0, yt, d, f, g, n = 0;
    if (this._storyNewYear()) {
      // Design (hell/dunkel) gedrosselt prüfen: Forum kann umschalten
      st.fwLT = (st.fwLT || 0) - dt;
      if (st.fwLT <= 0) { st.fwLT = 6; st.fwLight = this._fwPageLight(); }
      st.fwT -= dt;
      if (st.fwT <= 0 && st.fw.length < 4 && (st.fwN || 0) < (mob ? 290 : 530)) {
        k = Math.random() < 0.15 ? 3 : 1;
        st.fwT = k > 1 ? rand(2.8, 4.2) : rand(0.8, 2.3);
        while (k-- > 0) {
          x0 = rand(W * 0.1, W * 0.9);
          yt = rand(H * 0.1, H * 0.4);
          st.fw.push({ x: x0, y: H - 6, vx: rand(-18, 18), vy: -Math.sqrt(2 * FW_G * (H - 6 - yt)) * rand(0.97, 1.03), acc: 0, t: 0, ph: rand(0, TAU) });
        }
      }
    }
    // Raketen: steigen mit leichtem Wackeln und ziehen eine Funkenspur
    for (i = st.fw.length - 1; i >= 0; i--) {
      r = st.fw[i];
      r.t += dt;
      r.vy += FW_G * dt;
      r.x += (r.vx + Math.sin(r.t * 17 + r.ph) * 14) * dt; r.y += r.vy * dt;
      r.acc += dt * (mob ? 30 : 45);
      while (r.acc >= 1) {
        r.acc -= 1;
        if (tr.length < 90) { tr.push({ x: r.x, y: r.y, vx: rand(-12, 12), vy: rand(10, 40), life: rand(0.35, 0.55) }); }
      }
      if (r.vy > -25) { this._fwExplode(r); st.fw.splice(i, 1); }
    }
    // Spurfunken (Reihenfolge egal: Tauschen statt splice)
    d = Math.pow(0.5, dt);
    for (i = tr.length - 1; i >= 0; i--) {
      p = tr[i];
      p.life -= dt;
      if (p.life <= 0) { tr[i] = tr[tr.length - 1]; tr.pop(); continue; }
      p.vx *= d; p.vy = p.vy * d + 30 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    // Schalen: Luftwiderstand/Schweif je Schale nur einmal berechnen; Funken erlöschen einzeln (p.e)
    for (i = sh.length - 1; i >= 0; i--) {
      s = sh[i];
      s.t += dt;
      if (s.t >= s.max) { sh.splice(i, 1); continue; }
      d = Math.pow(s.drag, dt); g = s.g * dt; f = 1 - Math.exp(-dt * s.tl);
      k = s.t / s.max;
      for (j = 0; j < s.ps.length; j++) {
        p = s.ps[j];
        if (k > p.e) { continue; }
        p.vx *= d; p.vy = p.vy * d + g;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.tx += (p.x - p.tx) * f; p.ty += (p.y - p.ty) * f;
        n++;
      }
    }
    st.fwN = n + tr.length;
    for (i = st.flash.length - 1; i >= 0; i--) {
      st.flash[i].t += dt;
      if (st.flash[i].t > 0.3) { st.flash.splice(i, 1); }
    }
    for (i = sm.length - 1; i >= 0; i--) {
      s = sm[i]; s.t += dt; s.y -= 5 * dt; s.r += s.g * dt;
      if (s.t > 3.2) { sm.splice(i, 1); }
    }
  };

  proto._drawFireworks = function (ctx) {
    var st = this._st, sh = st.fsp, tr = st.ftr, sm = st.fsm, fade = this._fade, lt = !!st.fwLight;
    var i, j, s, p, k, a, ci, img, fl, w, any, on;
    if (!sh.length && !st.fw.length && !st.flash.length && !(tr && tr.length) && !(sm && sm.length)) { return; }
    ctx.save();
    ctx.lineCap = 'round';
    // Rauchschwaden (normal gemischt, unter den Funken)
    if (sm && sm.length) {
      img = fwGlow(lt ? [95, 95, 105] : [130, 132, 145]);
      if (img) {
        for (i = 0; i < sm.length; i++) {
          s = sm[i];
          ctx.globalAlpha = fade * (lt ? 0.16 : 0.1) * Math.min(1, s.t / 0.4) * (1 - s.t / 3.2);
          ctx.drawImage(img, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
        }
      }
    }
    // Additiv nur auf dunklem Design: auf hellem Hintergrund würde Leuchten untergehen
    if (!lt) { ctx.globalCompositeOperation = 'lighter'; }
    // kurzer Lichtblitz
    for (i = 0; i < st.flash.length; i++) {
      fl = st.flash[i];
      img = fwGlow(fl.c);
      if (!img) { continue; }
      a = 1 - fl.t / 0.3;
      w = fl.r * (0.7 + 0.5 * fl.t / 0.3);
      ctx.globalAlpha = fade * 0.5 * a * a;
      ctx.drawImage(img, fl.x - w, fl.y - w, w * 2, w * 2);
    }
    // Schalen: ein Pfad je Schale (Schweife), danach helle Köpfe bzw. Glitzer
    for (i = 0; i < sh.length; i++) {
      s = sh[i];
      k = s.t / s.max;
      a = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
      ci = k < 0.07 ? 0 : (k < 0.18 ? 1 : (k < 0.62 ? 2 : 3));
      on = s.cr && k > 0.5;      // Knistern: statt Schweifen einzelne Blitzer
      ctx.globalAlpha = fade * a;
      ctx.beginPath(); any = false;
      for (j = 0; j < s.ps.length; j++) {
        p = s.ps[j];
        if (k > p.e) { continue; }
        if (on) {
          if (Math.random() < 0.35) { ctx.rect(p.x - 1.1, p.y - 1.1, 2.2, 2.2); any = true; }
        } else {
          ctx.moveTo(p.tx, p.ty); ctx.lineTo(p.x + 0.01, p.y); any = true;
        }
      }
      if (any) {
        if (on) { ctx.fillStyle = lt ? s.cs[2] : '#fffbe8'; ctx.fill(); }
        else { ctx.strokeStyle = s.cs[ci]; ctx.lineWidth = s.w * (0.5 + 0.5 * (1 - k)); ctx.stroke(); }
      }
      if (!lt && !on && (k < 0.45 || s.gl)) {
        ctx.beginPath(); any = false;
        for (j = 0; j < s.ps.length; j++) {
          p = s.ps[j];
          if (k > p.e) { continue; }
          if (k < 0.45 || Math.random() < 0.3) { ctx.rect(p.x - 0.75, p.y - 0.75, 1.5, 1.5); any = true; }
        }
        if (any) { ctx.globalAlpha = fade * a * 0.9; ctx.fillStyle = '#ffffff'; ctx.fill(); }
      }
    }
    // Spurfunken der Raketen (zwei Helligkeitsstufen, je ein Pfad)
    if (tr && tr.length) {
      ctx.fillStyle = lt ? '#b5601c' : '#ffcf8a';
      for (k = 0; k < 2; k++) {
        ctx.beginPath(); any = false;
        for (i = 0; i < tr.length; i++) {
          p = tr[i];
          if ((p.life > 0.22) === (k === 0)) { ctx.rect(p.x - 0.8, p.y - 0.8, 1.6, 1.6); any = true; }
        }
        if (any) { ctx.globalAlpha = fade * (k === 0 ? 0.95 : 0.45); ctx.fill(); }
      }
    }
    // Raketenköpfe
    img = lt ? null : fwGlow([255, 220, 160]);
    for (i = 0; i < st.fw.length; i++) {
      p = st.fw[i];
      if (img) { ctx.globalAlpha = fade * 0.6; ctx.drawImage(img, p.x - 7, p.y - 7, 14, 14); }
      ctx.globalAlpha = fade;
      ctx.fillStyle = lt ? '#a0521a' : '#fff4d6';
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = this._fade;
  };

  /* ======================================================================
   * Geschichte, Teil 3: Familienalltag (nach 4 h Lesezeit)
   * Mini-Schneemann, Schneeballschlacht, Vogelhaus mit Rotkehlchen,
   * Familienfoto mit Selbstauslöser, Hochzeitstag / Valentinstag.
   * Alle Abläufe laufen über st.ev, sind zeitbegrenzt (EV_MAX) und enden
   * über _extEnd() immer sauber (Steuerung der Familie wird zurückgegeben).
   * ====================================================================== */
  var T_MINI = 16200;       // ab 4,5 h: die Kinder bauen mit Papa einen kleinen Schneemann (einmalig)
  var T_FIGHT = 18000;      // ab 5 h: Schneeballschlacht Familie gegen Papa (wiederkehrend)
  var T_BIRD = 19800;       // ab 5,5 h: Vogelhaus und Rotkehlchen (Hintergrund, wiederkehrend)
  var T_PHOTO = 21600;      // ab 6 h: Familienfoto mit Selbstauslöser (wiederkehrend)
  var FIGHT_IV = 720;       // Schneeballschlacht frühestens alle 12 min Lesezeit
  var PHOTO_IV = 2400;      // Familienfoto frühestens alle 40 min Lesezeit
  var ANNIV = 28800;        // Hochzeitstag alle 8 h Lesezeit nach der Hochzeit
  var EV_MAX = 60;          // Notbremse: kein Ablauf dauert länger (s)
  var SB_POOL = 6;          // fliegende Bälle/Klumpen/Herzen (Objekte werden wiederverwendet)
  var EXT_IDS = ['wife', 'kid0', 'kid1'];
  var BIRD_PK = ['feed', 'mini', 'igloo'];
  var STY_MINI = { hat: 'bobble', hatCol: '#ff7bb0', hatBand: '#fff1b8', scarf: '#f2c230', scarfDark: '#b88f12', kid: true };
  var ROBIN = '#8a6446', ROBIN_DARK = '#6e4d34', ROBIN_BREAST = '#ec6a3c';

  // Rotkehlchen in lokalen Einheiten (schaut nach rechts, Füße bei y = 0)
  function drawRobin(ctx, b, t) {
    var fly = b.st !== 'sit', fl = fly ? Math.sin(t * 28) : 0;
    var pk = b.peck > 0 ? Math.sin(Math.min(1, b.peck / 0.3) * Math.PI) : 0;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.rotate(pk * 0.55);
    if (!fly) {
      ctx.beginPath(); ctx.moveTo(-1, -3.5); ctx.lineTo(-1.4, 0); ctx.moveTo(1.4, -3.5); ctx.lineTo(1.2, 0);
      ctx.lineWidth = 1.1; ctx.strokeStyle = OUTLINE; ctx.stroke();
    }
    // Schwanz
    ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(-11, -11.5); ctx.lineTo(-10, -6); ctx.closePath();
    ctx.fillStyle = ROBIN_DARK; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
    // Körper und rote Brust
    ctx.beginPath(); ctx.ellipse(0, -7.5, 7, 5.6, 0, 0, TAU);
    ctx.fillStyle = ROBIN; ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(2.8, -6, 3.9, 3.8, 0, 0, TAU);
    ctx.fillStyle = ROBIN_BREAST; ctx.fill();
    // Kopf
    ctx.beginPath(); ctx.arc(4.6, -12.6, 4, 0, TAU);
    ctx.fillStyle = ROBIN; ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(6, -11.4, 2.3, 0, TAU); ctx.fillStyle = ROBIN_BREAST; ctx.fill();
    ctx.beginPath(); ctx.arc(5.9, -13.6, 0.95, 0, TAU); ctx.fillStyle = COAL; ctx.fill();
    ctx.beginPath(); ctx.moveTo(8.3, -13.1); ctx.lineTo(11.2, -12.3); ctx.lineTo(8.3, -11.5); ctx.closePath();
    ctx.fillStyle = '#e7b23a'; ctx.fill(); ctx.lineWidth = 0.9; ctx.stroke();
    // Flügel (im Flug schlagend)
    ctx.beginPath();
    if (fly) { ctx.moveTo(-3, -9); ctx.lineTo(-1 - 3 * fl, -9 - 9 * fl); ctx.lineTo(3, -9); ctx.closePath(); }
    else { ctx.ellipse(-1.5, -8, 4.2, 2.6, -0.2, 0, TAU); }
    ctx.fillStyle = ROBIN_DARK; ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
  }

  // Zusätzliche Plätze der Szene (Vogelhaus, Mini-Schneemann)
  proto._extLayout = function (L) {
    var s = L.s, x = L.cx + L.R + L.annex;
    L.feedX = L.small ? -1 : x + 116 * s;                     // zwischen Hundehütte und Briefkasten
    L.miniX = L.small ? x + 34 * s : L.lampX + 48 * s;          // rechts neben der Szene
    if (L.miniX + 50 * s > this._W) { L.miniX = -1; }
    return L;
  };

  proto._extInit = function () {
    var st = this._st, i;
    st.sb = [];
    for (i = 0; i < SB_POOL; i++) {
      st.sb.push({ on: false, k: '', x0: 0, y0: 0, x1: 0, y1: 0, x: 0, y: 0, t: 0, dur: 1, arc: 0, r: 3 });
    }
    st.bird = { st: 'away', pk: '', t: 0, dur: 1, x: 0, y: 0, x0: 0, y0: 0, x1: 0, y1: 0, px: 0, py: 0, dir: 1, sitDur: 0, peck: 0, hopT: 1 };
  };

  // Platz frei schaufeln (wie _storyYard, nur für einen Abschnitt)
  proto._extYard = function (dt, x0, x1) {
    var h = this._h, y = 4 * this._st.L.s, k = Math.min(1, dt * 0.8), i, i0, i1;
    if (!h) { return; }
    i0 = Math.max(0, Math.floor(x0 / COL_W)); i1 = Math.min(this._n - 1, Math.ceil(x1 / COL_W));
    for (i = i0; i <= i1; i++) { if (h[i] > y) { h[i] -= (h[i] - y) * k; } }
  };

  // Etwas fliegt im Bogen (Schneeball, Klumpen, Herz) – aus dem festen Pool
  proto._extShoot = function (k, x0, y0, x1, y1, dur, arc, r) {
    var sb = this._st.sb, i, b;
    for (i = 0; i < sb.length; i++) {
      b = sb[i];
      if (b.on) { continue; }
      b.on = true; b.k = k; b.x0 = b.x = x0; b.y0 = b.y = y0; b.x1 = x1; b.y1 = y1;
      b.t = 0; b.dur = dur; b.arc = arc; b.r = r;
      return true;
    }
    return false;
  };

  proto._extLand = function (b) {
    var st = this._st, sm = this._sm, ev = st.ev, s = st.L.s, i, f;
    if (b.k === 'heart') { this._storyHeart(b.x1, b.y1 - 8 * s); return; }
    this._puff(b.x1, b.y1, b.k === 'wave' ? 8 : 3, b.k === 'wave' ? 11 : 6);
    if (!ev) { return; }
    if (b.k === 'clump' && ev.k === 'mini') {
      ev.h = Math.min(1, ev.h + 0.34); ev.hitT = 0;
    } else if (b.k === 'ball' && ev.k === 'fight') {
      ev.hitT = 0; ev.hits++;
      sm.hatSnow = 1; sm.hatSnowT = 6;                         // rutscht später von selbst herunter
    } else if (b.k === 'wave' && ev.k === 'fight') {
      for (i = 0; i < ev.ids.length; i++) {
        f = this._folkGet(ev.ids[i]);
        if (f) { f.hatSnow = 1; f.hsT = rand(3, 6); this._puff(f.x, f.gy - 40 * s * f.k, 3, 7); }
      }
      if (st.dogE) { st.dogE.happy = 1; }
      ev.ph = 'laugh'; ev.t = 0;
    }
  };

  // Familienmitglied steht unter Kontrolle des Ablaufs; true = angekommen
  proto._extHold = function (f, dt, tx, run) {
    var s = this._st.L.s;
    tx = clamp(tx, 14 * s, this._W - 14 * s);
    f.ctl = true; f.extCtl = true; f.hidden = false;
    this._folkStep(f, dt, tx, run);
    return Math.abs(f.x - tx) < 4 && f.moveAmt < 0.25;
  };

  proto._extIds = function () {
    var out = [], i, f;
    for (i = 0; i < EXT_IDS.length; i++) {
      f = this._folkGet(EXT_IDS[i]);
      if (f && !f.hidden && !f.ctl && f.st === 'follow') { out.push(EXT_IDS[i]); }
    }
    return out;
  };

  proto._extKidsOk = function () {
    var a = this._folkGet('kid0'), b = this._folkGet('kid1');
    return !!(a && b && !a.hidden && !b.hidden && !a.ctl && !b.ctl);
  };

  proto._extStart = function (k) {
    var st = this._st;
    st.ev = {
      k: k, ph: 'go', t: 0, T: 0, n: 0, h: 0, m: 0, hits: 0, hitT: 9, thrown: false, gave: false,
      side: 1, px: 0, camX: 0, val: false, ann: false, ids: EXT_IDS
    };
    st.evForce = null;
    return st.ev;
  };

  // Ablauf beenden: alles zurückgeben, nichts bleibt hängen
  proto._extEnd = function () {
    var st = this._st, sm = this._sm, fl = st.folk, i, f;
    for (i = 0; i < fl.length; i++) {
      f = fl[i];
      if (!f.extCtl) { continue; }
      f.extCtl = false; f.ctl = false; f.yawGoal = null; f.wave = 0; f.reach = 0; f.hop = 0; f.hopT = 0; f.lean = 0;
      f.eyes = 'open'; f.mouth = 'smile';
    }
    if (st.sb) { for (i = 0; i < st.sb.length; i++) { st.sb[i].on = false; } }
    sm.yawGoal = null; sm.reach = 0;
    st.ev = null;
    st.cool = Math.max(st.cool, 6);
    if (sm.state === 'ev') { this._smState(sm.on && sm.mode === 'ground' ? 'wave' : 'move'); }
    else if (sm.state === 'goto' && sm.after === 'ev') { sm.after = null; }
  };

  // Debug „story“: Zustand passend zur neuen Lesezeit zurücksetzen
  proto._extReset = function () {
    var st = this._st;
    if (st.ev) { this._extEnd(); }
    st.ev = null; st.evForce = null;
    if (st.t < T_MINI || st.k < 2) { st.mini = 0; }
    if (st.w < 2) { st.an = 0; }
    if (st.lf > st.t) { st.lf = 0; }
    if (st.lp > st.t) { st.lp = 0; }
    if (st.bp > st.t) { st.bp = 0; }
    if (st.bird) { st.bird.st = 'away'; st.bird.t = 0; }
    st.birdT = rand(5, 15);
    this._lifeReset();
  };

  // Debug: ein Ereignis sofort ermöglichen (Familie notfalls herbeizaubern)
  proto._extForce = function (k) {
    var st = this._st;
    if (!st) { return false; }
    if (!st.sb) { this._extInit(); }
    st.b = IG_BLOCKS;
    if (k === 'robin') {
      st.t = Math.max(st.t, T_BIRD);
      if (st.bird.st === 'away') { st.birdT = 0; }
      this._storyWrite();
      return true;
    }
    st.t = Math.max(st.t, k === 'mini' ? T_MINI : (k === 'fight' ? T_FIGHT : (k === 'photo' ? T_PHOTO : T_WED)));
    st.dog = 1; st.mound = null; st.cool = 0;
    if (st.w < 2) { st.w = 2; st.wt = st.t - 4000; }
    if (st.k < 2 && k !== 'love') { st.k = 2; st.kb = [st.t - 7200, st.t - 3600]; }
    if (k === 'mini') { st.mini = 0; }
    st.evForce = k;
    this._storyWrite();
    return true;
  };

  proto._extArrive = function () {
    var st = this._st, sm = this._sm, ev = st.ev, L = st.L;
    if (!ev) { this._smState('move'); return; }
    if (ev.k === 'mini') {
      sm.dir = L.miniX >= sm.x ? 1 : -1; ev.ph = 'shovel';
    } else if (ev.k === 'photo') {
      sm.dir = ev.camX >= sm.x ? 1 : -1; ev.ph = 'set';
      this._puff(ev.camX, this._storyBase() - 20 * L.s, 4, 6);
    } else if (ev.k === 'pond') {
      sm.dir = 1; ev.ph = 'clear';
    }
    sm.flip = sm.dir; ev.t = 0; ev.n = 0; ev.thrown = false;
    this._smState('ev');
  };

  // Startbedingungen (nur aus ruhigem Schaufeln heraus, nie im Sturm, nie parallel zu Teil 2)
  proto._extCheck = function () {
    var st = this._st, sm = this._sm, L = st.L, s = L.s, W = this._W, fc = st.evForce, w, ev, side, camX, val, ann, vk;
    if (!sm.on || sm.mode !== 'ground' || sm.state !== 'move' || sm.hidden || this._storm) { return; }
    if (st.cool > 0 || st.wed || st.birth || st.mound || st.fly || st.w < 2) { return; }
    w = this._folkGet('wife');
    if (!w || w.hidden || w.ctl || w.st !== 'follow') { return; }

    // 0) Kapitel: Papa legt den zugefrorenen Teich frei (einmalig, ab 2,5 h)
    if (!st.pd && st.t >= T_POND && L.pondX0 >= 0 && this._lifeOn()) {
      ev = this._extStart('pond');
      ev.ids = [];
      this._storyGo(L.pondX0 - sm.reachF - 2 * s, 'ev', Math.abs(L.pondX0 - sm.x) > 600);
      return;
    }

    // 1) Kapitel: die Kinder bauen mit Papa einen kleinen Schneemann (bleibt danach stehen)
    if (!st.mini && st.k >= 2 && L.miniX > 0 && (st.t >= T_MINI || fc === 'mini') && this._extKidsOk()) {
      ev = this._extStart('mini');
      ev.ids = ['kid0', 'kid1'];
      this._storyGo(L.miniX - sm.reachF * 0.95 - 2 * s, 'ev', Math.abs(L.miniX - sm.x) > 600);
      return;
    }

    // 2) Valentinstag (14.2., einmal pro Jahr) oder Hochzeitstag (alle 8 h Lesezeit)
    vk = st.yr * 10000 + 214;
    val = st.mon === 1 && st.day === 14 && st.vd !== vk;
    ann = st.t - st.wt >= ANNIV * (st.an + 1);
    if (val || ann || fc === 'love') {
      side = sm.x < W / 2 ? 1 : -1;
      ev = this._extStart('love');
      ev.ids = this._extIds(); ev.side = side; ev.ph = 'meet';
      ev.val = st.mon === 1 && st.day === 14;
      ev.ann = ann || !ev.val;
      if (val) { st.vd = vk; }
      if (ann) { st.an = Math.max(st.an + 1, Math.floor((st.t - st.wt) / ANNIV)); }
      if (sm.pile > 0) { this._leavePile(); }
      this._smState('ev');
      this._storySave();
      return;
    }
    if (st.k < 1) { return; }

    // 3) Familienfoto mit Selbstauslöser vor dem Iglu
    if (W >= 360 && (fc === 'photo' || (st.t >= T_PHOTO && (st.t - st.lp >= PHOTO_IV || st.lp > st.t)))) {
      camX = Math.min(W - 26 * s, L.cx + L.R + L.annex + 94 * s);
      ev = this._extStart('photo');
      ev.ids = this._extIds(); ev.camX = camX; ev.px = camX - 96 * s;
      st.lp = st.t;
      this._storyGo(camX - sm.reachF * 0.75, 'ev', Math.abs(camX - sm.x) > 600);
      return;
    }

    // 4) Schneeballschlacht: Familie gegen Papa – Papa antwortet mit der Schaufel
    if (W >= 420 && (fc === 'fight' || (st.t >= T_FIGHT && (st.t - st.lf >= FIGHT_IV || st.lf > st.t)))) {
      side = sm.x < W / 2 ? 1 : -1;
      ev = this._extStart('fight');
      ev.ids = this._extIds(); ev.side = side; ev.ph = 'line';
      if (!ev.ids.length) { st.ev = null; st.cool = 10; return; }
      st.lf = st.t;
      if (sm.pile > 0) { this._leavePile(); }
      sm.dir = side; sm.flip = side;
      this._smState('ev');
    }
  };

  // Mini-Schneemann: Papa schaufelt drei Klumpen hin, die Kinder formen ihn
  proto._extRunMini = function (dt, ev, base) {
    var st = this._st, sm = this._sm, s = st.L.s, mx = st.L.miniX, i, f, ok = 0, p, cheer;
    if (mx < 0) { this._extEnd(); return; }
    cheer = ev.hitT < 0.45 ? Math.sin(ev.hitT / 0.45 * Math.PI) * 7 * s : 0;
    for (i = 0; i < 2; i++) {
      f = this._folkGet('kid' + i);
      if (!f) { this._extEnd(); return; }
      if (ev.ph === 'go' || ev.ph === 'shovel') {
        f.hop = cheer * (i ? 0.8 : 1); f.reach = 0; f.wave = 0; f.yawGoal = -0.5;
        f.eyes = cheer > 0 ? 'happy' : 'open'; f.mouth = 'open';
        this._extHold(f, dt, mx + (26 + 22 * i) * s, false);
      } else if (ev.ph === 'shape') {
        f.hop = 0; f.yawGoal = -1.25; f.eyes = 'open'; f.mouth = 'smile';
        if (this._extHold(f, dt, mx + (17 + 17 * i) * s, true)) { ok++; }
      } else if (ev.ph === 'pat') {
        f.hop = 0; f.yawGoal = -1.25; f.eyes = 'happy'; f.mouth = 'open';
        f.reach = 0.5 + 0.5 * Math.sin(ev.t * 9 + i * 2);
        this._extHold(f, dt, mx + (17 + 17 * i) * s, false);
      } else {
        f.reach = 0; f.yawGoal = 0.15; f.wave = 1; f.eyes = 'happy'; f.mouth = 'open';
        f.hop = Math.abs(Math.sin(ev.t * 5 + i)) * 6 * s * f.k;
        this._extHold(f, dt, f.x, false);
      }
    }
    if (ev.ph === 'shovel') {
      p = Math.min(1, ev.t / 0.9);
      if (!ev.thrown && p >= 0.45) {
        ev.thrown = true;
        this._extShoot('clump', sm.x + sm.dir * sm.reachF * 0.9, sm.gy - 30 * s, mx + rand(-4, 4) * s, base - 6 * s, 0.55, 50 * s, 6 * s + 1);
      }
      if (p >= 1) {
        ev.n++; ev.t = 0; ev.thrown = false;
        if (ev.n >= 3) { ev.ph = 'shape'; ev.t = 0; }
      }
    } else if (ev.ph === 'shape') {
      if (ok >= 2 || ev.t > 8) { ev.ph = 'pat'; ev.t = 0; ev.h = 1; }
    } else if (ev.ph === 'pat') {
      ev.m = Math.min(1, ev.t / 2.6);
      if (Math.floor(ev.t * 2) !== Math.floor((ev.t - dt) * 2)) { this._puff(mx + rand(-8, 8) * s, base - 10 * s, 2, 5); }
      if (ev.t >= 2.6) {
        ev.ph = 'done'; ev.t = 0; ev.m = 1;
        st.mini = 1; this._storySave();
        this._puff(mx, base - 20 * s, 6, 8);
        this._storyHeart(mx, base - 60 * s);
        if (st.dogE) { st.dogE.happy = 1; }
      }
    } else if (ev.ph === 'done' && ev.t >= 2.8) {
      st.cool = 20; this._extEnd();
    }
  };

  // Schneeballschlacht: aufstellen, vier Würfe auf Papa, Rache mit der Schaufel, alle lachen
  proto._extRunFight = function (dt, ev) {
    var st = this._st, sm = this._sm, s = st.L.s, i, f, n = ev.ids.length, ok = 0, c = 0, cx = 0, cy = 0, hx, hy;
    for (i = 0; i < n; i++) {
      f = this._folkGet(ev.ids[i]);
      if (!f) { continue; }
      c++;
      if (ev.ph === 'line') {
        f.eyes = 'open'; f.mouth = 'smile'; f.yawGoal = -ev.side * 0.9; f.reach = 0; f.wave = 0; f.hop = 0;
        if (this._extHold(f, dt, sm.x + ev.side * (115 + 30 * i) * s, true)) { ok++; }
      } else if (ev.ph === 'throw') {
        f.reach = Math.max(0, f.reach - dt * 3);
        f.eyes = ev.hitT < 0.6 ? 'happy' : 'open'; f.mouth = ev.hitT < 0.6 ? 'open' : 'smile';
        f.hop = (ev.hitT < 0.45 && f.k < 0.8) ? Math.sin(ev.hitT / 0.45 * Math.PI) * 6 * s * f.k : 0;
        this._extHold(f, dt, f.x, false);
      } else if (ev.ph === 'revenge') {
        f.reach = 0; f.hop = 0; f.eyes = 'open'; f.mouth = 'o';
        this._extHold(f, dt, f.x, false);
        cx += f.x; cy += f.gy;
      } else {
        f.eyes = ev.t < 0.6 ? 'squeeze' : 'happy'; f.mouth = 'open'; f.wave = ev.t > 0.8 ? 1 : 0;
        f.yawGoal = -ev.side * 0.3;
        f.hop = ev.t > 0.6 ? Math.abs(Math.sin(ev.t * 6 + i)) * 5 * s * f.k : 0;
        this._extHold(f, dt, f.x, false);
      }
    }
    if (!c) { this._extEnd(); return; }
    if (ev.ph === 'line') {
      if (ok >= c || ev.t > 7) { ev.ph = 'throw'; ev.t = 0; ev.n = 0; }
    } else if (ev.ph === 'throw') {
      if (ev.n < 4 && ev.t >= 0.4 + ev.n * 0.75) {
        f = this._folkGet(ev.ids[ev.n % n]);
        if (f) {
          f.reach = 1;
          hx = f.x + (f.rx || 0) * s * f.k; hy = f.gy + (f.ry || -40) * s * f.k;
          this._extShoot('ball', hx, hy, sm.x + rand(-3, 3), sm.gy - 64 * sm.s, 0.75, 34 * s, 3 * s + 1);
        }
        ev.n++;
      }
      if (ev.n >= 4 && ev.t >= 0.4 + 4 * 0.75 + 0.6) { ev.ph = 'revenge'; ev.t = 0; ev.thrown = false; }
    } else if (ev.ph === 'revenge') {
      if (!ev.thrown && ev.t >= 0.95) {
        ev.thrown = true;
        this._extShoot('wave', sm.x + sm.dir * sm.reachF * 0.9, sm.gy - 30 * s, cx / c, cy / c - 24 * s, 0.8, 70 * s, 12 * s + 2);
      }
      if (ev.t > 3.5) { ev.ph = 'laugh'; ev.t = 0; }      // Notfall: Klumpen ging verloren
    } else if (ev.ph === 'laugh' && ev.t > 3) {
      st.cool = 20; this._extEnd();
    }
  };

  // Familienfoto: Kamera aufstellen, zurückrennen, Lächeln, sanftes Blitzlicht, Winken
  proto._extRunPhoto = function (dt, ev, base) {
    var st = this._st, sm = this._sm, s = st.L.s, i, f;
    for (i = 0; i < ev.ids.length; i++) {
      f = this._folkGet(ev.ids[i]);
      if (!f) { continue; }
      f.reach = 0; f.lean = 0;
      if (ev.ph === 'wave') {
        f.wave = 1; f.eyes = 'happy'; f.mouth = 'open'; f.yawGoal = 0;
        f.hop = f.k < 0.8 ? Math.abs(Math.sin(ev.t * 5 + i)) * 5 * s * f.k : 0;
      } else if (ev.ph === 'flash') {
        f.wave = 0; f.hop = 0; f.yawGoal = 0; f.eyes = ev.t < 0.35 ? 'squeeze' : 'happy'; f.mouth = 'open';
      } else if (ev.ph === 'pose') {
        f.wave = 0; f.hop = 0; f.yawGoal = 0; f.eyes = 'open'; f.mouth = 'smile';
      } else {
        f.wave = 0; f.hop = 0; f.yawGoal = 0.7; f.eyes = 'open'; f.mouth = 'smile';
      }
      this._extHold(f, dt, ev.px - (i ? 44 + 26 * i : 40) * s, false);
    }
    if (ev.ph === 'set' && ev.t >= 1.1) { ev.ph = 'run'; ev.t = 0; }
    else if (ev.ph === 'run' && (Math.abs(sm.x - ev.px) <= 1.5 || ev.t > 6)) { ev.ph = 'pose'; ev.t = 0; }
    else if (ev.ph === 'pose' && ev.t >= 2.2) { ev.ph = 'flash'; ev.t = 0; }
    else if (ev.ph === 'flash' && ev.t >= 0.7) {
      ev.ph = 'wave'; ev.t = 0;
      this._storyHeart(sm.x, sm.gy - 105 * s);
      this._storyHeart(ev.px - 60 * s, sm.gy - 90 * s);
      if (st.dogE) { st.dogE.happy = 1; }
    } else if (ev.ph === 'wave' && ev.t >= 2.8) {
      this._puff(ev.camX, base - 20 * s, 4, 6);
      st.cool = 20; this._extEnd();
    }
  };

  // Hochzeitstag / Valentinstag: Herz überreichen, Küsschen, (Jahrestag: Konfetti)
  proto._extRunLove = function (dt, ev) {
    var st = this._st, sm = this._sm, s = st.L.s, w = this._folkGet('wife'), i, f, n = 0, sd, ok;
    if (!w) { this._extEnd(); return; }
    sd = w.x > sm.x ? 1 : -1;
    for (i = 0; i < ev.ids.length; i++) {
      f = this._folkGet(ev.ids[i]);
      if (!f || f === w) { continue; }
      n++;
      f.yawGoal = ev.side * 0.6; f.reach = 0;
      f.eyes = (ev.ph === 'party' || ev.ph === 'kiss') ? 'happy' : 'open';
      f.mouth = ev.ph === 'party' ? 'open' : 'smile';
      f.wave = ev.ph === 'party' ? 1 : 0;
      f.hop = ev.ph === 'party' ? Math.abs(Math.sin(ev.t * 6 + n)) * 6 * s * f.k : 0;
      this._extHold(f, dt, sm.x - ev.side * (46 + 26 * n) * s, false);
    }
    // Pose der Frau vor dem Schritt setzen (Neigung fließt in _folkStep ein)
    w.yawGoal = -sd * Math.PI / 2; w.reach = 0;
    w.wave = ev.ph === 'party' ? 1 : 0;
    w.hop = ev.ph === 'party' ? Math.abs(Math.sin(ev.t * 6)) * 5 * s : 0;
    w.lean = ev.ph === 'kiss' ? -sd * 0.14 * Math.min(1, ev.t / 0.4) : 0;
    w.eyes = ev.ph === 'meet' ? 'open' : 'happy';
    w.mouth = ev.ph === 'party' ? 'open' : 'smile';
    ok = this._extHold(w, dt, sm.x + ev.side * 40 * s, false);
    if (ev.ph === 'meet') {
      if (ok || ev.t > 6) { ev.ph = 'give'; ev.t = 0; ev.gave = false; }
    } else if (ev.ph === 'give') {
      if (!ev.gave && ev.t >= 0.5) {
        ev.gave = true;
        this._extShoot('heart', sm.x + (sm.rx || 0) * sm.s, sm.gy + (sm.ry || -40) * sm.s,
          w.x, w.gy - 62 * s * w.k, 0.7, 22 * s, 5 * s + 1.5);
      }
      if (ev.t >= 1.7) { ev.ph = 'kiss'; ev.t = 0; }
    } else if (ev.ph === 'kiss') {
      if (ev.t > 0.5 && ev.t - dt <= 0.5) {
        this._storyHeart((sm.x + w.x) / 2, sm.gy - 105 * s);
        this._storyHeart((sm.x + w.x) / 2 - 10, sm.gy - 95 * s);
      }
      if (ev.t > 2.2) {
        ev.ph = 'party'; ev.t = 0;
        if (ev.ann) {
          for (i = 0; i < 30 && st.fx.length < 90; i++) {
            st.fx.push({
              k: 'conf', x: (sm.x + w.x) / 2 + rand(-20, 20), y: sm.gy - 110 * s, vx: rand(-150, 150), vy: -rand(120, 300),
              c: CONF_COLS[i % CONF_COLS.length], rot: rand(0, TAU), vr: rand(-9, 9), t: 0
            });
          }
        }
        if (st.dogE) { st.dogE.happy = 1; }
      }
    } else if (ev.t > 2.6) {
      st.cool = 20; this._extEnd();
    }
  };

  // Laufender Ablauf: Sicherheitsprüfungen, dann die Szene
  proto._extRun = function (dt) {
    var st = this._st, sm = this._sm, ev = st.ev, base = this._storyBase();
    ev.t += dt; ev.T += dt; ev.hitT += dt;
    if (ev.T > EV_MAX || !sm.on || sm.mode !== 'ground' || sm.hidden || this._storm || st.wed || st.birth || st.mound ||
        (ev.ph === 'go' ? (sm.state !== 'goto' && sm.state !== 'ev') : sm.state !== 'ev')) {
      this._extEnd();
      return;
    }
    if (ev.k === 'mini') { this._extRunMini(dt, ev, base); }
    else if (ev.k === 'fight') { this._extRunFight(dt, ev); }
    else if (ev.k === 'photo') { this._extRunPhoto(dt, ev, base); }
    else if (ev.k === 'love') { this._extRunLove(dt, ev); }
    else if (ev.k === 'pond') { this._extRunPond(dt, ev); }
    else { this._extEnd(); }
  };

  // Schneemann-Darstellung im Zustand 'ev' (Logik liegt in _extRun*)
  proto._extSm = function (dt) {
    var sm = this._sm, st = this._st, ev = st.ev, s = sm.s, p, dx, sp, w, sd;
    sm.reach = 0;
    if (!ev) { sm.yawGoal = null; this._smState('move'); return null; }
    if (ev.k === 'pond') { return this._lifePondSm(dt, ev); }
    if (ev.k === 'mini') {
      if (ev.ph === 'shovel') {
        sm.yawGoal = sm.dir * 1.25;
        p = Math.min(1, ev.t / 0.9);
        return { sa: -1.9 * Math.sin(Math.PI * p), lean: -0.12 * Math.sin(Math.PI * p), eyes: p > 0.25 && p < 0.6 ? 'squeeze' : null, mouth: 'o' };
      }
      if (ev.ph === 'done') { sm.yawGoal = sm.dir * 0.2; return { wave: 1, eyes: 'happy', mouth: 'open' }; }
      sm.yawGoal = sm.dir * 0.7;
      return { mouth: ev.ph === 'pat' ? 'open' : 'smile', eyes: ev.ph === 'pat' ? 'happy' : null };
    }
    if (ev.k === 'fight') {
      sm.yawGoal = ev.side * 0.8;
      if (ev.ph === 'throw') {
        if (ev.hitT < 0.45) { return { lean: -0.1 * Math.sin(ev.hitT / 0.45 * Math.PI), eyes: 'squeeze', mouth: 'o' }; }
        return { mouth: ev.n > 0 ? 'o' : 'smile' };
      }
      if (ev.ph === 'revenge') {
        sm.yawGoal = ev.side * 1.25;
        if (ev.t < 0.5) { return { eyes: 'squeeze', mouth: 'smile' }; }     // verschmitztes Grinsen
        p = Math.min(1, (ev.t - 0.5) / 1.0);
        return { sa: -1.9 * Math.sin(Math.PI * p), lean: -0.12 * Math.sin(Math.PI * p), eyes: p > 0.25 && p < 0.6 ? 'squeeze' : null, mouth: 'open' };
      }
      if (ev.ph === 'laugh') {
        sm.yawGoal = ev.side * 0.3;
        return { hop: Math.abs(Math.sin(ev.t * 6)) * 5 * s, eyes: 'happy', mouth: 'open', wave: ev.t > 0.6 ? 1 : 0 };
      }
      return { mouth: 'o' };
    }
    if (ev.k === 'photo') {
      if (ev.ph === 'set') {
        sm.yawGoal = sm.dir * 1.25;
        sm.reach = ev.t < 0.9 ? Math.min(1, ev.t / 0.3) : 0;
        return { mouth: 'smile', eyes: ev.t > 0.5 && ev.t < 0.9 ? 'happy' : null };
      }
      if (ev.ph === 'run') {
        dx = ev.px - sm.x; sp = sm.speed * 2.8;
        if (Math.abs(dx) > 1) {
          sm.dir = dx > 0 ? 1 : -1; sm.flip = sm.dir;
          sm.x += sm.dir * Math.min(Math.abs(dx), sp * dt);
          sm.walk += sp * dt / (5 * s);
        }
        sm.yawGoal = sm.dir * 1.25;
        return { mv: 1, lean: 0.1, mouth: 'o', eyes: 'squeeze' };
      }
      sm.yawGoal = 0;
      if (ev.ph === 'pose') { return { mouth: 'smile', lx: 0, ly: 0.1 }; }
      if (ev.ph === 'flash') { return { eyes: ev.t < 0.35 ? 'squeeze' : 'happy', mouth: 'open', lx: 0, ly: 0.1 }; }
      return { wave: 1, eyes: 'happy', mouth: 'open' };
    }
    // love
    w = this._folkGet('wife');
    sd = w ? (w.x > sm.x ? 1 : -1) : ev.side;
    sm.yawGoal = sd * Math.PI / 2 * (ev.ph === 'party' ? 0.3 : 1);
    if (ev.ph === 'give') {
      sm.reach = ev.gave ? Math.max(0, 1 - (ev.t - 0.5) * 3) : Math.min(1, ev.t / 0.4);
      return { eyes: 'happy', mouth: 'smile' };
    }
    if (ev.ph === 'kiss') { return { lean: 0.14 * Math.min(1, ev.t / 0.4) * sd * sm.dir, eyes: 'happy', mouth: 'smile' }; }
    if (ev.ph === 'party') { return { hop: Math.abs(Math.sin(ev.t * 6)) * 6 * s, eyes: 'happy', mouth: 'open', wave: 1 }; }
    return { mouth: 'smile' };
  };

  // Mini-Schneemann: blinzelt, schaut Papa nach, bekommt im Sturm Schnee auf die Mütze
  proto._extMini = function (dt) {
    var st = this._st, sm = this._sm, L = st.L, mf = st.miniF, b = st.bird, dx, onHead;
    if (L.miniX < 0 || (!st.mini && !(st.ev && st.ev.k === 'mini'))) { return; }
    if (!mf) { mf = st.miniF = this._newFolk('mini', L.miniX, 0.36, STY_MINI); mf.yaw = 0.3; mf.dir = 1; }
    mf.x = L.miniX;
    mf.t += dt;
    if (mf.blink > 0) { mf.blink -= dt; }
    mf.blinkT -= dt;
    if (mf.blinkT <= 0) { mf.blink = 0.13; mf.blinkT = rand(2.5, 6); }
    dx = sm.x - L.miniX;
    onHead = !!(b && b.st === 'sit' && b.pk === 'mini');
    mf.yaw = turnTo(mf.yaw, (sm.on && !sm.hidden && Math.abs(dx) < 320) ? (dx > 0 ? 0.55 : -0.55) : 0.15, dt * 2);
    mf.lookX = onHead ? 0 : clamp(dx / 160, -1, 1);
    mf.lookY = onHead ? -1 : 0.15;
    mf.eyes = 'open'; mf.mouth = onHead ? 'o' : 'smile';
    if (this._storm) {
      mf.hatSnow = Math.min(1, mf.hatSnow + dt * 0.25); mf.hsT = 8;
    } else if (mf.hatSnow > 0 && st.mini) {
      mf.hsT -= dt;
      if (mf.hsT <= 0) {
        mf.hatSnow = 0;
        this._dropChunk(L.miniX, this._storyBase() - 34 * L.s, 8, false, false, rand(-25, 25), -rand(30, 60));
      }
    }
  };

  // Sitzplatz für das Rotkehlchen (true = vorhanden, Position in b.px/b.py)
  proto._extPerch = function (pk) {
    var st = this._st, L = st.L, s = L.s, base = this._storyBase(), b = st.bird;
    if (pk === 'feed') {
      if (L.feedX < 0 || st.t < T_BIRD) { return false; }
      b.px = L.feedX + 3 * s; b.py = base - 32 * s; return true;
    }
    if (pk === 'mini') {
      if (!st.mini || L.miniX < 0) { return false; }
      b.px = L.miniX + 1 * s; b.py = base - 94 * 0.36 * s; return true;
    }
    if (pk === 'igloo') {
      if (st.b < IG_BLOCKS) { return false; }
      b.px = L.cx + 5 * s; b.py = base - L.Hd + 1; return true;
    }
    return false;
  };

  proto._extBirdLeave = function (b) {
    var W = this._W, s = this._st.L.s, side = Math.random() < 0.5 ? -1 : 1;
    b.x0 = b.x; b.y0 = b.y;
    b.x1 = b.x + side * (W * 0.4 + 80); b.y1 = Math.max(-30, b.y - 220 * s);
    b.dir = side; b.st = 'out'; b.t = 0; b.dur = 1.8;
  };

  // Rotkehlchen: kommt geflogen, pickt, fliegt bei Sturm/Nähe/nach einer Weile wieder fort
  proto._extBird = function (dt) {
    var st = this._st, sm = this._sm, b = st.bird, s = st.L.s, W = this._W, p, e, r, i, pk, side, near;
    if (b.st === 'away' && st.t < T_BIRD) { return; }
    b.t += dt;
    if (b.st === 'away') {
      st.birdT -= dt;
      if (st.birdT > 0 || this._storm) { return; }
      r = Math.random();
      pk = r < 0.5 ? 'feed' : (r < 0.8 ? 'mini' : 'igloo');
      if (!this._extPerch(pk)) {
        pk = '';
        for (i = 0; i < BIRD_PK.length && !pk; i++) { if (this._extPerch(BIRD_PK[i])) { pk = BIRD_PK[i]; } }
      }
      if (!pk) { st.birdT = 30; return; }
      side = Math.random() < 0.5 ? -1 : 1;
      b.pk = pk;
      b.x0 = clamp(b.px + side * (W * 0.35 + 80), -20, W + 20); b.y0 = Math.max(10, b.py - 180 * s);
      b.x1 = b.px; b.y1 = b.py; b.x = b.x0; b.y = b.y0;
      b.dir = b.x1 > b.x0 ? 1 : -1; b.st = 'in'; b.t = 0; b.dur = 2.4; b.peck = 0;
      return;
    }
    if (b.st === 'in' || b.st === 'out') {
      p = Math.min(1, b.t / b.dur); e = p * p * (3 - 2 * p);
      if (b.st === 'in' && this._extPerch(b.pk)) { b.x1 = b.px; b.y1 = b.py; }
      b.x = b.x0 + (b.x1 - b.x0) * e;
      b.y = b.y0 + (b.y1 - b.y0) * e - 26 * s * Math.sin(Math.PI * p);
      if (p >= 1) {
        if (b.st === 'in') { b.st = 'sit'; b.t = 0; b.sitDur = rand(20, 45); b.hopT = rand(0.6, 2); }
        else { b.st = 'away'; b.t = 0; st.birdT = rand(50, 140); }
      }
      return;
    }
    // sitzt
    if (!this._extPerch(b.pk)) { this._extBirdLeave(b); return; }
    b.x = b.px; b.y = b.py;
    if (b.peck > 0) { b.peck -= dt; }
    b.hopT -= dt;
    if (b.hopT <= 0) {
      b.hopT = rand(0.7, 2.4);
      if (Math.random() < 0.35) { b.dir = -b.dir; } else { b.peck = 0.3; }
    }
    near = b.pk === 'feed' && sm.on && !sm.hidden && sm.mode === 'ground' && Math.abs(sm.x - b.x) < 34 * s;
    if (this._storm || near || b.t > b.sitDur || (st.ev && st.ev.k === 'fight')) { this._extBirdLeave(b); }
  };

  // Einstieg aus _updateStory (nach der Familie)
  proto._updateExt = function (dt) {
    var st = this._st, L = st.L, s, fl, i, f, b, p, ev;
    if (!L) { return; }
    if (!st.sb) { this._extInit(); }
    this._extLayout(L);
    s = L.s;

    ev = st.ev;
    if (L.miniX > 0 && (st.mini || (ev && ev.k === 'mini'))) { this._extYard(dt, L.miniX - 30 * s, L.miniX + 30 * s); }
    if (ev && ev.k === 'photo') { this._extYard(dt, ev.camX - 16 * s, ev.camX + 16 * s); }

    // Fliegende Bälle, Klumpen und Herzen
    for (i = 0; i < st.sb.length; i++) {
      b = st.sb[i];
      if (!b.on) { continue; }
      b.t += dt; p = Math.min(1, b.t / b.dur);
      b.x = b.x0 + (b.x1 - b.x0) * p;
      b.y = b.y0 + (b.y1 - b.y0) * p - b.arc * 4 * p * (1 - p);
      if (p >= 1) { b.on = false; this._extLand(b); }
    }

    if (st.ev) { this._extRun(dt); } else { this._extCheck(); }
    this._extMini(dt);
    this._extBird(dt);

    // Schnee auf den Mützen der Familie rutscht nach der Schlacht herunter
    if (!st.ev) {
      fl = st.folk;
      for (i = 0; i < fl.length; i++) {
        f = fl[i];
        if (!(f.hatSnow > 0)) { continue; }
        f.hsT = (f.hsT || 0) - dt;
        if (f.hsT <= 0) {
          f.hatSnow = 0;
          this._dropChunk(f.x, f.gy - 92 * s * f.k, 12, false, false, rand(-30, 30), -rand(30, 60));
        }
      }
    }
  };

  /* ---------- Zeichnen ---------- */

  proto._drawFeeder = function (ctx, x, base, s) {
    ctx.fillStyle = WOOD; ctx.fillRect(x - 1.6 * s, base - 30 * s, 3.2 * s, 30 * s);
    ctx.beginPath(); ctx.moveTo(x - 9 * s, base - 31 * s); ctx.lineTo(x - 9 * s, base - 42 * s);
    ctx.moveTo(x + 9 * s, base - 31 * s); ctx.lineTo(x + 9 * s, base - 42 * s);
    ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    rrect(ctx, x - 11 * s, base - 33 * s, 22 * s, 4 * s, 1);
    ctx.fillStyle = WOOD; ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#e7c27a';
    ctx.fillRect(x - 6 * s, base - 34.2 * s, 1.6 * s, 1.4 * s);
    ctx.fillRect(x - 1 * s, base - 34.4 * s, 1.6 * s, 1.4 * s);
    ctx.fillRect(x + 5 * s, base - 34.1 * s, 1.6 * s, 1.4 * s);
    ctx.beginPath(); ctx.moveTo(x - 14 * s, base - 41 * s); ctx.lineTo(x, base - 50 * s); ctx.lineTo(x + 14 * s, base - 41 * s); ctx.closePath();
    ctx.fillStyle = BLADE; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 13 * s, base - 42.5 * s); ctx.lineTo(x, base - 51.5 * s); ctx.lineTo(x + 13 * s, base - 42.5 * s);
    ctx.quadraticCurveTo(x, base - 46 * s, x - 13 * s, base - 42.5 * s);
    ctx.fillStyle = this._col.body; ctx.fill();
  };

  proto._drawCamera = function (ctx, x, base, s, ev) {
    var on = false, f;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, base - 25 * s); ctx.lineTo(x - 8 * s, base);
    ctx.moveTo(x, base - 25 * s); ctx.lineTo(x, base);
    ctx.moveTo(x, base - 25 * s); ctx.lineTo(x + 8 * s, base);
    ctx.lineWidth = 2; ctx.strokeStyle = OUTLINE; ctx.stroke();
    rrect(ctx, x - 9 * s, base - 36 * s, 18 * s, 11 * s, 2);
    ctx.fillStyle = '#3a3f4b'; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(x - 9 * s, base - 30.5 * s, 3.6 * s, 0, TAU);  // Objektiv zeigt zur Familie (links)
    ctx.fillStyle = '#9fb7d6'; ctx.fill(); ctx.stroke();
    // Selbstauslöser-Lämpchen blinkt immer schneller
    if (ev.ph === 'pose') { f = 3 + ev.t * 5; on = Math.sin(ev.t * f * Math.PI) > 0; }
    else if (ev.ph === 'set' || ev.ph === 'run') { on = Math.sin(ev.t * 6) > 0; }
    ctx.beginPath(); ctx.arc(x + 5 * s, base - 38 * s, 1.7 * s + 0.4, 0, TAU);
    ctx.fillStyle = on ? '#ff3b3b' : '#5a2020'; ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
  };

  proto._drawMini = function (ctx, L, base) {
    var st = this._st, ev = st.ev, s = L.s, x = L.miniX, mf = st.miniF, h = 0, m = 0, k;
    if (x < 0) { return; }
    if (ev && ev.k === 'mini' && ev.ph !== 'done') { h = ev.h; m = ev.ph === 'pat' ? ev.m : 0; }
    else if (st.mini) { m = 1; }
    else { return; }
    if (h > 0.02 && m < 1) {
      ctx.globalAlpha = this._fade * (1 - m * 0.8);
      ctx.beginPath(); ctx.ellipse(x, base, 15 * s * h + 2, 13 * s * h, 0, Math.PI, TAU); ctx.closePath();
      ctx.fillStyle = this._col.body; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, base + 1, Math.max(0.5, 15 * s * h), Math.max(0.5, 13 * s * h - 2), 0, Math.PI * 1.15, Math.PI * 1.6);
      ctx.lineWidth = 1.8; ctx.strokeStyle = this._col.glow; ctx.stroke();
      ctx.globalAlpha = this._fade;
    }
    if (m > 0.01 && mf) {
      k = 0.36 * (0.6 + 0.4 * m);
      ctx.save();
      ctx.globalAlpha = this._fade * m;
      ctx.translate(x, base);
      ctx.scale(s * k, s * k);
      drawSnowfolk(ctx, mf, this._col, mf.t, STY_MINI);
      ctx.restore();
      ctx.globalAlpha = this._fade;
      if (m >= 1) { this._snowBank(ctx, x, 8 * s, base); }
    }
  };

  // Hinter dem Schneemann: Vogelhaus, Kamera, Mini-Schneemann, Valentinsherzen, Rotkehlchen
  proto._drawExtBack = function (ctx) {
    var st = this._st, L = st.L, sm = this._sm, ev = st.ev, b = st.bird, s, base, i, a;
    if (!L || !st.sb) { return; }
    this._extLayout(L);
    s = L.s; base = this._storyBase();
    if (st.t >= T_BIRD && L.feedX > 0) { this._drawFeeder(ctx, L.feedX, base, s); this._snowBank(ctx, L.feedX, 5 * s, base); }
    if (ev && ev.k === 'photo' && ev.ph !== 'go') { this._drawCamera(ctx, ev.camX, base, s, ev); }
    this._drawMini(ctx, L, base);
    // Valentinstag: Herzgirlande auf dem Iglu
    if (st.mon === 1 && st.day === 14 && st.b >= IG_BLOCKS) {
      for (i = 1; i <= 5; i++) {
        a = Math.PI + i * Math.PI / 6;
        heartPath(ctx, L.cx + Math.cos(a) * L.R * 0.86, base + Math.sin(a) * L.Hd * 0.86, 3.2 * s + 1);
        ctx.fillStyle = '#ff5d73'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
      }
    }
    if (b && b.st !== 'away') {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(b.dir * s * 0.9, s * 0.9);
      drawRobin(ctx, b, sm.t || 0);
      ctx.restore();
    }
  };

  // Vor dem Schneemann: fliegende Bälle/Herzen, Herz in der Hand, Blitzlicht (nur örtlich)
  proto._drawExtFront = function (ctx) {
    var st = this._st, sm = this._sm, ev = st.ev, sb = st.sb, s, i, b, x, y, a;
    if (!sb || !st.L) { return; }
    s = st.L.s;
    for (i = 0; i < sb.length; i++) {
      b = sb[i];
      if (!b.on) { continue; }
      if (b.k === 'heart') { heartPath(ctx, b.x, b.y, b.r); ctx.fillStyle = '#ff5d73'; }
      else { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fillStyle = this._col.body; }
      ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
    }
    if (!ev) { return; }
    if (ev.k === 'love' && ev.ph === 'give' && !ev.gave && !sm.hidden) {
      x = sm.x + (sm.rx || 0) * sm.s; y = sm.gy + (sm.bob || 0) + (sm.ry || -40) * sm.s;
      heartPath(ctx, x, y, 5 * s + 1.5);
      ctx.fillStyle = '#ff5d73'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
    }
    if (ev.k === 'photo' && ev.ph === 'flash' && ev.t < 0.5) {
      // sanfter, einmaliger Blitz nur rund um die Kamera (kein Vollbild-Flackern)
      a = 1 - ev.t / 0.5;
      x = ev.camX - 9 * s; y = this._storyBase() - 30.5 * s;
      ctx.globalAlpha = this._fade * 0.18 * a;
      ctx.beginPath(); ctx.arc(x, y, 90 * s, 0, TAU); ctx.fillStyle = '#fffbe6'; ctx.fill();
      ctx.globalAlpha = this._fade * 0.55 * a;
      ctx.beginPath(); ctx.arc(x, y, 26 * s, 0, TAU); ctx.fill();
      ctx.globalAlpha = this._fade;
      star(ctx, x - 4 * s, y, 7 * s * a + 1, ev.t * 3);
    }
  };

  /* ======================================================================
   * Geschichte, Teil 4: Eigenleben (nach der Hochzeit)
   * Zugefrorener Teich (ab 2,5 h, Papa legt ihn in einer kurzen Szene frei),
   * Bank und Rodelhügel. Mama und Kinder wählen eigene Aktivitäten (Eisangeln,
   * Schlittschuh, Schlitten, Schneeengel, kleine Schneefigur, Vögel füttern,
   * Ball mit dem Hund); Papa schaufelt nur noch etwa ein Drittel der Zeit und
   * sitzt sonst mit Kakao auf der Bank, flickt das Iglu oder schaut am Teich zu.
   * Aktivitäten sind nicht gespeichert, jede hat ein Zeitlimit und endet über
   * _lifeStop() bzw. _lifeDadEnd() immer sauber. Sperrzonen (_noShovelAt)
   * halten die Schaufel von Teich, Bank, Hügel und Spielplätzen fern.
   * ====================================================================== */
  var T_POND = 9000;        // ab 2,5 h: zugefrorener Teich
  var LIFE_ACTS = ['fish', 'skate', 'sled', 'angel', 'build', 'bird', 'ball', 'idle'];
  var LIFE_WW = [3, 3, 2, 2, 1, 1, 0, 1];      // Gewichte Mama
  var LIFE_WK = [2, 3, 3, 2, 2, 1, 2, 1];      // Gewichte Kinder
  var LIFE_NAMES = { wife: 'Mama', kid0: 'Junge', kid1: 'Mädchen' };
  var ICE = '#cfeaf8', ICE_DEEP = '#a5d3ec', REED = '#6f8a3a', REED_HEAD = '#7a4a26';
  var SLED = '#c8483a', MUG = '#d9483b', FISH = '#7fa6c9', STEAM = '#b4c0ce';
  var T_BEER = 10800;       // ab 3 h: Papa gönnt sich ab und zu ein Bier
  var T_SIX = 12600;        // ab 3,5 h: erstes Sixpack-Gelage möglich …
  var SIX_IV = 5400;        // … danach frühestens 1,5 h Lesezeit nach dem letzten
  var SIX_MAX = 185;        // Notbremse Gelage (s Echtzeit)
  var BEER_MAX = 50;        // Notbremse Einzelbier (s)
  var CAN_POOL = 8;         // Dosen-Objekte (werden wiederverwendet)
  var CAN_K = 1.2;          // Dosengröße relativ zum Schneemann
  var BEER_G = '#0b7a3a', BEER_G_DARK = '#075a2a', BEER_SILVER = '#cfd6de', BEER_STAR = '#e0262e';

  proto._lifeInit = function () {
    var st = this._st, lf, i;
    lf = st.life = {
      dadT: rand(15, 30), da: null, daLast: '', daForce: null, inJoin: false,
      force: null, forceN: 0, forceT: 0,
      nz: [], nzN: 0, ww: [0, 0, 0, 0, 0, 0, 0, 0],
      imp: [], bud: { on: false, x: 0, r1: 0, r2: 0, own: '', age: 0 },
      fo: { on: false, x0: 0, y0: 0, t: 0, dir: 1 },
      catchT: 99, dogVX: 0, dogVT: 0, shine: 0,
      cans: [], pack: { on: false, x: 0, n: 0 }, sixOut: null, nzOwn: -1
    };
    for (i = 0; i < 4; i++) { lf.imp.push({ on: false, x: 0, r: 1, a: 0 }); }
    for (i = 0; i < 20; i++) { lf.nz.push(0); }
    for (i = 0; i < CAN_POOL; i++) {
      lf.cans.push({ on: false, st: '', slot: -1, x: 0, y: 0, x0: 0, y0: 0, x1: 0, t: 0, dur: 1, arc: 0, rot: 0, rot1: 0, a: 1, age: 0 });
    }
  };

  proto._lifeOn = function () {
    var st = this._st;
    return !!(st && st.L && st.life && st.w >= 2 && !st.wed);
  };

  // Plätze rechts neben der Szene: Teich, Bank, Rodelhügel (Platz wird immer reserviert,
  // damit nichts springt, wenn der Teich ab 2,5 h dazukommt); zu schmal -> weglassen
  proto._lifeLayout = function (L) {
    var st = this._st, s = L.s, W = this._W, end = W - 16 * s, pref = (L.small ? 160 : 240) * s, x, pw, mn, av;
    L.pondX0 = -1; L.pondX1 = -1; L.holeX = -1; L.holeY = 0; L.benchX = -1; L.hillX0 = -1; L.hillX1 = -1; L.hillH = 0;
    L.iceOn = false; L.lifeEnd = -1;
    this._iceA = 1e9; this._iceB = -1e9;
    if (!st || st.w < 2) { return L; }
    x = Math.max(L.sceneEnd + 100 * s, L.miniX > 0 ? L.miniX + 45 * s : 0);
    // Teich in voller Größe mit Bank und Hügel; sonst kleiner Teich mit beidem; sonst Teich mit Bank; sonst nur Teich
    mn = (L.small ? 90 : 120) * s; av = end - x;
    if (av - pref >= 218 * s) { pw = pref; }
    else if (av - 218 * s >= mn) { pw = av - 218 * s; }
    else { pw = Math.min(pref, av - 86 * s); if (pw < mn) { pw = Math.min(pref, av); } }
    if (pw >= mn) {
      L.pondX0 = x; L.pondX1 = x + pw; L.holeX = x + pw * 0.3;
      L.holeY = this._H - 1 - (9 * s + 2) * 0.35;
      x += pw + 34 * s;
    }
    if (x + 16 * s <= W - 52 * s) { L.benchX = x + 16 * s; x += 64 * s; }
    if (x + 120 * s <= end) { L.hillX0 = x; L.hillX1 = x + 120 * s; L.hillH = 26 * s; x += 170 * s; }   // inkl. Auslauf
    L.lifeEnd = x;
    L.iceOn = !!(st.pd && st.t >= T_POND && L.pondX0 >= 0);
    if (L.iceOn) { this._iceA = L.pondX0 + 4; this._iceB = L.pondX1 - 4; }
    return L;
  };

  // Oberkante des Rodelhügels (steiler Aufstieg links, lange Abfahrt rechts)
  proto._hillY = function (x) {
    var L = this._st.L, pk = 0.35, u = clamp((x - L.hillX0) / Math.max(1, L.hillX1 - L.hillX0), 0, 1), b;
    b = u < pk ? (1 - Math.cos(Math.PI * u / pk)) / 2 : (1 + Math.cos(Math.PI * (u - pk) / (1 - pk))) / 2;
    return this._storyBase() - L.hillH * b;
  };

  // Eisfläche schneefrei halten (Rest von 1 px, damit die Kanten weich bleiben)
  proto._lifeIce = function (dt, x0, x1, rate) {
    var h = this._h, k = Math.min(1, dt * rate), i, i0, i1;
    if (!h) { return; }
    i0 = Math.max(0, Math.floor(x0 / COL_W)); i1 = Math.min(this._n - 1, Math.ceil(x1 / COL_W));
    for (i = i0; i <= i1; i++) { if (h[i] > 1) { h[i] -= (h[i] - 1) * k; } }
  };

  /* ---------- Sperrzonen für die Schaufel ---------- */

  proto._noShovelAt = function (x) {
    var lf = this._st && this._st.life, z, i;
    if (!lf) { return false; }
    z = lf.nz;
    for (i = 0; i < lf.nzN; i += 2) { if (x >= z[i] && x <= z[i + 1]) { return true; } }
    return false;
  };

  proto._lifeZone = function (a, b) {
    var lf = this._st.life;
    if (lf.nzN >= lf.nz.length) { return; }
    lf.nz[lf.nzN] = a; lf.nz[lf.nzN + 1] = b; lf.nzN += 2;
  };

  proto._lifeZones = function () {
    var st = this._st, lf = st.life, L = st.L, s = L.s, fl = st.folk, i, f;
    lf.nzN = 0; lf.nzOwn = -1;
    if (!this._lifeOn()) { return; }
    if (lf.da && lf.da.k === 'six' && lf.da.sx >= 0) {
      lf.nzOwn = 0; this._lifeZone(lf.da.za, lf.da.zb);         // Platz des Gelages (zuerst, damit er sicher Platz hat)
    }
    if (L.iceOn) { this._lifeZone(L.pondX0 - 8 * s, L.pondX1 + 8 * s); }
    if (L.benchX >= 0) { this._lifeZone(L.benchX - 32 * s, L.benchX + 32 * s); }
    if (L.hillX0 >= 0) { this._lifeZone(L.hillX0 - 6 * s, Math.min(this._W, L.hillX1 + 44 * s)); }
    if (st.mini && L.miniX > 0) { this._lifeZone(L.miniX - 26 * s, L.miniX + 26 * s); }
    if (lf.bud.on) { this._lifeZone(lf.bud.x - 18 * s, lf.bud.x + 18 * s); }
    for (i = 0; i < fl.length; i++) {
      f = fl[i];
      if (f.act === 'angel' || f.act === 'build' || f.act === 'ball') { this._lifeZone(f.ax - this._lifeHalf(f), f.ax + this._lifeHalf(f)); }
    }
  };

  proto._lifeHalf = function (f) {
    var s = this._st.L.s;
    return f.act === 'angel' ? (20 + 80 * f.k) * s : 44 * s;
  };

  // 0 = frei schaufeln, 1 = ohne Schaufeln durchgehen (steht schon drin / gerade umgedreht), 2 = umdrehen
  proto._shovelZone = function () {
    var sm = this._sm, lf = this._st && this._st.life, b, a, probe;
    if (!lf || !lf.nzN) { return 0; }
    if (this._noShovelAt(sm.x)) { return 1; }
    // Der Haufen vor der Schaufel darf auch nicht hineinrutschen
    b = Math.sqrt(sm.pile / 1.9); a = b * 1.25 + 3;
    probe = sm.x + sm.dir * (sm.reachF + a * 0.7 + 2 * (a * 0.6 + 2) + 4);
    if (!this._noShovelAt(probe) && !this._noShovelAt(sm.x + sm.dir * sm.reachF)) { return 0; }
    // nicht zwischen zwei Zonen hin- und herpendeln: kurz nach einer Wende einfach durchgehen
    if (this._time - (sm.zTurn || -99) > 5) { sm.zTurn = this._time; return 2; }
    return 1;
  };

  /* ---------- Ablauf je Bild ---------- */

  proto._updateLife = function (dt) {
    var st = this._st, sm = this._sm, L = st.L, lf = st.life, ev = st.ev, s, i, im, b, fo;
    if (!L || !lf) { return; }
    s = L.s;
    // Schneemann aus: Teich still freilegen (wie die anderen Kapitel)
    if (!st.pd && st.w >= 2 && st.t >= T_POND && L.pondX0 >= 0 && !sm.on) {
      st.pd = 1; this._storySave(); this._lifeLayout(L);
    }
    // Eisfläche, Bank und Hügel bleiben frei
    if (L.iceOn) { this._lifeIce(dt, L.pondX0, L.pondX1, 4); }
    else if (ev && ev.k === 'pond' && ev.m > 0 && L.pondX0 >= 0) {
      this._lifeIce(dt, L.pondX0, L.pondX0 + ev.m * (L.pondX1 - L.pondX0), 10);
    }
    if (L.benchX >= 0) { this._extYard(dt, L.benchX - 30 * s, L.benchX + 30 * s); }
    if (L.hillX0 >= 0) { this._extYard(dt, L.hillX0 - 6 * s, L.hillX1 + 44 * s); }   // samt Auslauf

    lf.catchT += dt;
    lf.shine = Math.max(0, lf.shine - dt);
    if (lf.dogVT > 0) { lf.dogVT -= dt; }
    if (lf.forceT > 0) { lf.forceT -= dt; if (lf.forceT <= 0) { lf.force = null; } }
    fo = lf.fo;
    if (fo.on) {
      fo.t += dt;
      if (fo.t >= 1.3) { fo.on = false; this._puff(fo.x0, fo.y0, 2, 5); }
    }
    for (i = 0; i < lf.imp.length; i++) {
      im = lf.imp[i];
      if (!im.on) { continue; }
      im.a -= dt * (this._storm ? 0.5 : 1 / 90);
      if (im.a <= 0) { im.on = false; }
    }
    b = lf.bud;
    if (b.on && !b.own) { b.age += dt; if (b.age > 150 || L.lifeEnd < 0) { b.on = false; } }
    if (st.ball && st.ball.own) {
      st.ball.age = (st.ball.age || 0) + dt;
      if (st.ball.age > 15) { st.ball = null; }                // Notbremse: Ball verloren
    }
    // Bier/Gelage: Schneemann aus, auf einem Kasten o. Ä. -> sofort sauber beenden
    if (lf.da && (lf.da.k === 'beer' || lf.da.k === 'six') && (!sm.on || sm.mode !== 'ground')) {
      this._lifeDadEnd();
      if (STORY_ST[sm.state]) { this._smState('move'); }
    }
    // Papas Aktivität wurde von etwas anderem abgelöst (Hochzeitstag, Sturm, Debug …)
    if (lf.da && sm.state !== 'life' && !(sm.state === 'goto' && sm.after === 'life')) { this._lifeDadEnd(); }
    this._beerUpdate(dt);
    if (sm.state === 'move' && sm.mode === 'ground') { lf.dadT -= dt; }
    this._lifeZones();
  };

  /* ---------- Mama und Kinder ---------- */

  // true = Figur wurde von ihrer Aktivität bewegt
  proto._lifeFolk = function (f, dt, isKid) {
    var lf = this._st.life, a;
    if (lf.force && f.forceN !== lf.forceN) {
      f.forceN = lf.forceN;
      if (this._lifeAvail(f, lf.force, isKid, false)) { this._lifeStop(f); this._lifeStart(f, lf.force); }
    }
    if (f.tut > 0) { this._beerTut(f, dt); return true; }       // schüttelt über Papa den Kopf
    a = f.act;
    if (a) {
      f.actT += dt; f.apT += dt;
      if (f.actT > f.actDur || (f.ap === 'go' && f.apT > 45) || !this._lifeAvail(f, a, isKid, true)) { this._lifeStop(f); a = null; }
    }
    if (!a) { this._lifePick(f, isKid); a = f.act; if (!a) { return false; } }
    f.hidden = false;
    switch (a) {
      case 'fish': this._lifeFish(f, dt); break;
      case 'skate': this._lifeSkate(f, dt); break;
      case 'sled': this._lifeSled(f, dt); break;
      case 'angel': this._lifeAngel(f, dt); break;
      case 'build': this._lifeBuild(f, dt); break;
      case 'bird': this._lifeBird(f, dt); break;
      case 'ball': this._lifeBall(f, dt); break;
      default: this._lifeIdle(f, dt);
    }
    return true;
  };

  // Ist Aktivität k möglich (keep = läuft schon und darf weiterlaufen)?
  proto._lifeAvail = function (f, k, isKid, keep) {
    var st = this._st, L = st.L, d = st.dogE, i, o;
    switch (k) {
      case 'fish': case 'skate': return L.iceOn;
      case 'sled': return L.hillX0 >= 0;
      case 'bird': return L.feedX > 0 && st.t >= T_BIRD && !!st.bird;
      case 'ball':
        if (!isKid || !d || d.hidden || d.kn || d.st === 'arrive' || d.st === 'sniff') { return false; }
        if (keep) { return true; }
        if (st.ball) { return false; }
        for (i = 0; i < st.folk.length; i++) { o = st.folk[i]; if (o !== f && o.act === 'ball') { return false; } }
        return true;
      case 'build':
        if (keep) { return L.lifeEnd >= 0; }
        for (i = 0; i < st.folk.length; i++) { o = st.folk[i]; if (o !== f && o.act === 'build') { return false; } }
        return L.lifeEnd >= 0;
      case 'angel': case 'idle': return true;
    }
    return false;
  };

  // ungefährer Ort einer Aktivität (für „Mama bleibt in der Nähe der Kinder“)
  proto._lifeLoc = function (k, f) {
    var L = this._st.L, s = L.s;
    if (f && f.act === k && f.ax != null) { return f.ax; }
    if (k === 'fish' || k === 'skate') { return (L.pondX0 + L.pondX1) / 2; }
    if (k === 'sled') { return (L.hillX0 + L.hillX1) / 2; }
    if (k === 'bird') { return L.feedX; }
    return L.lifeEnd > 0 ? L.lifeEnd + 80 * s : L.sceneEnd;
  };

  // Neue Aktivität auslosen: gewichtet, nie zweimal dieselbe hintereinander
  proto._lifePick = function (f, isKid) {
    var st = this._st, lf = st.life, ww = lf.ww, W0 = isKid ? LIFE_WK : LIFE_WW, w = this._folkGet('wife');
    var i, j, k, o, lx, sum, r, tries, any, near, momX = 0, kidNear = false;
    if (isKid && w && w.act) {
      momX = this._lifeLoc(w.act, w);
      for (j = 0; j < st.folk.length; j++) {
        o = st.folk[j];
        if (o !== f && o !== w && o.act && Math.abs(this._lifeLoc(o.act, o) - momX) < 300) { kidNear = true; }
      }
    }
    for (i = 0; i < LIFE_ACTS.length; i++) {
      k = LIFE_ACTS[i];
      ww[i] = (k !== f.actLast && this._lifeAvail(f, k, isKid, false)) ? W0[i] : 0;
      if (!ww[i]) { continue; }
      lx = this._lifeLoc(k, null);
      if (isKid) {
        // Mama ist schon allein unterwegs: dann lieber zu ihr bzw. in ihre Nähe
        if (w && w.act && !kidNear) {
          if (k === w.act) { ww[i] *= 3; } else if (Math.abs(lx - momX) > 300) { ww[i] *= 0.1; }
        }
      } else {
        any = false; near = false;
        for (j = 0; j < st.folk.length; j++) {
          o = st.folk[j];
          if (o === f || !o.act || o.id.charAt(0) !== 'k') { continue; }
          any = true;
          if (o.act === k) { ww[i] *= 2; }
          if (Math.abs(this._lifeLoc(o.act, o) - lx) < 300) { near = true; }
        }
        if (any && !near) { ww[i] *= 0.25; }
      }
    }
    for (tries = 0; tries < 4; tries++) {
      sum = 0;
      for (i = 0; i < ww.length; i++) { sum += ww[i]; }
      if (!(sum > 0)) { break; }
      r = Math.random() * sum;
      for (i = 0; i < ww.length - 1 && r >= ww[i]; i++) { r -= ww[i]; }
      if (ww[i] > 0 && this._lifeStart(f, LIFE_ACTS[i])) { return true; }
      ww[i] = 0;
    }
    return this._lifeStart(f, 'idle');
  };

  proto._lifeStart = function (f, k) {
    var st = this._st, L = st.L, s = L.s, x;
    if (k === 'angel') {
      // Schneeengel nur nahe beim Iglu (Vorgarten bis kurz vor den Teich), nie am Bildrand
      x = this._angelSpot(f, -1);
      if (x < 0) { return false; }
      f.ax = x; f.an = 0;
    } else if (k === 'build' || k === 'ball' || k === 'idle') {
      x = this._lifeSpot(f, 44 * s, k === 'build');
      if (x < 0) {
        if (k !== 'idle') { return false; }
        x = clamp(L.cx + L.R + L.annex + 40 * s, 20 * s, Math.max(20 * s, this._W - 20 * s));
      }
      f.ax = x;
    } else if (k === 'fish') { f.ax = L.holeX; }
    else if (k === 'skate') { f.ax = clamp(f.x, L.pondX0 + 16 * s, L.pondX1 - 16 * s); }
    else if (k === 'sled') { f.ax = L.hillX0 + 4 * s; }
    else if (k === 'bird') { f.ax = L.feedX + (Math.random() < 0.5 ? -1 : 1) * 18 * s; }
    f.act = k; f.actT = 0; f.ap = 'go'; f.apT = 0;
    f.aw = k === 'skate' ? rand(8, 14) : (k === 'fish' ? rand(4, 9) : 1);
    f.av = 0; f.ad = 1; f.cheer = 0; f.rod = false; f.rider = true; f.spin = 0; f.fd = 1;
    f.fallT = rand(10, 22); f.helpId = '';
    f.actDur = k === 'idle' ? rand(20, 40) : (k === 'angel' ? 90 : rand(120, 300));   // 2–5 min (Echtzeit), Engel endet selbst
    return true;
  };

  // Aktivität beenden: alles zurückstellen, nichts bleibt hängen
  proto._lifeStop = function (f) {
    var st = this._st, lf = st.life;
    if (f.act) { f.actLast = f.act; }
    if (f.act === 'build' && lf && lf.bud.on && lf.bud.own === f.id) { lf.bud.own = ''; lf.bud.age = 0; }
    if (st.ball && st.ball.own === f.id) { st.ball.own = null; }
    f.act = null; f.ap = ''; f.sq = 1; f.lift = 0; f.reach = 0; f.lean = 0; f.hop = 0; f.hopT = 0;
    f.yawGoal = null; f.stars = 0; f.cheer = 0; f.rod = false; f.wave = 0;
    f.eyes = 'open'; f.mouth = 'smile'; f.tut = 0; f.brow = 0; f.headRot = 0;
  };

  // Platz für einen Schneeengel nahe am Iglu (Füße bei x - 30 s k, Körper liegt nach rechts).
  // near >= 0: zweiter Engel direkt neben dem ersten
  proto._angelSpot = function (f, near) {
    var st = this._st, L = st.L, s = L.s, W = this._W, half = this._lifeHalf(f), j, a, b, x, lim;
    lim = L.pondX0 >= 0 ? L.pondX0 - 12 * s : L.sceneEnd + 100 * s;
    a = L.cx + L.R + L.annex + half + 6 * s;
    b = Math.min(lim - half, a + 250 * s, W - half - 60 * s);
    if (near >= 0) {
      for (j = 0; j < 2; j++) {
        x = near + (j === 0 ? 1 : -1) * (2 * half + 8 * s);
        if (x >= a && x <= b && !this._noShovelAt(x - half) && !this._noShovelAt(x + half)) { return x; }
      }
      return -1;
    }
    if (b < a) { return -1; }
    for (j = 0; j < 8; j++) {
      x = rand(a, b);
      if (!this._noShovelAt(x) && !this._noShovelAt(x - half) && !this._noShovelAt(x + half)) { return x; }
    }
    return -1;
  };

  // Freien Platz für Schneefigur/Ball suchen: erst rechts neben Teich/Bank/Hügel, sonst im Hof
  proto._lifeSpot = function (f, half, needRight) {
    var st = this._st, L = st.L, s = L.s, W = this._W, j, a, b, x;
    for (j = 0; j < 10; j++) {
      if (j < 6 || needRight) {
        if (L.lifeEnd < 0) { continue; }
        a = L.lifeEnd + half; b = W - half - 10 * s;
      } else {
        a = L.cx + L.R + L.annex + half; b = Math.min(W - half - 10 * s, L.sceneEnd + 40 * s);
      }
      if (b < a) { continue; }
      x = rand(a, b);
      if (!this._noShovelAt(x) && !this._noShovelAt(x - half) && !this._noShovelAt(x + half)) { return x; }
    }
    return -1;
  };

  // Hinlaufen (true = angekommen); setzt die Pose zurück
  proto._lifeGo = function (f, dt, tx) {
    var s = this._st.L.s;
    tx = clamp(tx, 14 * s, Math.max(14 * s, this._W - 14 * s));
    f.sq = 1; f.lift = 0; f.lean = 0; f.hop = 0; f.reach = 0; f.stars = 0;
    this._folkStep(f, dt, tx, false);
    return Math.abs(f.x - tx) < 4 && f.moveAmt < 0.3;
  };

  // Hüpfen vor Freude (f.cheer läuft ab)
  proto._lifeHop = function (f, dt) {
    var s = this._st.L.s;
    f.cheer = Math.max(0, (f.cheer || 0) - dt);
    f.hop = f.cheer > 0 ? Math.abs(Math.sin(f.cheer * 9)) * 6 * s * f.k : 0;
    return f.cheer > 0;
  };

  // Eisangeln: zwei mit Rute am Loch, ein Dritter schaut zu; ab und zu beißt einer an
  proto._lifeFish = function (f, dt) {
    var st = this._st, L = st.L, lf = st.life, s = L.s, hx = L.holeX, n = 0, me = 0, i, o, tx, side, fo = lf.fo, glad;
    for (i = 0; i < EXT_IDS.length; i++) {
      o = this._folkGet(EXT_IDS[i]);
      if (o && o.act === 'fish') { if (o === f) { me = n; } n++; }
    }
    tx = hx + (me === 0 ? -34 : (me === 1 ? 34 : 56)) * s;
    side = hx > tx ? 1 : -1;
    if (f.ap === 'go') {
      if (this._lifeGo(f, dt, tx)) { f.ap = 'wait'; f.apT = 0; }
      return;
    }
    if (Math.abs(f.x - tx) > 30 * s) { f.ap = 'go'; f.apT = 0; return; }   // Platz hat sich verschoben
    f.x += (tx - f.x) * Math.min(1, dt * 3);
    f.rod = me < 2;
    f.yawGoal = side * 0.95; f.lean = 0; f.lift = 0;
    f.sq = (f.id === 'wife' && f.rod) ? 0.92 : 1;           // Mama hockt am Loch
    f.reach = f.rod ? 0.45 : 0;
    glad = this._lifeHop(f, dt);
    f.eyes = glad ? 'happy' : 'open'; f.mouth = glad ? 'open' : 'smile';
    if (!f.rod) { f.ap = 'wait'; f.av = 0; }
    else if (f.ap === 'bite') {
      f.av = 0.5 + 0.5 * Math.sin(f.apT * 22);               // Rute biegt sich und zuckt
      f.mouth = 'o'; f.eyes = 'open';
      if (f.apT > 1.1) {
        f.ap = 'wait'; f.apT = 0; f.aw = rand(7, 15); f.av = 0;
        if (!fo.on) {
          fo.on = true; fo.t = 0; fo.x0 = hx; fo.y0 = L.holeY; fo.dir = -side;
          this._lifeCatch(hx);
        }
      }
    } else {
      f.ap = 'wait'; f.av = 0;
      f.aw -= dt;
      if (f.aw <= 0) { f.ap = 'bite'; f.apT = 0; }
    }
    this._folkStep(f, dt, f.x, false);
  };

  // Ein Fisch zappelt heraus: Jubel, Herzchen, Sternchen, der Hund kommt schnuppern
  proto._lifeCatch = function (x) {
    var st = this._st, lf = st.life, s = st.L.s, d = st.dogE, i, f;
    lf.catchT = 0;
    for (i = 0; i < st.folk.length; i++) { f = st.folk[i]; if (f.act === 'fish') { f.cheer = 1.2; } }
    this._storyHeart(x, this._H - 70 * s);
    if (st.fx.length < 60) { st.fx.push({ k: 'spark', x: x + 10 * s, y: this._H - 50 * s, t: 0 }); }
    if (d && !d.hidden && !d.kn && !st.ball && Math.random() < 0.6) { lf.dogVX = x + 34 * s; lf.dogVT = 6; }
  };

  // Schlittschuh: gleiten (kaum Beinbewegung), Kurven am Rand, Pirouette; Kinder plumpsen
  // manchmal auf den Po, Mama hilft hoch
  proto._lifeSkate = function (f, dt) {
    var st = this._st, L = st.L, s = L.s, lo = L.pondX0 + 14 * s, hi = L.pondX1 - 14 * s, i, o, kid, vmax, p, side, tgt;
    if (hi <= lo) { this._lifeStop(f); return; }
    if (f.ap === 'go') {
      if (this._lifeGo(f, dt, clamp(f.x, lo, hi))) { f.ap = 'glide'; f.apT = 0; f.ad = f.x < (lo + hi) / 2 ? 1 : -1; f.av = 0; }
      return;
    }
    if (f.x < lo - 20 * s || f.x > hi + 20 * s) { f.ap = 'go'; f.apT = 0; return; }   // Teich hat sich verschoben
    vmax = (f.k < 0.8 ? 55 : 68) * (0.6 + 0.4 * s);
    f.sq = 1; f.lift = 0; f.reach = 0; f.hop = 0; f.stars = 0;
    if (f.ap === 'glide') {
      f.av += (f.ad * vmax - f.av) * Math.min(1, dt * 1.2);
      if ((f.ad > 0 && f.x > hi - 24 * s) || (f.ad < 0 && f.x < lo + 24 * s)) { f.ad = -f.ad; }   // Kurve
      f.lean = 0.08 * clamp(f.av / vmax, -1, 1);
      f.yawGoal = (f.av >= 0 ? 1 : -1) * 1.05;
      f.aw -= dt;
      if (f.aw <= 0) { f.aw = rand(9, 16); f.ap = 'spin'; f.apT = 0; f.spin = f.yaw; }
      if (f.k < 0.8) {
        f.fallT -= dt;
        if (f.fallT <= 0 && Math.abs(f.av) > vmax * 0.5) { f.ap = 'fall'; f.apT = 0; f.fd = f.av >= 0 ? 1 : -1; f.fallT = rand(12, 26); }
      }
      // Mama bemerkt einen Sturz und fährt hin
      if (f.id === 'wife') {
        for (i = 0; i < st.folk.length; i++) {
          o = st.folk[i];
          if (o.act === 'skate' && o.ap === 'fall' && o.apT > 0.3) { f.ap = 'help'; f.apT = 0; f.helpId = o.id; break; }
        }
      }
    } else if (f.ap === 'spin') {
      f.av *= Math.pow(0.2, dt); f.lean = 0;
      f.spin += dt * 13;
      f.eyes = 'happy'; f.mouth = 'open';
      if (f.apT > 1.4) {
        f.ap = 'glide'; f.apT = 0; f.yaw = wrapA(f.spin);
        if (st.fx.length < 60) { st.fx.push({ k: 'spark', x: f.x, y: f.gy - 100 * s * f.k, t: 0 }); }
      }
    } else if (f.ap === 'fall') {
      f.av *= Math.pow(0.05, dt);
      p = Math.min(1, f.apT / 0.25);
      f.sq = 1 - 0.22 * p; f.lean = -f.fd * 0.4 * p;          // auf den Po
      f.eyes = 'dazed'; f.mouth = 'o'; f.stars = Math.min(1, f.apT / 0.3) * 0.8;
      o = this._folkGet('wife');
      if (f.apT > 4 || (f.apT > 1.6 && !(o && o.act === 'skate' && o.ap === 'help' && o.helpId === f.id))) { f.ap = 'up'; f.apT = 0; }
    } else if (f.ap === 'up') {
      p = Math.min(1, f.apT / 0.6);
      f.sq = 0.78 + 0.22 * p; f.lean = -f.fd * 0.4 * (1 - p); f.av = 0;
      f.eyes = 'happy'; f.mouth = 'smile';
      if (p >= 1) { f.ap = 'glide'; f.apT = 0; f.lean = 0; }
    } else if (f.ap === 'help') {
      kid = this._folkGet(f.helpId);
      if (!kid || kid.act !== 'skate' || (kid.ap !== 'fall' && kid.ap !== 'up') || f.apT > 6) {
        f.ap = 'glide'; f.apT = 0;
      } else {
        side = kid.x > f.x ? 1 : -1;
        tgt = clamp(kid.x - side * 24 * s * f.k, lo, hi);
        f.av += (clamp((tgt - f.x) * 3, -vmax * 1.3, vmax * 1.3) - f.av) * Math.min(1, dt * 4);
        f.yawGoal = side * 0.9; f.lean = 0;
        if (Math.abs(tgt - f.x) < 10 * s) {
          f.reach = 1;                                         // Hand reichen
          if (kid.ap === 'fall' && kid.apT > 0.8) { kid.ap = 'up'; kid.apT = 0; this._storyHeart((kid.x + f.x) / 2, f.gy - 100 * s); }
        }
      }
    }
    f.x = clamp(f.x + f.av * dt, lo, hi);
    this._folkStep(f, dt, f.x, false);
    if (f.ap === 'spin') { f.yaw = wrapA(f.spin); }
    f.moveAmt = Math.max(f.moveAmt, 0.15 * Math.min(1, Math.abs(f.av) / vmax));
  };

  // Schlitten: hinauf, kurz sitzen (Mama schiebt an), hinunter, Schlitten zurückziehen
  proto._lifeSled = function (f, dt) {
    var st = this._st, L = st.L, s = L.s, x0 = L.hillX0, x1 = L.hillX1, top = x0 + 0.35 * (x1 - x0), i, o, kidSled = false, push = false, slope, p, end, glad;
    if (f.id === 'wife') {
      for (i = 0; i < st.folk.length; i++) {
        o = st.folk[i];
        if (o !== f && o.act === 'sled') { kidSled = true; if (o.ap === 'sit') { push = true; } }
      }
    }
    if (kidSled) {
      // Mama steht oben und schiebt an
      f.rider = false;
      if (this._lifeGo(f, dt, top - 20 * s)) {
        f.yawGoal = 1.0;
        f.reach = push ? 1 : 0;
        f.eyes = push ? 'happy' : 'open';
      }
      return;
    }
    f.rider = true;
    end = Math.min(this._W - 16 * s, x1 + 40 * s);
    if (f.ap === 'go') {
      if (this._lifeGo(f, dt, x0 + 4 * s)) { f.ap = 'climb'; f.apT = 0; }
    } else if (f.ap === 'climb') {
      if (this._lifeGo(f, dt, top - 4 * s) || f.apT > 20) { f.ap = 'sit'; f.apT = 0; f.av = 0; }
    } else if (f.ap === 'sit') {
      p = Math.min(1, f.apT / 0.3);
      f.sq = 1 - 0.18 * p; f.lift = 3.5 * s * f.k; f.lean = 0; f.hop = 0;
      f.yawGoal = 1.25; f.eyes = 'happy'; f.mouth = 'smile';
      this._folkStep(f, dt, f.x, false);
      if (f.apT > 1.0) { f.ap = 'ride'; f.apT = 0; f.av = 25; }
    } else if (f.ap === 'ride') {
      slope = (this._hillY(f.x + 2) - this._hillY(f.x - 2)) / 4;          // > 0 = bergab
      if (f.x < x1) { f.av = Math.min(170, f.av + (260 * Math.max(0, slope) + 30) * dt); }
      else { f.av = Math.max(0, f.av - 90 * dt); }
      f.x = Math.min(end, f.x + f.av * dt);
      f.sq = 0.82; f.lift = 3.5 * s * f.k; f.lean = clamp(Math.atan(slope), 0, 0.6); f.hop = 0;
      f.yawGoal = 1.25; f.eyes = f.av > 90 ? 'squeeze' : 'happy'; f.mouth = 'open';
      this._folkStep(f, dt, f.x, false);
      if (f.x >= end - 1 || (f.x > x1 && f.av < 8) || f.apT > 8) { f.ap = 'stop'; f.apT = 0; f.av = 0; f.cheer = 1; }
    } else {
      // angekommen: aufstehen, freuen, Schlitten wieder hinaufziehen
      p = Math.min(1, f.apT / 0.4);
      f.sq = 0.82 + 0.18 * p; f.lift = 3.5 * s * f.k * (1 - p); f.lean = 0;
      glad = this._lifeHop(f, dt);
      f.eyes = 'happy'; f.mouth = glad ? 'open' : 'smile'; f.yawGoal = 0.3;
      this._folkStep(f, dt, f.x, false);
      if (f.apT > 1.8) { f.ap = 'go'; f.apT = 0; }
    }
  };

  // Schneeengel: hinlegen, mit den Armen wedeln, aufstehen, Abdruck bewundern
  // Schneeengel: hinsetzen, langsam nach hinten in den Schnee plumpsen, Arme schwingen,
  // aufstehen, abklopfen, den Abdruck bewundern (Herz darüber). Ein, höchstens zwei Engel.
  proto._lifeAngel = function (f, dt) {
    var st = this._st, lf = st.life, s = st.L.s, k = f.k, fx, p, e, i, im, nx;
    f.ax = clamp(f.ax, 20 * s, Math.max(20 * s, this._W - 20 * s));
    fx = f.ax - 30 * s * k;                                     // Füße; der Körper liegt nach rechts
    if (f.ap === 'go') {
      if (this._lifeGo(f, dt, fx)) { f.ap = 'sit'; f.apT = 0; }
      return;
    }
    f.hop = 0;
    if (f.ap === 'sit') {
      // in die Hocke, Blick nach vorn
      p = Math.min(1, f.apT / 0.5);
      f.yawGoal = 0; f.sq = 1 - 0.2 * p; f.lean = 0; f.lift = 0;
      f.eyes = 'happy'; f.mouth = 'smile';
      if (f.apT >= 0.6) { f.ap = 'drop'; f.apT = 0; }
    } else if (f.ap === 'drop') {
      // langsam nach hinten kippen (sanft beschleunigt), Plumps mit Schneewolke
      p = Math.min(1, f.apT / 0.9); e = p * p;
      f.sq = 0.8 + 0.2 * e; f.lean = e * Math.PI / 2; f.lift = 21 * s * k * e;
      f.mouth = 'o'; f.eyes = p > 0.6 ? 'squeeze' : 'open';
      if (p >= 1) {
        f.ap = 'flap'; f.apT = 0;
        this._puff(f.x + 40 * s * k, f.gy - 4 * s, 6, 9 * k);
      }
    } else if (f.ap === 'flap') {
      // Arme auf und ab (Flügel), fröhlich
      f.sq = 1; f.lean = Math.PI / 2; f.lift = 21 * s * k;
      f.wave = 0.5 + 0.5 * Math.sin(f.apT * 7);
      f.reach = 0.5 + 0.5 * Math.sin(f.apT * 7 + Math.PI);
      f.eyes = 'happy'; f.mouth = 'open';
      if (f.apT > 3.6) { f.ap = 'rise'; f.apT = 0; f.wave = 0; f.reach = 0; }
    } else if (f.ap === 'rise') {
      // vorsichtig aufsetzen und aufstehen; der Abdruck bleibt
      if (f.apT - dt <= 0) {
        im = lf.imp[0];
        for (i = 0; i < lf.imp.length; i++) { if (!lf.imp[i].on) { im = lf.imp[i]; break; } if (lf.imp[i].a < im.a) { im = lf.imp[i]; } }
        im.on = true; im.x = f.x + 42 * s * k; im.r = 46 * s * k; im.a = 1;
        f.imX = im.x;
      }
      p = 1 - Math.min(1, f.apT / 0.8); e = p * p * (3 - 2 * p);
      f.lean = e * Math.PI / 2; f.lift = 21 * s * k * e; f.sq = 1 - 0.15 * Math.sin(Math.PI * (1 - p));
      f.eyes = 'open'; f.mouth = 'smile';
      if (f.apT >= 0.85) { f.ap = 'brush'; f.apT = 0; f.lean = 0; f.lift = 0; f.sq = 1; }
    } else if (f.ap === 'brush') {
      // Schnee abklopfen (kleines Schütteln, Flöckchen)
      f.lean = Math.sin(f.apT * 22) * 0.07 * (1 - f.apT / 0.9); f.lift = 0;
      f.reach = 0.5 + 0.5 * Math.sin(f.apT * 18);
      f.eyes = 'squeeze'; f.mouth = 'smile';
      if (f.apT - dt <= 0.15 && f.apT > 0.15) { this._puff(f.x, f.gy - 40 * s * k, 3, 5 * k); }
      if (f.apT - dt <= 0.55 && f.apT > 0.55) { this._puff(f.x, f.gy - 25 * s * k, 3, 5 * k); }
      if (f.apT >= 0.9) { f.ap = 'look'; f.apT = 0; f.lean = 0; f.reach = 0; f.cheer = 1; }
    } else {
      // den Engel bewundern: Herz über dem Abdruck
      f.lean = 0; f.lift = 0; f.wave = 0; f.reach = 0;
      f.yawGoal = 0.5; f.eyes = 'happy';
      f.mouth = this._lifeHop(f, dt) ? 'open' : 'smile';
      if (f.apT > 0.5 && f.apT - dt <= 0.5) { this._storyHeart(f.imX != null ? f.imX : f.x + 42 * s * k, f.gy - 34 * s * k); }
      if (f.apT > 2.4) {
        f.an = (f.an || 0) + 1;
        nx = (f.an < 2 && Math.random() < 0.5) ? this._angelSpot(f, f.ax) : -1;
        if (nx >= 0) { f.ax = nx; f.ap = 'go'; f.apT = 0; }
        else { f.actDur = Math.min(f.actDur, f.actT); }        // fertig: etwas anderes machen
      }
    }
    this._folkStep(f, dt, f.x, false);
  };

  // Kleine Schneefigur bauen: Kugel rollen, Kopf drauf, festklopfen, bewundern
  proto._lifeBuild = function (f, dt) {
    var st = this._st, lf = st.life, s = st.L.s, b = lf.bud, base, k;
    f.ax = clamp(f.ax, 30 * s, Math.max(30 * s, this._W - 30 * s));
    if (f.ap === 'go') {
      if (this._lifeGo(f, dt, f.ax - 16 * s)) {
        f.ap = 'roll'; f.apT = 0;
        if (!b.on || b.own !== f.id) { b.on = true; b.own = f.id; b.x = f.ax + 4 * s; b.r1 = 0; b.r2 = 0; b.age = 0; }
      }
      return;
    }
    if (!b.on || b.own !== f.id) { this._lifeStop(f); return; }
    f.yawGoal = 1.0; f.lift = 0; f.sq = 1;
    base = this._H - this._hAvg(b.x, 6 * s);
    if (f.ap === 'roll' || f.ap === 'head') {
      k = f.ap === 'roll' ? 6 : 4;
      if (f.ap === 'roll') { b.r1 = Math.min(1, f.apT / k); } else { b.r2 = Math.min(1, f.apT / k); }
      f.lean = 0.14; f.reach = 0.6 + 0.4 * Math.sin(f.apT * 6); f.hop = 0;
      f.eyes = 'open'; f.mouth = 'o';
      if (Math.floor(f.apT * 1.5) !== Math.floor((f.apT - dt) * 1.5)) { this._puff(b.x, base - 4 * s, 1, 5); }
      if (f.apT >= k) { f.ap = f.ap === 'roll' ? 'head' : 'pat'; f.apT = 0; }
    } else if (f.ap === 'pat') {
      f.lean = 0.08; f.reach = 0.5 + 0.5 * Math.sin(f.apT * 12); f.eyes = 'happy'; f.mouth = 'open';
      if (Math.floor(f.apT * 3) !== Math.floor((f.apT - dt) * 3)) { this._puff(b.x + rand(-4, 4) * s, base - 12 * s, 1, 4); }
      if (f.apT > 2) {
        f.ap = 'admire'; f.apT = 0; f.cheer = 1.2;
        this._storyHeart(b.x, base - 40 * s);
        f.actDur = Math.min(f.actDur, f.actT + 9);             // danach etwas anderes
      }
    } else {
      f.lean = 0; f.reach = 0; f.yawGoal = 0.6; f.eyes = 'happy';
      f.mouth = this._lifeHop(f, dt) ? 'open' : 'smile';
    }
    this._folkStep(f, dt, f.x, false);
  };

  // Vögel füttern: Körner hinhalten, das Rotkehlchen kommt bald
  proto._lifeBird = function (f, dt) {
    var st = this._st, L = st.L, bd = st.bird, side, sit;
    if (f.ap === 'go') {
      if (this._lifeGo(f, dt, f.ax)) { f.ap = 'feed'; f.apT = 0; }
      return;
    }
    side = L.feedX > f.x ? 1 : -1;
    sit = bd.st === 'sit' && bd.pk === 'feed';
    f.yawGoal = side * 0.8; f.lean = 0; f.lift = 0; f.sq = 1; f.hop = 0;
    f.reach = (f.apT % 4) < 1.2 ? Math.sin(Math.PI * (f.apT % 4) / 1.2) : 0;
    f.eyes = sit ? 'happy' : 'open'; f.mouth = sit ? 'open' : 'smile';
    if (bd.st === 'away' && st.birdT > 3 && !this._storm) { st.birdT = 3; }
    if (sit && Math.random() < dt * 0.15) { this._storyHeart(f.x, f.gy - 95 * st.L.s * f.k); }
    this._folkStep(f, dt, f.x, false);
  };

  // Ball mit dem Hund (nur Kinder): werfen, Hund holt ihn und bringt ihn zurück
  proto._lifeBall = function (f, dt) {
    var st = this._st, s = st.L.s, b = st.ball, d = st.dogE, dir;
    if (f.ap === 'go') {
      if (this._lifeGo(f, dt, f.ax)) { f.ap = 'play'; f.apT = 0; f.aw = 0.8; }
      return;
    }
    f.lean = 0; f.lift = 0; f.sq = 1;
    dir = f.ax < this._W / 2 ? 1 : -1;
    if (!b) {
      f.aw -= dt;
      f.yawGoal = dir * 0.7; f.eyes = 'open'; f.mouth = 'smile';
      f.reach = Math.max(0, f.reach - dt * 3);
      this._lifeHop(f, dt);
      if (f.aw <= 0 && d && !d.hidden) {
        f.aw = 1.6; f.reach = 1;
        st.ball = {
          x: f.x + dir * 8 * s, y: f.gy - 40 * s * f.k, vx: dir * rand(110, 170), vy: -rand(170, 230),
          landed: false, carried: false, own: f.id, age: 0
        };
      }
    } else {
      f.reach = Math.max(0, f.reach - dt * 3);
      if (d) { f.yawGoal = (d.x > f.x ? 1 : -1) * 0.6; }
      if (b.own === f.id && b.carried && d && Math.abs(d.x - f.x) < 60 * s && !(f.cheer > 0)) { f.cheer = 0.9; }
      f.eyes = b.carried ? 'happy' : 'open'; f.mouth = 'open';
      this._lifeHop(f, dt);
      f.aw = 1.4;
    }
    this._folkStep(f, dt, f.x, false);
  };

  // Herumstehen und umschauen (Rückfallebene, immer möglich)
  proto._lifeIdle = function (f, dt) {
    if (f.ap === 'go') {
      if (this._lifeGo(f, dt, f.ax)) { f.ap = 'stand'; f.apT = 0; }
      return;
    }
    f.lean = 0; f.lift = 0; f.sq = 1; f.reach = 0;
    f.yawGoal = Math.sin(f.apT * 0.6) * 0.7;
    if (f.k < 0.8 && !(f.cheer > 0) && Math.random() < dt * 0.12) { f.cheer = 0.5; }
    this._lifeHop(f, dt);
    this._folkStep(f, dt, f.x, false);
  };

  /* ---------- Papa ---------- */

  proto._lifeDadStart = function () {
    var st = this._st, sm = this._sm, lf = st.life, L = st.L, s = L.s, k = lf.daForce, n = 0, i, f, wb, wf, wl, we, sum, r, tx;
    lf.daForce = null;
    if (k === 'beer' || k === 'six') {
      if (this._beerStart(k, true)) { return true; }
      lf.dadT = rand(20, 35); lf.sixOut = null; return false;
    }
    if (!k) {
      if (this._beerStart('six', false)) { return true; }       // selten: Sixpack-Gelage (eigene Bedingungen)
      for (i = 0; i < st.folk.length; i++) { f = st.folk[i]; if (f.act === 'fish' || f.act === 'skate') { n++; } }
      wb = L.benchX >= 0 && lf.daLast !== 'bench' ? 4 : 0;
      wf = st.b >= IG_BLOCKS && lf.daLast !== 'fix' ? 2 : 0;
      wl = L.iceOn && n > 0 && lf.daLast !== 'look' ? 3 : 0;
      we = st.t >= T_BEER && lf.daLast !== 'beer' && lf.daLast !== 'six' ? 1.5 : 0;   // ab 3 h: ab und zu ein Bier
      sum = wb + wf + wl + we;
      if (sum > 0) {
        r = Math.random() * sum;
        k = r < wb ? 'bench' : (r < wb + wf ? 'fix' : (r < wb + wf + wl ? 'look' : 'beer'));
      }
      if (k === 'beer') {
        if (this._beerStart('beer', false)) { return true; }
        k = null;
      }
    }
    if ((k === 'bench' && L.benchX < 0) || (k === 'look' && !L.iceOn) || (k === 'fix' && st.b < IG_BLOCKS)) { k = null; }
    if (!k) { lf.dadT = rand(20, 35); lf.daLast = ''; return false; }
    if (k === 'bench') { tx = L.benchX; }
    else if (k === 'fix') { tx = L.cx + L.R + L.annex + sm.reachF * 0.35; }
    else { tx = L.pondX0 - sm.reachF * 0.3 - 8 * s; }
    lf.da = {
      k: k, t: 0, dur: k === 'bench' ? rand(40, 75) : (k === 'fix' ? rand(10, 16) : rand(15, 28)),
      sip: 0, sipT: rand(2, 4), mug: false
    };
    lf.daLast = k;
    this._storyGo(tx, 'life', Math.abs(tx - sm.x) > 500);
    st.cool = 3;
    return true;
  };

  proto._lifeDadEnd = function () {
    var st = this._st, sm = this._sm, lf = st && st.life, k;
    sm.restSh = false;
    soberUp(sm);                                              // Dose aus der Hand, Gesicht und Hut wieder normal
    if (!lf || !lf.da) { return; }
    k = lf.da.k;
    lf.da = null;
    if (k === 'six') { this._beerClear(true, false); }        // Stapel und Träger verschwinden mit Puff
    lf.dadT = rand(20, 40);                                   // wieder eine Weile schaufeln
    sm.reach = 0; sm.yawGoal = null;
  };

  // Schneemann-Zustand 'life' (Bank, Iglu flicken, am Teich zuschauen)
  proto._lifeSm = function (dt) {
    var sm = this._sm, st = this._st, lf = st.life, da = lf && lf.da, L = st.L, s = sm.s, k, q, p, sip, n, i, f, cheer;
    if (!da || this._storm || !this._lifeOn()) { this._lifeDadEnd(); this._smState('move'); return null; }
    da.t += dt;
    if (da.k === 'beer' || da.k === 'six') { return this._beerSm(dt, da); }
    if (da.k === 'bench') {
      if (L.benchX < 0) { this._lifeDadEnd(); this._smState('move'); return null; }
      sm.dir = 1;
      sm.x += (clamp(L.benchX, sm.reachF - 4, Math.max(sm.reachF - 4, this._W - sm.reachF + 4)) - sm.x) * Math.min(1, dt * 6);
      k = Math.min(1, da.t / 0.5, Math.max(0, da.dur - da.t) / 0.5);   // hinsetzen / aufstehen
      sm.restSh = da.t < da.dur - 0.3;                         // Schaufel lehnt an der Schulter
      da.sipT -= dt;
      if (da.sipT <= 0 && da.sip <= 0) { da.sip = 0.001; }
      if (da.sip > 0) { da.sip += dt / 1.6; if (da.sip >= 1) { da.sip = 0; da.sipT = rand(3, 6); } }
      sip = da.sip > 0 ? Math.sin(Math.PI * da.sip) : 0;
      da.mug = k > 0.6;
      sm.reach = (0.55 + 0.45 * sip) * k;
      sm.yawGoal = 0.3;
      if (da.t >= da.dur) {
        // danach dort weiterschaufeln, wo mehr Platz ist (nicht zwischen Teich und Hügel pendeln)
        sm.dir = (this._W - L.lifeEnd) > (L.pondX0 >= 0 ? L.pondX0 : L.benchX) ? 1 : -1;
        this._lifeDadEnd(); this._smState('wave'); return null;
      }
      return { hop: 11 * s * k, sq: 1 - 0.08 * k, eyes: sip > 0.5 ? 'happy' : null, mouth: sip > 0.25 ? 'o' : 'smile', lx: 0.25, ly: 0.15 };
    }
    if (da.k === 'fix') {
      sm.dir = -1; sm.yawGoal = -1.0;
      q = da.t * 6; p = Math.abs(Math.sin(q));
      if (Math.floor(q / Math.PI) !== Math.floor((q - dt * 6) / Math.PI)) {
        // Klopfen: Glitzer an der Iglu-Wand, ab und zu ein Wölkchen
        if (st.fx.length < 60) { st.fx.push({ k: 'spark', x: sm.x - sm.reachF * 0.95 + rand(-5, 5) * s, y: this._storyBase() - rand(8, 30) * s, t: 0 }); }
        if (Math.random() < 0.4) { this._puff(sm.x - sm.reachF * 0.9, this._storyBase() - 10 * s, 1, 5); }
      }
      if (da.t >= da.dur) {
        this._storyHeart(L.cx, this._storyBase() - L.Hd - 10 * s);
        this._lifeDadEnd(); this._smState('wave'); return null;
      }
      return { sa: -0.5 - 0.9 * p, lean: -0.06 * p, eyes: p > 0.85 ? 'squeeze' : null, mouth: 'o' };
    }
    // am Teich zuschauen
    n = 0;
    for (i = 0; i < st.folk.length; i++) { f = st.folk[i]; if (f.act === 'fish' || f.act === 'skate') { n++; } }
    if (!n) { da.dur = Math.min(da.dur, da.t + 3); }
    if (!L.iceOn || da.t >= da.dur) {
      sm.dir = (L.pondX0 + L.pondX1) / 2 > sm.x ? -1 : 1;       // danach vom Teich weg weiterschaufeln
      this._lifeDadEnd(); this._smState('wave'); return null;
    }
    sm.dir = (L.pondX0 + L.pondX1) / 2 > sm.x ? 1 : -1; sm.yawGoal = sm.dir * 0.75;
    cheer = lf.catchT < 1.4;
    return {
      wave: cheer ? 1 : 0, hop: cheer ? Math.abs(Math.sin(lf.catchT * 9)) * 5 * s : 0,
      eyes: cheer ? 'happy' : null, mouth: cheer ? 'open' : 'smile'
    };
  };

  /* ---------- Feierabendbier und Sixpack-Gelage (Papa) ----------
   * Einzelbier (ab 3 h, gelegentlich als Papa-Pause): Dose holen (neben der Bank im Schnee
   * kaltgestellt bzw. aus dem Iglu), öffnen (Zisch), ein paar Schlucke, Dose im Bogen
   * wegwerfen – sie liegt eine Weile im Schnee und verblasst.
   * Gelage (selten, frühestens 1,5 h Lesezeit nach dem letzten): Sixpack an eine freie Stelle
   * tragen, in den Schnee setzen, sechs Dosen leeren (Stapel daneben), Gesicht wird röter,
   * Augen glasig, Hut rutscht; danach schläft er im Schnee ein oder torkelt singend herum,
   * wird wieder nüchtern und räumt auf. Nichts davon wird gespeichert außer dem Zeitpunkt des
   * letzten Gelages (st.bp); jede Phase ist zeitbegrenzt, _lifeDadEnd() räumt immer auf. */

  var SLOT_DX = [-7, 0, 7, -3.5, 3.5, 0];       // Dosen-Pyramide (Dosen-Einheiten)
  var SLOT_DY = [0, 0, 0, 11, 11, 22];

  // Bierdose in eigenen Einheiten: Boden bei y = 0, 11 hoch, 6,4 breit
  function beerCan(ctx, open) {
    var i, a, r;
    rrect(ctx, -3.2, -11, 6.4, 11, 1.4);
    ctx.fillStyle = BEER_G; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
    // silberne Ränder oben und unten
    ctx.fillStyle = BEER_SILVER; ctx.lineWidth = 1;
    rrect(ctx, -3.2, -11, 6.4, 2, 0.9); ctx.fill(); ctx.stroke();
    rrect(ctx, -3.2, -2, 6.4, 2, 0.9); ctx.fill(); ctx.stroke();
    // roter Stern (ohne Schriftzug)
    ctx.beginPath();
    for (i = 0; i < 10; i++) {
      a = i * Math.PI / 5 - Math.PI / 2; r = (i % 2) ? 0.95 : 2.2;
      if (i) { ctx.lineTo(Math.cos(a) * r, -5.6 + Math.sin(a) * r); } else { ctx.moveTo(Math.cos(a) * r, -5.6 + Math.sin(a) * r); }
    }
    ctx.closePath(); ctx.fillStyle = BEER_STAR; ctx.fill();
    // Glanzstreifen
    ctx.beginPath(); ctx.moveTo(-1.9, -8.4); ctx.lineTo(-1.9, -3.2);
    ctx.lineCap = 'round'; ctx.lineWidth = 0.9; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
    if (open) { ctx.beginPath(); ctx.arc(0.9, -10.3, 0.7, 0, TAU); ctx.fillStyle = COAL; ctx.fill(); }
    ctx.strokeStyle = OUTLINE;
  }

  // Sixpack: Pappträger mit Griff und n vollen Dosen (hintere Reihe zuerst)
  function beerPack(ctx, n) {
    var i;
    for (i = 5; i >= 0; i--) {
      if (i >= n) { continue; }
      ctx.save();
      ctx.translate(((i % 3) - 1) * 6.6 + (i >= 3 ? 3 : 0), i >= 3 ? -2.5 : 0);
      beerCan(ctx, false);
      ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(-6, -7); ctx.quadraticCurveTo(1.5, -20, 9, -7);
    ctx.lineCap = 'round'; ctx.lineWidth = 3.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.lineWidth = 1.6; ctx.strokeStyle = BEER_G_DARK; ctx.stroke();
    rrect(ctx, -10.6, -6, 24.2, 6, 1.2);
    ctx.fillStyle = BEER_G_DARK; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.fillStyle = BEER_STAR; ctx.fillRect(-10, -4.2, 23, 1.3);
  }

  // Ist die ganze Familie gerade mit Eigenem beschäftigt (oder im Iglu)?
  proto._beerFamOk = function () {
    var fl = this._st.folk, i, f;
    for (i = 0; i < fl.length; i++) {
      f = fl[i];
      if (f.ctl || f.st !== 'follow') { return false; }
      if (f.hidden) { continue; }
      if (!f.act || f.act === 'idle') { return false; }
    }
    return true;
  };

  // Liegt [a, b] frei (Bild, Sperrzonen, Teich)?
  proto._beerFree = function (a, b) {
    var L = this._st.L, s = L.s, x;
    if (a < 4 || b > this._W - 4) { return false; }
    if (L.pondX0 >= 0 && b > L.pondX0 - 10 * s && a < L.pondX1 + 10 * s) { return false; }
    for (x = a; x < b; x += 12) { if (this._noShovelAt(x)) { return false; } }
    return !this._noShovelAt(b);
  };

  // Freie Stelle fürs Gelage (rechts vom Iglu); Träger und Stapel auf Seite cs, er kippt zur anderen
  proto._beerSpot = function (da) {
    var st = this._st, sm = this._sm, L = st.L, s = L.s, W = this._W, lo, hi, j, x, cs, a, b, d, bd = 1e9;
    lo = Math.max(sm.reachF + 4, L.cx + L.R + L.annex + 30 * s);
    hi = W - sm.reachF - 4;
    da.sx = -1;
    for (j = 0; j < 16 && hi > lo; j++) {
      x = j === 0 ? clamp(sm.x, lo, hi) : rand(lo, hi);
      cs = (j % 2) ? -1 : 1;
      a = cs > 0 ? x - 105 * s : x - 80 * s;
      b = cs > 0 ? x + 80 * s : x + 105 * s;
      if (!this._beerFree(a, b)) { continue; }
      d = Math.abs(x - sm.x);
      if (d < bd) { bd = d; da.sx = x; da.cs = cs; da.za = a; da.zb = b; }
    }
    if (da.sx < 0) { return false; }
    cs = da.cs;
    da.kx = da.sx + cs * 30 * s;                       // Sixpack-Träger
    da.px = da.sx + cs * 60 * s;                       // Stapel leerer Dosen
    da.dogX = clamp(da.sx - cs * 48 * s, 14 * s, Math.max(14 * s, W - 14 * s));
    return true;
  };

  // Bier holen: neben der Bank im Schnee kaltgestellt oder aus dem Iglu – was näher liegt
  proto._beerSrc = function (da) {
    var st = this._st, sm = this._sm, L = st.L, s = L.s, bx = -1, dx = -1;
    if (L.benchX >= 0) { bx = L.benchX + (sm.x < L.benchX ? -1 : 1) * 30 * s; }
    if (st.b >= IG_BLOCKS) { dx = L.doorX; }
    if (bx < 0 && dx < 0) { return false; }
    if (bx >= 0 && (dx < 0 || Math.abs(bx - sm.x) <= Math.abs(dx - sm.x))) { da.src = bx; da.srcK = 'bench'; }
    else { da.src = dx; da.srcK = 'door'; }
    return true;
  };

  proto._beerStart = function (k, force) {
    var st = this._st, sm = this._sm, lf = st.life, da;
    if (!sm.on || sm.mode !== 'ground' || this._reduced || this._storm || !this._lifeOn() || this._W < 300) { return false; }
    if (st.ev || st.wed || st.birth || st.mound || st.fly) { return false; }
    if (k === 'six') {
      if (this._W < 360) { return false; }
      if (!force && (st.t < T_SIX || (st.t - st.bp < SIX_IV && st.bp <= st.t) || Math.random() < 0.4 || !this._beerFamOk())) { return false; }
    } else if (!force && st.t < T_BEER) {
      return false;
    }
    da = {
      k: k, t: 0, ph: 'fetch', pt: 0, src: 0, srcK: '', sx: -1, cs: 1, za: 0, zb: 0, kx: 0, px: 0, dogX: 0,
      n: 0, dr: 0, c2: '', ct: 0, got: false, put: false, sip: 0, sipN: 0, nS: 3, sipT: 0, hx: 0, hy: 0,
      hicT: rand(3, 6), jT: 0, noteT: 0, zT: 0.6, tutN: 0, tutCd: 0, sd: 1, sdT: 0, flipCd: 0, trip: 0, tripT: 4,
      hs: Math.random() < 0.5 ? -1 : 1, out: 'sleep', cl: 0, mug: false, dur: 0
    };
    if (!this._beerSrc(da)) { return false; }
    if (k === 'six' && !this._beerSpot(da)) { return false; }
    da.out = lf.sixOut || (Math.random() < 0.5 ? 'sleep' : 'sing');
    da.nS = k === 'six' ? 3 : (Math.random() < 0.5 ? 2 : 3);
    lf.sixOut = null;
    lf.da = da; lf.daLast = k;
    if (sm.pile > 0) { this._leavePile(); }
    if (k === 'six') { st.bp = st.t; this._storySave(); }   // nach Neuladen nicht fortsetzen, erst wieder nach 1,5 h
    st.cool = 3;
    soberUp(sm);
    this._smState('life');
    return true;
  };

  // Abbruch von außen (Fenstergröße …): sofort sauber beenden
  proto._beerAbort = function () {
    var st = this._st, lf = st && st.life, sm = this._sm;
    if (!lf || !lf.da || (lf.da.k !== 'beer' && lf.da.k !== 'six')) { return; }
    this._lifeDadEnd();
    if (STORY_ST[sm.state] && sm.mode === 'ground') { this._smState('move'); }
  };

  // Dosen entfernen: Gelage-Stapel und Träger (all = auch weggeworfene Einzeldosen)
  proto._beerClear = function (puff, all) {
    var lf = this._st && this._st.life, i, c, f, fl;
    if (!lf || !lf.cans) { return; }
    for (i = 0; i < lf.cans.length; i++) {
      c = lf.cans[i];
      if (!c.on || (c.slot < 0 && !all)) { continue; }
      if (puff && c.st !== 'fly') { this._puff(c.x, c.y - 4, 2, 5); }
      c.on = false;
    }
    if (lf.pack.on && puff) { this._puff(lf.pack.x, this._H - this._hAt(lf.pack.x) - 6, 3, 6); }
    lf.pack.on = false;
    fl = this._st.folk;
    for (i = 0; i < fl.length; i++) {
      f = fl[i];
      if (f.tut > 0) { f.tut = 0; f.brow = 0; f.headRot = 0; f.yawGoal = null; f.eyes = 'open'; f.mouth = 'smile'; }
    }
  };

  // Gehen (true = angekommen); hängt er fest (zu lange), wird er hingesetzt
  proto._beerWalk = function (tx, dt, fast, pt) {
    var sm = this._sm, s = sm.s, lo = sm.reachF - 4, hi = this._W - sm.reachF + 4, dx, sp = sm.speed * fast;
    tx = hi > lo ? clamp(tx, lo, hi) : this._W / 2;
    dx = tx - sm.x;
    if (Math.abs(dx) <= sp * dt + 0.5 || pt > 6 + this._W / sp) { sm.x = tx; return true; }
    sm.dir = dx > 0 ? 1 : -1; sm.flip = sm.dir;
    sm.x += sm.dir * sp * dt;
    sm.walk += sp * dt / (5 * s);
    return false;
  };

  proto._beerPh = function (da, ph) { da.ph = ph; da.pt = 0; da.ct = 0; da.got = false; da.put = false; };

  // Hand des Schneemanns im Bild (für fliegende Dosen und das Zischen)
  proto._beerHandXY = function (da) {
    var sm = this._sm, fig = !!(this._fig && this._fig.ready);
    var rx = (!fig && sm.rx != null) ? sm.rx : 18 * sm.dir, ry = (!fig && sm.ry != null) ? sm.ry : -36;
    da.hx = sm.x + rx * sm.s * (sm.sqx || 1);
    da.hy = sm.gy + (sm.bob || 0) + ry * sm.s * (sm.sqy || 1);
  };

  // Eine Dose fliegt (aus dem festen Pool; slot >= 0 = auf den Stapel)
  proto._beerFly = function (x0, y0, x1, slot, arc, dur) {
    var lf = this._st.life, i, c, best = null;
    for (i = 0; i < lf.cans.length; i++) { c = lf.cans[i]; if (!c.on) { best = c; break; } }
    if (!best) {
      for (i = 0; i < lf.cans.length; i++) { c = lf.cans[i]; if (c.slot < 0 && (!best || c.age > best.age)) { best = c; } }
    }
    if (!best) { return; }
    best.on = true; best.st = 'fly'; best.slot = slot; best.x0 = best.x = x0; best.y0 = best.y = y0; best.x1 = x1;
    best.t = 0; best.dur = dur; best.arc = arc; best.rot = 0; best.a = 1; best.age = 0;
    best.rot1 = slot >= 0 ? 0 : (x1 >= x0 ? 1 : -1) * rand(5, 9);
  };

  // Je Bild: fliegende Dosen, liegende verblassen; Stapel/Träger nur während des Gelages
  proto._beerUpdate = function (dt) {
    var st = this._st, lf = st.life, da = lf.da, L = st.L, H = this._H, k, six, i, c, p, tx, ty;
    if (!lf.cans || !L) { return; }
    k = L.s * CAN_K;
    six = !!(da && da.k === 'six');
    if (lf.pack.on && !six) { lf.pack.on = false; }
    for (i = 0; i < lf.cans.length; i++) {
      c = lf.cans[i];
      if (!c.on) { continue; }
      if (c.slot >= 0 && !six) { c.on = false; continue; }   // Sicherheitsnetz: Gelage vorbei -> Stapel weg
      c.age += dt;
      if (c.slot >= 0) {
        tx = da.px + SLOT_DX[c.slot] * k;
        ty = H - this._hAvg(da.px, 12 * L.s) + 1 - SLOT_DY[c.slot] * k;
      } else {
        tx = c.x1;
        ty = H - this._hAvg(c.x1, 3) + 1 - 2.4 * k;
      }
      if (c.st === 'fly') {
        c.t += dt; p = Math.min(1, c.t / Math.max(0.05, c.dur));
        c.x = c.x0 + (tx - c.x0) * p;
        c.y = c.y0 + ((c.slot >= 0 ? ty - 5.5 * k : ty) - c.y0) * p - c.arc * 4 * p * (1 - p);
        c.rot = c.rot1 * p;
        if (p >= 1) {
          c.st = c.slot >= 0 ? 'stand' : 'lie';
          c.rot = c.slot >= 0 ? 0 : (c.x1 >= c.x0 ? 1 : -1) * (Math.PI / 2 + rand(-0.25, 0.25));
          this._puff(tx, ty + (c.slot >= 0 ? 0 : 2.4 * k), 1, 4);
        }
      } else {
        c.x = tx; c.y = ty;
        if (c.slot < 0 && (c.age > 30 || this._storm)) {
          c.a -= dt * (this._storm ? 1 : 0.4);
          if (c.a <= 0) { c.on = false; }
        }
      }
    }
  };

  // Landestelle für die weggeworfene Dose: im Bild, nicht auf Eis/Bank/Hügel/Spielplätzen
  proto._beerLand = function () {
    var sm = this._sm, s = sm.s, W = this._W, x, j, d;
    for (j = 0; j < 4; j++) {
      d = (j % 2 ? -1 : 1) * sm.dir;
      x = sm.x + d * rand(55, 110) * s;
      if (x > 12 && x < W - 12 && !this._noShovelAt(x)) { return x; }
    }
    return clamp(sm.x + sm.dir * 18 * s, 12, Math.max(12, W - 12));
  };

  proto._beerFx = function (k, x, y) {
    var fx = this._st.fx;
    if (fx.length >= 60) { return; }
    fx.push({
      k: k, x: x, y: y, t: 0, vx: k === 'zzz' ? 9 : rand(-8, 8), up: k === 'note' ? 30 : (k === 'zzz' ? 14 : 20),
      life: k === 'zzz' ? 2.2 : (k === 'note' ? 1.6 : 1.1), ph: rand(0, TAU), n2: Math.random() < 0.4
    });
  };

  proto._beerHic = function (da) {
    var sm = this._sm, s = sm.s;
    this._beerFx('hic', sm.x + sm.dir * 16 * s, sm.gy - 78 * s * (sm.sqy || 1));
    da.jT = 0.3;
  };

  proto._beerFizz = function (da) {
    var s = this._sm.s;
    this._beerHandXY(da);
    this._puff(da.hx, da.hy - 9 * s, 2, 4);              // Zisch!
  };

  // Mama in der Nähe? Dann schüttelt sie kurz den Kopf (nur aus ruhigen Posen heraus)
  proto._beerTutTry = function (da, range) {
    var sm = this._sm, w;
    if (da.tutN >= 3 || da.tutCd > 0) { return; }
    w = this._folkGet('wife');
    if (!w || w.hidden || w.ctl || w.tut > 0 || Math.abs(w.x - sm.x) > range * sm.s) { return; }
    if (w.act === 'skate' || w.act === 'sled' || (w.lift || 0) > 0.5 || Math.abs(w.lean || 0) > 0.02) { return; }
    w.tut = 2.4; da.tutN++; da.tutCd = 10;
  };

  proto._beerTut = function (f, dt) {
    var sm = this._sm, side = sm.x > f.x ? 1 : -1, e;
    f.tut -= dt;
    f.hop = 0; f.reach = 0; f.wave = 0; f.lift = 0;
    f.eyes = f.tut > 1.7 ? 'open' : 'squeeze'; f.mouth = 'o'; f.brow = 1;
    f.yawGoal = side * 0.5;
    this._folkStep(f, dt, f.x, false);
    e = Math.min(1, f.tut / 0.3);
    f.yaw = wrapA(side * 0.5 + Math.sin(f.tut * 11) * 0.45 * e);
    f.headRot = -0.1 * e;
    if (f.tut <= 0) { f.tut = 0; f.brow = 0; f.headRot = 0; f.yawGoal = null; f.eyes = 'open'; f.mouth = 'smile'; }
  };

  // Dose bzw. Sixpack holen (Bank oder Iglu); true = fertig
  proto._beerGrab = function (dt, da, ov) {
    var sm = this._sm, st = this._st, L = st.L, s = sm.s, p = Math.min(1, da.pt / 1.1);
    if (da.srcK === 'bench') {
      sm.dir = L.benchX > sm.x ? 1 : -1;
      sm.yawGoal = sm.dir * 1.1;
      ov.lean = 0.18 * Math.sin(Math.PI * p);
    } else {
      sm.yawGoal = Math.PI;                                   // greift ins Iglu
    }
    ov.mouth = 'o';
    if (!da.got && da.pt >= 0.6) {
      da.got = true; sm.restSh = true;
      if (da.k === 'six') { sm.can = 2; st.life.pack.n = 6; } else { sm.can = 1; sm.canOpen = false; }
      this._puff(sm.x + sm.dir * 22 * s, sm.gy - 6 * s, 1, 5);
    }
    sm.reach = da.got ? 0.35 : 0;
    return da.pt >= 1.1;
  };

  // Schluck-Takt (true = alle Schlucke getrunken); setzt Hand, Kopf und Gesicht
  proto._beerSips = function (dt, da, ov, per) {
    var sm = this._sm, v;
    if (da.sip > 0) {
      da.sip += dt / 1.4;
      da.dr = Math.min(1, da.dr + dt / 1.4 * per);
      if (da.sip >= 1) { da.sip = 0; da.sipN++; da.sipT = rand(0.5, 1.1); }
    } else {
      da.sipT -= dt;
      if (da.sipT <= 0) {
        if (da.sipN >= da.nS) { sm.sip = 0; return true; }
        da.sip = 0.001;
      }
    }
    v = da.sip > 0 ? Math.max(0, Math.min(1, da.sip / 0.25, (1 - da.sip) / 0.25)) : 0;
    sm.sip = v; sm.reach = 0.6 + 0.4 * v;
    ov.hr = -0.28 * v;                                       // Kopf leicht in den Nacken
    if (v > 0.6) { ov.eyes = 'happy'; }
    ov.mouth = v > 0.3 ? 'o' : 'smile';
    return false;
  };

  // Schneemann-Zustand 'life' mit da.k = 'beer' | 'six'
  proto._beerSm = function (dt, da) {
    var sm = this._sm, s = sm.s, t = sm.t || 0, ov, dr;
    da.pt += dt;
    if (da.tutCd > 0) { da.tutCd -= dt; }
    if (da.jT > 0) { da.jT -= dt; }
    if (da.t > (da.k === 'six' ? SIX_MAX : BEER_MAX) || (da.k === 'six' && (da.sx < 0 || this._W < 360))) {
      this._lifeDadEnd(); this._smState('move'); return null;
    }
    sm.drunk = (sm.drunk || 0) + (da.dr - (sm.drunk || 0)) * Math.min(1, dt * 2);
    if (sm.drunk < 0.001) { sm.drunk = 0; }
    dr = sm.drunk;
    ov = da.k === 'six' ? this._sixSm(dt, da) : this._beerOneSm(dt, da);
    if (!ov) { return null; }
    // Rausch: Hut rutscht schief, Augen glasig, ab und zu „Hicks“
    ov.hatRot = (ov.hatRot || 0) + dr * 0.5 * da.hs + Math.sin(t * 2.1) * 0.07 * dr;
    ov.hatDx = dr * 4 * da.hs;
    if (!ov.eyes && dr > 0.45) { ov.eyes = 'tipsy'; }
    if (dr > 0.25 && da.ph !== 'tip' && da.ph !== 'sleep' && da.ph !== 'wake' && da.ph !== 'sober') {
      da.hicT -= dt;
      if (da.hicT <= 0) { da.hicT = rand(3, 7) * (1.4 - dr); this._beerHic(da); }
    }
    if (da.jT > 0) { ov.hop = (ov.hop || 0) + Math.sin(Math.PI * clamp(da.jT / 0.3, 0, 1)) * 3 * s; ov.eyes = 'open'; ov.brow = 1; }
    return ov;
  };

  // Einzelbier
  proto._beerOneSm = function (dt, da) {
    var sm = this._sm, s = sm.s, ov = {}, p;
    switch (da.ph) {
      case 'fetch':
        sm.reach = 0;
        if (this._beerWalk(da.src, dt, 1.6, da.pt)) { this._beerPh(da, 'grab'); }
        sm.yawGoal = sm.dir * 1.25;
        return { mv: 1, sa: -0.35, eyes: 'happy', mouth: 'smile' };
      case 'grab':
        if (this._beerGrab(dt, da, ov) || da.pt > 3) { this._beerPh(da, 'open'); }
        return ov;
      case 'open':
        sm.yawGoal = sm.dir * 0.35; sm.reach = 0.6;
        if (!sm.canOpen && da.pt >= 0.45) { sm.canOpen = true; this._beerFizz(da); }
        if (da.pt >= 0.9) { this._beerPh(da, 'sip'); da.sip = 0; da.sipN = 0; da.sipT = 0.2; }
        return { eyes: da.pt > 0.45 ? 'happy' : null, mouth: 'o' };
      case 'sip':
        sm.yawGoal = sm.dir * 0.35;
        if (this._beerSips(dt, da, ov, 0.05) || da.pt > 15) { this._beerPh(da, 'toss'); sm.sip = 0; }
        return ov;
      case 'toss':
        p = Math.min(1, da.pt / 0.8);
        sm.yawGoal = sm.dir * 0.9;
        sm.reach = 0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, p * 2));
        if (!da.put && da.pt >= 0.3) {
          da.put = true; this._beerHandXY(da);
          this._beerFly(da.hx, da.hy, this._beerLand(), -1, 40 * s, 0.7);
          sm.can = 0;
        }
        if (p >= 1) { this._beerPh(da, 'done'); }
        return { lean: -0.1 * Math.sin(Math.PI * p), eyes: p > 0.2 && p < 0.55 ? 'squeeze' : null, mouth: 'o' };
      case 'done':
        sm.reach = Math.max(0, sm.reach - dt * 3); sm.yawGoal = sm.dir * 0.3;
        if (da.pt >= 1.4) { this._lifeDadEnd(); this._smState('wave'); return null; }
        return { eyes: 'happy', mouth: 'open', hop: da.pt < 0.5 ? Math.sin(Math.PI * da.pt / 0.5) * 3 * s : 0 };
    }
    this._lifeDadEnd(); this._smState('move');
    return null;
  };

  // Sixpack-Gelage
  proto._sixSm = function (dt, da) {
    var sm = this._sm, st = this._st, lf = st.life, pk = lf.pack, s = sm.s, t = sm.t || 0, cs = da.cs;
    var ov = {}, p, x, lo, hi, blocked, sp, dr = sm.drunk || 0, i, c, best;
    switch (da.ph) {
      case 'fetch':
        sm.reach = 0;
        if (this._beerWalk(da.src, dt, 1.6, da.pt)) { this._beerPh(da, 'grab'); }
        sm.yawGoal = sm.dir * 1.25;
        return { mv: 1, sa: -0.35, eyes: 'happy', mouth: 'smile' };

      case 'grab':
        if (this._beerGrab(dt, da, ov) || da.pt > 3) { this._beerPh(da, 'carry'); }
        return ov;

      case 'carry':
        sm.reach = 0.35;
        sm.yawGoal = sm.dir * 1.25;
        if (this._beerWalk(da.sx, dt, 1.3, da.pt)) {
          this._beerPh(da, 'sit');
          sm.dir = cs; sm.flip = cs;
          pk.on = true; pk.x = da.kx; sm.can = 0; sm.reach = 0;
          this._puff(da.kx, sm.gy - 4 * s, 2, 5);
        }
        return { mv: 1, eyes: 'happy', mouth: 'open' };

      case 'sit':
        p = Math.min(1, da.pt / 0.6);
        sm.yawGoal = cs * 0.3;
        if (p >= 1) { this._beerPh(da, 'drink'); da.c2 = 'take'; }
        return { sq: 1 - 0.2 * p, hop: -1.5 * s * p, mouth: 'smile', eyes: 'happy' };

      case 'drink':
        // sitzt im Schnee: nehmen, öffnen, Schlucke, leere Dose auf den Stapel
        sm.yawGoal = cs * 0.3 + Math.sin(t * 0.9) * 0.15 * dr;
        ov.sq = 0.8; ov.hop = -1.5 * s;
        ov.lean = Math.sin(t * 1.9) * 0.07 * dr;
        da.ct += dt;
        if (da.c2 === 'take') {
          p = Math.min(1, da.ct / 0.6);
          ov.lean += 0.14 * cs * sm.dir * Math.sin(Math.PI * p);
          if (!da.got && p >= 0.5) { da.got = true; pk.n = Math.max(0, pk.n - 1); sm.can = 1; sm.canOpen = false; }
          sm.reach = da.got ? 0.6 : 0.3 * p;
          if (p >= 1) { da.c2 = 'open'; da.ct = 0; }
        } else if (da.c2 === 'open') {
          sm.reach = 0.6;
          if (!sm.canOpen && da.ct >= 0.35) { sm.canOpen = true; this._beerFizz(da); }
          if (da.ct > 0.35) { ov.eyes = 'happy'; }
          ov.mouth = 'o';
          if (da.ct >= 0.8) { da.c2 = 'sip'; da.ct = 0; da.sip = 0; da.sipN = 0; da.sipT = 0.2; }
        } else if (da.c2 === 'sip') {
          if (this._beerSips(dt, da, ov, 1 / 18) || da.ct > 15) { da.c2 = 'stack'; da.ct = 0; da.put = false; sm.sip = 0; }
        } else {
          p = Math.min(1, da.ct / 0.7);
          ov.lean += 0.12 * cs * sm.dir * Math.sin(Math.PI * p);
          sm.reach = 0.6 * (1 - p);
          if (!da.put && da.ct >= 0.25) {
            da.put = true; this._beerHandXY(da);
            this._beerFly(da.hx, da.hy, da.px, Math.min(5, da.n), 22 * s, 0.5);
            sm.can = 0; da.n++;
          }
          if (p >= 1) {
            da.got = false; da.put = false; da.c2 = 'take'; da.ct = 0;
            if (da.n >= 6) {
              sm.reach = 0;
              this._beerPh(da, da.out === 'sleep' ? 'tip' : 'stand');
            }
          }
        }
        if (da.n >= 3) { this._beerTutTry(da, 170); }
        if (da.pt > 110) { sm.can = 0; sm.sip = 0; sm.reach = 0; this._beerPh(da, da.out === 'sleep' ? 'tip' : 'stand'); }
        return ov;

      case 'tip':
        // kippt zur freien Seite um
        p = Math.min(1, da.pt / 0.9); p = p * p * (3 - 2 * p);
        sm.yawGoal = 0;
        if (da.pt >= 0.9) { this._beerPh(da, 'sleep'); this._puff(sm.x - cs * 55 * s, sm.gy - 4 * s, 3, 6); }
        return { sq: 0.8 + 0.2 * p, hop: -1.5 * s * (1 - p) + 21 * s * p, lean: -cs * sm.dir * Math.PI / 2 * p, eyes: p < 0.5 ? null : 'blink', mouth: 'o' };

      case 'sleep':
        sm.yawGoal = 0;
        da.zT -= dt;
        if (da.zT <= 0) { da.zT = 1.4; this._beerFx('zzz', sm.x - cs * 58 * s, sm.gy - 46 * s); }
        this._beerTutTry(da, 320);
        if (da.pt >= 20) { this._beerPh(da, 'wake'); }
        return { sq: 1 + 0.03 * Math.sin(t * 1.8), hop: 21 * s, lean: -cs * sm.dir * Math.PI / 2, eyes: 'blink', mouth: 'o', lx: 0, ly: 0 };

      case 'wake':
        p = Math.min(1, da.pt / 1.0); p = p * p * (3 - 2 * p);
        sm.yawGoal = 0;
        if (da.pt >= 1.0) { this._beerPh(da, 'sober'); }
        return { hop: 21 * s * (1 - p), lean: -cs * sm.dir * Math.PI / 2 * (1 - p), eyes: 'squeeze', mouth: 'o' };

      case 'stand':
        p = Math.min(1, da.pt / 0.8);
        sm.yawGoal = cs * 0.3;
        if (p >= 1) { this._beerPh(da, 'sing'); da.sd = -cs; da.sdT = rand(1.5, 3); da.tripT = rand(3, 6); da.trip = 0; da.noteT = 0.3; }
        return { sq: 0.8 + 0.2 * p, hop: -1.5 * s * (1 - p), mouth: 'open' };

      case 'sing':
        // torkelt singend in Schlangenlinien, wedelt mit den Armen, stolpert ab und zu
        lo = Math.max(sm.reachF + 4, da.sx - 210 * s); hi = Math.min(this._W - sm.reachF - 4, da.sx + 210 * s);
        da.noteT -= dt;
        if (da.noteT <= 0) { da.noteT = rand(0.5, 0.9); this._beerFx('note', sm.x + da.sd * 10 * s + rand(-8, 8) * s, sm.gy - 104 * s); }
        if (da.flipCd > 0) { da.flipCd -= dt; }
        sm.dir = da.sd; sm.flip = da.sd;
        sm.yawGoal = da.sd * (0.9 + 0.3 * Math.sin(t * 1.6));
        sm.reach = 0.5 + 0.5 * Math.sin(t * 2.4);
        this._beerTutTry(da, 110);
        if (da.trip > 0) {
          da.trip -= dt; p = 1 - Math.max(0, da.trip) / 0.8;
          x = sm.x + da.sd * 22 * dt * (1 - p);
          if (x > lo && x < hi && !this._beerBlocked(x)) { sm.x = x; }
          if (p >= 0.45 && p - dt / 0.8 < 0.45) { this._puff(sm.x + da.sd * 14 * s, sm.gy - 2 * s, 2, 5); }
          return { lean: 0.45 * Math.sin(Math.PI * p), eyes: 'squeeze', mouth: 'o', wave: 1 };
        }
        da.sdT -= dt; da.tripT -= dt;
        x = sm.x + da.sd * 34 * s;
        blocked = x < lo || x > hi || this._beerBlocked(x);
        if ((blocked || da.sdT <= 0) && da.flipCd <= 0) { da.sd = -da.sd; da.sdT = rand(1.2, 3.2); da.flipCd = 0.8; }
        else if (!blocked) {
          sp = sm.speed * (0.55 + 0.45 * Math.abs(Math.sin(da.pt * 1.3)));
          sm.x += da.sd * sp * dt; sm.walk += sp * dt / (5 * s);
          if (da.tripT <= 0) { da.tripT = rand(4, 8); da.trip = 0.8; }
        }
        if (da.pt >= 24) { this._beerPh(da, 'sober'); }
        return {
          mv: blocked ? 0 : 1, lean: Math.sin(t * 2.7) * 0.16, wave: 0.55 + 0.45 * Math.sin(t * 3.1),
          mouth: Math.sin(t * 6) > -0.2 ? 'open' : 'o', eyes: dr > 0.45 ? null : 'happy', hr: Math.sin(t * 2.2) * 0.12
        };

      case 'sober':
        // wird wieder nüchtern: hält sich den Kopf, letzter Hicks
        da.dr = Math.max(0, da.dr - dt / 4);
        sm.yawGoal = cs * 0.2; sm.reach = 0;
        sm.hold = Math.max(0, Math.min(1, da.pt / 0.3, (4.6 - da.pt) / 0.4));
        if ((da.pt >= 1.2 && da.pt - dt < 1.2) || (da.pt >= 3 && da.pt - dt < 3)) { this._beerHic(da); }
        if (da.pt >= 5) {
          sm.hold = 0; da.dr = 0;
          this._beerPh(da, Math.abs(sm.x - da.sx) > 6 ? 'back' : 'clean');
        }
        return { eyes: da.pt < 2 ? 'squeeze' : null, mouth: 'o', brow: 1 };

      case 'back':
        sm.reach = 0; sm.hold = 0;
        if (this._beerWalk(da.sx, dt, 1.1, da.pt)) { this._beerPh(da, 'clean'); }
        sm.yawGoal = sm.dir * 1.25;
        return { mv: 1, mouth: 'smile' };

      case 'clean':
        // räumt auf: Dose um Dose verschwindet mit Puff, zuletzt der Träger
        sm.dir = cs; sm.flip = cs; sm.yawGoal = cs * 1.0;
        sm.reach = 0.5 + 0.5 * Math.sin(da.pt * 8);
        da.cl -= dt;
        if (da.cl <= 0) {
          da.cl = 0.4;
          best = null;
          for (i = 0; i < lf.cans.length; i++) { c = lf.cans[i]; if (c.on && c.slot >= 0 && (!best || c.slot > best.slot)) { best = c; } }
          if (best) { best.on = false; this._puff(best.x, best.y - 5 * s, 2, 5); }
          else if (pk.on) { pk.on = false; this._puff(pk.x, sm.gy - 6 * s, 3, 6); }
          else { da.cl = 99; da.put = true; da.ct = 0; }
        }
        if (da.put) { da.ct += dt; }
        if ((da.put && da.ct > 0.6) || da.pt > 8) {
          sm.dir = -cs; sm.flip = -cs;
          this._lifeDadEnd(); this._smState('wave'); return null;
        }
        return { lean: 0.12, mouth: 'smile', eyes: 'happy' };
    }
    this._lifeDadEnd(); this._smState('move');
    return null;
  };

  // Sperrzonen ohne den eigenen Gelage-Platz
  proto._beerBlocked = function (x) {
    var lf = this._st.life, z = lf.nz, i;
    for (i = 0; i < lf.nzN; i += 2) { if (i !== lf.nzOwn && x >= z[i] && x <= z[i + 1]) { return true; } }
    return false;
  };

  proto._beerStats = function (da) {
    if (da.k === 'six') { return 'sixpack/' + da.ph + (da.ph === 'drink' ? '/' + da.c2 : '') + '/Dose ' + Math.min(6, da.n + (da.ph === 'drink' ? 1 : 0)); }
    if (da.k === 'beer') { return 'beer/' + da.ph; }
    return da.k;
  };

  // Dose bzw. Sixpack in der Hand (lokale Einheiten der Figur, im Transform des Schneemanns)
  proto._beerHand = function (ctx, sm) {
    var fig = !!(this._fig && this._fig.ready), lf = this._st.life, x, y, sg;
    if (!lf || !lf.pack) { return; }
    if (!fig && Math.cos(sm.yaw || 0) < -0.3) { return; }   // Hand hinter dem Körper
    try {
      x = (!fig && sm.rx != null) ? sm.rx : 18; y = (!fig && sm.ry != null) ? sm.ry : -36;
      ctx.save();
      ctx.translate(x, y);
      if (sm.can === 2) {
        ctx.scale(CAN_K, CAN_K); ctx.translate(-1.5, 13.5);
        beerPack(ctx, lf.pack.n);
      } else {
        sg = fig ? 1 : (Math.sin(sm.yaw || 0) < 0 ? -1 : 1);
        ctx.rotate(-sg * 2.0 * (sm.sip || 0));               // Boden hoch, Öffnung an den Mund
        ctx.scale(CAN_K, CAN_K); ctx.translate(0, 5.5);
        beerCan(ctx, !!sm.canOpen);
      }
      ctx.restore();
    } catch (e) {
      this._storyFail(e, ctx);
    }
  };

  // Dosen am Boden (front = false) bzw. im Flug (front = true), Sixpack-Träger
  proto._drawBeer = function (ctx, front) {
    var st = this._st, lf = st.life, L = st.L, k, i, c, y;
    if (!lf || !lf.cans || !L) { return; }
    k = L.s * CAN_K;
    if (!front && lf.pack.on) {
      y = this._H - this._hAvg(lf.pack.x, 8 * L.s) + 1;
      ctx.save(); ctx.translate(lf.pack.x, y); ctx.scale(k, k);
      beerPack(ctx, lf.pack.n);
      ctx.restore();
    }
    for (i = 0; i < lf.cans.length; i++) {
      c = lf.cans[i];
      if (!c.on || (c.st === 'fly') !== !!front) { continue; }
      ctx.save();
      if (c.a < 1) { ctx.globalAlpha = this._fade * clamp(c.a, 0, 1); }
      ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.scale(k, k);
      if (c.st !== 'stand') { ctx.translate(0, 5.5); }       // fliegend/liegend: um die Mitte gedreht
      beerCan(ctx, true);
      ctx.restore();
    }
  };

  // Hicks-Bläschen, Musiknoten, Zzz (Bildschirmkoordinaten)
  proto._drawBeerFx = function (ctx, e, s) {
    var r, q, x;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (e.k === 'hic') {
      r = Math.max(0.5, (2.5 + 3 * Math.min(1, e.t / 0.4)) * s + 1);
      ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.beginPath(); ctx.arc(e.x + r * 0.9, e.y + r * 1.15, Math.max(0.5, r * 0.35), 0, TAU);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(e.x - r * 0.35, e.y - r * 0.35, Math.max(0.5, r * 0.22), 0, TAU);
      ctx.fillStyle = '#ffffff'; ctx.fill();
    } else if (e.k === 'note') {
      q = Math.max(0.3, (4.2 * s + 1) / 4);
      x = e.x + Math.sin(e.t * 5 + e.ph) * 3 * s;
      ctx.save();
      ctx.translate(x, e.y); ctx.rotate(Math.sin(e.t * 4 + e.ph) * 0.25); ctx.scale(q, q);
      ctx.beginPath();
      if (e.n2) { ctx.moveTo(2.3, -0.6); ctx.lineTo(2.3, -10); ctx.lineTo(9.3, -12); ctx.lineTo(9.3, -2.6); }
      else { ctx.moveTo(2.3, -0.6); ctx.lineTo(2.3, -10); ctx.quadraticCurveTo(4, -6.5, 6.5, -5.5); }
      ctx.lineWidth = 3.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = STAR; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 2.7, 1.9, -0.4, 0, TAU);
      if (e.n2) { ctx.moveTo(9.7, -2); ctx.ellipse(7, -2, 2.7, 1.9, -0.4, 0, TAU); }
      ctx.fillStyle = STAR; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.restore();
    } else {
      q = Math.max(1, (3 + 2.5 * Math.min(1, e.t / 1.2)) * s + 1);
      ctx.beginPath();
      ctx.moveTo(e.x - q, e.y - q); ctx.lineTo(e.x + q, e.y - q); ctx.lineTo(e.x - q, e.y + q); ctx.lineTo(e.x + q, e.y + q);
      ctx.lineWidth = 3.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.lineWidth = 1.8; ctx.strokeStyle = this._col.hi; ctx.stroke();
    }
  };

  /* ---------- Teich freilegen (Ereignis 'pond' im Ablauf von Teil 3) ---------- */

  proto._extRunPond = function (dt, ev) {
    var st = this._st, L = st.L, s = L.s, sm = this._sm, base = this._storyBase();
    if (L.pondX0 < 0) { this._extEnd(); return; }
    if (ev.ph === 'clear') {
      if (Math.floor(ev.t * 4) !== Math.floor((ev.t - dt) * 4)) { this._puff(sm.x + sm.reachF, base - 4 * s, 2, 6); }
      if (ev.m >= 1 || ev.t > 20) {
        ev.m = 1; ev.ph = 'shine'; ev.t = 0;
        st.pd = 1; this._storySave(); this._lifeLayout(L);
        st.life.shine = 4;
        this._storyHeart((L.pondX0 + L.pondX1) / 2, base - 50 * s);
        if (st.dogE) { st.dogE.happy = 1; }
      }
    } else if (ev.t > 2.8) {
      st.cool = 10; this._extEnd();
    }
  };

  proto._lifePondSm = function (dt, ev) {
    var sm = this._sm, L = this._st.L, s = sm.s, sp;
    if (ev.ph === 'clear' && L.pondX0 >= 0) {
      sp = sm.speed * 0.9;
      sm.dir = 1; sm.flip = 1; sm.yawGoal = 1.25;
      sm.x += sp * dt; sm.walk += sp * dt / (5 * s);
      ev.m = Math.max(ev.m, clamp((sm.x + sm.reachF - L.pondX0) / Math.max(1, L.pondX1 - L.pondX0), 0, 1));
      return { mv: 1, sa: -0.35, mouth: 'o' };
    }
    sm.yawGoal = 0.15;
    return { wave: ev.t > 0.4 && ev.t < 2.4 ? 1 : 0, eyes: 'happy', mouth: 'open' };
  };

  /* ---------- Debug, Reset, Standbild, Statistik ---------- */

  proto._lifeReset = function () {
    var st = this._st, lf = st.life, i;
    if (st.t < T_POND) { st.pd = 0; }
    for (i = 0; i < st.folk.length; i++) { if (st.folk[i].act) { this._lifeStop(st.folk[i]); } }
    if (!lf) { return; }
    this._lifeDadEnd();
    lf.dadT = rand(10, 20); lf.daForce = null; lf.force = null; lf.inJoin = false;
    lf.bud.on = false; lf.fo.on = false; lf.dogVT = 0; lf.shine = 0; lf.sixOut = null;
    for (i = 0; i < lf.imp.length; i++) { lf.imp[i].on = false; }
    this._beerClear(false, true);
  };

  proto._lifePrep = function () {
    var st = this._st;
    st.b = IG_BLOCKS; st.t = Math.max(st.t, T_POND); st.dog = 1; st.mound = null; st.cool = 0;
    if (st.w < 2) { st.w = 2; st.wt = st.t - 4000; }
    if (!st.life) { this._lifeInit(); }
  };

  proto._lifeForcePond = function (scene) {
    var st = this._st, sm = this._sm, i, L;
    if (!st) { return false; }
    this._lifePrep();
    if (scene) {
      st.pd = 0;
      for (i = 0; i < st.folk.length; i++) {
        if (st.folk[i].act === 'fish' || st.folk[i].act === 'skate') { this._lifeStop(st.folk[i]); }
      }
      if (sm.state === 'life' || (sm.state === 'goto' && sm.after === 'life')) { this._lifeDadEnd(); this._smState('move'); }
    } else {
      st.pd = 1;
    }
    this._storyWrite();
    L = this._storyLayout();
    return L.pondX0 >= 0;
  };

  proto._lifeForce = function (k, arg) {
    var st = this._st, sm = this._sm, lf, L, i, f, dad = k === 'bench' || k === 'fix' || k === 'look' || k === 'beer' || k === 'six';
    if (!st || (!dad && LIFE_ACTS.indexOf(k) < 0)) { return false; }
    this._lifePrep();
    lf = st.life;
    if (st.k < 2 && !dad) { st.k = 2; st.kb = [st.t - 7200, st.t - 3600]; st.birth = null; if (sm.state === 'birth' || sm.after === 'birth') { sm.after = null; this._smState('move'); } }
    if (k === 'fish' || k === 'skate' || k === 'look') { st.pd = 1; }
    if (k === 'bird') { st.t = Math.max(st.t, T_BIRD); }
    if (k === 'beer' || k === 'six') { st.t = Math.max(st.t, T_BEER); }
    this._storyWrite();
    L = this._storyLayout();
    if (dad) {
      if (lf.da || sm.state === 'life') { this._lifeDadEnd(); if (sm.state === 'life') { this._smState('move'); } }
      lf.daForce = k; lf.dadT = 0;
      if (k === 'six') {
        // Ausgang erzwingen (sleep | sing); die Familie bekommt eigene Beschäftigung
        lf.sixOut = (arg === 'sleep' || arg === 'sing') ? arg : null;
        for (i = 0; i < st.folk.length; i++) {
          f = st.folk[i];
          if (!f.hidden && !f.ctl && (!f.act || f.act === 'idle')) { this._lifeStop(f); this._lifePick(f, f.id.charAt(0) === 'k'); }
        }
        return !!sm.on && this._W >= 360;
      }
      return !!sm.on && (k === 'bench' ? L.benchX >= 0 : (k === 'look' ? L.iceOn : true));
    }
    lf.force = k; lf.forceN++; lf.forceT = 1.5;
    return k === 'sled' ? L.hillX0 >= 0 : (k === 'bird' ? L.feedX > 0 : ((k === 'fish' || k === 'skate') ? L.iceOn : true));
  };

  // Reduzierte Bewegung: Teich/Bank/Hügel frei, Mama und Junge angeln, Mädchen auf Schlittschuhen
  proto._lifeStatic = function () {
    var st = this._st, L = st.L, s = L.s, i, f, w, k0, k1, H = this._H;
    for (i = 0; i < st.folk.length; i++) {
      f = st.folk[i];
      if (f.act) { this._lifeStop(f); }
      f.sq = 1; f.lift = 0; f.lean = 0;
    }
    if (st.life) { this._lifeDadEnd(); st.life.fo.on = false; this._beerClear(false, true); }
    if (!this._lifeOn()) { return; }
    if (this._h) {
      if (L.iceOn) { this._lifeIce(10, L.pondX0, L.pondX1, 10); }
      if (L.benchX >= 0) { this._extYard(10, L.benchX - 30 * s, L.benchX + 30 * s); }
      if (L.hillX0 >= 0) { this._extYard(10, L.hillX0 - 6 * s, L.hillX1 + 44 * s); }
      this._calcMax();
    }
    if (!L.iceOn) { return; }
    w = this._folkGet('wife'); k0 = this._folkGet('kid0'); k1 = this._folkGet('kid1');
    if (w) {
      this._lifeStart(w, 'fish'); w.ap = 'wait'; w.x = L.holeX - 34 * s; w.rod = true; w.yaw = 0.95; w.reach = 0.45; w.sq = 0.92;
    }
    if (k0) {
      this._lifeStart(k0, 'fish'); k0.ap = 'wait'; k0.x = L.holeX + 34 * s; k0.rod = true; k0.yaw = -0.95; k0.reach = 0.45;
    }
    if (k1) {
      this._lifeStart(k1, 'skate'); k1.ap = 'glide'; k1.x = L.pondX0 + (L.pondX1 - L.pondX0) * 0.75; k1.yaw = -1.05; k1.lean = -0.06;
    }
    for (i = 0; i < st.folk.length; i++) {
      f = st.folk[i];
      if (f.act) { f.gy = H - 3 * s; f.tilt = f.lean; }
    }
  };

  proto._lifeStats = function () {
    var st = this._st, sm = this._sm, lf = st.life, out = [], i, f;
    if (!lf || !this._lifeOn()) { return st.pd ? 'Teich frei' : '-'; }
    for (i = 0; i < EXT_IDS.length; i++) {
      f = this._folkGet(EXT_IDS[i]);
      if (f) { out.push(LIFE_NAMES[f.id] + ': ' + (f.ctl ? 'Szene' : (f.act ? f.act + (f.ap ? '/' + f.ap : '') : (f.hidden ? 'Iglu' : '-')))); }
    }
    out.push('Papa: ' + (!sm.on ? 'aus' : (lf.da ? this._beerStats(lf.da) : (sm.state === 'move' ? 'schaufelt (' + Math.max(0, Math.round(lf.dadT)) + ' s)' : sm.state))));
    if (st.pd) { out.push('Teich frei'); }
    if (st.bp > 0) { out.push('Gelage vor ' + Math.max(0, Math.round((st.t - st.bp) / 60)) + ' min'); }
    return out.join(', ');
  };

  /* ---------- Zeichnen ---------- */

  proto._drawReeds = function (ctx, x, side, s) {
    var base = this._H - this._hAt(x) + 2, t = this._sm.t || 0, i, h, dx, sw;
    ctx.lineCap = 'round';
    for (i = 0; i < 3; i++) {
      h = (i === 1 ? 30 : (i === 2 ? 18 : 24)) * s;
      dx = side * i * 4 * s;
      sw = Math.sin(t * 1.5 + i + x * 0.01) * 1.5 * s;
      ctx.beginPath(); ctx.moveTo(x + dx, base);
      ctx.quadraticCurveTo(x + dx, base - h * 0.6, x + dx + sw + side * 2 * s, base - h);
      ctx.lineWidth = 3.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.lineWidth = 1.8; ctx.strokeStyle = REED; ctx.stroke();
      if (i !== 1) {
        ctx.beginPath();
        ctx.ellipse(x + dx + sw * 0.8 + side * 1.6 * s, base - h * 0.8, 1.8 * s + 0.6, 4.5 * s + 0.8, 0, 0, TAU);
        ctx.fillStyle = REED_HEAD; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = OUTLINE; ctx.stroke();
      }
    }
  };

  proto._drawPond = function (ctx, L, m, t) {
    var s = L.s, H = this._H, x0 = L.pondX0, x1 = L.pondX1, cx = (x0 + x1) / 2, rx = Math.max(1, (x1 - x0) / 2);
    var ry = 9 * s + 2, cy = H - 1, lf = this._st.life, i, x, y, a, n;
    if (m > 0.01) {
      ctx.save();
      if (m < 1) { ctx.beginPath(); ctx.rect(x0 - 4, cy - ry - 6, (x1 - x0) * m + 4, ry * 2 + 12); ctx.clip(); }
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      ctx.fillStyle = ICE; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy + ry * 0.3, Math.max(0.5, rx * 0.8), Math.max(0.5, ry * 0.55), 0, 0, TAU);
      ctx.fillStyle = ICE_DEEP; ctx.fill();
      // Glanzstreifen
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.55, cy - ry * 0.42); ctx.lineTo(cx - rx * 0.3, cy - ry * 0.66);
      ctx.moveTo(cx + rx * 0.12, cy - ry * 0.36); ctx.lineTo(cx + rx * 0.4, cy - ry * 0.58);
      ctx.lineCap = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = this._fade * (0.65 + 0.25 * Math.sin(t * 1.3)); ctx.stroke();
      ctx.globalAlpha = this._fade;
      // Eisloch
      if (m >= 1 && L.holeX > 0) {
        ctx.beginPath(); ctx.ellipse(L.holeX, L.holeY, 7 * s + 1, 2.2 * s + 0.8, 0, 0, TAU);
        ctx.fillStyle = '#2b4a63'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
      }
      // Glitzern (direkt nach dem Freilegen besonders viel)
      n = lf && lf.shine > 0 ? 8 : 4;
      for (i = 0; i < n; i++) {
        a = Math.sin(t * (1.7 + i * 0.37) + i * 2.1);
        if (a < 0.6 && !(lf && lf.shine > 0)) { continue; }
        x = cx + Math.sin(i * 2.7) * rx * 0.7; y = cy - ry * (0.25 + 0.4 * Math.abs(Math.cos(i * 1.9)));
        ctx.globalAlpha = this._fade * clamp(lf && lf.shine > 0 ? Math.min(1, lf.shine) : (a - 0.6) / 0.4, 0, 1);
        star(ctx, x, y, (2.2 + 1.2 * Math.abs(a)) * s + 0.5, t * 2 + i);
      }
      ctx.globalAlpha = this._fade;
      ctx.restore();
    }
    // Schilf an den Ufern (schaut vorher schon aus dem Schnee)
    this._drawReeds(ctx, x0 - 2 * s, -1, s);
    this._drawReeds(ctx, x1 + 2 * s, 1, s);
  };

  proto._drawBench = function (ctx, x, base, s) {
    ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.fillStyle = WOOD;
    rrect(ctx, x - 21 * s, base - 28 * s, 2.8 * s, 28 * s, 1); ctx.fill(); ctx.stroke();
    rrect(ctx, x + 18.2 * s, base - 28 * s, 2.8 * s, 28 * s, 1); ctx.fill(); ctx.stroke();
    rrect(ctx, x - 25 * s, base - 28 * s, 50 * s, 6 * s, 1.5); ctx.fill(); ctx.stroke();
    rrect(ctx, x - 27 * s, base - 15 * s, 54 * s, 4 * s, 1.5); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, base - 28 * s, 23 * s, 2.4 * s + 0.4, 0, Math.PI, TAU);
    ctx.fillStyle = this._col.body; ctx.fill();
    this._snowBank(ctx, x - 19.6 * s, 4 * s, base);
    this._snowBank(ctx, x + 19.6 * s, 4 * s, base);
  };

  proto._drawHill = function (ctx, L, base) {
    var s = L.s, x0 = L.hillX0, x1 = L.hillX1, n = 20, i, x, col = this._col;
    ctx.beginPath(); ctx.moveTo(x0 - 4 * s, base + 3);
    for (i = 0; i <= n; i++) { x = x0 + (x1 - x0) * i / n; ctx.lineTo(x, this._hillY(x)); }
    ctx.lineTo(x1 + 4 * s, base + 3); ctx.closePath();
    ctx.fillStyle = col.body; ctx.fill();
    ctx.beginPath();
    for (i = 0; i <= n; i++) { x = x0 + (x1 - x0) * i / n; if (i) { ctx.lineTo(x, this._hillY(x)); } else { ctx.moveTo(x, this._hillY(x)); } }
    ctx.lineJoin = 'round'; ctx.lineWidth = 1.4; ctx.strokeStyle = col.deep; ctx.stroke();
    // Lichtkante und Schlittenspur
    ctx.beginPath();
    for (i = 2; i <= n - 2; i++) { x = x0 + (x1 - x0) * i / n; if (i > 2) { ctx.lineTo(x, this._hillY(x) + 2); } else { ctx.moveTo(x, this._hillY(x) + 2); } }
    ctx.lineWidth = 2; ctx.strokeStyle = col.glow; ctx.stroke();
    ctx.beginPath();
    for (i = 8; i <= n; i++) { x = x0 + (x1 - x0) * i / n; if (i > 8) { ctx.lineTo(x, this._hillY(x) + 4 * s); } else { ctx.moveTo(x, this._hillY(x) + 4 * s); } }
    ctx.globalAlpha = this._fade * 0.45; ctx.lineWidth = 1.2; ctx.strokeStyle = col.deep; ctx.stroke();
    ctx.globalAlpha = this._fade;
  };

  // Hinter den Figuren: Teich, Hügel, Bank, Engel-Abdrücke, kleine Schneefigur
  proto._drawLifeBack = function (ctx) {
    var st = this._st, L = st.L, lf = st.life, ev = st.ev, s, base, m, i, im, b, y, r1, r2, a, t = this._sm.t || 0;
    if (!L || !lf || st.w < 2) { return; }
    s = L.s; base = this._storyBase();
    if (L.pondX0 >= 0 && st.t >= T_POND) {
      m = st.pd ? 1 : (ev && ev.k === 'pond' ? ev.m : 0);
      this._drawPond(ctx, L, m, t);
    }
    if (L.hillX0 >= 0) { this._drawHill(ctx, L, base); }
    if (L.benchX >= 0) { this._drawBench(ctx, L.benchX, base, s); }
    for (i = 0; i < lf.imp.length; i++) {
      im = lf.imp[i];
      if (!im.on) { continue; }
      y = this._H - this._hAvg(im.x, im.r) + 1;
      // Engel-Abdruck (flach von vorn gesehen): Rock links, Flügel in der Mitte, Kopf rechts
      ctx.globalAlpha = this._fade * 0.5 * clamp(im.a, 0, 1);
      ctx.beginPath();
      ctx.ellipse(im.x - im.r * 0.55, y, Math.max(0.5, im.r * 0.38), 3.6 * s + 0.6, 0, 0, TAU);
      ctx.moveTo(im.x + im.r * 0.5, y - 0.5);
      ctx.ellipse(im.x + 0.05 * im.r, y - 0.5, Math.max(0.5, im.r * 0.45), 5.2 * s + 0.8, 0, 0, TAU);
      ctx.moveTo(im.x + im.r * 0.97, y);
      ctx.ellipse(im.x + im.r * 0.78, y, Math.max(0.5, im.r * 0.19), 2.8 * s + 0.5, 0, 0, TAU);
      ctx.fillStyle = this._col.deep; ctx.fill();
      ctx.globalAlpha = this._fade * 0.35 * clamp(im.a, 0, 1);
      ctx.beginPath();
      ctx.ellipse(im.x + 0.05 * im.r, y - 0.5, Math.max(0.5, im.r * 0.45), 5.2 * s + 0.8, 0, Math.PI, TAU);
      ctx.lineWidth = 1; ctx.strokeStyle = this._col.glow || '#fff'; ctx.stroke();
    }
    ctx.globalAlpha = this._fade;
    this._drawBeer(ctx, false);
    b = lf.bud;
    if (b.on && (b.r1 > 0.02 || b.r2 > 0.02)) {
      a = b.own ? 1 : clamp((150 - b.age) / 5, 0, 1);
      y = this._H - this._hAvg(b.x, 6 * s) + 1;
      r1 = Math.max(0.5, 8 * s * b.r1); r2 = Math.max(0.5, 5.5 * s * b.r2);
      ctx.globalAlpha = this._fade * a;
      ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.fillStyle = this._col.body;
      if (b.r1 > 0.02) { ctx.beginPath(); ctx.arc(b.x, y - r1, r1, 0, TAU); ctx.fill(); ctx.stroke(); }
      if (b.r2 > 0.02) {
        ctx.beginPath(); ctx.arc(b.x, y - 2 * r1 - r2 + 1.5 * s, r2, 0, TAU); ctx.fillStyle = this._col.body; ctx.fill(); ctx.stroke();
        if (b.r2 >= 1) {
          coal(ctx, b.x - 1.8 * s, y - 2 * r1 - r2 + 0.5 * s, 0.9 * s + 0.3);
          coal(ctx, b.x + 1.8 * s, y - 2 * r1 - r2 + 0.5 * s, 0.9 * s + 0.3);
          ctx.beginPath(); ctx.moveTo(b.x, y - 2 * r1 - r2 + 2.4 * s); ctx.lineTo(b.x + 4.5 * s, y - 2 * r1 - r2 + 3 * s);
          ctx.lineWidth = 1.8; ctx.strokeStyle = CARROT; ctx.stroke();
        }
      }
      ctx.globalAlpha = this._fade;
    }
  };

  // Requisiten einer Figur in ihren lokalen Einheiten (pass 0 = dahinter, 1 = davor)
  proto._lifeProp = function (ctx, f, pass) {
    var st = this._st, L = st.L, a = f.act, ap = f.ap, yaw = f.yaw || 0, sy = Math.sin(yaw), cy = Math.cos(yaw);
    var sg = sy < 0 ? -1 : 1, i, x, f1, sc, sq, tx, ty, tipX, tipY, bend, side, ride, cxs, d;
    if (a === 'skate' && ap !== 'go' && pass === 1) {
      f1 = Math.cos(f.walk || 0) * 3 * (f.moveAmt || 0);
      for (i = -1; i <= 1; i += 2) {
        x = i * (f1 * sy + 7 * cy);
        ctx.beginPath(); ctx.moveTo(x - 6 * sg, 1.4); ctx.lineTo(x + 5 * sg, 1.4);
        ctx.quadraticCurveTo(x + 8.5 * sg, 1.4, x + 7.5 * sg, -1.6);
        ctx.lineCap = 'round'; ctx.lineWidth = 3.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
        ctx.lineWidth = 1.6; ctx.strokeStyle = '#e3ebf3'; ctx.stroke();
      }
    } else if (a === 'fish' && f.rod && ap !== 'go' && pass === 1 && L.holeX > 0) {
      // Rute von der rechten Hand bis über das Eisloch, Schnur hinein
      sc = L.s * f.k; sq = f.sq || 1;
      tx = (L.holeX - f.x) / (sc * (2 - sq));
      ty = (L.holeY - (f.gy + (f.bob || 0) - (f.lift || 0))) / (sc * sq);
      side = tx > 0 ? 1 : -1;
      bend = f.av || 0;
      tipX = tx - side * 4; tipY = f.ry - 24 + bend * 10;
      ctx.beginPath(); ctx.moveTo(f.rx, f.ry);
      ctx.quadraticCurveTo(f.rx + (tipX - f.rx) * 0.55, tipY - 6 - bend * 3, tipX, tipY);
      ctx.lineCap = 'round'; ctx.lineWidth = 3.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.lineWidth = 1.8; ctx.strokeStyle = WOOD; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(tipX + bend * side * 1.5, ty);
      ctx.lineWidth = 1; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.beginPath(); ctx.arc(tipX + bend * side * 0.8, tipY + (ty - tipY) * 0.6, 1.8, 0, TAU);
      ctx.fillStyle = BLADE; ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
    } else if (a === 'sled' && f.rider) {
      ride = ap === 'sit' || ap === 'ride' || (ap === 'stop' && f.apT < 0.4);
      d = ride ? 1 : (f.dir || 1);
      cxs = ride ? 0 : -d * 30;
      if (pass === 0) {
        // Schlitten: Sitzbrett und Kufen mit Bogen vorn
        rrect(ctx, cxs - 15, -3.5, 28, 4.5, 2);
        ctx.fillStyle = SLED; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cxs - 16 * d, 3.5); ctx.lineTo(cxs + 12 * d, 3.5);
        ctx.quadraticCurveTo(cxs + 19 * d, 3.5, cxs + 16 * d, -2.5);
        ctx.moveTo(cxs - 8, 0.8); ctx.lineTo(cxs - 8, 3.5); ctx.moveTo(cxs + 6, 0.8); ctx.lineTo(cxs + 6, 3.5);
        ctx.lineCap = 'round'; ctx.lineWidth = 3.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
        ctx.lineWidth = 1.6; ctx.strokeStyle = '#cfd8e3'; ctx.stroke();
      } else if (!ride) {
        ctx.beginPath(); ctx.moveTo(f.rx, f.ry); ctx.quadraticCurveTo((f.rx + cxs + d * 14) / 2, -4, cxs + d * 14, -2);
        ctx.lineWidth = 1.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
      }
    }
  };

  // Vor den Figuren: zappelnder Fisch, Papas Kakaobecher mit Dampf
  proto._drawLifeFront = function (ctx) {
    var st = this._st, sm = this._sm, lf = st.life, L = st.L, s, fo, p, x, y, da, k, rx, ry, sip, i, t, fig;
    if (!lf || !L) { return; }
    s = L.s; fo = lf.fo;
    this._drawBeer(ctx, true);
    if (fo.on) {
      p = Math.min(1, fo.t / 1.3);
      x = fo.x0 + fo.dir * 14 * s * Math.sin(Math.PI * p);
      y = fo.y0 - 44 * s * Math.sin(Math.PI * p);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((p < 0.5 ? -1.2 : 1.2) * fo.dir + Math.sin(fo.t * 30) * 0.35);
      ctx.scale(fo.dir * s, s);
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-11, -4.5); ctx.lineTo(-11, 4.5); ctx.closePath();
      ctx.fillStyle = FISH; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = OUTLINE; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 3.6, 0, 0, TAU);
      ctx.fillStyle = FISH; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(4, -0.8, 1, 0, TAU); ctx.fillStyle = COAL; ctx.fill();
      ctx.restore();
    }
    da = lf.da;
    if (da && da.k === 'bench' && da.mug && sm.state === 'life' && !sm.hidden && sm.on) {
      k = sm.s;
      fig = !!(this._fig && this._fig.ready);
      rx = (!fig && sm.rx != null) ? sm.rx : 18; ry = (!fig && sm.ry != null) ? sm.ry : -36;
      sip = da.sip > 0 ? Math.sin(Math.PI * da.sip) : 0;
      x = sm.x + rx * k * (sm.sqx || 1);
      y = sm.gy + (sm.bob || 0) + ry * k * (sm.sqy || 1) - sip * 9 * k;
      ctx.beginPath(); ctx.arc(x + 4.5 * k, y - 0.5 * k, Math.max(0.5, 2.6 * k), -Math.PI / 2, Math.PI / 2);
      ctx.lineWidth = 1.8; ctx.strokeStyle = OUTLINE; ctx.stroke();
      rrect(ctx, x - 4 * k, y - 5 * k, 8 * k, 9 * k, 1.5);
      ctx.fillStyle = MUG; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y - 5 * k, Math.max(0.5, 3.2 * k), Math.max(0.5, 1.1 * k), 0, 0, TAU);
      ctx.fillStyle = '#6b3e1f'; ctx.fill();
      // Dampf
      t = sm.t || 0;
      ctx.lineCap = 'round'; ctx.lineWidth = 1.6; ctx.strokeStyle = STEAM;
      for (i = 0; i < 2; i++) {
        ctx.globalAlpha = this._fade * (0.55 + 0.25 * Math.sin(t * 2 + i * 2));
        ctx.beginPath();
        ctx.moveTo(x - 1.5 * k + i * 3 * k, y - 7 * k);
        ctx.quadraticCurveTo(x - 4 * k + i * 3 * k + Math.sin(t * 3 + i) * 2 * k, y - 11 * k, x - 1.5 * k + i * 3 * k, y - 14 * k);
        ctx.quadraticCurveTo(x + 1 * k + i * 3 * k, y - 17 * k, x - 1 * k + i * 3 * k + Math.sin(t * 2.4 + i) * 2 * k, y - 20 * k);
        ctx.stroke();
      }
      ctx.globalAlpha = this._fade;
    }
  };

  /* ======================================================================
   * Werbeauftritt am Weihnachtsbanner (ddownload, mit dem Forenbetreiber abgestimmt)
   * Nach 1 min, dann alle 3–5 min Lesezeit springt der Schneemann auf den gut sichtbaren
   * Banner, poliert ihn (Glitzer, Lichterkette), tanzt, zeigt mit Pfeil und Schild darauf,
   * schaufelt den angesammelten Schnee herunter, wirbt mittendrin ein zweites Mal, winkt und
   * springt wieder herunter. Auf dem Banner sammelt sich Schnee (eigene Plattform _bn, nicht
   * in _plats, kein Ziel normaler Sprünge). Das Canvas hat pointer-events:none – der Banner
   * bleibt jederzeit klickbar.
   * ====================================================================== */
  var PROMO_SEL = 'img[src*="dd-christmas-logo-web.webp"]';
  var PROMO_FIRST = 60;     // frühestens nach 1 min Lesezeit
  var PROMO_IV0 = 180, PROMO_IV1 = 300;   // danach alle 3–5 min
  var PROMO_MAX = 70;       // Gesamtdauer höchstens 70 s (mit Schaufeln)
  var PROMO_REACH = 320;    // weiter weg: erst hinlaufen, dann springen
  var PH_POLISH = 5, PH_DANCE = 5.5, PH_POINT = 6.2, PH_BYE = 1.6, PH_PITCH = 5, PH_SHOVEL = 28;
  var BN_RATE = 0.06;       // zusätzlicher Schneezuwachs auf dem Banner (px/s), solange er sichtbar ist
  var PROMO_DE = ['Schneller laden? ↓', 'Frohes Laden! ↓'];
  var PROMO_EN = ['Faster downloads? ↓', 'Happy downloading! ↓'];
  var BULBS = ['#ff4d4d', '#ffd23f', '#4dc3ff', '#7de86a', '#ff8fe0'];

  // Punkt auf dem Rechteckrand (im Uhrzeigersinn ab oben links) und Richtung nach außen
  function rimAt(d, x0, y0, w, h, o) {
    if (d < w) { o.x = x0 + d; o.y = y0; o.a = -Math.PI / 2; }
    else if (d < w + h) { o.x = x0 + w; o.y = y0 + d - w; o.a = 0; }
    else if (d < 2 * w + h) { o.x = x0 + w - (d - w - h); o.y = y0 + h; o.a = Math.PI / 2; }
    else { o.x = x0; o.y = y0 + h - (d - 2 * w - h); o.a = Math.PI; }
    return o;
  }

  // Vierzackiges Funkeln
  function twinkle(ctx, x, y, r, rot) {
    var i, a, rr;
    ctx.beginPath();
    for (i = 0; i < 8; i++) {
      a = rot + i * Math.PI / 4;
      rr = (i % 2) ? r * 0.3 : r;
      if (i === 0) { ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      else { ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    }
    ctx.closePath();
    ctx.fillStyle = '#fffbe6'; ctx.fill();
    ctx.lineWidth = 0.9; ctx.strokeStyle = 'rgba(240,170,20,0.9)'; ctx.stroke();
  }

  // Musiknote (Achtel) mit Comic-Kontur
  function noteGlyph(ctx, x, y, k, col, rot) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
    ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.6, -0.4, 0, TAU);
    ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = 1.3; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3.2, -0.8); ctx.lineTo(3.2, -13); ctx.quadraticCurveTo(7.5, -10, 7, -5.5);
    ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }

  proto._promoClock = function () { return this._st ? this._st.t : this._pmT; };
  proto._promoDue = function () { return Math.max(PROMO_FIRST, this._st ? (this._st.pn || 0) : this._pmNext); };

  // Darf jetzt eine Show beginnen (ohne DOM-Zugriff)?
  proto._promoOk = function (force) {
    var sm = this._sm, st = this._st;
    if (this._pmOff || !this._mounted || !this._running || !sm.on || this._reduced || this._storm) { return false; }
    if (this._suppressed || this._typing || this._W < 600 || this._H < 300 || this._platHide > 0) { return false; }
    if (sm.hidden || sm.mode === 'air' || sm.can || (sm.drunk || 0) > 0.05) { return false; }
    if (sm.state !== 'move' && !(force && this._canBonk())) { return false; }
    if (this._storyBusy() || (st && (st.fly || st.ball || (st.life && st.life.da)))) { return false; }
    if (!force && this._promoClock() < this._promoDue()) { return false; }
    return true;
  };

  // Gedrosselte Prüfung (alle 2,5 s, DOM nur wenn fällig)
  proto._promoTick = function (dt) {
    if (!this._st && this._sm.on) { this._pmT += dt; }
    // Termin aus älteren Versionen (10–15 min) auf das kürzere Intervall begrenzen
    if (this._st && !this._pnFix) { this._pnFix = true; this._st.pn = Math.min(this._st.pn || 0, this._st.t + PROMO_IV1); }
    this._pmChk -= dt;
    if (this._pmChk > 0) { return; }
    this._pmChk = 2.5;
    try {
      if (this._promoOk(false)) { this._promoStart(false); }
    } catch (e) { this._promoFail(e, null); }
  };

  // Am besten sichtbaren, geladenen Banner suchen (oder null)
  proto._promoFind = function () {
    var list, i, img, r, W = this._W, H = this._H, top = this._ceil, s = this._sm.s, vh, vv, a, cx, hit, link;
    var best = null, bestA = 0;
    try { list = document.querySelectorAll(PROMO_SEL); } catch (e) { return null; }
    for (i = 0; i < list.length && i < 12; i++) {
      img = list[i];
      try {
        if (!img.complete || !(img.naturalWidth > 0)) { continue; }
        r = img.getBoundingClientRect();
      } catch (e2) { continue; }
      if (!r || !(r.width >= 200) || !(r.height >= 20)) { continue; }
      vh = (Math.min(r.right, W) - Math.max(r.left, 0)) / r.width;
      vv = (Math.min(r.bottom, H) - Math.max(r.top, top)) / r.height;
      if (!(vh >= 0.85) || !(vv >= 0.85)) { continue; }
      cx = (Math.max(r.left, 0) + Math.min(r.right, W)) / 2;
      // Platz über dem Banner für Schneemann und Schild, Oberkante über der Schneedecke
      if (r.top < top + 110 * s + 30 || r.top > H - this._hAt(cx) - 40) { continue; }
      a = vh * vv * r.width * r.height;
      if (a <= bestA) { continue; }
      // .lbContainer ist bei XenForo der Beitragsbereich (Lightbox-fähig), kein offenes Overlay
      if (closest(img, '.overlay-container, .menu, .p-navSticky, .fancybox-container, .lg-container')) { continue; }
      // Liegt der Banner wirklich obenauf (nicht verdeckt, nicht weggeclippt)?
      if (typeof document.elementFromPoint === 'function') {
        hit = null;
        try { hit = document.elementFromPoint(cx, r.top + Math.min(r.height * 0.5, 20)); } catch (e3) { hit = null; }
        link = closest(img, 'a');
        if (!hit || !(hit === img || (link && (hit === link || link.contains(hit))))) { continue; }
      }
      best = { img: img, r: r }; bestA = a;
    }
    return best;
  };

  proto._promoStart = function (force) {
    var sm = this._sm, st = this._st, b, pl, lang = '', n, pr, px, ex;
    if (this._promo || !this._promoOk(force)) { return false; }
    b = this._promoFind();
    if (!b) { return false; }
    pl = (this._bn && this._bn.el === b.img) ? this._bn : this._bnAdopt(b.img);
    this._setPlatRect(pl, b.r, window.pageXOffset || 0, window.pageYOffset || 0);
    pl.bh = b.r.height; pl.w0 = b.r.width;
    try { lang = String((document.documentElement && document.documentElement.lang) || '').toLowerCase(); } catch (e) { lang = ''; }
    n = st ? (st.pc || 0) : this._pmN;
    pr = this._promo = {
      pl: pl, img: b.img, ph: 'start', pt: 0, t: 0, ref: 0.25,
      txt: (lang.indexOf('de') === 0 ? PROMO_DE : PROMO_EN)[n % 2], tw: -1, tf: 0,
      txt2: (lang.indexOf('de') === 0 ? PROMO_DE : PROMO_EN)[(n + 1) % 2], sh: null, pitched: false, fin: false, acc: 0, lbx: 0,
      lp: 0, la: 0, gleam: -1, arrow: 0, spin: 0, px0: 0, fx: [], fxT: 0, rim: { x: 0, y: 0, a: 0 }
    };
    this._promoPos();
    px = pl.on ? this._promoPx() : -1;
    if (px < 0) { this._promo = null; return false; }
    // Nächster Termin (persistent, in allen Tabs gleich)
    if (st) { st.pn = st.t + rand(PROMO_IV0, PROMO_IV1); st.pc = n + 1; this._storySave(); }
    else { this._pmNext = this._pmT + rand(PROMO_IV0, PROMO_IV1); this._pmN = n + 1; }
    sm.rub = 0; sm.holdUp = 0; sm.wink = 0; sm.yawGoal = null;
    ex = pl.x + px;
    if (sm.mode === 'ground' && Math.abs(ex - sm.x) > PROMO_REACH) {
      if (sm.pile > 0) { this._leavePile(); }
      this._promoPh('walk');
      this._smState('promo');
    } else if (!this._promoJump()) {
      this._promoEnd(true);
      return false;
    }
    return true;
  };

  proto._promoPh = function (ph) { this._promo.ph = ph; this._promo.pt = 0; };

  // Landepunkt auf dem Banner (Abstand zur linken Kante) oder -1
  proto._promoPx = function () {
    var sm = this._sm, pl = this._promo.pl, lo, hi, a, b;
    lo = Math.max(0, -pl.x) + sm.reachB + 6;
    hi = Math.min(pl.w, this._W - pl.x) - sm.reachB - 6;
    if (!(hi >= lo)) { return -1; }
    a = Math.max(lo, pl.w * 0.2); b = Math.min(hi, pl.w * 0.8);
    if (b < a) { a = lo; b = hi; }
    return clamp(sm.x - pl.x, a, b);
  };

  // Sprung auf den Banner über das vorhandene Sprungsystem (crouch -> jump -> land)
  proto._promoJump = function () {
    var sm = this._sm, pl = this._promo.pl, px = this._promoPx(), ex;
    if (px < 0 || !pl.on || sm.mode === 'air') { return false; }
    if (sm.mode === 'ground' && sm.pile > 0) { this._leavePile(); }
    sm.jPl = pl; sm.jPx = px;
    ex = pl.x + px;
    if (Math.abs(ex - sm.x) > 4) { sm.dir = ex > sm.x ? 1 : -1; sm.flip = sm.dir; }
    this._smState('crouch');
    this._promoPh('jump');
    return true;
  };

  // Abgang: vom Banner auf den Boden springen
  proto._promoDown = function () {
    var sm = this._sm, lo = sm.reachF + 4, hi = this._W - sm.reachF - 4, gx;
    sm.rub = 0; sm.holdUp = 0; sm.wink = 0; sm.yawGoal = null;
    gx = sm.x + (sm.x < this._W / 2 ? 1 : -1) * rand(50, 100);
    sm.jPl = null; sm.jGx = hi > lo ? clamp(gx, lo, hi) : this._W / 2;
    sm.dir = sm.jGx >= sm.x ? 1 : -1; sm.flip = sm.dir;
    this._smState('crouch');
    this._promoPh('down');
  };

  // Show beenden. hard = Schneemann sofort auf den Boden (Resize, Overlay, bfcache …),
  // sonst fällt er mit dem normalen Mechanismus herunter.
  proto._promoEnd = function (hard) {
    var pr = this._promo, sm = this._sm, pl, lo, hi;
    if (!pr) { return; }
    this._promo = null;
    pl = pr.pl;
    if (!pl.bn) { pl.on = false; pl.visible = false; }
    sm.rub = 0; sm.holdUp = 0; sm.wink = 0; sm.yawGoal = null;
    if (sm.plat === pl || sm.jPl === pl) {
      if (hard) {
        sm.mode = 'ground'; sm.plat = null; sm.jPl = null; sm.vy = 0;
        lo = sm.reachF + 4; hi = this._W - sm.reachF - 4;
        sm.x = hi > lo ? clamp(sm.x, lo, hi) : this._W / 2;
        sm.gy = this._H - this._hAvg(sm.x, 12 * sm.s);
        this._smState('move');
      } else {
        this._smFall();
      }
    } else if (sm.state === 'promo') {
      if (sm.mode === 'air') { this._smFall(); } else { this._smState('move'); }
    }
  };

  // Sicherheitsnetz: Fehler schaltet nur den Werbeauftritt (für diesen Seitenaufruf) ab
  proto._promoFail = function (err, ctx) {
    var sm = this._sm;
    this._pmOff = true;
    try { this._promoEnd(true); } catch (e) {
      this._promo = null;
      sm.rub = 0; sm.holdUp = 0; sm.wink = 0; sm.yawGoal = null;
      if (sm.state === 'promo') { sm.state = 'move'; sm.stateT = 0; }
    }
    try {
      if (window.console && window.console.warn) { window.console.warn('Snowflakes: Werbeauftritt wegen eines Fehlers abgeschaltet.', err); }
    } catch (e2) { /* egal */ }
    if (ctx) {
      try { this._canvas.width = this._canvas.width; } catch (e3) { /* egal */ }
      this._needResize = true;
    }
  };

  // Banner-Rechteck: gedrosselt neu abfragen (beim Scrollen öfter), sonst nur Scroll-Ausgleich
  proto._promoPlace = function (dt) {
    var pr = this._promo, pl, img, W = this._W, H = this._H, r = null, vh, vv, bad = false;
    try {
      pl = pr.pl; img = pr.img;
      pr.ref -= dt;
      if (pr.ref <= 0) {
        pr.ref = (now() - this._scrollT < 300) ? 0.06 : 0.25;
        if (!isConnected(img) || !img.complete || !(img.naturalWidth > 0)) { bad = true; }
        else { r = img.getBoundingClientRect(); }
        if (!bad && r) {
          vh = r.width > 0 ? (Math.min(r.right, W) - Math.max(r.left, 0)) / r.width : 0;
          vv = r.height > 0 ? (Math.min(r.bottom, H) - Math.max(r.top, this._ceil)) / r.height : 0;
          // Layout geändert (Lazy-Loading, Umbruch) oder großteils aus dem Bild gescrollt
          if (Math.abs(r.width - pl.w0) > 3 || Math.abs(r.height - pl.bh) > 3 || !(vh >= 0.5) || !(vv >= 0.5)) { bad = true; }
          else { this._setPlatRect(pl, r, window.pageXOffset || 0, window.pageYOffset || 0); }
        }
        if (bad) { this._promoEnd(false); return; }
      }
      this._promoPos();
    } catch (e) { this._promoFail(e, null); }
  };

  proto._promoPos = function () {
    var pl = this._promo.pl, sx = window.pageXOffset || 0, sy = window.pageYOffset || 0, H = this._H;
    pl.x = pl.rx - (sx - pl.rsx); pl.y = pl.ry - (sy - pl.rsy);
    pl.cl = Math.max(0, pl.x); pl.cr = Math.min(this._W, pl.x + pl.w);
    pl.on = pl.visible && pl.cr - pl.cl >= 4 && pl.y > this._ceil + 2 && pl.y < H - 4;
  };

  // Hand (lokale Figur-Koordinaten der letzten Zeichnung) in Bildkoordinaten
  proto._promoHand = function (dx, dy) {
    var sm = this._sm, s = sm.s, fig = !!(this._fig && this._fig.ready);
    var hx = (!fig && sm.hx != null) ? sm.hx : dx * (sm.dir || 1), hy = (!fig && sm.hy != null) ? sm.hy : dy;
    var c = Math.cos(sm.tilt || 0), sn = Math.sin(sm.tilt || 0), lx = hx * s * (sm.sqx || 1), ly = hy * s * (sm.sqy || 1);
    return { x: sm.x + lx * c - ly * sn, y: sm.gy + (sm.bob || 0) + lx * sn + ly * c };
  };

  proto._promoFx = function (k, x, y, vx, vy, r) {
    var pr = this._promo;
    if (!pr || pr.fx.length >= 48) { return; }
    pr.fx.push({
      k: k, x: x, y: y, vx: vx, vy: vy, r: r, t: 0, life: k === 0 ? rand(0.45, 0.9) : rand(1.2, 1.7),
      rot: rand(0, TAU), c: BULBS[(Math.random() * BULBS.length) | 0]
    });
  };

  // Zustand 'promo' des Schneemanns (aus _updateSnowman); Rückgabe wie _storySm
  proto._promoSm = function (dt) {
    var pr = this._promo, sm = this._sm, s = sm.s, pl, t, px, dx, sp, p, hop;
    if (!pr) { this._smState('move'); return null; }
    pl = pr.pl; t = pr.pt;
    switch (pr.ph) {
      case 'walk':
        if (sm.mode !== 'ground') { this._promoEnd(false); return null; }
        px = pl.on ? this._promoPx() : -1;
        if (px < 0) { this._promoEnd(false); return null; }
        dx = pl.x + px - sm.x;
        if (Math.abs(dx) <= PROMO_REACH || t > 5) {
          if (!this._promoJump()) { this._promoEnd(false); }
          return { mv: 0 };
        }
        sp = sm.speed * 2.4;
        sm.dir = dx > 0 ? 1 : -1; sm.flip = sm.dir;
        sm.x += sm.dir * sp * dt;
        sm.walk += sp * dt / (5 * s);
        return { mv: 1, sa: -0.35, lean: 0.1, mouth: 'open', lx: sm.dir * 0.6, ly: -0.6 };

      case 'polish':
        // beugt sich vor und reibt mit dem Handschuh über die Bannerkante
        sm.yawGoal = -0.55;
        p = Math.min(1, t / 0.4, Math.max(0, PH_POLISH - t) / 0.4);
        sm.rub = p;
        sm.px = pr.px0 + Math.sin(t * 1.7) * 10 * s;
        return { mv: 0, lean: 0.17 * p * sm.dir, hr: 0.18 * p, lx: 0.5, ly: 1, eyes: (t % 1.6) < 0.5 ? 'happy' : null, mouth: 'smile' };

      case 'dance':
        // Hüpfen, Arm hoch, zwischendurch eine ganze Drehung
        hop = Math.abs(Math.sin(t * 6.2));
        if (t > 1.4 && t < 3) { pr.spin += dt * 6.4; sm.yawGoal = wrapA(pr.spin); }
        else { pr.spin = sm.yaw || 0; sm.yawGoal = Math.sin(t * 3.1) * 0.7; }
        sm.walk += dt * 9;
        return { mv: 0.6, hop: hop * 11 * s, sq: hop < 0.25 ? 0.9 : 1.04, wave: 1, eyes: 'happy', mouth: 'open', lean: Math.sin(t * 3.1) * 0.07 * sm.dir };

      case 'point':
        // zum Betrachter drehen, zwinkern, Schild hochhalten (Pfeil zeigt auf den Banner)
        sm.yawGoal = 0;
        sm.wink = (t > 0.6 && t < 1.5) ? 1 : 0;
        if (t > 1.5 && t < PH_POINT - 0.4) { sm.holdUp = Math.min(1, sm.holdUp + dt / 0.3); }
        else { sm.holdUp = Math.max(0, sm.holdUp - dt * 4); }
        return {
          mv: 0, eyes: (!sm.wink && t > 5) ? 'happy' : null, mouth: sm.wink ? 'smile' : 'open', lx: 0, ly: 0.15,
          brow: sm.wink ? 0.6 : 0.2, hop: (t > 0.6 && t < 0.9) ? Math.sin((t - 0.6) / 0.3 * Math.PI) * 5 * s : 0
        };

      case 'shovel':
        return this._promoShovelSm(dt);

      case 'pitch':
        // auf die Schaufel gestützt: zum Betrachter, zwinkern, zweites Schild hochhalten
        sm.yawGoal = 0;
        sm.wink = (t > 0.3 && t < 1.1) ? 1 : 0;
        if (t > 0.7 && t < PH_PITCH - 0.4) { sm.holdUp = Math.min(1, sm.holdUp + dt / 0.3); }
        else { sm.holdUp = Math.max(0, sm.holdUp - dt * 4); }
        return {
          mv: 0, sa: -0.9, lean: -0.05 * sm.dir, eyes: (!sm.wink && t > 3.5) ? 'happy' : null,
          mouth: sm.wink ? 'smile' : 'open', lx: 0, ly: 0.15, brow: sm.wink ? 0.6 : 0.2,
          hop: (t > 0.2 && t < 0.5) ? Math.sin((t - 0.2) / 0.3 * Math.PI) * 4 * s : 0
        };

      case 'bye':
        sm.yawGoal = 0; sm.wink = 0;
        sm.holdUp = Math.max(0, sm.holdUp - dt * 4);
        if (t >= PH_BYE) { this._promoDown(); return { mv: 0 }; }
        return { wave: 1, eyes: 'happy', mouth: 'open', lx: 0, ly: 0.2 };
    }
    return { mv: 0 };
  };

  // Ablauf, Abbruchbedingungen und Effekte (nach _updateSnowman)
  proto._updatePromo = function (dt) {
    var pr = this._promo, sm = this._sm, s = sm.s, pl, onB, i, f, h;
    if (!pr) { return; }
    pr.t += dt; pr.pt += dt;
    if (!sm.on || this._reduced) { this._promoEnd(true); return; }
    if (this._storm || this._typing || pr.t > PROMO_MAX || this._storyBusy()) { this._promoEnd(false); return; }
    pl = pr.pl;
    onB = sm.mode === 'plat' && sm.plat === pl;
    switch (pr.ph) {
      case 'walk':
        if (sm.state !== 'promo' || sm.mode !== 'ground') { this._promoEnd(false); return; }
        break;
      case 'jump':
        if (onB) {
          if (sm.state !== 'land') { pr.px0 = sm.px; this._promoPh('polish'); this._smState('promo'); }
        } else if ((sm.state !== 'crouch' && sm.state !== 'jump') || pr.pt > 4) {
          this._promoEnd(false); return;
        }
        break;
      case 'down':
        if (sm.mode === 'ground' || pr.pt > 4) { this._promoEnd(false); return; }
        break;
      default:
        if (!onB || sm.state !== 'promo') { this._promoEnd(false); return; }
        if (pr.ph === 'polish' && pr.pt >= PH_POLISH) { sm.rub = 0; pr.spin = sm.yaw || 0; this._promoPh('dance'); }
        else if (pr.ph === 'dance' && pr.pt >= PH_DANCE) { this._promoPh('point'); }
        else if (pr.ph === 'point' && pr.pt >= PH_POINT) {
          sm.wink = 0;
          if (!this._promoShovel()) { this._promoPh('bye'); }
        } else if (pr.ph === 'shovel') {
          pr.sh.t += dt;
          if (pr.sh.fk < 0 && !pr.pitched && (pr.sh.done || this._bnSum(pl) <= pr.sh.sum0 * 0.35)) {
            // kurz vor Schluss: noch einmal Werbung machen
            pr.pitched = true; pr.fin = pr.sh.done; pr.txt = pr.txt2; pr.tw = -1;
            this._promoPh('pitch');
          } else if ((pr.sh.done && pr.sh.fk < 0) || pr.sh.t > PH_SHOVEL) {
            this._promoPh('bye');
          }
        } else if (pr.ph === 'pitch' && pr.pt >= PH_PITCH) {
          sm.wink = 0;
          if (pr.fin) { this._promoPh('bye'); }
          else { pr.lbx = sm.px + pr.sh.dir * sm.reachF; this._promoPh('shovel'); }
        }
    }

    // Lichterkette rollt beim Polieren aus, leuchtet beim Tanzen und verlischt beim Zeigen
    if (pr.ph === 'polish' || pr.ph === 'dance' || ((pr.ph === 'point' || pr.ph === 'pitch') && pr.pt < 3)) {
      if (pr.ph === 'polish') { pr.lp = Math.min(1, pr.lp + dt / 1.8); } else { pr.lp = 1; }
      pr.la = Math.min(1, pr.la + dt * 3);
    } else {
      pr.la = Math.max(0, pr.la - dt * 1.5);
    }
    // Glanzstreif am Ende des Polierens
    if (pr.ph === 'polish' && pr.pt > PH_POLISH - 1 && pr.gleam < 0) { pr.gleam = 0; }
    if (pr.gleam >= 0 && pr.gleam < 1) { pr.gleam = Math.min(1, pr.gleam + dt / 0.9); }
    pr.arrow += ((pr.ph === 'point' || pr.ph === 'pitch' ? 1 : 0) - pr.arrow) * Math.min(1, dt * 6);

    // Glitzer, Noten, Sternchen (Koordinaten relativ zum Banner, scrollen mit)
    pr.fxT -= dt;
    if (pr.fxT <= 0) {
      pr.fxT = 0.2;
      if (pr.ph === 'polish' && sm.rub > 0.5) {
        pr.fxT = 0.07;
        h = this._promoHand(20, -5);
        this._promoFx(0, h.x - pl.x + rand(-4, 4), rand(-3, 6), rand(-15, 15), -rand(10, 30), rand(2.5, 4.5));
        if (Math.random() < 0.35) { this._promoFx(0, rand(0.05, 0.95) * pl.w, rand(0.1, 0.9) * pl.bh, 0, 0, rand(3, 5.5)); }
      } else if (pr.ph === 'dance') {
        pr.fxT = 0.33;
        this._promoFx(Math.random() < 0.7 ? 1 : 2, sm.x - pl.x + rand(-26, 26) * s, sm.gy - pl.y - rand(70, 95) * s,
          rand(-18, 18), -rand(28, 45), rand(4, 5.5));
      } else if (pr.ph === 'point' || pr.ph === 'pitch' || pr.ph === 'bye') {
        pr.fxT = 0.25;
        this._promoFx(0, rand(0.03, 0.97) * pl.w, rand(0.05, 0.95) * pl.bh, 0, 0, rand(3, 5));
      }
    }
    for (i = pr.fx.length - 1; i >= 0; i--) {
      f = pr.fx[i];
      f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += dt * 2;
      if (f.t >= f.life) { pr.fx.splice(i, 1); }
    }
  };

  /* ---------- Zeichnen ---------- */
  proto._drawPromo = function (ctx, front) {
    var pr = this._promo, pl = pr.pl, a = this._fade, i, f, k, g, gx;
    if (!pl.on || this._platHide > 0 || !(pl.w > 0) || !(pl.bh > 0)) { return; }
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (!front) {
      if (pr.la > 0.01 && pr.lp > 0.01) { this._promoLights(ctx, pr, a * pr.la); }
      if (pr.gleam >= 0 && pr.gleam < 1) {
        ctx.save();
        ctx.beginPath(); ctx.rect(pl.x, pl.y, pl.w, pl.bh); ctx.clip();
        gx = pl.x - 80 + pr.gleam * (pl.w + 160);
        g = ctx.createLinearGradient(gx - 70, pl.y, gx + 70, pl.y + pl.bh);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = a * Math.sin(Math.PI * pr.gleam);
        ctx.fillStyle = g;
        ctx.fillRect(pl.x, pl.y, pl.w, pl.bh);
        ctx.restore();
      }
      for (i = 0; i < pr.fx.length; i++) {
        f = pr.fx[i];
        if (f.k !== 0) { continue; }
        k = Math.sin(Math.PI * clamp(f.t / f.life, 0, 1));
        ctx.globalAlpha = a * k;
        twinkle(ctx, pl.x + f.x, pl.y + f.y, Math.max(0.5, f.r * k), f.rot);
      }
    } else {
      for (i = 0; i < pr.fx.length; i++) {
        f = pr.fx[i];
        if (f.k === 0) { continue; }
        ctx.globalAlpha = a * clamp((f.life - f.t) / 0.4, 0, 1) * clamp(f.t / 0.15, 0, 1);
        if (f.k === 1) { noteGlyph(ctx, pl.x + f.x, pl.y + f.y, Math.max(0.3, f.r / 4.5), f.c, Math.sin(f.rot) * 0.3); }
        else { star(ctx, pl.x + f.x, pl.y + f.y, Math.max(0.5, f.r), f.rot); }
      }
      if (pr.arrow > 0.01) { this._promoArrow(ctx, pr, a * pr.arrow); }
      if (this._sm.holdUp > 0.01) { this._promoSign(ctx, pr, a, this._sm.holdUp); }
    }
    ctx.restore();
  };

  // Bunte Lichterkette rund um den Banner (rollt im Uhrzeigersinn aus, Lämpchen blinken)
  proto._promoLights = function (ctx, pr, a) {
    var pl = pr.pl, x0 = pl.x - 2, y0 = pl.y - 2, w = pl.w + 4, h = pl.bh + 4, per = 2 * (w + h);
    var L = per * pr.lp, sp = Math.max(22, per / 110), o = pr.rim, i, d, bx, by, lit, col, ph = Math.floor(pr.t * 3);
    var cd = [w, w + h, 2 * w + h, per], cx = [x0 + w, x0 + w, x0, x0], cy = [y0, y0 + h, y0 + h, y0];
    // Kabel: bis zur aktuellen Länge um die Ecken
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (i = 0; i < 4; i++) {
      if (cd[i] <= L) { ctx.lineTo(cx[i], cy[i]); continue; }
      rimAt(L, x0, y0, w, h, o);
      ctx.lineTo(o.x, o.y);
      break;
    }
    ctx.lineWidth = 2.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.lineWidth = 1.2; ctx.strokeStyle = '#2f7a43'; ctx.stroke();
    // Lämpchen
    for (i = 0, d = sp * 0.5; d < L && i < 130; i++, d += sp) {
      rimAt(d, x0, y0, w, h, o);
      bx = o.x + Math.cos(o.a) * 4; by = o.y + Math.sin(o.a) * 4;
      lit = ((i + ph) % 3) !== 0;
      col = BULBS[i % BULBS.length];
      if (lit) {
        ctx.globalAlpha = a * 0.3;
        ctx.beginPath(); ctx.arc(bx, by, 7.5, 0, TAU);
        ctx.fillStyle = col; ctx.fill();
      }
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.ellipse(bx, by, 3.9, 2.7, o.a, 0, TAU);
      ctx.fillStyle = col; ctx.fill();
      if (!lit) { ctx.fillStyle = 'rgba(20,24,32,0.45)'; ctx.fill(); }
      ctx.lineWidth = 1.1; ctx.strokeStyle = OUTLINE; ctx.stroke();
    }
  };

  // Großer Comic-Pfeil, der von oben auf den Banner zeigt (wippt)
  proto._promoArrow = function (ctx, pr, a) {
    var pl = pr.pl, sm = this._sm, k = clamp(sm.s / 0.82, 0.75, 1.1), L = 52 * k, sw = 7 * k, hw = 17 * k, hl = 20 * k;
    var side = sm.px < pl.w / 2 ? 1 : -1, x, tip, sc = 0.6 + 0.4 * clamp(pr.arrow, 0, 1);
    x = pl.x + sm.px + side * Math.max(80 * k, pl.w * 0.25);
    x = clamp(x, pl.cl + hw + 4, Math.max(pl.cl + hw + 4, pl.cr - hw - 4));
    tip = pl.y + 4 + Math.sin(pr.t * 7) * 5 * k;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, tip);
    ctx.scale(sc, sc);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-hw, -hl); ctx.lineTo(-sw, -hl); ctx.lineTo(-sw, -L);
    ctx.lineTo(sw, -L); ctx.lineTo(sw, -hl); ctx.lineTo(hw, -hl);
    ctx.closePath();
    ctx.fillStyle = '#e8322b'; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-sw * 0.4, -L + 5 * k); ctx.lineTo(-sw * 0.4, -hl - 3 * k);
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
    ctx.restore();
  };

  // Holzschild am Stiel, hochgehalten mit der linken Hand
  proto._promoSign = function (ctx, pr, a, p) {
    var sm = this._sm, W = this._W, k = clamp(sm.s / 0.82, 0.8, 1.1), fs = Math.round(clamp(15 * k, 13, 15));
    var pad = 10 * k, h, w, hd, cx, cy, sc, fit;
    ctx.font = 'bold ' + fs + 'px "Trebuchet MS", Verdana, Arial, sans-serif';
    if (pr.tw < 0 || pr.tf !== fs) { pr.tw = ctx.measureText(pr.txt).width || pr.txt.length * fs * 0.6; pr.tf = fs; }
    w = pr.tw + pad * 2; h = fs + 12 * k;
    fit = Math.min(1, (W - 8) / w);   // Text muss ins Bild passen
    hd = this._promoHand(14, -84);
    cx = clamp(hd.x, w * fit / 2 + 4, Math.max(w * fit / 2 + 4, W - w * fit / 2 - 4));
    cy = Math.max(this._ceil + 4 + h / 2, hd.y - 14 * k - h / 2);
    sc = (p < 1 ? 0.55 + 0.45 * p + Math.sin(p * Math.PI) * 0.15 : 1) * fit;
    ctx.globalAlpha = a * Math.min(1, p * 1.5);
    // Stiel
    ctx.beginPath(); ctx.moveTo(hd.x, hd.y + 3); ctx.lineTo(cx, cy + h * sc / 2);
    ctx.lineWidth = 5; ctx.strokeStyle = OUTLINE; ctx.stroke();
    ctx.lineWidth = 2.8; ctx.strokeStyle = HANDLE; ctx.stroke();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(pr.t * 2.4) * 0.04);
    ctx.scale(Math.max(0.05, sc), Math.max(0.05, sc));
    rrect(ctx, -w / 2, -h / 2, w, h, 4 * k);
    ctx.fillStyle = '#b9824a'; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = OUTLINE; ctx.stroke();
    // Bretterfuge, Maserung, Nägel
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 3, 0.5); ctx.lineTo(w / 2 - 3, 0.5);
    ctx.moveTo(-w / 2 + 8 * k, -h / 2 + 4 * k); ctx.quadraticCurveTo(-w / 4, -h / 2 + 7 * k, 0, -h / 2 + 4.5 * k);
    ctx.moveTo(w / 6, h / 2 - 4 * k); ctx.quadraticCurveTo(w / 3, h / 2 - 7 * k, w / 2 - 8 * k, h / 2 - 4.5 * k);
    ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(95,55,20,0.5)'; ctx.stroke();
    ctx.beginPath();
    ctx.arc(-w / 2 + 5 * k, -h / 2 + 5 * k, Math.max(0.5, 1.4 * k), 0, TAU);
    ctx.arc(w / 2 - 5 * k, -h / 2 + 5 * k, Math.max(0.5, 1.4 * k), 0, TAU);
    ctx.fillStyle = '#5b4632'; ctx.fill();
    // Schrift: hell mit dunkler Kontur (gut lesbar auf Holz)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.2; ctx.strokeStyle = OUTLINE;
    ctx.strokeText(pr.txt, 0, 1);
    ctx.fillStyle = '#fff6dc';
    ctx.fillText(pr.txt, 0, 1);
    ctx.restore();
  };

  /* ---------- Schnee auf dem Banner ---------- */
  proto._bnAdopt = function (img) {
    var pl = new Plat(img);
    pl.bn = true;
    this._bn = pl; this._bnRef = 0;
    return pl;
  };

  // Banner suchen (gedrosselt): geladen, groß genug, wenigstens teilweise im Bild
  proto._bnScan = function () {
    var list, i, img, r, W = this._W, H = this._H, best = null, bestA = 0, a;
    if (this._promo) { return; }
    try { list = document.querySelectorAll(PROMO_SEL); } catch (e) { return; }
    for (i = 0; i < list.length && i < 12; i++) {
      img = list[i];
      try {
        if (!img.complete || !(img.naturalWidth > 0)) { continue; }
        r = img.getBoundingClientRect();
      } catch (e2) { continue; }
      if (!r || !(r.width >= 200) || !(r.height >= 20)) { continue; }
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) { continue; }
      if (closest(img, '.overlay-container, .menu, .p-navSticky, .fancybox-container, .lg-container')) { continue; }
      a = (Math.min(r.right, W) - Math.max(r.left, 0)) * (Math.min(r.bottom, H) - Math.max(r.top, 0));
      if (img === (this._bn && this._bn.el)) { a *= 1.5; }   // beim bisherigen bleiben
      if (a > bestA) { best = img; bestA = a; }
    }
    if (best && (!this._bn || this._bn.el !== best)) { this._bnAdopt(best); }
  };

  // Pro Frame (nach _placePlats): Lage nachführen, in die Liste sichtbarer Kästen aufnehmen
  // (Flocken landen, Schnee setzt sich, wird gezeichnet) und langsam zusätzlich anwachsen lassen
  proto._bnTrack = function (dt) {
    var pl, sx, sy, img;
    if (this._pmOff || this._reduced) { this._bn = null; return; }
    this._bnChk -= dt;
    if (this._bnChk <= 0) { this._bnChk = 2; this._bnScan(); }
    pl = this._bn;
    if (!pl) { return; }
    sx = window.pageXOffset || 0; sy = window.pageYOffset || 0;
    this._bnRef -= dt;
    if (this._bnRef <= 0) {
      this._bnRef = (now() - this._scrollT < 300) ? 0.06 : 0.25;
      img = pl.el;
      if (!isConnected(img) || !img.complete || !(img.naturalWidth > 0)) {
        if (!this._promo) { this._bn = null; }
        return;
      }
      this._setPlatRect(pl, img.getBoundingClientRect(), sx, sy);
    }
    pl.x = pl.rx - (sx - pl.rsx); pl.y = pl.ry - (sy - pl.rsy);
    pl.cl = Math.max(0, pl.x); pl.cr = Math.min(this._W, pl.x + pl.w);
    pl.on = pl.visible && pl.cr - pl.cl >= 4 && pl.y > this._ceil + 2 && pl.y < this._H - 4;
    if (!pl.on) { return; }
    this._vis[this._nVis++] = pl;
    if (this._storm || !this._sm.on) { return; }
    this._bnAcc += dt;
    if (this._bnAcc >= 0.35) {
      this._bnAcc = 0;
      this._depositPlat(pl, pl.x + rand(0.03, 0.97) * pl.w, BN_RATE * 0.35 * pl.w * rand(0.5, 1.5), rand(8, 18));
    }
  };

  proto._bnSum = function (pl) {
    var h = pl.h, i, t = 0;
    if (!h) { return 0; }
    for (i = 0; i < pl.n; i++) { t += h[i]; }
    return t * pl.cw;
  };

  // Schaufeln vorbereiten: erst zur näheren Kante, dann einmal ganz hinüber
  proto._promoShovel = function () {
    var pr = this._promo, sm = this._sm, pl = pr.pl, lo, hi, sum, dir, dist;
    if (!pl.h) { return false; }
    sum = this._bnSum(pl);
    if (sum < pl.w * 1.2) { return false; }   // kaum Schnee: nichts zu schaufeln
    lo = Math.max(0, -pl.x) + sm.reachB + 6;
    hi = Math.min(pl.w, this._W - pl.x) - sm.reachB - 6;
    if (!(hi > lo + 20)) { return false; }
    dir = (sm.px - lo) < (hi - sm.px) ? -1 : 1;
    dist = (dir < 0 ? sm.px - lo : hi - sm.px) + (hi - lo);
    sm.holdUp = 0; sm.rub = 0; sm.yawGoal = null;
    sm.dir = dir; sm.flip = dir;
    pr.sh = { dir: dir, leg: 0, sp: clamp(dist / 9, 60, 200), fk: -1, thrown: false, ft: 0, t: 0, done: false, sum0: sum, et: -1 };
    pr.acc = 0; pr.lbx = sm.px + dir * sm.reachF;
    this._promoPh('shovel');
    return true;
  };

  // Schaufelkante streicht über die Spalten (Banner-Koordinaten)
  proto._promoScrape = function () {
    var pr = this._promo, sm = this._sm, pl = pr.pl, h = pl.h, bx, a, b, i0, i1, i, e, got = 0;
    if (!h) { return; }
    bx = sm.px + sm.dir * sm.reachF;
    a = Math.min(pr.lbx, bx); b = Math.max(pr.lbx, bx);
    pr.lbx = bx;
    i0 = Math.max(0, Math.floor(a / pl.cw)); i1 = Math.min(pl.n - 1, Math.floor(b / pl.cw));
    for (i = i0; i <= i1; i++) {
      e = h[i];
      if (e > 0.15) { e *= 0.92; h[i] -= e; got += e; }
    }
    pr.acc += got * pl.cw;
  };

  // Gesammelten Schnee seitlich vom Banner werfen (fällt hinunter, landet nicht wieder darauf)
  proto._promoToss = function () {
    var pr = this._promo, sm = this._sm, s = sm.s, pl = pr.pl, total = pr.acc, n, each, i, p, ox, oy;
    pr.acc = 0;
    if (total <= 0.5) { return; }
    n = clamp(Math.round(total / 120), 2, 8);
    each = total / n;
    ox = sm.x + sm.dir * (sm.reachF + 4); oy = pl.y - 10 * s;
    for (i = 0; i < n; i++) {
      p = this._dropChunk(ox + rand(-5, 5), oy + rand(-4, 4), each, false, false,
        sm.dir * rand(80, 190), -rand(160, 260));
      if (!p) { break; }
      p.skip = pl; p.vr = rand(-7, 7);
    }
    this._puff(ox, oy, 4, 7);
  };

  proto._promoShovelSm = function (dt) {
    var pr = this._promo, sm = this._sm, s = sm.s, pl = pr.pl, sh = pr.sh, lo, hi, goal, dx, p;
    if (!sh) { this._promoPh('bye'); return { mv: 0 }; }
    sm.yawGoal = null; sm.holdUp = Math.max(0, sm.holdUp - dt * 4);
    // Wurf (Schaufel hoch, Schnee fliegt)
    if (sh.fk >= 0) {
      sh.fk += dt; p = Math.min(1, sh.fk / 0.5);
      if (!sh.thrown && p >= 0.45) { sh.thrown = true; this._promoToss(); }
      if (p >= 1) { sh.fk = -1; }
      return {
        mv: 0, sa: -1.9 * Math.sin(Math.PI * p), lean: -0.12 * Math.sin(Math.PI * p),
        eyes: p > 0.25 && p < 0.6 ? 'squeeze' : null, mouth: 'o'
      };
    }
    if (sh.done) { return { mv: 0, sa: -0.5, eyes: 'happy', mouth: 'smile' }; }
    lo = Math.max(0, -pl.x) + sm.reachB + 6;
    hi = Math.min(pl.w, this._W - pl.x) - sm.reachB - 6;
    if (!(hi > lo)) { sh.done = true; return { mv: 0 }; }
    sm.dir = sh.dir; sm.flip = sm.dir;
    goal = sh.dir > 0 ? hi : lo;
    dx = goal - sm.px;
    if (Math.abs(dx) <= sh.sp * dt + 0.5) {
      sm.px = goal;
      this._promoScrape();
      // Rest einmal über die Kante werfen, dann weiter (nicht auf Neuschnee warten)
      if (pr.acc > 1 && sh.et !== sh.leg) { sh.et = sh.leg; sh.fk = 0; sh.thrown = false; return { mv: 0 }; }
      pr.acc = 0;
      if (sh.leg === 0) {
        sh.leg = 1; sh.dir = -sh.dir; sm.dir = sh.dir; sm.flip = sm.dir;
        pr.lbx = sm.px + sm.dir * sm.reachF;
      } else {
        sh.done = true;
      }
      return { mv: 0, sa: -0.35, mouth: 'smile' };
    }
    sm.px += sh.dir * sh.sp * dt;
    sm.walk += sh.sp * dt / (5 * s);
    this._promoScrape();
    sh.ft += dt;
    if (sh.ft > 1.1 && pr.acc > 8) { sh.ft = 0; sh.fk = 0; sh.thrown = false; }
    return { mv: 1, sa: 0, lean: 0.08 * sm.dir, mouth: 'smile', eyes: (sh.t % 2.4) < 0.4 ? 'squeeze' : null };
  };

  proto._promoStats = function () {
    var pr = this._promo, sm = this._sm, d;
    if (this._pmOff) { return 'aus'; }
    if (pr) { return 'Phase ' + pr.ph + ' (' + Math.round(pr.t) + ' s), Bannerschnee ' + Math.round(this._bnSum(pr.pl) / Math.max(1, pr.pl.w) * 10) / 10 + ' px'; }
    if (!sm.on || this._reduced) { return 'aus'; }
    if (this._W < 600) { return 'aus (Fenster schmaler als 600 px)'; }
    d = this._promoDue() - this._promoClock();
    if (d > 0) { return 'bereit in ' + Math.ceil(d / 60) + ' min'; }
    return 'fällig (wartet auf sichtbaren Banner)';
  };

  /* ======================================================================
   * Öffentliche API (kompatibel zu hcodes/snowflakes)
   * ====================================================================== */
  proto.start = function () {
    if (this._dead || this._destroyed) { return this; }
    this._stopped = false;
    this._applyVisibility();
    return this;
  };

  proto.stop = function () {
    if (this._dead || this._destroyed) { return this; }
    this._stopped = true;
    this._applyVisibility();
    return this;
  };

  proto.show = function () {
    if (this._dead || this._destroyed) { return this; }
    this._hidden = false;
    this._applyVisibility();
    return this;
  };

  proto.hide = function () {
    if (this._dead || this._destroyed) { return this; }
    this._hidden = true;
    this._applyVisibility();
    return this;
  };

  proto.destroy = function () {
    if (this._destroyed) { return; }
    var m = this._mq, i;
    if (this._mounted && !this._dead) { this._saveSnow(); }
    this._destroyed = true;
    this._running = false;
    if (this._raf) { window.cancelAnimationFrame(this._raf); this._raf = 0; }
    if (this._resizeRaf) { window.cancelAnimationFrame(this._resizeRaf); this._resizeRaf = 0; }
    if (this._waiting) {
      document.removeEventListener('DOMContentLoaded', this._onReady, false);
      this._waiting = false;
    }
    if (this._mounted) {
      document.removeEventListener('DOMContentLoaded', this._onDomDone, false);
      window.removeEventListener('resize', this._onResize, false);
      window.removeEventListener('pagehide', this._onPageHide, false);
      window.removeEventListener('pageshow', this._onPageShow, false);
      window.removeEventListener('storage', this._onStorage, false);
      document.removeEventListener('focusin', this._onFocusIn, false);
      document.removeEventListener('focusout', this._onFocusOut, false);
      if (window.visualViewport && window.visualViewport.removeEventListener) {
        window.visualViewport.removeEventListener('resize', this._onResize, false);
      }
      if (this._pmq) {
        if (this._pmq.removeEventListener) { this._pmq.removeEventListener('change', this._onResize); }
        else if (this._pmq.removeListener) { this._pmq.removeListener(this._onResize); }
      }
      this._unwatchDpr();
      document.removeEventListener('visibilitychange', this._onVis, false);
      document.removeEventListener('scroll', this._onScroll, true);
      document.removeEventListener('mousemove', this._onMouse, false);
      if (m) {
        if (m.removeEventListener) { m.removeEventListener('change', this._onMotion); }
        else if (m.removeListener) { m.removeListener(this._onMotion); }
      }
      if (this._canvas && this._canvas.parentNode) { this._canvas.parentNode.removeChild(this._canvas); }
      Toggle.detach(this);
    }
    i = instances.indexOf(this);
    if (i >= 0) { instances.splice(i, 1); }
    if (!instances.length) { Toggle.unbind(); }
    this._mounted = false;
    this._mq = null; this._pmq = null;
    this._canvas = null; this._ctx = null;
    this._flakes = []; this._active = 0;
    this._h = null; this._n = 0;
    this._spr = []; this._parts = []; this._glit = [];
    this._plats = []; this._vis = []; this._nVis = 0; this._plMap = null; this._nestMap = null;
    this._sm.plat = null; this._sm.jPl = null; this._sm.on = false;
    this._promo = null; this._pmOff = true; this._bn = null;
    this._debug.onFrame = null;
    if (this._fig && this._fig.img) { this._fig.img.onload = null; this._fig.img.onerror = null; }
    this._fig = null;
  };

  /* ======================================================================
   * Debug-Methoden (nur für die Vorschau / Tests)
   * ====================================================================== */
  proto._setCount = function (n) {
    if (this._destroyed) { return; }
    this._countOverride = (n === null || n === undefined || n === '') ? null : clamp(Math.round(num(n, 0)), 0, 800);
    if (this._mounted) { this._setupFlakes(false); }
  };

  proto._setSnowman = function (on) {
    if (this._destroyed) { return; }
    this._snowmanOn = !!on;
    if (this._mounted) {
      if (this._sm.pile > 0 && this._sm.mode === 'ground') { this._leavePile(); }
      this._promoEnd(true);
      this._initSnowman(false);
      if (this._reduced) { this._prepareStatic(); }
      if (!this._running && this._isVisible()) { this._draw(); }
    }
  };

  proto._resetSnow = function () {
    var i, j, pl;
    storeSet(STORE_SNOW, null);
    if (!this._h) { return; }
    this._initialLayer();
    for (i = 0; i < this._parts.length; i++) { this._parts[i].alive = false; }
    for (i = 0; i < this._plats.length; i++) {
      pl = this._plats[i];
      if (pl.h) { for (j = 0; j < pl.n; j++) { pl.h[j] = 0; } }
      pl.hMax = 0; pl.wob = 0; pl.wobHit = false;
    }
    this._sm.pile = 0; this._sm.hatSnow = 0;
    if (this._reduced) { this._prepareStatic(); }
    if (!this._running && this._isVisible()) { this._draw(); }
  };

  proto._fillSnow = function (frac) {
    var h = this._h, i, f = clamp(num(frac, 0.6), 0, 1), ph = rand(0, TAU), j, pl;
    if (!h) { return; }
    for (i = 0; i < this._n; i++) {
      h[i] = Math.min(this._maxH, this._maxH * f * (0.75 + 0.15 * Math.sin(i * 0.05 + ph) + 0.1 * Math.sin(i * 0.17 + ph * 2)));
    }
    for (i = 0; i < this._plats.length; i++) {
      pl = this._plats[i];
      if (pl.h) { for (j = 0; j < pl.n; j++) { pl.h[j] = this._capMax * f * (0.8 + 0.2 * Math.sin(j * 0.3 + ph)); } }
    }
    this._calcMax();
    if (!this._running && this._isVisible()) { this._draw(); }
  };

  proto._trigger = function (name, arg) {
    var sm = this._sm, i, pl, ok = false, st = this._st;
    if (!this._mounted || this._destroyed || this._reduced) { return false; }
    switch (name) {
      case 'jump':
        if (sm.on && sm.mode !== 'air' && this._platOn) {
          if (sm.mode === 'ground' && sm.pile > 0) { this._leavePile(); }
          ok = this._smJumpFrom();
        }
        break;
      case 'bonk':
        ok = this._planBonk(true);
        break;
      case 'tongue':
      case 'sneeze':
      case 'wave':
        if (sm.on && this._canBonk()) { this._smState(name); ok = true; }
        break;
      case 'storm':
        if (!this._storm) { ok = this._startStorm(); }
        break;
      case 'doghouse':
        // Hund geht in seine Hütte; _trigger('doghouse', 'fast') = kurze Liege-/Schlafzeit zum Testen
        if (st && st.dogE && st.t >= T_HOUSE && st.L && st.L.houseX > 0) {
          if (st.dogE.kn) { this._kennelExit(st.dogE, true); }
          st.dogE.kn = { ph: 'go', t: 0, dur: 0, z: 0, look: 0, fast: arg === 'fast' }; st.dogE.inH = 0; ok = true;
        }
        break;
      case 'story':
        // Lesezeit setzen (Sekunden), z. B. _trigger('story', 1800)
        if (st) {
          st.t = Math.max(0, num(arg, 0)); st.uns = 0;
          st.b = Math.min(st.b, this._storyNeed());
          if (st.t < T_DOG) { st.dog = 0; st.dogE = null; }
          if (st.t < T_RESCUE) { st.w = 0; st.k = 0; st.folk = []; }
          else if (st.t >= T_LOVE && st.w === 0) { st.w = 1; }
          if (st.t < T_WED && st.w === 2) { st.w = 1; st.k = 0; st.folk = []; }
          if (st.t >= T_KID1 && st.w < 2) { st.w = 2; st.wt = st.t - 4000; }
          if (st.t < T_KID2 && st.k > 1) { st.k = 1; this._folkDrop('kid1'); }
          if (st.t < T_KID1 && st.k > 0) { st.k = 0; this._folkDrop('kid0'); this._folkDrop('kid1'); }
          st.mound = null; st.wed = null; st.birth = null; st.cool = 2;
          st.pn = Math.min(st.pn || 0, st.t + PROMO_IV1);   // Werbeauftritt nicht ewig aufschieben
          this._extReset();
          // laufende Familienszenen sauber abbrechen (sonst bleiben Frau/Kind eingefroren)
          for (i = 0; i < st.folk.length; i++) {
            pl = st.folk[i];
            pl.ctl = false; pl.hop = 0; pl.hopT = 0; pl.lean = 0; pl.reach = 0; pl.ringR = false; pl.yawGoal = null;
          }
          sm.reach = 0; sm.ringR = false; sm.yawGoal = null;
          st.fly = null; st.ball = null;
          // laufende Story-Aktion abbrechen (ihre Daten sind gerade zurückgesetzt)
          if (STORY_ST[sm.state] && sm.mode === 'ground') { this._smState('move'); }
          this._storyWrite();
          ok = true;
        }
        break;
      case 'home':
        if (st) { st.homeT = 0; st.cool = 0; ok = true; }
        break;
      case 'play':
        if (st) { st.playT = 0; st.cool = 0; ok = true; }
        break;
      case 'mail':
        if (st) { st.mail = true; st.mailT = 0; st.cool = 0; ok = true; }
        break;
      case 'rescue':
        if (st && st.w === 0 && !st.mound) { st.t = Math.max(st.t, T_RESCUE); st.b = IG_BLOCKS; st.cool = 0; ok = true; }
        break;
      case 'wedding':
        if (st && st.w < 2 && !st.wed) { st.t = Math.max(st.t, T_WED); st.w = 1; st.visitT = 0; ok = true; }
        break;
      case 'baby':
        if (st && st.k < 2 && !st.birth) {
          st.t = Math.max(st.t, st.k ? T_KID2 : T_KID1);
          if (st.w < 2) { st.w = 2; st.wt = st.t - 4000; }
          st.cool = 0; ok = true;
        }
        break;
      case 'mini':
      case 'fight':
      case 'photo':
      case 'love':
      case 'robin':
        ok = this._extForce(name);
        break;
      case 'pond':
        // Teich sofort freilegen; _trigger('pond', 'scene') spielt die Szene mit Papa ab
        ok = this._lifeForcePond(arg === 'scene');
        break;
      case 'act':
        // Aktivität erzwingen: fish | skate | sled | angel | build | ball | bird | idle (Familie), bench | fix | look | beer (Papa)
        ok = this._lifeForce(arg);
        break;
      case 'beer':
        // Papa trinkt sofort ein einzelnes Bier
        ok = this._lifeForce('beer');
        break;
      case 'sixpack':
        // Sixpack-Gelage sofort; _trigger('sixpack', 'sleep' | 'sing') erzwingt den Ausgang
        ok = this._lifeForce('six', arg);
        break;
      case 'valentine':
        if (st) { this._debug.clock = '2027-02-14T12:00:00'; this._storyClock(); ok = this._extForce('love'); }
        break;
      case 'newyear':
        if (st) { this._debug.clock = '2026-12-31T23:50:00'; this._storyClock(); ok = true; }
        break;
      case 'bannersnow':
        // Test: Schnee auf dem Banner sofort auffüllen
        if (this._bn && this._bn.h) {
          for (i = 0; i < this._bn.n; i++) { this._bn.h[i] = Math.min(this._capMax * 0.65, rand(6, 11)); }
          ok = true;
        }
        break;
      case 'promo':
        // Werbeauftritt am Weihnachtsbanner sofort (nur wenn ein Banner gut sichtbar ist)
        ok = !this._promo && !this._pmOff && this._promoStart(true);
        break;
      case 'slide':
        for (i = 0; i < this._nVis; i++) {
          pl = this._vis[i];
          if (pl.wob > 0 || pl.hMax < 2) { continue; }
          pl.wob = 0.7; pl.wobHit = false; pl.wobSide = Math.random() < 0.5 ? -1 : 1;
          if (pl.wobSide < 0) { pl.wobA = 0; pl.wobB = Math.min(pl.n - 1, 7); }
          else { pl.wobA = Math.max(0, pl.n - 8); pl.wobB = pl.n - 1; }
          ok = true;
        }
        break;
    }
    return ok;
  };

  proto._getStats = function () {
    var sm = this._sm;
    return {
      flakes: this._active,
      columns: this._n,
      maxHeight: Math.round(this._hMax),
      limit: Math.round(this._maxH),
      pile: Math.round(sm.pile),
      state: sm.on ? sm.mode + '/' + sm.state : 'aus',
      wind: Math.round(this._wind),
      platforms: this._plats.length,
      visiblePlatforms: this._nVis,
      running: this._running,
      reducedMotion: this._reduced,
      storm: this._storm ? Math.round(this._storm.t * 10) / 10 + ' s' : 'nein',
      life: this._st ? this._lifeStats() : 'aus',
      promo: this._promoStats(),
      story: this._st ? Math.round(this._st.t) + ' s, Blöcke ' + this._st.b + ', Hund ' + (this._st.dogE ? (this._st.dogE.kn ? 'Hütte/' + this._st.dogE.kn.ph : this._st.dogE.st) : '-') + ', Frau ' + this._st.w + ', Kinder ' + this._st.k + (this._st.wed ? ', Hochzeit ' + this._st.wed.ph : '') + (this._st.birth ? ', Geburt ' + this._st.birth.ph : '') + (this._st.ev ? ', Ereignis ' + this._st.ev.k + '/' + this._st.ev.ph : '') + (this._st.mini ? ', Mini' : '') : 'aus'
    };
  };

  window.Snowflakes = Snowflakes;
  if (typeof module === 'object' && module && typeof module.exports === 'object') {
    module.exports = Snowflakes;
  }
})(typeof window !== 'undefined' ? window : undefined, typeof document !== 'undefined' ? document : undefined);
