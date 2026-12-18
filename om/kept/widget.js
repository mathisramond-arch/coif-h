// OM : actus, prochain match, place en Ligue 1, meilleur buteur.
const TEAM = "176", ESPN = "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/teams/" + TEAM;
const NEWS = "https://news.google.com/rss/search?q=%22Olympique+de+Marseille%22&hl=fr&gl=FR&ceid=FR:fr";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const { ground, well, accent, t, second, round, root } = system({ ground: { light: "#0B3A6E", dark: "#071F3D" }, well: { light: "#13508F", dark: "#0E3361" }, ink: "#FFFFFF", gray: "#FFFFFFC7", accent: "#62CBF6", muted: "#FFFFFF99" });
const NAVY = "#0B2545";
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };

// dates, from start.js
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const clean = s => String(s || "").replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").trim();
const ordinal = n => (n === 1 ? "1er" : n + "e");
const stat = (stats, name) => (stats || []).find(s => s.name === name)?.value;
const plural = (n, one, many) => n + " " + (n > 1 ? many : one);

widget = {
  layout: 2,
  initialState: { om: null, news: [] },
  refreshMinutes: 60,
  async load(ctx) {
    const get = async (url, name, kind) => { const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status + " for " + name + ": " + (await r.text()).slice(0, 200)); return kind === "text" ? r.text() : r.json(); };
    const [team, roster, rss] = await Promise.all([get(ESPN, "team"), get(ESPN + "/roster", "roster"), get(NEWS, "news", "text")]);
    const tm = team?.team;
    if (!tm) throw new Error("no team in reply");
    const stats = tm.record?.items?.[0]?.stats, ev = tm.nextEvent?.[0], comp = ev?.competitions?.[0];
    const side = h => comp?.competitors?.find(c => c.homeAway === h), name = c => (!c ? "?" : c.id === TEAM ? "OM" : c.team?.shortDisplayName || c.team?.displayName || "?");
    const scorers = (roster?.athletes || []).map(a => ({ name: a.lastName || a.displayName, goals: (a.statistics?.splits?.categories || []).flatMap(c => c.stats || []).find(s => s.name === "totalGoals")?.value || 0 })).sort((a, b) => b.goals - a.goals);
    ctx.state.om = {
      rank: stat(stats, "rank") ?? null, points: stat(stats, "points") ?? null, played: stat(stats, "gamesPlayed") ?? 0,
      wins: stat(stats, "wins") ?? 0, ties: stat(stats, "ties") ?? 0, losses: stat(stats, "losses") ?? 0,
      next: ev && comp ? { at: Date.parse(ev.date), home: name(side("home")), away: name(side("away")), league: ev.league?.shortName || "", url: (ev.links || []).map(l => l.href).find(h => /^https:/.test(h)) || "" } : null,
      top: scorers[0] && scorers[0].goals > 0 ? scorers[0] : null };
    ctx.state.news = rss.split("<item>").slice(1).map(x => { const g = tag => clean((x.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">")) || [])[1]);
      const source = g("source"), title = g("title");
      return { title: source && title.endsWith(" - " + source) ? title.slice(0, -(source.length + 3)) : title, source, url: g("link"), at: Date.parse(g("pubDate")) || 0 }; })
      .filter(n => n.title && n.title.length <= 70 && /^https:\/\//.test(n.url)).sort((a, b) => b.at - a.at).slice(0, 20);
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  relevantNow(ctx) { const at = ctx.state.om?.next?.at; return !!at && ctx.now > at - 3 * 3600000 && ctx.now < at + 2.5 * 3600000; },
  timeline(ctx) { const at = ctx.state.om?.next?.at, marks = at ? [at - 3 * 3600000, at, at + 2.5 * 3600000].filter(m => m > ctx.now) : [];
    return [...midnights(ctx.now), ...marks.map(m => ({ at: m + 1000, state: {} }))].sort((a, b) => a.at - b.at); },
  lockScreen: {
    circular: ctx => { const om = ctx.state.om; return VStack({ spacing: 0 }, Icon("soccer-ball", { font: 15, label: "OM" }), Text(om?.rank ? ordinal(om.rank) : "OM", { font: 20, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const om = ctx.state.om, m = om?.next, w = widget.when(ctx, m);
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(om?.rank ? "OM · " + ordinal(om.rank) + " · " + om.points + " pts" : "OM", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(m ? m.home + " – " + m.away : "Pas de match prévu", { font: 15, lineLimit: 1, minScale: 0.6 }),
        m ? Text(w, { font: 15, lineLimit: 1, color: "secondary" }) : null); },
    inline: ctx => { const om = ctx.state.om, m = om?.next; return Text(m ? "OM " + (om.rank ? ordinal(om.rank) + " · " : "") + (m.home === "OM" ? m.away : m.home) + " " + widget.day(ctx, m.at) : "OM", { lineLimit: 1 }); },
  },
  extraWide: ctx => widget.render(ctx),
  day: (ctx, at) => formatOf("fr-FR", { day: "numeric", month: "short", timeZone: ctx.timeZone }).format(new Date(at)),
  when(ctx, m) { if (!m) return ""; const hm = formatOf(ctx.units.hours === 12 ? ctx.locale : "fr-FR", { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(new Date(m.at));
    if (ctx.now >= m.at && ctx.now < m.at + 2.5 * 3600000) return "En cours";
    const n = daysUntil(m.at, ctx.now, ctx.timeZone); return (n === 0 ? "Ce soir" : n === 1 ? "Demain" : widget.day(ctx, m.at)) + " · " + hm; },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, om = ctx.state.om, news = ctx.state.news, xl = f === "extraLarge", xw = f === "extraWide";
    const base = { ...root, spacing: 0, align: "leading" };
    if (!om) return VStack(base, Icon("soccer-ball", { font: 40, style: "duotone", color: "#FFFFFF", fill: accent, label: "OM" }), Spacer(), t("OM", 20, "bold"), second(ctx.loadError ? "Pas de données" : "Chargement…", 15));
    const m = om.next, rank = om.rank ? ordinal(om.rank) : "–", pts = om.points != null ? om.points + " pts" : "", game = m ? m.home + " – " + m.away : "Pas de match prévu", when = m ? widget.when(ctx, m) : "";
    const scorer = om.top ? "Buteur : " + om.top.name + ", " + plural(om.top.goals, "but", "buts") : "";
    const again = round("arrow-clockwise", "Actualiser", "refresh", {}, { frameAlign: "trailing", height: 32 });
    // The motif: the place on a sky blue scoreboard plate, in the navy of the club.
    const plate = (size, big) => ZStack({ width: size, height: size, label: "Place en Ligue 1 : " + rank + ", " + pts }, RoundedRectangle({ radius: "concentric", fill: accent }),
      VStack({ spacing: 0 }, t(rank, big, "bold", { color: NAVY, accentable: true }), t(pts, 15, "semibold", { color: NAVY })));
    const ago = at => { const mn = Math.max(0, Math.round((ctx.now - at) / 60000)); return mn < 60 ? mn + " min" : mn < 1440 ? Math.round(mn / 60) + " h" : Math.round(mn / 1440) + " j"; };
    const row = (h, lines, meta) => n => Link(n.url, VStack({ align: "leading", spacing: 4, height: h, maxWidth: "infinity", frameAlign: "leading" },
      t(n.title, 13, "semibold", { lineLimit: lines, ...LEFT }), meta ? second([n.source, n.at ? ago(n.at) : ""].filter(Boolean).join(" · "), 13) : null));
    const feed = (title, h, lines, meta, o = {}) => ZStack({ align: "topTrailing", maxHeight: "infinity", ...o }, news.length
      ? List({ id: "news", spacing: 0 }, Header({ height: 32, padding: { trailing: 32 } }, t(title, f === "medium" ? 15 : 17, "semibold", { minScale: 0.8, ...LEFT })), news.map(row(h, lines, meta)))
      : VStack({ ...FULL, align: "leading" }, t(title, 17, "semibold", { height: 32 }), second("Pas d'actu pour l'instant", 13)), again);
    const match = (size) => { const inner = VStack({ align: "leading", spacing: 6, maxWidth: "infinity", frameAlign: "leading" }, second("Prochain match", 13), t(game, size, "semibold", { minScale: 0.8, ...LEFT }), second(when + (m?.league ? " · " + m.league : ""), 13, { minScale: 0.8 }), scorer ? second(scorer, 13, { minScale: 0.8 }) : null); return m?.url ? Link(m.url, inner) : inner; };
    if (f === "small") return VStack({ ...base, padding: { horizontal: 4, bottom: 4 } }, news.length
      ? List({ id: "news", spacing: 0 }, Header({ height: 32 }, t("OM · " + rank, 17, "semibold", LEFT)), news.map(n => t(n.title, 13, "semibold", { lineLimit: 5, height: H - 68, ...LEFT, frameAlign: "bottomLeading" })))
      : VStack({ ...FULL, align: "leading", padding: { top: 4 } }, plate(72, 28), Spacer(), t(game, 13, "semibold", { minScale: 0.8 })));
    if (f === "medium") return HStack({ ...base, align: "top", spacing: 16, padding: { horizontal: 4, bottom: 4 } },
      VStack({ align: "leading", spacing: 4, width: 100, padding: { top: 4 } }, plate(64, 28), Spacer({ minLength: 0 }), t(game, 13, "semibold", { minScale: 0.8, ...LEFT }), second(when, 13, { minScale: 0.8, ...LEFT })),
      feed("Actus", H - 68, 4, false));
    const top = HStack({ align: "top", spacing: 12 }, plate(80, 34), match(15));
    // The season so far: wins, draws, losses.
    const tile = (v, label) => VStack({ align: "leading", spacing: 8, padding: { horizontal: 12 }, height: 56, maxWidth: "infinity", frameAlign: "leading", background: well, cornerRadius: 12 }, t(v, 15, "bold"), second(label, 13));
    const season = HStack({ spacing: 8, margin: { horizontal: -4 } }, tile(om.wins, om.wins > 1 ? "victoires" : "victoire"), tile(om.ties, om.ties > 1 ? "nuls" : "nul"), tile(om.losses, om.losses > 1 ? "défaites" : "défaite"));
    if (xw) { const colW = (W - 40 - 32) / 2;
      return HStack({ ...base, align: "top", spacing: 32, padding: { horizontal: 4, bottom: 4 } }, VStack({ align: "leading", spacing: 12, width: colW, maxHeight: "infinity", padding: { top: 4 } }, top, season, Spacer({ minLength: 0 }), second(plural(om.played, "match joué", "matchs joués") + " en Ligue 1", 13)),
        feed("Actus OM", Math.floor((H - 36 - 32 - 8) / 4), 2, true, { width: colW })); }
    if (xl) return VStack({ ...base, spacing: 12 }, top, season, feed("Actus OM", Math.floor((H - 40 - 80 - 12 - 56 - 12 - 32 - 8) / 4), 2, true));
    return VStack({ ...base, spacing: 12 }, top, feed("Actus OM", Math.floor((H - 40 - 80 - 12 - 32 - 8) / 3), 2, true));
  },
};
