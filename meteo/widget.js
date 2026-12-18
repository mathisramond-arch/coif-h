// Météo là où je suis : maintenant, max et min, les prochaines heures, les prochains jours.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const draw = (d, w, h, paint) => Path({ d, width: w, height: h, ...paint });
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, design: "rounded", ...FULL } }; };

const P = (light, dark) => ({ light, dark });
const LOOKS = { clearDay: P("#1769D2", "#0E3566"), cloudyDay: P("#376CB4", "#1C3760"), rain: P("#2C4A8C", "#18284F"), snow: P("#4A6FB0", "#273C63"), clearNight: "#1D2870", cloudyNight: "#2B3554" };
const INK = "#FFFFFF", SOFT = "#FFFFFFD0", TRACK = "#FFFFFF2E", SUN = "#FFD15C";
const wet = c => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95, white = c => (c >= 71 && c <= 77) || c === 85 || c === 86;
const kind = (c, day) => (white(c) ? "snow" : wet(c) ? "rain" : c >= 3 ? (day ? "cloudyDay" : "cloudyNight") : day ? "clearDay" : "clearNight");
const word = c => (c === 0 ? "Dégagé" : c === 1 ? "Plutôt dégagé" : c === 2 ? "Éclaircies" : c === 3 ? "Couvert" : c <= 48 ? "Brouillard" : c <= 57 ? "Bruine" : c <= 67 ? "Pluie" : c <= 77 ? "Neige" : c <= 82 ? "Averses" : c <= 86 ? "Averses de neige" : "Orage");
const glyphKind = c => (c === 0 ? "clear" : c <= 2 ? "partly" : c === 3 ? "cloud" : c <= 48 ? "fog" : c <= 57 ? "drizzle" : white(c) ? "snow" : c >= 95 ? "storm" : "rain");
const ICONS = { clear: "sun", partly: "cloud-sun", cloud: "cloud", fog: "cloud-fog", drizzle: "cloud-rain", rain: "cloud-rain", snow: "cloud-snow", storm: "cloud-lightning" };
const skyOf = (c, day, size = 17) => skyGlyph(glyphKind(c), size, INK, SUN, "#9AD8FF", !day);
const deg = v => Math.round(v) + "°";
const span = d => "Max " + deg(d.hi) + " · Min " + deg(d.lo);

const line = (color, lineWidth = 2) => ({ stroke: color, lineWidth, lineCap: "round" });
const onGrid = s => s.match(/[A-Z][^A-Z]*/g).map(c => [c[0], ...(c.slice(1).match(/[\d.]+/g) || []).map((v, i) => (c[0] === "A" && i > 2 ? +v : v / 20))]);
const SKY_GLYPHS = { low: "M5 17.4C3.3 17.4 2 16.1 2 14.4C2 12.9 3.1 11.6 4.6 11.4C5.3 9.6 7 8.4 9 8.4C11.4 8.4 13.3 10.1 13.7 12.4C14.9 12.7 15.8 13.7 15.8 14.9C15.8 16.3 14.7 17.4 13.3 17.4Z", mid: "M5.6 15.6C3.7 15.6 2.2 14.1 2.2 12.2C2.2 10.5 3.5 9 5.2 8.8C6 6.4 7.9 4.6 10.2 4.6C12.9 4.6 15.1 6.8 15.5 9.6C16.9 9.9 17.8 11.2 17.8 12.6C17.8 14.3 16.6 15.6 15 15.6Z", high: "M5.6 12.4C3.7 12.4 2.2 10.9 2.2 9C2.2 7.3 3.5 5.8 5.2 5.6C6 3.6 7.9 2.2 10.2 2.2C12.9 2.2 15.1 4.2 15.5 6.8C16.9 7.1 17.8 8.2 17.8 9.6C17.8 11.2 16.6 12.4 15 12.4Z",
  sun: "M9.4 6.8C9.9 5.2 11.4 4.2 13 4.2C15.1 4.2 16.8 5.9 16.8 8C16.8 9.1 16.3 10.1 15.6 10.8C15.3 10.7 15.1 10.6 14.9 10.6C14 8.4 11.9 6.9 9.4 6.8Z", rays: "M13 1L13 2.2M17.9 3.1L17.1 3.9M20 8L18.8 8M8.1 3.1L8.9 3.9", moon: "M10.4 6.9C10.5 4.6 11.9 2.7 13.9 2C13.5 4.9 15.6 7.6 18.6 7.7C18.1 9.3 16.9 10.5 15.4 11C15.2 10.9 15.1 10.8 14.9 10.7C14.1 8.7 12.4 7.3 10.4 6.9Z",
  rain: "M6.4 14.6L5.4 17.8M10.4 14.6L9.4 17.8M14.4 14.6L13.4 17.8", drizzle: "M6 14.8L5.7 15.8M10 16.6L9.7 17.6M14 14.8L13.7 15.8", snow: "M6 15.2L6 15.3M10 15.2L10 15.3M14 15.2L14 15.3M8 17.8L8 17.9M12 17.8L12 17.9", fog: "M4 14.9L14 14.9M6 17.6L16 17.6", storm: "M10.8 13.2L7.6 16.6L9.8 16.6L9 19.4L12.6 15.6L10.2 15.6Z" };
