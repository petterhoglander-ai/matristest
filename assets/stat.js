// Besöksstatistiken för sajten och webbappen. Händelserna går till vår
// egen server (Api/collect.mjs), som skickar dem vidare till PostHog.
// Ingenting sparas i webbläsaren: inga kakor, ingen localStorage, inget id
// här. Servern räknar fram ett id som byts varje dygn, se collect.mjs och
// Docs/Analytics.md (Webben). Med Global Privacy Control eller Do Not Track
// påslaget skickas ingenting.
//
// Används på matristest.se och matrixreasoning.app (publish.sh lägger in
// skripttaggen, build/statistik.py) och i webbappen, som lämnar ut samma
// fil (Api/web.mjs). Webbappens skript skickar egna händelser med
// `window.matrisStat.track(namn, värden)`.
(function () {
  "use strict";
  if (window.matrisStat) return;
  var nav = navigator;
  var host = location.hostname;
  var local = host === "localhost" || host === "127.0.0.1";
  var off = nav.globalPrivacyControl === true || nav.doNotTrack === "1" || nav.webdriver === true ||
    /bot|crawl|spider|headless|lighthouse/i.test(nav.userAgent);
  var endpoint = host === "app.matristest.se" || local ? "/v1/e" : "https://app.matristest.se/v1/e";

  function system() {
    var ua = nav.userAgent;
    var os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1) ? "iOS"
      : /Android/.test(ua) ? "Android"
      : /Windows/.test(ua) ? "Windows"
      : /Mac OS X/.test(ua) ? "Mac OS X"
      : /CrOS/.test(ua) ? "Chrome OS"
      : /Linux/.test(ua) ? "Linux" : "Other";
    var browser = /Edg\//.test(ua) ? "Microsoft Edge"
      : /SamsungBrowser/.test(ua) ? "Samsung Internet"
      : /OPR\/|Opera/.test(ua) ? "Opera"
      : /Firefox|FxiOS/.test(ua) ? "Firefox"
      : /Chrome|CriOS/.test(ua) ? "Chrome"
      : /Safari/.test(ua) ? "Safari" : "Other";
    var tablet = /iPad|Tablet/.test(ua) || (os === "iOS" && !/iPhone|iPod/.test(ua)) || (os === "Android" && !/Mobile/.test(ua));
    var mobile = !tablet && (/Mobi|iPhone|iPod/.test(ua) || os === "Android");
    return { $os: os, $browser: browser, $device_type: tablet ? "Tablet" : mobile ? "Mobile" : "Desktop" };
  }

  var base = system();
  base.$screen_width = screen.width;
  base.$screen_height = screen.height;
  base.$browser_language = nav.language;
  var params = new URLSearchParams(location.search);
  ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (key) {
    if (params.get(key)) base[key] = params.get(key);
  });
  var start = /^\/([a-z]{2}\/)?(index\.html)?$/.test(location.pathname) && host !== "app.matristest.se";
  if (start) base.page_kind = "start";

  var queue = [];
  var timer = null;

  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!queue.length) return;
    // Språket läses när händelserna skickas, inte när skriptet laddas:
    // webbappen sätter sidans språk först i sin modul, som körs efter
    // det här skriptet. Före det stod alla webbappens sidor som sv.
    var language = (document.documentElement.lang || "").slice(0, 5);
    var events = queue.splice(0, 20);
    events.forEach(function (e) { if (!e.properties.language) e.properties.language = language; });
    var body = JSON.stringify({ events: events });
    var sent = false;
    try { sent = nav.sendBeacon && nav.sendBeacon(endpoint, new Blob([body], { type: "text/plain" })); } catch (e) { sent = false; }
    if (!sent) {
      try { fetch(endpoint, { method: "POST", body: body, keepalive: true, mode: "no-cors", credentials: "include", headers: { "Content-Type": "text/plain" } }); } catch (e) { /* tappas */ }
    }
    if (queue.length) flush();
  }

  function track(event, properties) {
    if (off) return;
    var props = {};
    for (var k in base) props[k] = base[k];
    for (var p in properties || {}) props[p] = properties[p];
    props.$current_url = location.href;
    props.$referrer = document.referrer || undefined;
    props.$title = document.title;
    props.$viewport_width = window.innerWidth;
    props.$viewport_height = window.innerHeight;
    queue.push({ event: event, properties: props });
    if (!timer) timer = setTimeout(flush, 800);
  }

  // Hur långt ned sidan lästes, för $pageleave.
  var maxScroll = 0;
  function measure() {
    var doc = document.documentElement;
    var height = Math.max(doc.scrollHeight - window.innerHeight, 1);
    maxScroll = Math.max(maxScroll, Math.min(1, (window.scrollY || doc.scrollTop) / height));
  }
  window.addEventListener("scroll", measure, { passive: true });

  var shownAt = Date.now();
  var left = false;
  function leave() {
    if (left) return;
    left = true;
    measure();
    track("$pageleave", {
      $prev_pageview_pathname: location.pathname,
      $prev_pageview_duration: Math.round((Date.now() - shownAt) / 1000),
      $prev_pageview_max_scroll_percentage: Math.round(maxScroll * 100) / 100,
    });
    flush();
  }
  window.addEventListener("pagehide", leave);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") leave();
    else if (left) { left = false; shownAt = Date.now(); }
  });

  // Knapparna ut från sidan: App Store, webbappen och Android.
  function placeOf(el) {
    if (el.closest("header, nav, .bar, .menu")) return "menu";
    if (el.closest("footer")) return "footer";
    if (el.closest(".cta-panel")) return "cta_panel";
    if (el.closest(".hero, .hero-buttons")) return "hero";
    if (el.closest(".iphone, [data-phone]")) return "phone";
    if (el.closest(".sample, [data-sample]")) return "sample";
    var section = el.closest("[id]");
    return section ? section.id.slice(0, 60) : "page";
  }
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    var target = url.host === "apps.apple.com" ? "app_store"
      : url.host === "play.google.com" || /\/android\/?$/.test(url.pathname) ? "android"
      : url.host === "app.matristest.se" && host !== "app.matristest.se" ? "web_app"
      : null;
    if (!target) return;
    track("web_cta_clicked", { target: target, place: placeOf(a) });
    flush();
  }, true);

  window.matrisStat = { track: track, flush: flush };
  track("$pageview");
})();
