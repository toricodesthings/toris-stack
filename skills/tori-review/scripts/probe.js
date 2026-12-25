// Tori Review probe. Runs inside the page: no imports, one function expression.
// measure.mjs evaluates it with the registry thresholds (opts.t, from tori-design/rules.md). With the Playwright MCP
// instead, print it with `node measure.mjs --probe` (thresholds included) and call browser_evaluate with
//   () => (<that output>)({ mode: "audit" })
// Modes: audit · pixel-contrast (after audit, with its screenshot) · discover · focus-state · cls · boxes · record-start / record-stop (wrap one interaction) · interrupt-arm / interrupt-check · focus-baseline / focus-check · reduced.
// Every finding is evidence with a measured value; the reviewer judges it in context.
(opts = {}) => {
  const mode = opts.mode || "audit";
  const touch = !!opts.touch;
  const root = (opts.scope && document.querySelector(opts.scope)) || document.body;
  // Thresholds come from the registry; a missing one is a bug, never a silent default.
  const T = (id, key) => {
    const v = opts.t?.[id]?.[key];
    if (typeof v !== "number") throw new Error(`probe: no threshold ${key} for ${id}; run it through measure.mjs`);
    return v;
  };

  // ---------- helpers ----------
  const cs = (el, pseudo) => getComputedStyle(el, pseudo);
  const num = (v) => parseFloat(v) || 0;
  const rootScale = num(cs(document.documentElement).fontSize) / 16 || 1;
  const INTERACTIVE =
    'a[href],button,input:not([type=hidden]),select,textarea,summary,label[for],[role=button],[role=link],[role=tab],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio],[role=switch],[role=checkbox],[role=radio],[role=option],[role=slider],[tabindex]:not([tabindex="-1"])';
  const sel = (el) => {
    if (!el || el.nodeType !== 1) return "";
    const parts = [];
    for (let e = el, i = 0; e && e.nodeType === 1 && i < 4 && e !== document.body; e = e.parentElement, i++) {
      let s = e.tagName.toLowerCase();
      if (e.id) { parts.unshift(`${s}#${e.id}`); break; }
      const cls = [...e.classList].filter((c) => !/[:[\]/.%@()]/.test(c)).slice(0, 2);
      if (cls.length) s += "." + cls.join(".");
      const p = e.parentElement;
      if (p) {
        const same = [...p.children].filter((c) => c.tagName === e.tagName);
        if (same.length > 1) s += `:nth-of-type(${same.indexOf(e) + 1})`;
      }
      parts.unshift(s);
    }
    return parts.join(" > ");
  };
  const visible = (el) => {
    if (!el || el.nodeType !== 1 || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (el.checkVisibility) return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const s = cs(el);
    return s.visibility !== "hidden" && s.display !== "none" && num(s.opacity) > 0.01;
  };
  const snippet = (t) => (t.length > 48 ? t.slice(0, 45) + "..." : t);

  // Any CSS colour (rgb, oklab, oklch, color()) to [r, g, b, a] through a 1px canvas.
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  const colorCache = new Map();
  const rgba = (str) => {
    if (!str || str === "transparent" || str === "none") return [0, 0, 0, 0];
    if (colorCache.has(str)) return colorCache.get(str);
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = "rgba(0,0,0,0)";
    cx.fillStyle = str;
    cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data;
    const out = [d[0], d[1], d[2], d[3] / 255];
    colorCache.set(str, out);
    return out;
  };
  const over = (top, bottom) => {
    const a = top[3] + bottom[3] * (1 - top[3]);
    if (!a) return [0, 0, 0, 0];
    return [0, 1, 2].map((i) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / a).concat(a);
  };
  // Composited background behind an element; null when an image, gradient or backdrop blur is in the way.
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const s = cs(e);
      if (s.backgroundImage !== "none" || (s.backdropFilter && s.backdropFilter !== "none")) return null;
      const c = rgba(s.backgroundColor);
      if (c[3] > 0) { layers.push(c); if (c[3] >= 0.999) break; }
    }
    let base = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base);
    return base;
  };
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const oklch = ([r, g, b]) => {
    const [R, G, B] = [lin(r), lin(g), lin(b)];
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [L, Math.hypot(A, Bb), ((Math.atan2(Bb, A) * 180) / Math.PI + 360) % 360];
  };
  const hueName = (h) =>
    [[20, "pink-red"], [45, "red"], [70, "orange"], [100, "amber"], [125, "yellow"], [165, "green"], [210, "teal"], [240, "cyan"], [280, "blue"], [315, "violet"], [345, "magenta"], [361, "pink-red"]].find(([max]) => h < max)[1];

  const findings = [];
  const add = (dim, hl, check, el, detail) => findings.push({ dim, hl: hl || null, check, where: el ? sel(el) : "", detail });

  // ---------- pixel-sampled contrast ----------
  // measure.mjs screenshots the page with queued text made transparent, then hands the PNG back here.
  if (mode === "pixel-contrast") {
    return (async () => {
      const img = await createImageBitmap(await (await fetch(opts.png)).blob());
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const scale = img.width / innerWidth;
      const out = [];
      for (const q of opts.queue) {
        const ratios = [];
        for (const r of q.rects) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
          const x = Math.floor((r.x + (r.w * (i + 0.5)) / 5) * scale), y = Math.floor((r.y + (r.h * (j + 0.5)) / 3) * scale);
          const d = g.getImageData(x, y, 1, 1).data;
          const px = [d[0], d[1], d[2], 1];
          ratios.push(contrast(over(q.fg, px), px));
        }
        if (!ratios.length) continue;
        ratios.sort((a, b) => a - b);
        const p10 = ratios[Math.floor(ratios.length * 0.1)]; // ignores antialiased edges, still catches the worst gradient stop
        if (p10 < (q.large ? T("access.contrast", "large") : T("access.contrast", "text"))) out.push({ dim: 16, hl: 11, check: "contrast", where: q.where, detail: `${p10.toFixed(2)}:1 (pixel-sampled) "${q.snippet}"` });
      }
      return { findings: out };
    })();
  }

  // ---------- layout shifts (entries collected by measure.mjs) ----------
  const CONTROL = "a[href],button,input,select,textarea,[role=button],[role=tab]";
  // What each shift moved, biggest first. A text node stands for its parent.
  const moversSince = (start) => (window.__toriShifts || [])
    .filter((s) => s.t >= start)
    .flatMap((s) => s.nodes.map((n) => ({ el: n.el.nodeType === 1 ? n.el : n.el.parentElement, at: s.t, px: Math.hypot(n.to.x - n.from.x, n.to.y - n.from.y), seen: n.from.width && n.to.width })))
    .filter((m) => m.el?.isConnected && root.contains(m.el) && m.seen && m.px >= 1)
    .sort((a, b) => b.px - a.px);
  const moved = (m) => `${sel(m.el)} moved ${Math.round(m.px)}px at ${(m.at / 1000).toFixed(1)}s`;

  // ---------- interrupting an opening overlay ----------
  const OVERLAY = '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],dialog,[popover]';
  const frame = () => new Promise((done) => requestAnimationFrame(done));
  const box = (el) => el.getBoundingClientRect();
  if (mode === "interrupt-arm") {
    const arm = { before: new Set(document.getAnimations()), held: new Map(), duration: 0, last: new Map(), step: new Map() };
    const geometry = (targets) => new Map(targets.map((t) => [t, box(t)]));
    const apart = (a, b) => Math.max(...["top", "left", "width", "height"].map((k) => Math.abs(a[k] - b[k])));
    // Watch the opening without touching it: pausing would desync a library that keeps its own clock.
    arm.watch = () => {
      if (arm.done) return;
      for (const a of document.getAnimations()) {
        const t = a.effect?.target;
        if (!t || arm.before.has(a) || arm.held.has(a) || !t.closest(OVERLAY)) continue;
        const { activeDuration } = a.effect.getComputedTiming();
        if (!Number.isFinite(activeDuration) || !activeDuration) continue;
        arm.held.set(a, t);
        arm.duration = Math.max(arm.duration, activeDuration);
      }
      // One frame of travel: an app on its own clock may be that far ahead of the screen.
      for (const t of new Set(arm.held.values())) {
        const [was, now] = [arm.last.get(t), box(t)];
        if (was && apart(was, now)) arm.step.set(t, apart(was, now));
        arm.last.set(t, now);
      }
      requestAnimationFrame(arm.watch);
    };
    addEventListener("keydown", () => {
      arm.done = true;
      const live = [...arm.held].filter(([a]) => a.playState === "running");
      arm.at = geometry([...new Set(live.map(([, t]) => t))]);
      // The same frame, after the app has handled Escape: a close that starts where it is has not moved yet.
      arm.after = new Promise((done) => setTimeout(() => done(judge()), 0));
    }, { capture: true, once: true });
    const fresh = () => document.getAnimations().filter((a) => arm.at.has(a.effect?.target) && !arm.held.has(a) && !arm.before.has(a));
    const judge = () => {
      const closing = fresh();
      if (!closing.length) return null;
      // Read the close at its first instant.
      for (const a of closing) { a.pause(); a.currentTime = a.effect.getComputedTiming().delay; }
      const out = [];
      for (const t of new Set(closing.map((a) => a.effect.target))) {
        if (!visible(t)) continue;
        const px = apart(arm.at.get(t), box(t));
        if (px > T("motion.restarts", "px") + 1.5 * (arm.step.get(t) ?? 0)) out.push({ dim: 15, hl: null, check: "restarts", where: sel(t), detail: `closing it mid-opening jumps ${Math.round(px)}px before it moves` });
      }
      for (const a of closing) a.play();
      return out;
    };
    // A close that starts a frame or more late is compared with the frame before it.
    arm.judgeLater = async () => {
      for (let end = performance.now() + 300; performance.now() < end; ) {
        const last = geometry([...arm.at.keys()]);
        await frame();
        if (!fresh().length) continue;
        arm.at = last;
        return judge();
      }
      return [];
    };
    window.__toriArm = arm;
    arm.watch();
    return { armed: true };
  }
  if (mode === "interrupt-check") {
    const arm = window.__toriArm;
    delete window.__toriArm;
    if (arm) arm.done = true;
    return (async () => {
      const early = await arm?.after;
      if (!arm?.at?.size) return { checked: false, findings: [] };
      return { checked: true, findings: early ?? (await arm.judgeLater()) };
    })();
  }

  // ---------- interaction recording ----------
  if (mode === "record-start") {
    const rec = { anims: new Map(), changed: new Set(), added: new Set(), start: performance.now(), settled: 0 };
    rec.sample = () => {
      for (const a of document.getAnimations()) {
        const t = a.effect && a.effect.target;
        if (!t || rec.anims.has(a)) continue;
        if (a.effect.getComputedTiming().iterations === Infinity) continue;
        let props = [];
        try {
          props = [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => !["offset", "easing", "composite", "computedOffset"].includes(k));
        } catch {}
        if (a.transitionProperty) props.push(a.transitionProperty);
        // Motion the input started may keep shifting things until it ends.
        const now = performance.now();
        if (now - rec.start < 500) rec.settled = Math.max(rec.settled, now + a.effect.getComputedTiming().endTime - (a.currentTime || 0));
        rec.anims.set(a, { target: t, pseudo: a.effect.pseudoElement || null, props: [...new Set(props)] });
      }
    };
    rec.timer = setInterval(rec.sample, 16);
    rec.mo = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "childList") m.addedNodes.forEach((n) => n.nodeType === 1 && rec.added.add(n));
        else if (m.target.nodeType === 1) rec.changed.add(m.target);
      }
    });
    rec.mo.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open", "hidden", "data-state", "data-open", "data-active", "data-selected", "aria-expanded", "aria-selected", "aria-checked", "aria-pressed"],
    });
    window.__toriRec = rec;
    return { recording: true };
  }
  if (mode === "record-stop") {
    const rec = window.__toriRec;
    if (!rec) return { error: "record-start was not called" };
    rec.sample();
    clearInterval(rec.timer);
    rec.mo.disconnect();
    delete window.__toriRec;
    const entries = [...rec.anims.values()].filter((e) => e.target.isConnected);
    const moving = entries.filter((e) => e.props.some((p) => /transform|translate|scale|rotate|opacity|clip/i.test(p)));
    const stacked = [];
    const seen = new Set();
    for (const outer of moving)
      for (const inner of moving)
        if (outer.target !== inner.target && outer.target.contains(inner.target) && !seen.has(inner.target)) {
          seen.add(inner.target);
          stacked.push({ outer: sel(outer.target), inner: sel(inner.target), props: inner.props.join(", ") });
        }
    const near = (x, y) => x.contains(y) || y.contains(x) || (x.parentElement && x.parentElement.contains(y));
    let candidates = [...rec.added, ...rec.changed].filter((el) => visible(el));
    candidates = candidates.filter((el) => !candidates.some((o) => o !== el && o.contains(el)));
    const missing = candidates.filter((el) => !entries.some((e) => near(e.target, el))).map(sel);
    const layout = [];
    for (const e of entries) {
      const props = e.props.filter((x) => /^(width|top|left|margin|padding)/.test(x));
      if (props.length && !e.pseudo && !e.target.ownerSVGElement && !e.target.matches(".island") && /^(static|relative)$/.test(cs(e.target).position)) layout.push({ where: sel(e.target), props: props.join(", ") });
    }
    // The observer drops shifts right after input, so whatever is left moved on its own.
    const late = moversSince(Math.max(rec.start, rec.settled + 50)).filter((m) => m.px > T("layout.late-shift", "px")).slice(0, 3).map((m) => ({ where: sel(m.el), detail: moved(m) }));
    return { animations: entries.length, stacked, missing, layout, late };
  }

  // ---------- state coverage: triggers, overlays, layout shift, skeleton boxes ----------
  // A selector that survives a reload: the id, else the nth-of-type path from <body>.
  const pathOf = (el) => {
    const parts = [];
    for (let e = el; e && e !== document.body && e.nodeType === 1; e = e.parentElement) {
      if (e.id) { parts.unshift(`#${CSS.escape(e.id)}`); break; }
      const same = [...e.parentElement.children].filter((c) => c.tagName === e.tagName);
      parts.unshift(`${e.tagName.toLowerCase()}${same.length > 1 ? `:nth-of-type(${same.indexOf(e) + 1})` : ""}`);
    }
    return parts.join(" > ");
  };
  // Only controls whose semantics say they open or switch something: never an arbitrary button.
  if (mode === "discover") {
    const SAFE = '[disabled],[aria-disabled="true"],[type="submit"],[data-destructive]';
    const found = [...new Set(root.querySelectorAll('[aria-haspopup]:not([aria-haspopup="false"]),[aria-expanded],details > summary,[role="tab"],[popovertarget],[aria-controls]'))].filter((el) => visible(el) && !el.matches(SAFE));
    const triggers = found.map((el) => ({ selector: pathOf(el), kind: el.matches('[role="tab"], summary') ? "disclosure" : "overlay" }));
    const hovers = ["button", "a[href]", '[role="tab"]', "summary"].map((q) => [...root.querySelectorAll(q)].find((el) => visible(el) && !el.matches(SAFE))).filter(Boolean).map(pathOf);
    // Pressed and released outside, so nothing is activated; popup triggers may open on press and are left out.
    const presses = ["button", "nav a[href]", '[role="tab"]'].map((q) => [...root.querySelectorAll(q)].find((el) => visible(el) && !el.matches(`${SAFE},[aria-haspopup],[aria-expanded],[popovertarget]`))).filter(Boolean).map(pathOf);
    return { triggers, hovers: [...new Set(hovers)], presses: [...new Set(presses)], pressMs: T("motion.no-press-feedback", "ms") };
  }
  // After a click: did an overlay open with focus inside it? After Escape: is focus back on the trigger?
  if (mode === "focus-state") {
    const overlay = [...document.querySelectorAll('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],dialog[open],[popover]')].find((el) => visible(el) && (!el.matches("[popover]") || el.matches(":popover-open")));
    const active = document.activeElement;
    const trigger = document.querySelector(opts.selector);
    const closes = overlay && overlay.matches('[role="dialog"],[role="alertdialog"],dialog') ? [...overlay.querySelectorAll("button,[role=button]")].filter((b) => visible(b) && (/^(✕|✖|×|x|close|cancel)$/i.test(b.textContent.trim()) || /close|dismiss/i.test(b.getAttribute("aria-label") || ""))).length : 0;
    return { closes, overlay: !!overlay, overlayFocused: !!overlay && overlay.contains(active), onTrigger: !!trigger && (trigger === active || trigger.contains(active)), active: active && active !== document.body ? sel(active) : "body" };
  }
  // Resting or hovered fill of one control: its background alpha and whether an inset ring is drawn.
  if (mode === "fill-state") {
    const el = document.querySelector(opts.selector);
    if (!el) return { alpha: 0, ring: false, findings: [] };
    const st = cs(el);
    const now = { alpha: rgba(st.backgroundColor)[3], ring: /inset/.test(st.boxShadow) };
    const rest = opts.rest;
    const factor = T("surface.hover-faint", "alpha");
    const faint = rest && rest.alpha > 0 && rest.alpha < 0.5 && now.alpha > rest.alpha && now.alpha < rest.alpha * factor && !(now.ring && !rest.ring);
    return { ...now, findings: faint ? [{ dim: 14, hl: null, check: "hover-faint", where: sel(el), detail: `hover fill ${now.alpha.toFixed(3)} vs ${rest.alpha.toFixed(3)} at rest: under ${factor}x` }] : [] };
  }
  // What a press can change on a control or its label and icon; compared at rest and while the pointer is down.
  if (mode === "press-state") {
    const el = document.querySelector(opts.selector);
    if (!el) return { look: "" };
    return { look: [el, ...[...el.querySelectorAll("*")].slice(0, 6)].flatMap((e) => ["", "::before", "::after"].map((p) => { const s = cs(e, p); return [s.scale, s.translate, s.transform, s.filter, s.opacity, s.color, s.backgroundColor, s.backgroundImage, s.boxShadow].join("|"); })).join("\n") };
  }
  if (mode === "cls") {
    const cls = window.__toriCls || 0;
    const movers = moversSince(0);
    const out = cls > T("layout.cls", "max") ? [{ dim: 16, hl: null, check: "cls", where: "(page)", detail: [`layout shift ${cls.toFixed(3)} during load and settle`, ...movers.slice(0, 3).map(moved)].join(" · ") }] : [];
    // A moved container carries its controls with it, so look inside as well as up.
    const controls = new Set();
    for (const m of movers) {
      const control = m.px > T("layout.control-moved", "px") && (m.el.closest(CONTROL) || m.el.querySelector(CONTROL));
      if (!control || controls.has(control)) continue;
      controls.add(control);
      out.push({ dim: 16, hl: null, check: "control-moved", where: sel(control), detail: `${Math.round(m.px)}px at ${(m.at / 1000).toFixed(1)}s, with no input` });
    }
    return { cls, findings: out };
  }
  // Region boxes for --compare-skeleton; with opts.against (the loaded page's boxes), the regions that moved.
  if (mode === "boxes") {
    const keyOf = (el) => el.getAttribute("data-skeleton-for") || el.getAttribute("data-slot") || el.tagName.toLowerCase();
    const boxes = {};
    for (const el of root.querySelectorAll("[data-skeleton-for],[data-slot],header,nav,main,aside,section")) {
      const k = keyOf(el);
      if (boxes[k] || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      boxes[k] = { top: r.top + scrollY, height: r.height };
    }
    if (!opts.against) return { boxes };
    const tol = T("layout.skeleton-shift", "tol");
    const findings = [];
    for (const [k, b] of Object.entries(boxes)) {
      const a = opts.against[k];
      if (!a) continue;
      const dTop = Math.abs(a.top - b.top), dH = Math.abs(a.height - b.height);
      if (dTop > tol || dH > tol) findings.push({ dim: 16, hl: null, check: "skeleton-shift", where: k, detail: `skeleton to loaded: top moves ${dTop.toFixed(1)}px, height ${dH.toFixed(1)}px` });
    }
    return { boxes, findings };
  }

  // ---------- keyboard focus ----------
  const focusSnap = (el) => {
    if (!el) return "";
    const s = cs(el);
    return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor].join("|");
  };
  const focusRings = (el) => [el, el && el.closest("[data-focus-container]"), el && el.parentElement].filter(Boolean);
  const SHADOWS = /,(?![^()]*\))/;
  // Rings the focus drew: a non-UA outline, or a 0-offset 0-blur box-shadow that wasn't there before focus.
  const ringsOf = (el, baseShadow) => {
    const s = cs(el);
    const rings = [];
    if (!/none|auto/.test(s.outlineStyle) && num(s.outlineWidth) > 0) rings.push({ px: num(s.outlineWidth), color: s.outlineColor, ground: el.parentElement || el });
    if (s.boxShadow !== baseShadow) for (const sh of s.boxShadow.split(SHADOWS)) {
      const m = sh.trim().match(/^(.+\))\s+0px\s+0px\s+0px\s+([\d.]+)px(\s+inset)?$/);
      if (m) rings.push({ px: +m[2], color: m[1], ground: m[3] ? el : el.parentElement || el });
    }
    return rings.map((r) => { const g = bgOf(r.ground); return { px: r.px, ratio: g ? contrast(over(rgba(r.color), g), g) : null }; });
  };
  if (mode === "focus-baseline") {
    const base = new Map();
    for (const el of root.querySelectorAll(INTERACTIVE)) for (const r of focusRings(el)) base.set(r, focusSnap(r));
    window.__toriFocusBase = base;
    return { baseline: base.size };
  }
  if (mode === "focus-check") {
    const el = document.activeElement;
    if (!el || el === document.body) return { where: "body" };
    const base = window.__toriFocusBase || new Map();
    const changed = focusRings(el).some((r) => base.has(r) && base.get(r) !== focusSnap(r));
    const s = cs(el);
    const ring = (s.outlineStyle !== "none" && num(s.outlineWidth) > 0) || changed;
    const r = el.getBoundingClientRect();
    const rings = [el, el.closest("[data-focus-container]")].filter(Boolean).flatMap((e) => ringsOf(e, (base.get(e) || "").split("|")[3]));
    const [px, ratio] = [T("access.weak-focus-ring", "px"), T("access.weak-focus-ring", "ratio")];
    const best = rings.sort((a, b) => b.px - a.px || (b.ratio ?? 99) - (a.ratio ?? 99))[0];
    const weakRing = rings.length && !rings.some((g) => g.px >= px && (g.ratio === null || g.ratio >= ratio)) ? `${best.px}px ring${best.ratio === null ? "" : ` at ${best.ratio.toFixed(2)}:1`}; needs ${px}px at ${ratio}:1 against its ground` : null;
    // WCAG 2.4.11: entirely hidden means every sample point lands on something unrelated (a sticky header, a dock).
    const hits = [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].map(([fx, fy]) => document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy));
    const obscuredBy = hits.every((h) => h && h !== el && !el.contains(h) && !h.contains(el)) ? sel(hits[0]) : null;
    return { where: sel(el), indicator: ring, weakRing, obscuredBy, x: Math.round(r.left), y: Math.round(r.top + scrollY) };
  }

  // ---------- collect ----------
  const skipTags = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "HEAD", "META", "LINK"]);
  const all = [root, ...root.querySelectorAll("*")].filter(
    (e) => !skipTags.has(e.tagName) && !(e instanceof SVGElement && e.tagName.toLowerCase() !== "svg") && !(e.tagName.toLowerCase() === "svg" && e.parentElement && e.parentElement.closest("svg")),
  ).slice(0, opts.limit || 8000);
  const els = all.filter(visible);
  const interactive = els.filter((e) => e.matches(INTERACTIVE));
  const vw = innerWidth, vh = innerHeight, varea = vw * vh;
  const inView = (r) => Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));

  const texts = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? 1 : 2) });
  const textEls = new Set();
  for (let n; (n = tw.nextNode()); ) {
    const el = n.parentElement;
    if (!el || skipTags.has(el.tagName) || el.closest("svg") || !visible(el)) continue;
    texts.push({ el, node: n, text: n.nodeValue.trim().replace(/\s+/g, " ") });
    textEls.add(el);
  }

  // ---------- 9 Spacing & symmetry ----------
  const pushGap = 3; // a gap over 3x the median is a deliberate push-apart (ml-auto), not a sibling gap
  for (const el of els) {
    const s = cs(el);
    const flex = s.display.includes("flex"), grid = s.display.includes("grid");
    if (!flex && !grid) continue;
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
    const kids = [...el.children].filter((k) => visible(k) && !["absolute", "fixed"].includes(cs(k).position));
    if (kids.length < 2) continue;
    if (s.order !== "0" || /reverse/.test(s.flexDirection)) add(5, null, "visual-reorder", el, s.flexDirection);
    if (kids.some((k) => cs(k).order !== "0")) add(5, null, "visual-reorder", el, "child uses order");
    const items = kids.map((k) => ({ k, r: k.getBoundingClientRect() }));
    const column = flex && s.flexDirection.startsWith("column");
    const lines = [];
    if (column) lines.push(items);
    else for (const it of items) {
      const line = lines.find((l) => Math.abs(l[0].r.top - it.r.top) <= 2);
      line ? line.push(it) : lines.push([it]);
    }
    const check = (line, axis) => {
      const sorted = [...line].sort((a, b) => (axis === "x" ? a.r.left - b.r.left : a.r.top - b.r.top));
      const gaps = [];
      for (let i = 1; i < sorted.length; i++) {
        const g = axis === "x" ? sorted[i].r.left - sorted[i - 1].r.right : sorted[i].r.top - sorted[i - 1].r.bottom;
        if (g >= -0.5) gaps.push(+g.toFixed(1));
      }
      if (gaps.length < 2) return;
      const med = [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
      const real = gaps.filter((g) => g <= Math.max(med * pushGap, med + 24));
      if (real.length >= 2 && Math.max(...real) - Math.min(...real) > T("space.unequal-gaps", "tol")) add(9, 2, "unequal-gaps", el, `${axis} gaps ${real.join(" / ")}px`);
      // equal role = equal size
      const bySig = new Map();
      for (const it of sorted) {
        const sig = it.k.tagName + "." + [...it.k.classList].sort().join(".");
        bySig.set(sig, [...(bySig.get(sig) || []), it]);
      }
      for (const group of bySig.values()) {
        if (group.length < 2) continue;
        const hs = group.map((g) => +g.r.height.toFixed(1));
        if (Math.max(...hs) - Math.min(...hs) > T("space.unequal-sibling-size", "tol")) add(9, 2, "unequal-sibling-size", group[0].k, `same-role heights ${hs.join(" / ")}px`);
      }
    };
    for (const line of lines) check(line, column ? "y" : "x");
    // Proportional symmetry: a mark beside a text stack is the stack's height; controls in one row share one height.
    // rows here group by vertical overlap, not equal tops: a centred mark starts lower than its stack
    const rows = [];
    if (!column) for (const it of items) {
      const row = rows.find((l) => it.r.top < l[0].r.bottom && it.r.bottom > l[0].r.top);
      row ? row.push(it) : rows.push([it]);
    }
    for (const line of rows) {
      const isMark = (k) => k.textContent.trim().length <= 2 && Math.abs(k.getBoundingClientRect().width - k.getBoundingClientRect().height) <= 2 && (k.matches("svg,img,picture,canvas") || !!k.querySelector("svg,img") || cs(k).backgroundImage !== "none" || cs(k).backgroundColor !== "rgba(0, 0, 0, 0)");
      const isStack = (k) => { const t = [...k.children].filter((c) => visible(c) && c.textContent.trim()).map((c) => c.getBoundingClientRect()); return t.length >= 2 && t[1].top >= t[0].bottom - 1; };
      const mark = line.find((it) => isMark(it.k)), stack = line.find((it) => isStack(it.k));
      if (mark && stack && Math.abs(mark.r.height - stack.r.height) > T("space.mark-stack-mismatch", "tol")) add(9, null, "mark-stack-mismatch", mark.k, `mark ${+mark.r.height.toFixed(1)}px beside a ${+stack.r.height.toFixed(1)}px text stack`);
      const ctrls = line.filter((it) => it.k.matches("button,input,select,textarea,[role=button],[role=combobox],[role=tablist],[role=radiogroup]"));
      const ch = ctrls.map((c) => +c.r.height.toFixed(1));
      if (ctrls.length >= 2 && Math.max(...ch) - Math.min(...ch) > T("space.uneven-row-controls", "tol")) add(9, null, "uneven-row-controls", ctrls[0].k, `controls in one row at ${ch.join(" / ")}px`);
    }
    if (!column && lines.length > 2) check(lines.map((l) => l[0]), "y");
  }
  // 4px grid
  const offGrid = new Map();
  for (const el of els) {
    if (el.matches(".btn, .btn > *")) continue; // .btn padding is derived from cap height, off-grid by design
    const s = cs(el);
    const box = el.getBoundingClientRect();
    const props = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "marginTop", "marginRight", "marginBottom", "marginLeft"];
    if (/flex|grid/.test(s.display)) props.push("rowGap", "columnGap");
    for (const p of props) {
      const v = Math.abs(num(s[p])) / rootScale;
      const grid = T("space.off-4px-grid", "grid"), micro = T("space.off-4px-grid", "micro");
      if (v <= micro || Math.abs(v - Math.round(v / grid) * grid) < 0.05) continue;
      if (Math.abs(v - Math.round(v / micro) * micro) < 0.05 && box.height <= T("space.off-4px-grid", "microbox")) continue; // micro steps inside micro-controls
      const key = `${p.replace(/[A-Z]/, (c) => "-" + c.toLowerCase())}: ${+v.toFixed(2)}px`;
      offGrid.set(key, [...(offGrid.get(key) || []), el]);
    }
  }
  for (const [key, list] of offGrid) add(9, null, "off-4px-grid", list[0], `${key} on ${list.length} element(s)`);
  // symmetry
  const isBox = (s) => rgba(s.backgroundColor)[3] > 0.02 || s.backgroundImage !== "none" || num(s.borderTopWidth) > 0 || s.boxShadow !== "none";
  for (const el of els) {
    if (el instanceof SVGElement) continue;
    const s = cs(el);
    const [pl, pr, pt, pb] = [s.paddingLeft, s.paddingRight, s.paddingTop, s.paddingBottom].map(num);
    if (pl > 0 && pr > 0 && Math.abs(pl - pr) > T("space.uneven-inline-padding", "tol")) add(9, 2, "uneven-inline-padding", el, `${pl} / ${pr}px`);
    if (isBox(s) && pt > 0 && pb > 0 && Math.abs(pt - pb) > T("space.uneven-block-padding", "tol")) add(9, 2, "uneven-block-padding", el, `${pt} / ${pb}px`);
    // a single centred child is centred to the half pixel
    const kids = [...el.children].filter((k) => visible(k) && !["absolute", "fixed"].includes(cs(k).position));
    if (kids.length !== 1 || kids[0].tagName.toLowerCase() === "svg") continue;
    const flex = s.display.includes("flex"), grid = s.display.includes("grid");
    if (!flex && !grid) continue;
    const col = flex && s.flexDirection.startsWith("column");
    const centerX = flex ? (col ? s.alignItems === "center" : s.justifyContent === "center") : s.justifyItems === "center";
    const centerY = flex ? (col ? s.justifyContent === "center" : s.alignItems === "center") : s.alignItems === "center";
    const r = el.getBoundingClientRect(), k = kids[0].getBoundingClientRect();
    const cxp = r.left + num(s.borderLeftWidth) + pl + (r.width - num(s.borderLeftWidth) - num(s.borderRightWidth) - pl - pr) / 2;
    const cyp = r.top + num(s.borderTopWidth) + pt + (r.height - num(s.borderTopWidth) - num(s.borderBottomWidth) - pt - pb) / 2;
    const dx = k.left + k.width / 2 - cxp, dy = k.top + k.height / 2 - cyp;
    if (centerX && Math.abs(dx) > T("space.off-centre", "tol")) add(9, 2, "off-centre", kids[0], `x off by ${dx.toFixed(1)}px`);
    if (centerY && Math.abs(dy) > T("space.off-centre", "tol")) add(9, 2, "off-centre", kids[0], `y off by ${dy.toFixed(1)}px`);
  }

  // ---------- 10 Geometry ----------
  const corners = [
    ["borderTopLeftRadius", (c, p) => [c.left - p.left, c.top - p.top]],
    ["borderTopRightRadius", (c, p) => [p.right - c.right, c.top - p.top]],
    ["borderBottomLeftRadius", (c, p) => [c.left - p.left, p.bottom - c.bottom]],
    ["borderBottomRightRadius", (c, p) => [p.right - c.right, p.bottom - c.bottom]],
  ];
  const radiusOf = (el, prop, r) => Math.min(num(cs(el)[prop]), r.width / 2, r.height / 2);
  const squircleOK = CSS.supports && CSS.supports("corner-shape", "superellipse(1.3)");
  let rounded = 0;
  const notSquircle = [];
  for (const el of els) {
    if (el instanceof SVGElement) continue;
    const r = el.getBoundingClientRect();
    const R = Math.max(...corners.map(([p]) => radiusOf(el, p, r)));
    if (R <= 0) continue;
    if (R < T("shape.radius-under-4", "min") - 0.01) add(10, 3, "radius-under-4", el, `${R}px`);
    const capsule = R >= Math.min(r.width, r.height) / 2 - 0.5;
    if (!capsule) {
      rounded++;
      if (!/superellipse|squircle/.test(cs(el).getPropertyValue("corner-shape"))) notSquircle.push(el);
    }
    let p = el.parentElement, depth = 0;
    while (p && depth < 3 && Math.max(...corners.map(([prop]) => radiusOf(p, prop, p.getBoundingClientRect()))) <= 0) { p = p.parentElement; depth++; }
    if (!p || depth >= 3 || p === document.documentElement) continue;
    const pr = p.getBoundingClientRect();
    const clips = cs(p).overflow !== "visible";
    let worst = null;
    for (const [prop, inset] of corners) {
      const PR = radiusOf(p, prop, pr);
      const [ix, iy] = inset(r, pr);
      if (PR <= 0 || ix < -0.5 || iy < -0.5 || Math.abs(ix - iy) > 1 || Math.max(ix, iy) >= PR) continue;
      const i = (ix + iy) / 2;
      if (i < 0.5 && clips) continue;
      const expected = Math.min(i < 0.5 ? PR : Math.max(PR - i, PR / 2), r.width / 2, r.height / 2);
      const actual = radiusOf(el, prop, r);
      const off = Math.abs(actual - expected);
      if (off > T("shape.not-concentric", "tol") && (!worst || off > worst.off)) worst = { off, text: `${actual.toFixed(1)}px in a ${PR.toFixed(1)}px parent at ${i.toFixed(1)}px inset, expected ${expected.toFixed(1)}px${capsule ? " (capsule)" : ""}` };
    }
    if (worst) add(10, 3, "not-concentric", el, worst.text);
  }
  if (!touch && rounded && notSquircle.length) {
    add(10, null, "no-squircle", notSquircle[0], squircleOK ? `${notSquircle.length} of ${rounded} rounded rectangles lack corner-shape: superellipse` : "this browser has no corner-shape support; check the @supports block in code (scan.mjs)");
  }

  // ---------- 11 / 13 / 7 Text, type and copy ----------
  const histogram = {};
  const fonts = {};
  const uppercase = [];
  const HYPE = new RegExp(opts.hypeSource, "i"); // tori-design/scripts/lexicon.mjs, bound in by measure.mjs
  const EMOJI = /\p{Extended_Pictographic}/u;
  const stripMarks = (t) => t.replace(/[©®™‼⁉]/g, "");
  // Comfort is judged by role (calibrated on Cadence at default size): short tokens may be small, reading text may not.
  const floor = T("size.text-below-floor", "px"), readingFloor = T("size.small-text", "px");
  const doneEl = new Set();
  const PIXEL_MAX = 50; // one screenshot covers them all; past this, the count is reported as skipped
  const pixelQueue = [];
  let pixelSkipped = 0;
  for (const { el, text } of texts) {
    if (EMOJI.test(stripMarks(text))) add(12, 1, "emoji", el, `"${snippet(text)}"`);
    const s = cs(el);
    const size = num(s.fontSize), weight = num(s.fontWeight);
    const prose = !!el.closest("p, blockquote, article, li") && text.length > 60;
    if (!doneEl.has(el)) {
      doneEl.add(el);
      const key = Math.round(size * 2) / 2;
      histogram[key] = (histogram[key] || 0) + 1;
      const family = s.fontFamily.split(",")[0].replace(/["']/g, "").trim();
      fonts[`${family} ${weight}`] = (fonts[`${family} ${weight}`] || 0) + 1;
      if (size < floor) add(11, 4, "text-below-floor", el, `${size}px "${snippet(text)}"`);
      else if (size < readingFloor && text.trim().split(/\s+/).length >= T("size.small-text", "words")) add(11, null, "small-text", el, `reading text at ${size}px: "${snippet(text)}"`);
      if (weight < T("size.thin-weight", "min")) add(11, 4, "thin-weight", el, `${weight} at ${size}px "${snippet(text)}"`);
      if (weight > T("type.weight-over-650", "max")) add(13, null, "weight-over-650", el, `${weight} "${snippet(text)}"`);
      if (!/outfit|sora|mono|menlo|consolas|courier|cascadia|jetbrains|monaco/i.test(family)) add(13, null, "off-system-font", el, family);
      if (num(s.letterSpacing) < 0 && size < T("type.negative-tracking-small", "px")) add(13, null, "negative-tracking-small", el, `${s.letterSpacing} at ${size}px`);
      // Outfit closes up when small or heavy: control labels stay >= 14px and <= 520 under 16px (Mistwood .btn).
      if (/outfit/i.test(family) && el.closest(INTERACTIVE) && (size < T("type.cramped-control-label", "px") || (size < T("type.cramped-control-label", "heavy") && weight > T("type.cramped-control-label", "weight")))) add(13, null, "cramped-control-label", el, `${size}px/${weight} "${snippet(text)}"`);
      if (/italic|oblique/.test(s.fontStyle) && !prose) add(13, null, "ui-italic", el, `"${snippet(text)}"`);
      if (s.textTransform === "uppercase" || /\b[A-Z]{2,}\s+[A-Z]{2,}\b/.test(text)) {
        uppercase.push(sel(el));
        if (el.closest(INTERACTIVE)) add(13, null, "uppercase-control", el, `"${snippet(text)}"`);
        if (el.parentElement && el.parentElement.querySelector(":scope > svg")) add(13, null, "uppercase-with-icon", el, `"${snippet(text)}"`);
      }
      if (/\d/.test(text) && !prose && !s.fontVariantNumeric.includes("tabular-nums")) add(13, null, "no-tabular-nums", el, `"${snippet(text)}"`);
      // contrast over the composited ground
      const bg = bgOf(el);
      let alpha = 1;
      for (let e = el; e; e = e.parentElement) alpha *= num(cs(e).opacity) || (cs(e).opacity === "0" ? 0 : 1);
      const c = rgba(s.color);
      const fg = [c[0], c[1], c[2], c[3] * alpha];
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      if (bg) {
        const ratio = contrast(over(fg, bg), bg);
        if (ratio < (large ? T("access.contrast", "large") : T("access.contrast", "text"))) add(16, 11, "contrast", el, `${ratio.toFixed(2)}:1 "${snippet(text)}"`);
      } else if (pixelQueue.length >= PIXEL_MAX) pixelSkipped++;
      else {
        const rects = [...el.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).flatMap((n) => {
          const range = document.createRange();
          range.selectNodeContents(n);
          return [...range.getClientRects()];
        }).map((r) => ({ x: Math.max(r.left, 0), y: Math.max(r.top, 0), w: Math.min(r.right, vw) - Math.max(r.left, 0), h: Math.min(r.bottom, vh) - Math.max(r.top, 0) })).filter((r) => r.w > 2 && r.h > 2).slice(0, 3);
        if (rects.length) {
          el.setAttribute("data-tori-contrast-sample", "");
          pixelQueue.push({ fg, large, rects, where: sel(el), snippet: snippet(text) });
        }
      }
    }
    if (!prose && text.length <= 80) {
      if (/!/.test(text.replace(/!=/g, ""))) add(7, null, "exclamation", el, `"${snippet(text)}"`);
      if (/[^.]\.$/.test(text) && !/\.\s/.test(text) && !/\b(etc|vs|inc|ltd|approx)\.$/i.test(text)) add(7, null, "trailing-period", el, `"${snippet(text)}"`);
      if (/^(welcome( back)?|hi|hello|hey)\b/i.test(text)) add(7, null, "chatty-greeting", el, `"${snippet(text)}"`);
      if (/(^|[\s(])[+−-]\d[\d.,]*\s?%/.test(text) && !/\b(vs|from|since|than|over|last|previous)\b/i.test(el.textContent)) add(7, null, "unanchored-delta", el, `"${snippet(text)}"`);
    }
    if (HYPE.test(text)) add(7, null, "hype-word", el, `"${snippet(text)}"`);
    if (/lorem ipsum|\[x\]|123,456/i.test(text)) add(7, null, "placeholder-data", el, `"${snippet(text)}"`);
  }
  for (const el of root.querySelectorAll("input[placeholder], textarea[placeholder]")) {
    if (visible(el) && /(\.\.\.|…)$/.test(el.placeholder)) add(7, null, "verbose-placeholder", el, `"${el.placeholder}"`);
    if (visible(el) && touch && num(cs(el).fontSize) < T("access.phone-input-under-16", "px")) add(16, null, "phone-input-under-16", el, cs(el).fontSize);
  }
  if (touch) for (const el of root.querySelectorAll("select")) if (visible(el) && num(cs(el).fontSize) < T("access.phone-input-under-16", "px")) add(16, null, "phone-input-under-16", el, cs(el).fontSize);
  // emoji in generated content
  for (const el of els)
    for (const p of ["::before", "::after"]) {
      const c = cs(el, p).content;
      if (c && c !== "none" && c !== "normal" && EMOJI.test(stripMarks(c))) add(12, 1, "emoji", el, `${p} content ${c}`);
    }

  // ---------- 9 / 13 Alignment lines, hung quotes, one-line labels ----------
  // The inline start edge a text node opens a line on, or null (mid-line, centred, end-aligned or indented text).
  // An opening quote outside the edge is hung, so the edge is where its letters start.
  const OPENER = /^[“‘"'«‹„‚]/;
  const startEdge = (node) => {
    let b = node.parentElement;
    while (b && /^(inline|contents)$/.test(cs(b).display)) b = b.parentElement;
    if (!b) return null;
    const s = cs(b), rtl = s.direction === "rtl";
    if (!["start", "justify", rtl ? "right" : "left"].includes(s.textAlign)) return null;
    const r = b.getBoundingClientRect();
    const edge = rtl ? r.right - num(s.borderRightWidth) - num(s.paddingRight) : r.left + num(s.borderLeftWidth) + num(s.paddingLeft);
    const i = node.nodeValue.search(/\S/);
    const range = document.createRange();
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const glyph = range.getClientRects()[0];
    if (!glyph) return null;
    const outside = rtl ? glyph.right - edge : edge - glyph.left;
    const opener = OPENER.test(node.nodeValue.slice(i));
    if (Math.abs(outside) > 1 && !(opener && outside > 0)) return null;
    return { block: b, edge, opener, hung: opener && outside > 0.5 };
  };
  // A boxed control's label and icon align to the control, not to the page.
  const BOXED = "button,[role=button],[role=tab],select,input,textarea,.btn";
  const boxedControl = (el) => { const c = el.closest(BOXED); return c && isBox(cs(c)) ? c : null; };
  const edges = [];
  const blocks = new Set();
  for (const { el, node, text } of texts) {
    if (boxedControl(el)) continue;
    const start = startEdge(node);
    if (!start || blocks.has(start.block)) continue;
    blocks.add(start.block);
    edges.push({ x: start.edge, el: start.block });
    if (start.opener && !start.hung) add(13, null, "unhung-quote", start.block, `"${snippet(text)}" opens on the text edge; hang the mark outside it`);
  }
  for (const el of els) {
    if (el === root || ![null, el].includes(boxedControl(el)) || !(el.matches("img,svg,video,canvas,picture") || isBox(cs(el)))) continue;
    const r = el.getBoundingClientRect();
    edges.push({ x: cs(el).direction === "rtl" ? r.right : r.left, el });
  }
  edges.sort((a, b) => a.x - b.x);
  const alignLines = [];
  for (const e of edges) {
    const line = alignLines.at(-1);
    if (line && e.x - line.at(-1).x <= T("space.near-miss-edge", "tol")) line.push(e);
    else alignLines.push([e]);
  }
  for (let i = 1; i < alignLines.length; i++) {
    const [a, b] = [alignLines[i - 1], alignLines[i]];
    const d = b[0].x - a.at(-1).x;
    if (d <= T("space.near-miss-edge", "near")) add(9, 2, "near-miss-edge", b[0].el, `starts at ${+b[0].x.toFixed(1)}px, ${+d.toFixed(1)}px from the line at ${+a.at(-1).x.toFixed(1)}px (${sel(a.at(-1).el)})`);
  }
  // A start edge used by one element that sits just off a line two or more elements share: snap it onto that line.
  const nearLine = T("layout.alignment-lines", "near");
  for (const lone of alignLines.filter((l) => l.length === 1)) {
    const shared = alignLines.filter((l) => l.length >= 2).map((l) => ({ l, d: Math.abs(l[0].x - lone[0].x) })).filter(({ d }) => d <= nearLine).sort((p, q) => p.d - q.d)[0];
    if (shared) add(6, null, "alignment-lines", lone[0].el, `starts at ${+lone[0].x.toFixed(1)}px, ${+shared.d.toFixed(1)}px from the line at ${+shared.l[0].x.toFixed(1)}px that ${shared.l.length} elements share`);
  }
  // A label that wraps or spills out of its box; cards made clickable (paragraphs, long text) are not labels.
  for (const el of interactive) {
    if (!el.matches("button,[role=button],[role=tab],.btn") || el.querySelector("p,h1,h2,h3,h4,h5,h6,ul,ol") || el.innerText.trim().length > 60) continue;
    const box = el.getBoundingClientRect();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode()); ) {
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter((q) => q.width > 1);
      if (!rects.length) continue;
      const wrapped = rects.some((q) => q.top >= rects[0].bottom - 2);
      const spill = Math.max(box.left - Math.min(...rects.map((q) => q.left)), Math.max(...rects.map((q) => q.right)) - box.right);
      if (wrapped || spill > 0.5) { add(13, null, "wrapped-control-label", el, `"${snippet(el.innerText.trim())}" ${wrapped ? "wraps to a second line" : `spills ${spill.toFixed(1)}px out of its box`}`); break; }
    }
  }

  // ---------- 13 / 16 RTL ----------
  const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  const RTL_SCRIPT = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  const html = document.documentElement;
  const rtlText = texts.some(({ text }) => RTL_SCRIPT.test(text));
  if ((opts.rtl || rtlText) && (html.dir !== "rtl" || !/^(ar|he|iw|fa|ur|yi|ps|ckb|sd|ug)\b/i.test(html.lang))) add(16, 11, "root-attrs", html, `<html dir="${html.dir}" lang="${html.lang}">: RTL script needs dir="rtl" and its lang`);
  const tracked = new Set();
  for (const { el, text } of texts) if (ARABIC.test(text) && num(cs(el).letterSpacing) !== 0 && !tracked.has(el)) { tracked.add(el); add(13, 4, "arabic-letter-spacing", el, `${cs(el).letterSpacing} on "${snippet(text)}"`); }
  const allText = texts.map((x) => x.text).join(" ");
  if (/[0-9]/.test(allText) && /[\u0660-\u0669\u06F0-\u06F9]/.test(allText)) {
    const eastern = texts.find(({ text }) => /[\u0660-\u0669\u06F0-\u06F9]/.test(text));
    add(13, null, "mixed-digits", eastern.el, `Western and Arabic-Indic digits on one screen: "${snippet(eastern.text)}"`);
  }
  for (const el of els) {
    const m = cs(el).transform.match(/^matrix\(([-\d.e]+)/);
    if (m && +m[1] < 0 && el.tagName.toLowerCase() !== "svg" && !el.querySelector("svg") && el.textContent.trim()) add(16, null, "scale-x-mirror", el, `mirrored with ${cs(el).transform} over text "${snippet(el.textContent.trim())}"`);
  }
  for (const el of root.querySelectorAll('td[dir="auto"], th[dir="auto"], tr[dir="auto"]')) add(16, null, "dir-auto-table", el, `dir="auto" on <${el.tagName.toLowerCase()}>`);

  // ---------- 7 Repeated facts ----------
  const strings = new Map();
  for (const { el, text } of texts) {
    if (text.length < 3 || /^[\d\s.,:%+−\-/·]+$/.test(text)) continue;
    const sig = [el, el.parentElement, el.parentElement && el.parentElement.parentElement].map((e) => (e ? e.tagName + "." + [...e.classList].sort().join(".") : "")).join(">");
    const key = text.toLowerCase();
    strings.set(key, [...(strings.get(key) || []), { el, sig }]);
  }
  for (const [text, occ] of strings) {
    const places = new Set(occ.map((o) => o.sig));
    if (occ.length >= 2 && places.size > 1) add(7, 8, "repeated-text", occ[0].el, `"${snippet(text)}" x${occ.length} in ${places.size} different places`);
  }

  // ---------- 12 Icons ----------
  const UNIVERSAL = /^(x|chevron-(left|right|up|down)|chevrons-\w+|arrow-(left|right|up|down)|ellipsis(-vertical)?|more-(horizontal|vertical)|search|play|pause|plus|minus|check|menu|skip-(back|forward)|volume(-\d|-x)?|maximize-?2?|minimize-?2?|circle-x|external-link|settings|copy)$/;
  const iconSizes = {}, strokes = {};
  let lucideCount = 0, otherCount = 0, iconOnly = 0;
  for (const svg of els.filter((e) => e.tagName.toLowerCase() === "svg")) {
    const r = svg.getBoundingClientRect();
    const size = Math.round(Math.max(r.width, r.height));
    if (size > 64) continue; // illustration, not an icon
    const lucide = [...svg.classList].some((c) => c === "lucide" || c.startsWith("lucide-"));
    const name = ([...svg.classList].find((c) => c.startsWith("lucide-") && c !== "lucide-icon") || "").slice(7);
    lucide ? lucideCount++ : otherCount++;
    iconSizes[size] = (iconSizes[size] || 0) + 1;
    if (lucide) { const sw = svg.getAttribute("stroke-width") || cs(svg).strokeWidth; strokes[sw] = (strokes[sw] || 0) + 1; }
    if (!lucide) add(12, null, "non-lucide-icon", svg, `${size}px svg`);
    if (size < T("size.icon-squint", "px")) add(11, 4, "icon-squint", svg, `${size}px`);
    const control = svg.closest(INTERACTIVE);
    if (control && !control.innerText.trim()) {
      iconOnly++;
      const named = control.getAttribute("aria-label") || control.getAttribute("aria-labelledby");
      if (!named) add(16, 11, "unnamed-icon-control", control, name || "svg");
      if (!UNIVERSAL.test(name)) add(12, null, "icon-only-not-universal", control, name || "unknown glyph");
    }
  }
  // Five-size ladder (Mistwood): the view as it stands shows <= 5 text sizes, none within 1.5px of another.
  const textSizes = Object.keys(histogram).map(Number).sort((a, b) => a - b);
  const sizeList = textSizes.map((k) => `${k}px x${histogram[k]}`).join(", ");
  if (textSizes.length > T("type.too-many-sizes", "max")) add(13, null, "too-many-sizes", null, `${textSizes.length} sizes: ${sizeList}`);
  const crowded = textSizes.slice(1).filter((k, i) => k - textSizes[i] < T("type.crowded-sizes", "gap")).map((k) => `${textSizes[textSizes.indexOf(k) - 1]}/${k}px`);
  if (crowded.length) add(13, null, "crowded-sizes", null, crowded.join(", "));
  for (const [w, n] of Object.entries(strokes)) {
    if (parseFloat(w) < T("icon.stroke-off-range", "min") || parseFloat(w) > T("icon.stroke-off-range", "max")) add(12, null, "stroke-off-range", null, `stroke-width ${w} x${n} is outside ${T("icon.stroke-off-range", "min")}–${T("icon.stroke-off-range", "max")}`);
  }
  if (Object.keys(strokes).length > 1) add(12, null, "mixed-stroke-width", null, Object.entries(strokes).map(([k, v]) => `${k} x${v}`).join(", "));
  const chromeSizes = Object.keys(iconSizes).filter((k) => k <= 24);
  if (chromeSizes.length > 2) add(12, null, "mixed-icon-sizes", null, Object.entries(iconSizes).map(([k, v]) => `${k}px x${v}`).join(", "));

  // Siblings of one role share one corner style: all square, all rounded, all capsule.
  const cornerGroups = new Map();
  for (const el of els) {
    const cls = [...el.classList][0];
    if (el instanceof SVGElement || !cls || !el.parentElement || !isBox(cs(el))) continue;
    const r = el.getBoundingClientRect();
    const R = Math.max(...corners.map(([p]) => radiusOf(el, p, r)));
    const kind = R <= 0 ? "square" : R >= Math.min(r.width, r.height) / 2 - 0.5 ? "capsule" : "rounded";
    const key = [el.tagName, el.getAttribute("role"), cls].join("|");
    const group = cornerGroups.get(el.parentElement)?.get(key) || [];
    cornerGroups.set(el.parentElement, (cornerGroups.get(el.parentElement) || new Map()).set(key, [...group, { el, kind }]));
  }
  for (const byKey of cornerGroups.values()) {
    for (const group of byKey.values()) {
      const kinds = new Set(group.map((g) => g.kind));
      if (group.length < 2 || kinds.size < 2) continue;
      const minority = group.find((g) => group.filter((o) => o.kind === g.kind).length === Math.min(...[...kinds].map((k) => group.filter((o) => o.kind === k).length)));
      add(10, 3, "mixed-corners", minority.el, `${[...kinds].join(" + ")} corners among ${group.length} siblings of one role`);
    }
  }

  // ---------- 4 / 2 Colour ----------
  const families = {};
  const addHue = (c, area, el, role) => {
    if (c[3] < 0.2 || area <= 0) return;
    const [L, C, H] = oklch(c);
    if (C < T("color.no-accent", "chroma") || L < 0.35) return; // grounds and inks are not accents
    const k = Math.round(H / 30) % 12;
    const f = (families[k] ||= { hue: `${hueName(k * 30)} ${k * 30}°`, area: 0, examples: [] });
    f.area += area * c[3];
    if (f.examples.length < 3) f.examples.push(`${role}: ${sel(el)}`);
  };
  const COLOR_TOKEN = /(?:rgba?|oklab|oklch|lab|lch|hsla?|color)\((?:[^()]|\([^()]*\))*\)|#[0-9a-f]{3,8}\b/gi;
  for (const el of els) {
    const s = cs(el);
    const a = inView(el.getBoundingClientRect());
    if (!a) continue;
    const bg = rgba(s.backgroundColor);
    addHue(bg, a, el, "fill");
    if (s.backgroundImage !== "none" && !/url\(/.test(s.backgroundImage)) {
      const tokens = s.backgroundImage.match(COLOR_TOKEN) || [];
      for (const t of tokens) addHue(rgba(t), a / tokens.length, el, "gradient");
    }
    if (num(s.borderTopWidth) > 0) addHue(rgba(s.borderTopColor), 2 * (el.offsetWidth + el.offsetHeight) * num(s.borderTopWidth), el, "border");
    if (textEls.has(el) || el.tagName.toLowerCase() === "svg") addHue(rgba(s.color), a * 0.25, el, el.tagName.toLowerCase() === "svg" ? "icon" : "text");
    if (bg[3] > 0.999 && a > varea * 0.25 && ((bg[0] === 255 && bg[1] === 255 && bg[2] === 255) || Math.max(bg[0], bg[1], bg[2]) <= 11)) add(2, 5, "stark-slab", el, `rgb(${bg.slice(0, 3).join(" ")}) over ${Math.round((a / varea) * 100)}% of the view`);
  }
  const baseGround = bgOf(document.body);
  const baseC = baseGround ? oklch(baseGround)[1] : 0;
  if (baseC > T("color.base-chroma", "max")) add(4, null, "base-chroma", document.body, `base ground oklch C ${baseC.toFixed(3)} is above ${T("color.base-chroma", "max")}`);
  const primaries = els.filter((e) => e.matches(".lit,.accent-fill") && !e.closest("[role=switch],[role=checkbox],[role=radio],[aria-pressed],[aria-checked]") && inView(e.getBoundingClientRect()) > 0);
  if (primaries.length > T("color.one-primary", "max")) add(4, 6, "one-primary", primaries[1], `${primaries.length} primary fills in view: ${primaries.slice(0, 3).map(sel).join(", ")}`);
  const h1 = els.find((e) => e.tagName === "H1");
  const pills = h1 ? els.filter((e) => !e.matches(INTERACTIVE) && !e.closest("nav,header,[role=banner]") && e.textContent.trim().length > 0 && e.textContent.trim().length <= 40 && e.children.length < 3 && (e.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING) && !e.contains(h1) && !h1.contains(e) && num(cs(e).borderTopLeftRadius) >= Math.min(e.getBoundingClientRect().height, e.getBoundingClientRect().width) / 2 - 0.5 && isBox(cs(e)) && e.getBoundingClientRect().bottom <= h1.getBoundingClientRect().top + 1 && h1.getBoundingClientRect().top - e.getBoundingClientRect().bottom < 120) : [];
  if (pills.length > T("color.one-primary", "pills")) add(4, 6, "one-primary", pills[0], `${pills.length} pill badge above the hero h1`);
  const fams = Object.values(families).sort((a, b) => b.area - a.area).map((f) => ({ ...f, share: +((f.area / varea) * 100).toFixed(2) }));
  if (!fams.length) add(4, 6, "no-accent", null, `no colour on screen reaches accent chroma (oklch C >= ${T("color.no-accent", "chroma")})`);
  else if (fams[1] && fams[1].area >= fams[0].area * T("color.competing-accents", "ratio")) add(4, 6, "competing-accents", null, `${fams[0].hue} ${fams[0].share}% vs ${fams[1].hue} ${fams[1].share}% of the view: is one the primary and the other a supporting hue with a named job?`);
  if (fams[0] && fams[0].share > T("color.accent-not-scarce", "share")) add(4, null, "accent-not-scarce", null, `${fams[0].hue} covers ${fams[0].share}% of the view`);

  // ---------- 16 Phone dock ----------
  if (touch) for (const el of els.filter((e) => e.matches("nav,[role=navigation],[role=tablist]"))) {
    const r = el.getBoundingClientRect();
    if (r.top < vh * 0.7 || r.bottom < vh - 48 || r.bottom > vh + 1) continue; // pinned along the bottom edge, not merely low on the page
    const places = [...el.querySelectorAll("a[href],[role=tab]")].filter(visible);
    if (places.length > T("shell.dock-overflow", "max")) add(16, null, "dock-overflow", el, `${places.length} destinations in the dock, ${T("shell.dock-overflow", "max")} at most`);
  }

  // ---------- 16 Targets, names, overflow ----------
  for (const el of interactive) {
    const r = el.getBoundingClientRect();
    const min = Math.min(r.width, r.height);
    const inProse = el.tagName === "A" && el.closest("p") && el.closest("p").textContent.trim().length > el.textContent.trim().length;
    if (inProse) continue;
    const pseudo = ["::before", "::after"].some((p) => cs(el, p).position === "absolute" && cs(el, p).content !== "none");
    const limit = touch ? T("access.small-target", "touch") : T("access.small-target", "fine");
    if (min < limit) add(16, 11, "small-target", el, `${Math.round(r.width)}x${Math.round(r.height)}px${pseudo ? " (a pseudo-element may extend the hit area: verify)" : ""}`);
    const name = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.innerText.trim() || el.getAttribute("alt") || (el.querySelector("img[alt]") && el.querySelector("img[alt]").alt) || (el.labels && el.labels.length) || el.getAttribute("placeholder");
    if (!name && !el.querySelector("svg")) add(16, 11, "unnamed-control", el, el.tagName.toLowerCase());
  }
  for (const el of els) {
    if (el.hasAttribute("title") && el.tagName !== "IFRAME") add(16, null, "dom-title", el, `title="${snippet(el.getAttribute("title"))}"`);
    if (el.tagName === "IMG" && !el.hasAttribute("alt")) add(16, 11, "img-no-alt", el, el.getAttribute("src") || "");
  }
  const scroller = document.scrollingElement || document.documentElement;
  if (scroller.scrollWidth > innerWidth + 1) add(16, null, "horizontal-overflow", null, `page is ${scroller.scrollWidth}px wide in a ${innerWidth}px viewport`);

  // ---------- 14 Surfaces ----------
  const LAYERS = new Set([10, 20, 30, 60, 70, 80, 90, 95, 100, 110, 120, 200]);
  // Computed gradients list resolved colours and bare positions (hints); fewer stops than a curve needs is a ramp.
  const GRADIENT = /(?<![\w-])(?:linear|radial|conic)-gradient\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g;
  const isRamp = (inner) => {
    const parts = inner.split(SHADOWS).map((p) => p.trim());
    const colours = parts.map((p) => (p.match(/^(?:rgba?|color|oklab|oklch|lab|lch|hsla?|hwb)\([^)]*\)/) || [])[0]).filter(Boolean);
    const hints = parts.filter((p) => /^-?[\d.]+(px|%)$/.test(p)).length;
    return new Set(colours).size > 1 && colours.length + hints < T("surface.linear-ramp", "stops");
  };
  const [tintC, neutralC, tintHue] = [T("surface.untinted-shadow", "chroma"), T("surface.untinted-shadow", "neutral"), T("surface.untinted-shadow", "hue")];
  for (const el of els) {
    const s = cs(el);
    const ramp = [s.backgroundImage, s.maskImage || s.webkitMaskImage].flatMap((v) => [...(v || "").matchAll(GRADIENT)]).find(([, inner]) => isRamp(inner));
    if (ramp) add(14, null, "linear-ramp", el, snippet(ramp[0]));
    const ground = s.boxShadow !== "none" && bgOf(el.parentElement || el);
    const [, gC, gH] = ground ? oklch(ground) : [0, 0, 0];
    if (gC >= tintC) for (const sh of s.boxShadow.split(SHADOWS)) {
      const lengths = sh.match(/-?[\d.]+px/g) || [];
      if (/inset/.test(sh) || lengths.slice(0, 3).every((v) => !num(v))) continue; // inner light or a ring, not a cast shadow
      const c = rgba((sh.match(COLOR_TOKEN) || [])[0]);
      const [, C, H] = oklch(c);
      if (c[3] && (C < neutralC || Math.abs(((H - gH + 540) % 360) - 180) > tintHue)) {
        add(14, null, "untinted-shadow", el, `${C < neutralC ? "neutral" : `${hueName(H)} ${Math.round(H)}°`} shadow on the ${hueName(gH)} ${Math.round(gH)}° ground (C ${gC.toFixed(3)})`);
        break;
      }
    }
    if (s.position !== "static" && s.zIndex !== "auto") {
      const z = parseInt(s.zIndex, 10);
      if (!LAYERS.has(z) && !(z >= -1 && z <= T("surface.raw-z-index", "max"))) add(14, null, "raw-z-index", el, `z-index ${z}`);
    }
    if (s.backdropFilter && s.backdropFilter !== "none") {
      const bm = s.backdropFilter.match(/\bblur\(\s*(\d+(?:\.\d+)?)px\s*\)/i);
      const sm = s.backdropFilter.match(/\bsaturate\(\s*(\d+(?:\.\d+)?)(%?)\s*\)/i);
      const blurPx = bm ? +bm[1] : 0;
      const satVal = sm ? (sm[2] === "%" ? +sm[1] / 100 : +sm[1]) : 0;
      if (blurPx > T("surface.backdrop-bounds", "blur") || satVal > T("surface.backdrop-bounds", "saturate")) {
        add(14, null, "backdrop-bounds", el, s.backdropFilter);
      }
      for (let p = el.parentElement; p; p = p.parentElement) {
        const pf = cs(p).backdropFilter;
        if (pf && pf !== "none") { add(14, null, "nested-blur", el, `inside ${sel(p)}`); break; }
      }
    }
  }
  // ---------- 6 Box in box ----------
  const cardLike = (el) => {
    const s = cs(el);
    const r = el.getBoundingClientRect();
    return r.width >= 120 && r.height >= 60 && !el.matches(INTERACTIVE) && num(s.borderTopLeftRadius) > 0 && num(s.paddingTop) >= 8 && (rgba(s.backgroundColor)[3] > 0.02 || (num(s.borderTopWidth) > 0 && rgba(s.borderTopColor)[3] > 0.02));
  };
  for (const el of els) {
    if (!cardLike(el)) continue;
    for (let p = el.parentElement, d = 0; p && d < 2; p = p.parentElement, d++)
      if (cardLike(p)) { add(6, null, "box-in-box", el, `card inside ${sel(p)}`); break; }
  }

  // ---------- 15 Motion coverage ----------
  const moves = (el) => {
    for (const p of [undefined, "::before", "::after"]) {
      const s = cs(el, p);
      if (s.transitionDuration.split(",").some((d) => num(d) > 0) || (s.animationName && s.animationName !== "none")) return true;
    }
    return false;
  };
  for (const el of interactive) {
    if (el.matches("input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select")) continue;
    const kidsMove = [...el.querySelectorAll("*")].slice(0, 12).some(moves);
    if (!moves(el) && !kidsMove) add(15, 7, "no-motion", el, `${el.tagName.toLowerCase()} "${snippet(el.innerText.trim() || el.getAttribute("aria-label") || "")}"`);
  }
  for (const el of els) {
    const s = cs(el);
    const durs = s.transitionDuration.split(",").map(num);
    if (!durs.some((d) => d > 0)) continue;
    const props = s.transitionProperty.split(",").map((p) => p.trim());
    if (props.includes("all")) add(15, null, "transition-all", el, s.transitionProperty);
    if (/(^|,\s*)ease-in(\s*,|$)/.test(s.transitionTimingFunction)) add(15, null, "ease-in", el, s.transitionTimingFunction);
    if (el.matches(INTERACTIVE) && Math.max(...durs) > 0.45) add(15, null, "slow-transition", el, `${Math.max(...durs)}s`);
  }
  const loops = [];
  for (const a of document.getAnimations()) {
    const t = a.effect && a.effect.target;
    if (!t || a.playState !== "running") continue;
    if (t instanceof SVGElement) add(15, null, "svg-animated", t, "animate a wrapping div, not the svg");
    if (a.effect.getComputedTiming().iterations === Infinity) {
      loops.push(sel(t));
      let props = [];
      try { props = a.effect.getKeyframes().flatMap((k) => Object.keys(k)); } catch {}
      if (props.some((p) => /^(width|height|top|left|right|bottom|margin|padding)/.test(p))) add(15, null, "layout-loop", t, props.join(", "));
    }
  }
  if (loops.length) add(15, null, "ambient-loops", null, `${loops.length} running: ${loops.slice(0, 4).join(" · ")} (each must be tied to live state)`);

  if (mode === "reduced") {
    const out = [];
    if (loops.length) out.push({ dim: 15, hl: null, check: "loop-under-reduced-motion", where: loops.slice(0, 6).join(" · "), detail: `${loops.length} infinite animations still running` });
    for (const el of interactive) {
      const max = Math.max(...cs(el).transitionDuration.split(",").map(num));
      if (max > T("motion.travel-under-reduced-motion", "s")) out.push({ dim: 15, hl: null, check: "travel-under-reduced-motion", where: sel(el), detail: `${max}s transition` });
    }
    return { findings: out };
  }

  return {
    meta: { url: location.href, viewport: `${vw}x${vh}`, touch, rootScale, elements: els.length, texts: texts.length, squircleSupported: !!squircleOK },
    stats: { textSizes: histogram, fonts, alignmentLines: alignLines.map((l) => +l[0].x.toFixed(1)), iconSizes, strokes, lucide: lucideCount, otherIcons: otherCount, iconOnly, hues: fams.map(({ hue, share, examples }) => ({ hue, share, examples })), uppercase: uppercase.length, loops, pixelContrastSkipped: pixelSkipped },
    pixelContrastQueue: pixelQueue,
    findings,
  };
}