const skyGlyph = (kind, font, cloud, sun, wet = cloud, night = false) => { const s = font * 1.2, fill = (k, c) => draw(onGrid(SKY_GLYPHS[k]), s, s, { fill: c }), rule = (k, c, w = 13) => draw(onGrid(SKY_GLYPHS[k]), s, s, line(c, s / w));
  return kind === "clear" ? Icon(night ? "moon" : "sun", { style: "fill", font, color: sun, label: kind }) : ZStack({ width: s, height: s, label: kind }, kind === "partly" ? [fill("low", cloud), fill(night ? "moon" : "sun", sun), night ? null : rule("rays", sun, 16)] : kind === "cloud" ? fill("mid", cloud) : [fill("high", cloud), kind === "storm" ? fill(kind, sun) : rule(kind, kind === "rain" || kind === "drizzle" ? wet : cloud, kind === "snow" ? 11 : 13)]); };

// The weather that holds now: the hour that has begun stands for "now" between 2 loads.
const nowOf = ctx => { const w = ctx.state.w; if (!w) return null; const at = w.hours.filter(h => h.at <= ctx.now).pop() ?? w.hours[0], fresh = ctx.now - at.at < 3600000;
  return { code: fresh ? at.code : w.code, temp: fresh ? at.temp : w.temp, day: ctx.now >= w.rise && ctx.now < w.set, today: w.days.filter(d => d.at <= ctx.now).pop() ?? w.days[0] }; };

