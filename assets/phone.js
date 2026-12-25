/* iPhonen på startsidan (2026-12-13). En liten kopia av appen: startskärmen,
   testet på fem uppgifter, träning med facit, och menyn med statistik,
   historik, medaljer, arbetsordning, om appen, språk och utseende.

   Ingenting genereras här. Uppgifterna, texterna och regelexemplen kommer
   ur assets/phone/<språk>.json, som build/telefon.py skriver ur appens
   UIStrings.json och generatorns export. Figurerna ritas av matrix.js.
   Ingenting sparas och ingenting skickas: det man gör finns i telefonen
   tills sidan stängs.

   Telefonen ritas i appens egna mått (402 × 874 punkter, iPhone 17 Pro)
   och skalas som en bild. På desktop flyttas den till hyllan i
   högerkanten och följer med när sidan rullar. */
(function () {
  "use strict";
  var R = window.MatrixRender;
  var root = document.querySelector("[data-phone]");
  if (!R || !root) return;

  var W = 402, H = 874, BEZEL = 12;
  var LETTERS = ["A", "B", "C", "D", "E", "F"];
  var SECONDS = 120; // AppConfiguration.secondsPerPuzzle
  var START_LEVEL = 4; // AppConfiguration.startingTestLevel, i svaret om nivån
  var FREE = 5; // AppConfiguration.freeTrainingPuzzles
  var FREE_RULES = 3; // MethodView.freeRuleCount
  // Det som är låst i appen utan köp är låst här också (Petters beslut
  // 2026-12-13): träning efter fem uppgifter, reglerna efter de tre första,
  // genomgången efter testet, och Uppgradera. Köpväggen är en stor länk
  // till App Store. Webbens test på fem uppgifter är öppet, som provet på
  // startsidan alltid varit; i appen ingår testet i köpet.
  var TEST_OPEN = true;
  var pageLang = (document.documentElement.lang || "sv").slice(0, 2);
  var appUrl = root.getAttribute("data-phone-app");
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var device = root.querySelector(".iphone-device");
  var screen = root.querySelector(".iphone-screen");
  var data = null;

  /* ---- Texter --------------------------------------------------------- */

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function fill(s, values) {
    return String(s).replace(/\{(\w+)\}/g, function (_, k) { return values && k in values ? values[k] : "{" + k + "}"; });
  }
  function t(key, values) {
    var s = data.t[key];
    if (s == null) s = data.t[key + ".other"];
    return s == null ? key : fill(s, values);
  }
  // Samma regler som PluralCategory: .one bara för exakt 1, polskans .few
  // för 2–4, 22–24 osv., annars .other eller nyckeln utan suffix.
  function plural(key, n, values) {
    var v = Object.assign({ count: n }, values || {});
    var cat = "other";
    if (n === 1) cat = "one";
    else if (data.lang === "pl" && n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) cat = "few";
    var s = data.t[key + "." + cat] || data.t[key + ".other"] || data.t[key];
    return s == null ? key : fill(s, v);
  }
  function web(key, values) { return R.t(pageLang, key, values); }

  /* ---- Tillstånd ------------------------------------------------------ */

  var state = {
    answered: 0,       // besvarade uppgifter, test och träning
    trained: 0,        // träningsuppgifter
    streak: 0, bestStreak: 0,
    rules: {},         // regeltyp: { seen, wrong }
    tests: [],         // { answers, score, total, time }
    medals: {},        // id: true
    testUsed: false,   // testet påbörjat (ett svar räcker)
    look: null         // null (följ sidan), "light", "dark"
  };

  // Testet och de fem träningsuppgifterna går att göra en gång på webben
  // (Petters beslut 2026-12-13), sedan bara en knapp till appen. Därför
  // sparas det man gjort i webbläsarens localStorage, som språkraden i
  // lang.js: ingen kaka, och ingenting skickas. Den som tömmer sin
  // webbläsare kan göra om det; spärren är en tröskel, inget lås.
  var STORE = "matristraning.telefon.v1";
  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORE) || "null");
      if (!saved) return;
      ["answered", "trained", "streak", "bestStreak", "rules", "tests", "medals", "testUsed"].forEach(function (k) {
        if (saved[k] != null) state[k] = saved[k];
      });
    } catch (e) {}
  }
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        answered: state.answered, trained: state.trained, streak: state.streak, bestStreak: state.bestStreak,
        rules: state.rules, medals: state.medals, testUsed: state.testUsed,
        tests: state.tests.map(function (x) { return { score: x.score, total: x.total, time: x.time }; })
      }));
    } catch (e) {}
  }
  var stack = [{ name: "start" }]; // skärmarna under startskärmen
  var session = null;               // pågående omgång, över allt annat
  var menuOpen = null;              // null, "main", "language", "appearance"

  var MEDALS = [
    { id: "tasks3", tasks: 3 }, { id: "tasks5", tasks: 5 }, { id: "tasks10", tasks: 10 },
    { id: "tasks25", tasks: 25 }, { id: "tasks50", tasks: 50 }, { id: "tasks100", tasks: 100 },
    { id: "firstTest" }, { id: "threeTests" }, { id: "level7", level: 7 }, { id: "level10", level: 10 },
    { id: "gain2" }, { id: "streak10" }
  ];
  function medalName(m) {
    if (m.tasks) return plural("medal.tasks", m.tasks);
    if (m.level) return t("puzzle.level", { level: m.level }).replace(/^./, function (c) { return c.toUpperCase(); });
    return t("medal." + m.id);
  }
  function medalHow(m) {
    if (m.tasks) return plural("medal.tasks.how", m.tasks);
    if (m.level) return t("medal.level.how", { level: m.level });
    return t("medal." + m.id + ".how");
  }
  // Ett test på webben är fem uppgifter, inte ett helt test i appen, så
  // test- och nivåmedaljerna går inte att ta här.
  function earnedNow(m) {
    if (m.tasks) return state.answered >= m.tasks;
    if (m.id === "streak10") return state.bestStreak >= 10;
    return false;
  }
  function awardMedals() {
    var fresh = [];
    MEDALS.forEach(function (m) {
      if (!state.medals[m.id] && earnedNow(m)) { state.medals[m.id] = true; fresh.push(m); }
    });
    return fresh;
  }

  // Beredskapen som i appen (Readiness): 20 uppgifter och ett helt test,
  // 50 och två, 100 och tre. Webbens test är inga hela test.
  var STAGES = [{ tasks: 20, tests: 1 }, { tasks: 50, tests: 2 }, { tasks: 100, tests: 3 }];
  function stage() {
    var s = 0;
    for (var i = 0; i < STAGES.length; i++) if (state.answered >= STAGES[i].tasks && 0 >= STAGES[i].tests) s = i + 1;
    return s;
  }

  function record(puzzle, chosen) {
    var right = chosen === puzzle.answer;
    state.answered += 1;
    state.streak = right ? state.streak + 1 : 0;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    puzzle.rules.forEach(function (kind, i) {
      var r = state.rules[kind] || (state.rules[kind] = { seen: 0, wrong: 0, name: puzzle.names[i] });
      r.seen += 1;
      if (!right) r.wrong += 1;
    });
    return right;
  }

  /* ---- Bitar ---------------------------------------------------------- */

  var ICON = {
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    more: '<circle cx="5" cy="12" r="1.6" class="dot"/><circle cx="12" cy="12" r="1.6" class="dot"/><circle cx="19" cy="12" r="1.6" class="dot"/>',
    stats: '<path d="M3 4v16h18"/><path d="M6 15l4-5 4 3 5-7"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>',
    medal: '<circle cx="12" cy="15" r="5.5"/><path d="M8.5 10.5L6 3h4l2 5 2-5h4l-2.5 7.5"/><path d="M12 12.6l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z" class="fillish"/>',
    list: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4.5 4.5v3M3.6 13.2c.4-.9 2.2-.9 2.2.3 0 .9-2.2 1.6-2.2 2.5h2.3M3.6 17.6h1.2c1.5 0 1.5 1.9 0 1.9h-1.2"/>',
    about: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6"/><circle cx="12" cy="17" r="0.9" class="dot"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 2.6 15.4 0 18M12 3c-2.6 2.6-2.6 15.4 0 18"/>',
    look: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" class="fillish"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5" class="fillish"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    star: '<path d="M12 2.8l2.8 5.7 6.3.9-4.55 4.45 1.07 6.25L12 17.15 6.38 20.1l1.07-6.25L2.9 9.4l6.3-.9z" class="fillish"/>',
    bolt: '<path d="M13 2L5 13.5h6L10 22l8-11.5h-6z" class="fillish"/>',
    // Köpväggens rader, som appens SF-symboler (2.7).
    trend: '<path d="M3 4v16h18"/><path d="M6.5 15.5l4-4.5 3 2.5 6-6.5"/><path d="M15 7h4.5v4.5"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2v.5h5V16c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    infinity: '<path d="M12 12c-2-2.6-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.4 5.5-4zm0 0c2 2.6 3.6 4 5.5 4a4 4 0 0 0 0-8c-1.9 0-3.5 1.4-5.5 4z"/>',
    sparkles: '<path d="M10 3.5l1.6 4.4 4.4 1.6-4.4 1.6L10 15.5l-1.6-4.4L4 9.5l4.4-1.6z" class="fillish"/><path d="M17.5 13.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" class="fillish"/>',
    seal: '<path d="M12 2.8l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.5.9 2.5-2.2 1.6-.8 2.6-2.7-.1L12 21.2l-2.2-1.6-2.7.1-.8-2.6L4.1 15.5l.9-2.5-.9-2.5 2.2-1.6.8-2.6 2.7.1z" class="fillish"/><path d="M8.6 12.2l2.3 2.3 4.5-4.6"/>'
  };
  var BENEFITS = ["trend", "bulb", "infinity", "sparkles", "seal"];
  function icon(name, cls) {
    return '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + ICON[name] + "</svg>";
  }

  var STATUS_SVG = '<span class="sb-icons" aria-hidden="true">' +
    '<svg viewBox="0 0 20 12" class="sb-signal"><rect x="0" y="8" width="3.4" height="4" rx="1"/><rect x="5.4" y="5.5" width="3.4" height="6.5" rx="1"/><rect x="10.8" y="3" width="3.4" height="9" rx="1"/><rect x="16.2" y="0" width="3.4" height="12" rx="1"/></svg>' +
    '<svg viewBox="0 0 18 13" class="sb-wifi"><path d="M9 12.4l2.4-2.9a3.6 3.6 0 0 0-4.8 0z"/><path d="M3.9 7.2a7.4 7.4 0 0 1 10.2 0l1.6-1.9a10 10 0 0 0-13.4 0z"/><path d="M1.2 4a11.4 11.4 0 0 1 15.6 0L18 2.6a13.4 13.4 0 0 0-18 0z" opacity=".9"/></svg>' +
    '<svg viewBox="0 0 28 13" class="sb-battery"><rect x="0.6" y="0.6" width="23.8" height="11.8" rx="3.6" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="1.1"/><rect x="2.4" y="2.4" width="20.2" height="8.2" rx="2.1"/><path d="M26 4.4v4.2c.9-.3 1.5-1.1 1.5-2.1s-.6-1.8-1.5-2.1z" opacity=".45"/></svg>' +
    "</span>";

  function statusBar() {
    return '<div class="sb" aria-hidden="true"><span class="sb-time">9:41</span><span class="sb-island"></span>' + STATUS_SVG + "</div>";
  }

  function grid(cells, reveal, cls) {
    var h = '<div class="matrix ph-matrix ' + (cls || "") + '" role="img" aria-label="' + esc(t("puzzle.matrix")) + '">';
    for (var i = 0; i < 9; i++) {
      if (i === 8 && reveal) h += '<div class="cell revealed">' + R.renderCell(reveal) + "</div>";
      else h += '<div class="cell">' + (cells[i] ? R.renderCell(cells[i]) : R.renderMissing()) + "</div>";
    }
    return h + "</div>";
  }

  function stageDot(s) {
    return '<span class="stage-dot stage-' + s + '">' + icon(s === 3 ? "bolt" : (s === 0 ? "medal" : "check")) + "</span>";
  }

  function navPage(title, body, extraClass) {
    return '<div class="scr page ' + (extraClass || "") + '">' +
      '<div class="navbar"><button type="button" class="glass circle" data-act="back" aria-label="‹">' + icon("back") + "</button>" +
      '<span class="nav-title">' + esc(title) + "</span><span class=\"circle-spacer\"></span></div>" +
      '<div class="body"><p class="page-title" role="heading" aria-level="2">' + esc(title) + "</p>" + body + "</div></div>";
  }
  function section(title, inner, note) {
    return '<div class="sec"><p class="sec-title">' + esc(title) + "</p>" + inner +
      (note ? '<p class="sec-note">' + esc(note) + "</p>" : "") + "</div>";
  }
  function appButton(label) {
    return '<a class="pbtn primary" href="' + esc(appUrl) + '">' + R.appleLogo + esc(label) + "</a>";
  }

  /* ---- Skärmarna ------------------------------------------------------ */

  function startScreen() {
    var s = stage();
    var top = '<div class="topbar">' +
      (state.answered > 0 ? '<button type="button" class="pill badge status" data-act="medals">' + stageDot(s) +
        "<span>" + esc(t("readiness.stage." + s)) + "</span></button>" : "") +
      '<button type="button" class="pill badge upgrade" data-act="upgrade">' + icon("star", "gold") + "<span>" + esc(t("start.upgrade")) + "</span></button>" +
      '<span class="grow"></span><button type="button" class="glass circle" data-act="menu" aria-label="' + esc(t("menu.title")) +
      '" aria-haspopup="menu">' + icon("more") + "</button></div>";
    return '<div class="scr start">' + top +
      '<div class="start-mid"><p class="hero-title" role="heading" aria-level="2">' + esc(t("app.name")) + '</p><p class="intro">' + esc(t("start.subtitle")) + "</p>" +
      '<div class="specimen">' + grid(data.specimen) + "</div></div>" +
      // När både testet och de fem träningsuppgifterna är gjorda finns
      // bara knappen till appen kvar.
      '<div class="start-actions">' + (state.testUsed && state.trained >= FREE
        ? appButton(web("getApp")).replace('class="pbtn primary"', 'class="pbtn primary start-btn"')
        // Som i 2.7: Träna med facit överst och fylld, Gör testet under.
        : '<button type="button" class="pbtn primary start-btn" data-act="train">' + esc(t("start.train")) + "</button>" +
          '<button type="button" class="pbtn secondary start-btn" data-act="test">' + esc(t("start.test")) + "</button>") +
      "</div></div>";
  }

  function menuHtml() {
    var rows;
    if (menuOpen === "language") {
      rows = '<button type="button" class="mrow head" data-act="menu-main">' + icon("back") + "<span>" + esc(t("settings.language")) + "</span></button>";
      languages().forEach(function (l) {
        rows += '<a class="mrow" href="' + esc(l.href) + '" hreflang="' + esc(l.lang) + '">' +
          (l.current ? icon("check") : '<span class="ic"></span>') + "<span>" + esc(l.name) + "</span></a>";
      });
    } else if (menuOpen === "appearance") {
      rows = '<button type="button" class="mrow head" data-act="menu-main">' + icon("back") + "<span>" + esc(t("appearance.title")) + "</span></button>";
      [[null, "system"], ["light", "light"], ["dark", "dark"]].forEach(function (o) {
        rows += '<button type="button" class="mrow" data-act="look" data-look="' + (o[0] || "") + '">' +
          (state.look === o[0] ? icon("check") : '<span class="ic"></span>') + "<span>" + esc(t("appearance." + o[1])) + "</span></button>";
      });
    } else {
      var item = function (act, ic, label, sub) {
        return '<button type="button" class="mrow" data-act="' + act + '" role="menuitem">' + icon(ic) + "<span>" + esc(label) + "</span>" +
          (sub ? icon("chevron", "trail") : "") + "</button>";
      };
      rows = item("stats", "stats", t("menu.statistics")) + item("history", "history", t("menu.history")) +
        item("medals", "medal", t("medals.title")) + item("method", "list", t("start.method")) +
        item("about", "about", t("menu.about")) + '<span class="msep"></span>' +
        item("menu-language", "globe", t("settings.language"), true) + item("menu-appearance", "look", t("appearance.title"), true);
    }
    return '<div class="veil" data-act="menu-close"></div><div class="menu glass" role="menu">' + rows + "</div>";
  }

  // Språken är sidans egna länkar i sidfoten, så att adresserna stämmer på
  // båda domänerna.
  function languages() {
    var list = [{ lang: pageLang, name: document.documentElement.getAttribute("data-lang-name") || "", href: "#", current: true }];
    var seen = {};
    seen[pageLang] = true;
    var own = document.querySelector('.nav .lang span');
    var links = document.querySelectorAll("footer a[hreflang]");
    for (var i = 0; i < links.length; i++) {
      var code = links[i].getAttribute("hreflang").slice(0, 2);
      if (seen[code]) continue;
      seen[code] = true;
      list.push({ lang: code, name: links[i].textContent.trim(), href: links[i].getAttribute("href") });
    }
    list[0].name = NAMES[pageLang] || (own ? own.textContent : pageLang);
    return list;
  }
  var NAMES = { sv: "Svenska", en: "English", de: "Deutsch", nb: "Norsk", da: "Dansk", nl: "Nederlands", fr: "Français", es: "Español", fi: "Suomi", pl: "Polski" };

  function statsScreen() {
    var tiles = '<div class="card tiles"><div><span class="big">' + state.trained + "</span><span>" + esc(t("stats.trained")) +
      "</span></div><div><span class=\"big\">" + state.tests.length + "</span><span>" + esc(t("stats.tests")) + "</span></div></div>";
    var timeline = section(t("stats.timeline"), '<div class="card"><p class="soft">' + esc(t("stats.timeline.empty")) + "</p></div>");
    var kinds = Object.keys(state.rules);
    var rules;
    if (!kinds.length) rules = '<div class="card"><p class="soft">' + esc(t("stats.rules.empty")) + "</p></div>";
    else {
      kinds.sort(function (a, b) {
        var ra = state.rules[a].wrong / state.rules[a].seen, rb = state.rules[b].wrong / state.rules[b].seen;
        return rb - ra || state.rules[b].seen - state.rules[a].seen;
      });
      rules = '<div class="card rows">' + kinds.map(function (k) {
        var r = state.rules[k], rate = Math.round(100 * r.wrong / r.seen);
        return '<button type="button" class="row" data-act="example" data-kind="' + esc(k) + '"><span class="row-main"><strong>' + esc(r.name) +
          "</strong><span class=\"bar\"><span style=\"width:" + Math.max(rate, 2) + '%"></span></span><span class="soft small">' +
          esc(t("start.weakest.rate", { rate: rate })) + " · " + esc(plural("stats.rules.seen", r.seen)) + "</span></span>" + icon("chevron", "trail") + "</button>";
      }).join("") + "</div>";
    }
    return navPage(t("menu.statistics"), tiles + timeline + section(t("stats.rules"), rules, kinds.length ? t("stats.rules.note") : null));
  }

  function historyScreen() {
    var body;
    if (!state.tests.length) body = '<div class="card"><p class="soft">' + esc(t("history.empty")) + "</p></div>";
    else {
      body = '<div class="card rows">' + state.tests.slice().reverse().map(function (test, i) {
        var index = state.tests.length - 1 - i;
        return '<button type="button" class="row" data-act="review" data-test="' + index + '"><span class="row-main"><strong>' +
          esc(t("puzzle.score", { correct: test.score, total: test.total })) + '</strong><span class="soft small">' + esc(test.time) +
          "</span></span>" + icon("chevron", "trail") + "</button>";
      }).join("") + "</div>";
    }
    return navPage(t("menu.history"), body);
  }

  // Genomgången ingår i köpet, som i appen (ResultView.lockedReview).
  function lockedReview() {
    return '<div class="card locked-review"><p>' + icon("lock") + "<span>" + esc(t("result.review.locked")) + "</span></p>" +
      '<button type="button" class="pbtn secondary wide" data-act="paywall" data-reason="review">' + esc(t("result.review.unlock")) + "</button></div>";
  }

  function reviewScreen(index) {
    var test = state.tests[index];
    return navPage(t("result.review"), '<p class="intro">' + esc(t("puzzle.score", { correct: test.score, total: test.total })) + "</p>" + lockedReview());
  }

  function medalsScreen() {
    var s = stage();
    var next = s < 3 ? STAGES[s] : null;
    var ready = '<div class="card ready"><div class="ready-head">' + stageDot(s) + "<strong>" + esc(t("readiness.stage." + s)) + "</strong></div>" +
      (next ? '<p class="soft">' + esc(t("readiness.next", { stage: t("readiness.stage." + (s + 1)) })) + "</p>" +
        '<div class="req"><span>' + esc(t("readiness.requirement.tasks")) + "</span><span>" + esc(t("readiness.standing", { have: Math.min(state.answered, next.tasks), need: next.tasks })) + "</span></div>" +
        '<div class="req"><span>' + esc(t("readiness.requirement.tests")) + "</span><span>" + esc(t("readiness.standing", { have: 0, need: next.tests })) + "</span></div>"
        : '<p class="soft">' + esc(t("readiness.top")) + "</p>") + "</div>";
    var count = MEDALS.filter(function (m) { return state.medals[m.id]; }).length;
    var tiles = '<div class="medal-grid">' + MEDALS.map(function (m) {
      var got = !!state.medals[m.id];
      return '<div class="card medal ' + (got ? "got" : "") + '"><span class="medal-icon">' + (m.tasks ? "<b>" + m.tasks + "</b>" : icon(m.id === "streak10" ? "bolt" : "star")) +
        "</span><strong>" + esc(medalName(m)) + '</strong><span class="soft small">' + esc(got ? t("medals.earned") : medalHow(m)) + "</span></div>";
    }).join("") + "</div>";
    return navPage(t("medals.title"), '<p class="intro">' + esc(t("medals.intro")) + "</p>" + section(t("readiness.title"), ready) +
      section(t("medals.count", { count: count, total: MEDALS.length }), tiles));
  }

  function methodScreen() {
    var steps = '<div class="card"><ol class="steps-list">' + [1, 2, 3, 4, 5].map(function (i) {
      return "<li>" + esc(t("start.method." + i)) + "</li>";
    }).join("") + "</ol></div>";
    var row = function (e, open) {
      return '<' + (open ? 'button type="button"' : "div") + ' class="row" ' + (open ? 'data-act="example" data-kind="' + esc(e.kind) + '"' : "") +
        '><span class="row-main"><strong>' + esc(e.name) + '</strong><span class="soft small">' + esc(e.lines[0] || "") + "</span></span>" +
        (open ? icon("chevron", "trail") + "</button>" : "</div>");
    };
    // Tre regler är öppna, två till syns uttonade, sedan vad som är kvar
    // och knappen till köpväggen (MethodView.lockedRules).
    var rules = '<div class="card rows">' + data.examples.slice(0, FREE_RULES).map(function (e) { return row(e, true); }).join("") + "</div>" +
      '<div class="locked-rules"><div class="card rows faded" aria-hidden="true">' +
      data.examples.slice(FREE_RULES, FREE_RULES + 2).map(function (e) { return row(e, false); }).join("") + "</div>" +
      '<div class="locked-text"><h2>' + esc(plural("method.locked.title", data.examples.length)) + "</h2><p>" + esc(t("method.locked.body")) + "</p>" +
      '<button type="button" class="pbtn primary" data-act="paywall" data-reason="rules">' + esc(t("method.locked.button")) + "</button>" +
      '<p class="soft small">' + esc(t("paywall.oneTime.title")) + "</p></div></div>";
    return navPage(t("start.method"), '<p class="intro">' + esc(t("method.intro")) + "</p>" + section(t("method.steps.title"), steps) +
      section(t("method.rules.title"), rules));
  }

  function aboutScreen() {
    var intro = '<div class="card">' + [1, 2, 3].map(function (i) { return "<p>" + esc(t("about.intro." + i)) + "</p>"; }).join("") + "</div>";
    var qa = '<div class="card qa">' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (i) {
      return "<details><summary>" + esc(t("about.q." + i)) + icon("chevron", "trail") + "</summary><p>" +
        esc(t("about.a." + i, { start: START_LEVEL, count: FREE })) + "</p></details>";
    }).join("") + "</div>";
    return navPage(t("menu.about"), intro + section(t("about.qa"), qa));
  }

  function exampleScreen(kind) {
    var e = data.examples.filter(function (x) { return x.kind === kind; })[0];
    if (!e) return null;
    var cells = e.cells.slice(0, 8);
    return navPage(e.name, '<p class="intro">' + esc(t("example.intro")) + "</p>" +
      '<div class="card flush">' + grid(cells, e.options[e.answer], "solved") + "</div>" +
      '<div class="card"><ul class="lines">' + e.lines.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul></div>");
  }

  /* ---- Omgången ------------------------------------------------------- */

  function sessionScreen() {
    var s = session, p = s.puzzles[s.index], answered = s.answered;
    var title = t("puzzle.task", { index: s.index + 1, total: s.puzzles.length });
    var top = '<div class="topbar session-top"><button type="button" class="glass circle" data-act="quit" aria-label="' + esc(t("puzzle.quit")) + '">' +
      icon("close") + '</button><span class="sess-title">' + esc(title) + '</span><span class="glass circle timer" data-timer>' + clock(s.left) + "</span></div>";
    var body;
    if (!answered) {
      body = '<div class="board">' + grid(p.cells) + "</div>" + '<div class="opts">' + p.options.map(function (o, i) {
        return '<button type="button" class="option' + (s.chosen === i ? " chosen" : "") + '" data-act="choose" data-option="' + i + '" aria-label="' +
          esc(t("puzzle.option", { letter: LETTERS[i] })) + '"><span class="letter">' + LETTERS[i] + "</span>" + R.renderCell(o) + "</button>";
      }).join("") + "</div>";
    } else {
      var right = s.chosen === p.answer;
      var head = s.chosen == null ? t("puzzle.timeout") : (right ? t("puzzle.correct") : t("puzzle.correctIs", { letter: LETTERS[p.answer] }));
      body = '<div class="board small">' + grid(p.cells, p.options[p.answer]) + "</div>" + '<div class="opts row6">' + p.options.map(function (o, i) {
        var cls = i === p.answer ? " is-right" : (i === s.chosen ? " is-wrong" : " dim");
        var mark = i === p.answer ? '<span class="mark ok">' + icon("check") + "</span>" : (i === s.chosen ? '<span class="mark no">' + icon("close") + "</span>" : "");
        return '<div class="option' + cls + '"><span class="letter">' + LETTERS[i] + "</span>" + R.renderCell(o) + mark + "</div>";
      }).join("") + "</div>" +
        '<div class="card facit ' + (right ? "ok" : "no") + '"><p class="facit-head"><span class="mark ' + (right ? "ok" : "no") + '">' + icon(right ? "check" : "close") + "</span>" + esc(head) + "</p>" +
        '<ul class="lines">' + p.lines.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul>" +
        '<div class="facit-rules"><p class="soft">' + esc(t("example.see")) + "</p>" + p.rules.map(function (k, i) {
          return '<button type="button" class="rule-link" data-act="example" data-kind="' + esc(k) + '"><span>' + esc(p.names[i]) + "</span>" + icon("chevron", "trail") + "</button>";
        }).join("") + "</div></div>";
    }
    var label = answered ? t("puzzle.next") : t("puzzle.answer");
    var bottom = '<div class="bottombar glass"><button type="button" class="pbtn primary wide" data-act="' + (answered ? "next" : "answer") + '"' +
      (!answered && s.chosen == null ? " disabled" : "") + ">" + esc(label) + "</button></div>";
    return '<div class="scr session' + (answered ? " answered" : "") + '">' + top + '<div class="body">' + body + "</div>" + bottom + "</div>";
  }

  function clock(n) { n = Math.max(0, n); return Math.floor(n / 60) + ":" + ("0" + (n % 60)).slice(-2); }

  function steps(s) {
    return '<div class="steps">' + s.puzzles.map(function (p, i) {
      return '<span class="' + (s.answers[i] === p.answer ? "right" : "wrong") + '"></span>';
    }).join("") + "</div>";
  }

  function medalNews(list) {
    if (!list.length) return "";
    return '<button type="button" class="card news" data-act="medals"><span class="medal-icon got">' + icon("medal") + "</span><span><strong>" +
      esc(t(list.length > 1 ? "medals.new.many" : "medals.new")) + "</strong><span class=\"soft small\">" +
      esc(list.map(medalName).join(", ")) + "</span></span>" + icon("chevron", "trail") + "</button>";
  }

  function resultScreen() {
    var s = session, score = s.answers.filter(function (a, i) { return a === s.puzzles[i].answer; }).length;
    var total = s.puzzles.length, test = s.mode === "test";
    var head = '<div class="topbar session-top"><button type="button" class="glass circle" data-act="home" aria-label="' + esc(t("result.home")) + '">' +
      icon("close") + "</button><span class=\"grow\"></span></div>";
    // Efter testet (Petters önskemål 2026-12-21): bara resultatet och
    // vägen vidare, "Fortsätt träna på" och App Store. Träningen behåller
    // sin sammanfattning.
    if (test) {
      return '<div class="scr result clean">' + head + '<div class="body"><div class="clean-end">' + steps(s) +
        '<p class="soft">' + esc(web("resultLabel")) + '</p><p class="score">' +
        esc(t("puzzle.score", { correct: score, total: total })) + "</p>" +
        '<p class="continue">' + esc(web("continueOn")) + "</p>" +
        '<a class="pbtn primary store-big" href="' + esc(appUrl) + '">' + R.appleLogo + "App Store</a>" +
        "</div></div></div>";
    }
    var body = steps(s) +
      '<div class="result-top"><p class="soft">' + esc(test ? web("resultLabel") : t("start.train")) + '</p><p class="score">' +
      esc(t("puzzle.score", { correct: score, total: total })) + "</p>" +
      (test ? "" : '<p class="soft small">' + esc(t("training.summary.note")) + "</p>") + "</div>" +
      medalNews(s.news) +
      '<div class="card pitch"><h2>' + esc(web("pitchTitle")) + "</h2><p>" + esc(web("pitchBody")) + "</p>" + appButton(web("getApp")) +
      '<p class="soft small center">' + esc(web("note")) + "</p></div>" +
      (test ? section(t("result.review"), lockedReview()) : "") +
      '<div class="result-actions">' +
      '<button type="button" class="pbtn plain wide" data-act="home">' + esc(t("result.home")) + "</button></div>";
    return '<div class="scr result">' + head + '<div class="body">' + body + "</div></div>";
  }

  function begin(mode) {
    if (mode === "train" && state.trained >= FREE) return paywall("limit");
    if (mode === "test" && !TEST_OPEN) return paywall("test");
    if (mode === "test" && state.testUsed) return paywall("testUsed");
    stopTimer();
    session = {
      // Träningen fortsätter där den slutade, så att samma uppgift inte
      // kommer igen efter ett avbrott.
      mode: mode, index: mode === "train" ? state.trained : 0, chosen: null, answered: false, answers: [], left: SECONDS, done: false, news: [], sub: null,
      puzzles: mode === "test" ? data.test : data.training
    };
    closeMenu(true);
    show(sessionScreen(), "up");
    startTimer();
  }

  function startTimer() {
    stopTimer();
    session.timer = setInterval(function () {
      if (!session || session.answered || session.done || session.sub) return;
      session.left -= 1;
      var el = screen.querySelector("[data-timer]");
      if (el) el.textContent = clock(session.left);
      if (session.left <= 0) { session.chosen = null; submit(); }
    }, 1000);
  }
  function stopTimer() { if (session && session.timer) clearInterval(session.timer); }

  function submit() {
    var s = session, p = s.puzzles[s.index];
    s.answers[s.index] = s.chosen;
    record(p, s.chosen);
    if (s.mode === "train") state.trained += 1;
    else state.testUsed = true;
    s.news = s.news.concat(awardMedals());
    save();
    if (s.mode === "train") { s.answered = true; show(sessionScreen(), null); return; }
    advance();
  }

  function advance() {
    var s = session;
    s.index += 1;
    s.chosen = null;
    s.answered = false;
    s.left = SECONDS;
    // De fem gratisuppgifterna är slut: köpväggen, och när den stängs
    // sammanfattningen (PuzzleView.advance, hitsPaywall).
    if (s.mode === "train" && state.trained >= FREE) { s.index -= 1; return paywall("limit", finish); }
    if (s.index >= s.puzzles.length) return finish();
    show(sessionScreen(), "fade");
  }

  function finish() {
    var s = session;
    s.done = true;
    stopTimer();
    if (s.mode === "test") {
      var score = s.answers.filter(function (a, i) { return a === s.puzzles[i].answer; }).length;
      var now = new Date();
      state.tests.push({ puzzles: s.puzzles, answers: s.answers.slice(), score: score, total: s.puzzles.length,
        time: now.toLocaleTimeString(document.documentElement.lang || undefined, { hour: "2-digit", minute: "2-digit" }) });
      save();
    }
    show(resultScreen(), "fade");
  }

  /* ---- Visning och rörelse -------------------------------------------- */

  var layer;
  function show(html, motion) {
    var old = layer.lastElementChild && !layer.lastElementChild.classList.contains("leaving") ? layer.lastElementChild : null;
    var holder = document.createElement("div");
    holder.innerHTML = html;
    var el = holder.firstElementChild;
    if (calm) motion = motion ? "fade" : null;
    if (!old || !motion) {
      layer.innerHTML = "";
      layer.appendChild(el);
      return el;
    }
    var back = motion === "pop" || motion === "down";
    if (back) layer.insertBefore(el, old); else layer.appendChild(el);
    var outgoing = back ? old : null;
    el.classList.add("in-" + motion);
    old.classList.add("leaving", "out-" + motion);
    setTimeout(function () {
      if (old.parentNode) old.parentNode.removeChild(old);
      el.classList.remove("in-" + motion);
    }, 360);
    void outgoing;
    return el;
  }

  function screenFor(entry) {
    switch (entry.name) {
      case "start": return startScreen();
      case "stats": return statsScreen();
      case "history": return historyScreen();
      case "medals": return medalsScreen();
      case "method": return methodScreen();
      case "about": return aboutScreen();
      case "review": return reviewScreen(entry.test);
      case "example": return exampleScreen(entry.kind);
    }
    return startScreen();
  }

  function current() {
    if (session) {
      if (session.sub) return exampleScreen(session.sub);
      return session.done ? resultScreen() : sessionScreen();
    }
    return screenFor(stack[stack.length - 1]);
  }

  function push(entry) {
    var html = screenFor(entry);
    if (!html) return;
    closeMenu(true);
    if (session) { session.sub = entry.kind; show(html, "push"); return; }
    stack.push(entry);
    show(html, "push");
  }

  function back() {
    if (session && session.sub) { session.sub = null; show(current(), "pop"); return; }
    if (stack.length > 1) { stack.pop(); show(current(), "pop"); }
  }

  function goHome() {
    stopTimer();
    session = null;
    stack = [{ name: "start" }];
    show(startScreen(), "down");
  }

  function openMenu() {
    menuOpen = "main";
    renderMenu();
  }
  /* ---- Köpväggen ---------------------------------------------------- */

  // Appens köpvägg säljer köpet i appen. Här är den en stor länk till App
  // Store, med appens egen rubrik och mening för det som var låst.
  var afterPaywall = null;
  function paywall(reason, then) {
    closeMenu(true);
    afterPaywall = then || null;
    var title, body;
    if (reason === "limit") { title = t("paywall.title"); body = t("paywall.body", { count: FREE }); }
    else if (reason === "test") { title = t("paywall.title.test"); body = t("paywall.body.test"); }
    else if (reason === "testUsed") { title = t("paywall.title.test"); body = t("paywall.benefit.3"); }
    else if (reason === "review") { title = t("result.review"); body = t("result.review.locked"); }
    else { title = t("paywall.title.rules"); body = t("paywall.body.rules", { count: data.examples.length }); }
    var wrap = document.createElement("div");
    wrap.className = "paywall-wrap";
    wrap.innerHTML = '<div class="veil" data-act="paywall-close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<button type="button" class="glass circle sheet-close" data-act="paywall-close" aria-label="' + esc(t("result.home")) + '">' + icon("close") + "</button>" +
      // Som appens köpvägg i 2.7: kransen med betyget, rubrik och
      // ingress, vad köpet ger, och engångsköpet ovanför knappen.
      '<div class="sheet-scroll"><div class="laurel"><span class="laurel-stars">' + [0, 1, 2, 3, 4].map(function () { return icon("star"); }).join("") +
      "</span><span>" + esc(t("paywall.rating")) + "</span></div>" +
      "<h2>" + esc(title) + "</h2><p>" + esc(body) + "</p>" +
      '<ul class="benefits">' + BENEFITS.map(function (b, i) {
        return "<li>" + icon(b) + "<span>" + esc(t("paywall.benefit." + (i + 1))) + "</span></li>";
      }).join("") + "</ul></div>" +
      '<div class="sheet-foot"><p class="one-time">' + icon("seal") + esc(t("paywall.oneTime.title")) + "</p>" +
      '<a class="pbtn primary store" href="' + esc(appUrl) + '">' + R.appleLogo + esc(web("getApp")) + "</a></div></div>";
    screen.appendChild(wrap);
    var link = wrap.querySelector(".store");
    if (link) link.focus({ preventScroll: true });
  }
  function closePaywall() {
    var wrap = screen.querySelector(".paywall-wrap");
    if (!wrap) return;
    var then = afterPaywall;
    afterPaywall = null;
    if (calm) wrap.parentNode.removeChild(wrap);
    else {
      wrap.classList.add("closing");
      setTimeout(function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, 260);
    }
    if (then) then();
  }

  function closeMenu(now) {
    menuOpen = null;
    var m = screen.querySelector(".menu-wrap");
    if (!m) return;
    if (now || calm) { m.parentNode.removeChild(m); return; }
    m.classList.add("closing");
    setTimeout(function () { if (m.parentNode) m.parentNode.removeChild(m); }, 180);
  }
  function renderMenu() {
    var m = screen.querySelector(".menu-wrap");
    if (!m) {
      m = document.createElement("div");
      m.className = "menu-wrap";
      screen.appendChild(m);
    }
    m.innerHTML = menuHtml();
    var first = m.querySelector(".mrow");
    if (first) first.focus({ preventScroll: true });
  }

  function setLook(look) {
    state.look = look || null;
    if (state.look) root.setAttribute("data-look", state.look); else root.removeAttribute("data-look");
    renderMenu();
  }

  /* ---- Tryck ---------------------------------------------------------- */

  function onClick(e) {
    var el = e.target.closest("[data-act]");
    if (!el || !screen.contains(el)) return;
    var act = el.getAttribute("data-act");
    switch (act) {
      case "menu": openMenu(); break;
      case "upgrade": paywall("rules"); break;
      case "paywall": paywall(el.getAttribute("data-reason")); break;
      case "paywall-close": closePaywall(); break;
      case "menu-close": closeMenu(); break;
      case "menu-main": menuOpen = "main"; renderMenu(); break;
      case "menu-language": menuOpen = "language"; renderMenu(); break;
      case "menu-appearance": menuOpen = "appearance"; renderMenu(); break;
      case "look": setLook(el.getAttribute("data-look")); break;
      case "stats": case "history": case "medals": case "method": case "about":
        if (session) {
          stopTimer();
          session = null;
          stack = [{ name: "start" }, { name: act }];
          show(screenFor({ name: act }), "down");
        } else push({ name: act });
        break;
      case "example": push({ name: "example", kind: el.getAttribute("data-kind") }); break;
      case "review": push({ name: "review", test: parseInt(el.getAttribute("data-test"), 10) }); break;
      case "back": back(); break;
      case "test": begin("test"); break;
      case "train": begin("train"); break;
      case "quit": case "home": goHome(); break;
      case "choose":
        if (!session || session.answered) return;
        session.chosen = parseInt(el.getAttribute("data-option"), 10);
        var opts = screen.querySelectorAll(".session .option");
        for (var i = 0; i < opts.length; i++) opts[i].classList.toggle("chosen", opts[i] === el);
        var answer = screen.querySelector('[data-act="answer"]');
        if (answer) answer.disabled = false;
        break;
      case "answer": if (session && session.chosen != null) submit(); break;
      case "next": advance(); break;
      default: return;
    }
    if (el.tagName !== "A") e.preventDefault();
  }

  function onKey(e) {
    if (e.key === "Escape") {
      if (screen.querySelector(".paywall-wrap")) { closePaywall(); e.preventDefault(); }
      else if (menuOpen) { closeMenu(); e.preventDefault(); }
      else if (session && session.sub || stack.length > 1) { back(); e.preventDefault(); }
    }
  }

  /* ---- Storlek och plats ---------------------------------------------- */

  var dock = document.querySelector(".dock");
  var slot = document.querySelector(".iphone-slot");
  var wide = window.matchMedia("(min-width: 1100px)");

  function place() {
    var inDock = wide.matches && dock;
    var parent = inDock ? dock : slot;
    if (root.parentNode !== parent) parent.appendChild(root);
    var scale;
    if (inDock) {
      var room = Math.max(520, Math.min(window.innerHeight - 150, 820));
      scale = (room - 2 * BEZEL) / H;
    } else {
      var width = Math.min(slot.clientWidth || 340, 340);
      scale = (width - 2 * BEZEL) / W;
      // Hela telefonen ska rymmas under menyn, så att den kan stå still
      // mitt på skärmen (stoppet, 2026-12-21).
      var room = viewHeight() - NAV - 2 * GAP - HINT_ROOM;
      scale = Math.min(scale, (room - 2 * BEZEL) / H);
    }
    root.style.setProperty("--s", scale.toFixed(4));
    root.style.width = Math.round((W + 2 * BEZEL) * scale) + "px";
    root.style.height = Math.round((H + 2 * BEZEL) * scale) + "px";
    pin(inDock, Math.round((H + 2 * BEZEL) * scale));
  }

  /* ---- Stoppet på mobilen --------------------------------------------- */

  // Petters önskemål 2026-12-21: i mobilen ska man stanna vid telefonen
  // och förstå att den går att använda. Telefonen klistrar mitt på
  // skärmen medan man rullar en halv skärmhöjd (CSS sticky i en högre
  // plats), sidan snäpper dit (scroll-snap, proximity), och när den
  // släpper krymper och tonas den bort i takt med rullningen. Åt andra
  // hållet växer den fram igen. Bara rullningen styr; inga tider.
  var NAV = 76, GAP = 12, HOLD = 0.5, HINT_ROOM = 40;
  var probe = null, stableHeight = 0, lastWidth = 0, pinTop = 0, phoneHeight = 0, pinned = false, ticking = false;

  // Skärmhöjden utan Safaris fält (svh). Läses om bara när bredden ändras:
  // Safari ändrar höjden när fälten fälls ihop, och då skulle allt hoppa.
  function viewHeight() {
    if (!stableHeight || window.innerWidth !== lastWidth) {
      if (!probe) {
        probe = document.createElement("div");
        probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none";
        document.body.appendChild(probe);
      }
      stableHeight = probe.offsetHeight || window.innerHeight;
      lastWidth = window.innerWidth;
    }
    return stableHeight;
  }

  function pin(inDock, height) {
    // På breda skärmar står telefonen still i sektionen Så ser appen ut
    // (2026-12-25 kväll); stoppet är för mobilen.
    pinned = !inDock && !!slot && !wide.matches;
    if (!slot) return;
    slot.classList.toggle("pin", pinned);
    var mark = slot.querySelector(".pin-mark");
    if (pinned && !mark) {
      mark = document.createElement("div");
      mark.className = "pin-mark";
      mark.setAttribute("aria-hidden", "true");
      slot.insertBefore(mark, slot.firstChild);
    } else if (!pinned && mark) {
      mark.remove();
    }
    if (!pinned) {
      slot.style.height = "";
      root.style.transform = root.style.opacity = "";
      document.documentElement.classList.remove("phone-snap");
      return;
    }
    var vh = viewHeight();
    phoneHeight = height;
    pinTop = Math.round(NAV + Math.max(GAP, (vh - NAV - height - HINT_ROOM) / 2));
    if (!hint) {
      // "Testa appen" under telefonen (Petters önskemål 2026-12-21): tonas
      // fram första gången telefonen stannar och bort efter några sekunder,
      // eller direkt när man trycker i telefonen. En gång per sidvisning.
      hint = document.createElement("p");
      hint.className = "pin-hint";
      hint.setAttribute("aria-hidden", "true");
      hint.textContent = web("tryApp");
      root.appendChild(hint);
      root.addEventListener("pointerdown", hideHint);
    }
    slot.style.setProperty("--pin-top", pinTop + "px");
    var pad = parseFloat(getComputedStyle(slot).paddingBottom) || 0;
    slot.style.height = Math.round(height + vh * HOLD + pad) + "px";
    effect();
  }

  var hint = null, hintShown = false;
  function hideHint() { if (hint) hint.classList.remove("show"); }

  function effect() {
    ticking = false;
    if (!pinned) return;
    // Sidan snäpper till telefonen först när man börjat rulla, så att
    // hjältens rubrik syns när sidan öppnas.
    if (window.scrollY > 10) document.documentElement.classList.add("phone-snap");
    var r = root.getBoundingClientRect();
    // Var telefonen hade stått utan skalan (skalan utgår från mitten).
    var top = r.top - (phoneHeight - r.height) / 2;
    var t = Math.min(1, Math.max(0, (pinTop - top) / (phoneHeight * 0.75)));
    if (hint && !hintShown && Math.abs(top - pinTop) < 6) {
      hintShown = true;
      hint.classList.add("show");
      setTimeout(hideHint, 3500);
    }
    if (calm) return;
    root.style.transform = t ? "scale(" + (1 - 0.2 * t).toFixed(3) + ")" : "";
    root.style.opacity = t ? (1 - 0.85 * t).toFixed(3) : "";
  }

  window.addEventListener("scroll", function () {
    if (pinned && !ticking) { ticking = true; requestAnimationFrame(effect); }
  }, { passive: true });

  /* ---- Rullningen på mobilen ------------------------------------------ */

  // I mobilen ligger telefonen mitt i sidan. Ett svep som börjar på den
  // ska rulla sidan, inte telefonens skärm, annars fastnar man mitt i
  // sidan (Petter 2026-12-13). Telefonens skärm rullar därför först när
  // man tryckt i den, och slutar när man rör sidan utanför eller telefonen
  // rullats ur bild. På datorn, i hyllan, rullar den som vanligt.
  function engage() {
    var set = function (on) { root.classList.toggle("engaged", !!on); };
    root.addEventListener("pointerdown", function () { set(true); });
    document.addEventListener("pointerdown", function (e) { if (!root.contains(e.target)) set(false); }, true);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.intersectionRatio < 0.6) set(false); });
      }, { threshold: [0, 0.6] }).observe(root);
    }
  }

  /* ---- Start ---------------------------------------------------------- */

  function boot(json) {
    data = json;
    load();
    screen.innerHTML = statusBar() + '<div class="layer"></div>';
    layer = screen.querySelector(".layer");
    show(startScreen(), null);
    screen.addEventListener("click", onClick);
    screen.addEventListener("keydown", onKey);
    engage();
    root.classList.add("ready");
  }

  place();
  window.addEventListener("resize", place);
  if (wide.addEventListener) wide.addEventListener("change", place);
  fetch(root.getAttribute("data-phone")).then(function (r) { return r.json(); }).then(boot).catch(function () {});
})();