widget = {
  layout: 2,
  initialState: { w: null, place: "", err: "" },
  refreshMinutes: 30,
  async load(ctx) {
    let here;
    try { here = await location.current({ maxAge: 600, place: true }); } catch (e) { if (!ctx.state.w) throw e; ctx.state.w = null; ctx.state.place = ""; ctx.state.err = "location"; return; }
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + here.latitude.toFixed(2) + "&longitude=" + here.longitude.toFixed(2)
      + "&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset"
      + "&forecast_days=7&timezone=auto&timeformat=unixtime&temperature_unit=" + ctx.units.temperature);
    if (!r.ok) throw new Error("HTTP " + r.status + " for forecast: " + (await r.text()).slice(0, 200));
    const d = await r.json();
    ctx.state.w = { zone: d.timezone, temp: d.current.temperature_2m, code: d.current.weather_code, day: d.current.is_day === 1, rise: d.daily.sunrise[0] * 1000, set: d.daily.sunset[0] * 1000,
      hours: d.hourly.time.map((t, i) => ({ at: t * 1000, temp: d.hourly.temperature_2m[i], code: d.hourly.weather_code[i], day: d.hourly.is_day[i] === 1 })),
      days: d.daily.time.map((t, i) => ({ at: t * 1000, hi: d.daily.temperature_2m_max[i], lo: d.daily.temperature_2m_min[i], code: d.daily.weather_code[i] })) };
    ctx.state.place = here.place?.city ?? here.place?.name ?? ""; ctx.state.err = "";
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) { const next = Math.ceil((ctx.now + 1000) / 3600000) * 3600000; return Array.from({ length: 6 }, (_, i) => ({ at: next + i * 3600000, state: {} })); },
  lockScreen: {
    circular: ctx => { const n = nowOf(ctx); return VStack({ spacing: 0 }, Icon(n ? ICONS[glyphKind(n.code)] : "thermometer", { font: 17, label: n ? word(n.code) : "Météo" }), Text(n ? deg(n.temp) : "--", { font: 20, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const n = nowOf(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text(ctx.state.place || "Météo", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(n ? deg(n.temp) + " · " + word(n.code) : "En attente", { font: 15, lineLimit: 1 }),
      n ? Text(span(n.today), { font: 15, lineLimit: 1, color: "secondary" }) : null); },
    inline: ctx => { const n = nowOf(ctx); return Text(n ? deg(n.temp) + " " + word(n.code) : "Météo", { lineLimit: 1 }); },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, w = ctx.state.w, xl = f === "extraLarge", xw = f === "extraWide", LEFT = { maxWidth: "infinity", frameAlign: "leading" };
    const n = nowOf(ctx), code = n ? n.code : 2, day = n ? n.day : true;
    const { t, second, hero, pair, round, root: base } = system({ ground: LOOKS[kind(code, day)], well: TRACK, ink: INK, gray: SOFT, accent: SUN }), digits = { monospacedDigit: true };
    // The motif: the sun or moon rides a dome of radius r, cx from the right, over a hill that follows the next 6 hours.
    const D = 864e5, k = !w ? 0.08 : day ? (ctx.now - w.rise) / (w.set - w.rise) : ((ctx.now - w.set) % D + D) % D / (D - w.set + w.rise), next = w ? w.hours.filter(h => h.at > ctx.now).slice(0, 6) : [];
    const scene = (y, r, cx, a, ...kids) => { const v = next.map(h => h.temp), lo = Math.min(...v), e = i => (y + a - a * ((v[i] - lo) / Math.max(3, Math.max(...v) - lo) || 0)) / H, s = r * 0.56, x = i => (37 + i * (W - 74) / 5) / W, b = y + a - r, m = W - cx;
      return ZStack({ ...base, fullBleed: true, padding: 0 }, ZStack({ align: "topLeading", label: w ? (day ? "Jour" : "Nuit") : "Ciel", ...FULL }, draw([["A", 0.5, 1, 1, 180, 360], ["Z"]], r * 2, r, { fill: "#FFFFFF1F", offset: { x: m - r, y: b } }),
        ZStack({ width: s, height: s, offset: { x: m - r * Math.cos(Math.PI * k) - s / 2, y: y + a - r * Math.sin(Math.PI * k) - s / 2 } }, day ? Circle({ fill: SUN }) : draw([["M", 0.4, 0], ["C", 0.15, 0.08, 0, 0.3, 0, 0.52], ["C", 0, 0.8, 0.22, 1, 0.5, 1], ["C", 0.72, 1, 0.92, 0.86, 1, 0.62], ["C", 0.6, 0.76, 0.26, 0.42, 0.4, 0], ["Z"]], s, s, { fill: SUN })),
        code > 1 && w ? ZStack({ width: r * 2, height: r, offset: { x: m - r, y: b + 6 - a } }, skyOf(Math.max(3, code), day, r / 2)) : null,
        [base.containerBackground, "#00083048"].map(fill => draw([["M", 0, e(0)], ...v.map((_, i) => ["Q", x(i), e(i), x(i + 0.5), (e(i) + e(Math.min(5, i + 1))) / 2]), ["L", 1, e(5)], ["L", 1, 1], ["L", 0, 1], ["Z"]], W, H, { fill }))),
        VStack({ spacing: 0, align: "leading", padding: 20, ...FULL }, kids)); };
    if (!w) return scene(H - 62, Math.min(W / 2.7, H - 90), W / 2, 0, Spacer(), t(ctx.loadError || ctx.state.err ? "Pas encore de météo" : "Localisation…", 17, "semibold", { ...LEFT, lineLimit: 2 }));
    const today = n.today, temp = n.temp, range = span(today);
    const now = hero(ctx.state.place || "Ici", deg(temp), f === "medium" ? 28 : 34), size = xl || xw ? 15 : 13;
    const sky = t(word(code), 15, "semibold", LEFT), again = round("arrow-clockwise", "Actualiser", "refresh", {}, { frameAlign: "topTrailing" });
    const is12 = ctx.units.hours === 12, hour = ms => new Intl.DateTimeFormat(is12 ? ctx.locale : "fr-FR", { ...(is12 ? { hour: "numeric", hour12: true } : { hour: "2-digit", hourCycle: "h23" }), timeZone: w.zone ?? ctx.timeZone }).format(new Date(ms)).replace(" ", "");
    const strip = HStack({ spacing: 0, maxWidth: "infinity" }, next.map((h, i) => [i ? Spacer({ minLength: 0 }) : null, VStack({ spacing: xl || xw ? 8 : 2, width: xl || xw ? 40 : 34 },
      second(hour(h.at), size, { fixedSize: true }), ZStack({ height: 21 }, skyOf(h.code, h.day)), t(deg(h.temp), size, "semibold", { ...digits, fixedSize: true }))]));
    if (f === "small") return scene(88, 34, 42, 6, now, Spacer({ minLength: 0 }), VStack({ align: "leading", spacing: 4, ...LEFT }, sky, second(deg(today.hi) + " / " + deg(today.lo), 15, digits)));
    if (f === "medium") return scene(72, 34, 72, 7, HStack({ align: "top", spacing: 12, ...LEFT }, HStack({ width: 104, frameAlign: "leading" }, now), pair(word(code), deg(today.hi) + " / " + deg(today.lo), 15, digits), again), Spacer({ minLength: 0 }), strip);
    // Large and up add the days, each with its span on the scale of the week.
    const days = w.days.filter(d => d.at >= today.at), colW = xw ? (W - 40 - 32) / 2 : W - 40;
    const low = Math.min(...w.days.map(d => d.lo)), high = Math.max(...w.days.map(d => d.hi)), bar = colW - 48 - 26 - 36 - 36 - 32, x = v => bar * (v - low) / Math.max(1, high - low), right = { ...digits, width: 36, frameAlign: "trailing" };
    const row = rowH => (d, i) => HStack({ spacing: 8, height: rowH, maxWidth: "infinity" }, t(i === 0 ? "Auj." : new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: w.zone ?? ctx.timeZone }).format(new Date(d.at + 43200000)), 15, "semibold", { width: 48, frameAlign: "leading" }),
      ZStack({ width: 26 }, skyOf(d.code, true)), second(deg(d.lo), 15, right),
      ZStack({ align: "leading", width: bar, height: 8 }, Capsule({ fill: TRACK, width: bar, height: 8 }), Capsule({ fill: SUN, width: Math.max(8, x(d.hi) - x(d.lo)), height: 8, offset: { x: x(d.lo) } })), t(deg(d.hi), 15, "semibold", right));
    if (xw) {
      const m = Math.min(days.length, 7), rowH = Math.min(56, Math.floor((H - 40 - 32) / m));
      return scene(140, 56, W - 290, 8, HStack({ align: "top", spacing: 32, ...FULL },
        VStack({ align: "leading", spacing: 0, width: colW, maxHeight: "infinity" }, now, Spacer({ height: 8 }), pair(word(code), range, 15, digits), Spacer({ minLength: 0 }), strip),
        ZStack({ align: "topTrailing", width: colW, maxHeight: "infinity" }, List({ id: "days", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, t("7 prochains jours", 17, "semibold", { minScale: 0.8, ...LEFT })), days.slice(0, m).map(row(rowH))), again)));
    }
    const m = Math.min(days.length, xl ? 7 : 4), gap = xl ? 16 : 8, top = xl ? 104 : 98, rowH = Math.min(56, Math.floor((H - 32 - top - (xl ? 73 : 57) - 4 * gap - 2) / m));
    const rule = Rectangle({ fill: "#FFFFFF1A", height: 1, margin: { vertical: gap } });
    return scene(88, xl ? 56 : 48, xl ? 92 : 84, gap, VStack({ spacing: 0, height: top + gap - 4 }, HStack({ align: "top", ...LEFT }, now, Spacer({ minLength: 0 }), again), Spacer({ minLength: 0 }), HStack(sky, second(range, 15, digits))), Spacer({ height: gap + 5 }),
      strip, rule, List({ id: "days", spacing: 0, margin: { bottom: -8 } }, days.slice(0, m).map(row(rowH))));
  },
};
