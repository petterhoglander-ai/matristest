/* Språkraden (2026-12-07): föreslår samma sida på besökarens språk.
 *
 * Läser webbläsarens språk och sidans egna hreflang-länkar. Det första
 * språket i webbläsarens lista som sajten har avgör. Är det sidans språk
 * händer ingenting; annars visas en rad överst med en länk till samma sida
 * på det språket. Ingen omdirigering: Google och den som vill stanna ser
 * sidan som den är. Stängd eller använd rad kommer inte tillbaka (sparas i
 * localStorage, ingen kaka). Texten står på besökarens språk.
 */
(function () {
  var KEY = "langHint.dismissed";
  var TEXT = {
    sv: ["Sidan finns på svenska.", "Läs på svenska", "Stäng"],
    en: ["This page is available in English.", "Read in English", "Close"],
    de: ["Diese Seite gibt es auch auf Deutsch.", "Auf Deutsch lesen", "Schließen"],
    nb: ["Denne siden finnes også på norsk.", "Les på norsk", "Lukk"],
    da: ["Denne side findes også på dansk.", "Læs på dansk", "Luk"],
    nl: ["Deze pagina is ook in het Nederlands beschikbaar.", "Lees in het Nederlands", "Sluiten"],
    fr: ["Cette page existe aussi en français.", "Lire en français", "Fermer"],
    es: ["Esta página también está en español.", "Leer en español", "Cerrar"],
    fi: ["Tämä sivu on myös suomeksi.", "Lue suomeksi", "Sulje"],
    pl: ["Ta strona jest też dostępna po polsku.", "Czytaj po polsku", "Zamknij"]
  };

  function code(tag) {
    var t = String(tag || "").toLowerCase().split("-")[0];
    if (t === "no" || t === "nn") return "nb";
    return TEXT[t] ? t : null;
  }

  function dismissed() {
    try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; }
  }

  function dismiss() {
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
  }

  function show() {
    if (dismissed()) return;
    var page = code(document.documentElement.lang);
    var alternates = {};
    document.querySelectorAll('link[rel="alternate"][hreflang]').forEach(function (l) {
      var c = code(l.getAttribute("hreflang"));
      if (c) alternates[c] = l.href;
    });
    var wanted = null;
    var prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (var i = 0; i < prefs.length; i++) {
      var c = code(prefs[i]);
      if (c && (c === page || alternates[c])) { wanted = c; break; }
    }
    if (!wanted || wanted === page) return;

    var t = TEXT[wanted];
    var style = document.createElement("style");
    style.textContent =
      ".lang-hint{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;" +
      "padding:10px 48px;position:relative;background:var(--card);border-bottom:1px solid var(--hairline);" +
      "color:var(--ink);font-size:15px;line-height:1.4;text-align:center}" +
      ".lang-hint a{color:var(--accent);font-weight:600}" +
      ".lang-hint button{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:36px;height:36px;" +
      "border:0;border-radius:999px;background:transparent;color:var(--ink-soft);font-size:22px;line-height:1;cursor:pointer}" +
      ".lang-hint button:hover{background:var(--hairline);color:var(--ink)}";
    document.head.appendChild(style);

    var bar = document.createElement("div");
    bar.className = "lang-hint";
    bar.setAttribute("lang", wanted === "nb" ? "nb" : wanted);
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", t[1]);
    var text = document.createElement("span");
    text.textContent = t[0];
    var link = document.createElement("a");
    link.href = alternates[wanted] + location.hash;
    link.hreflang = wanted;
    link.textContent = t[1];
    link.addEventListener("click", dismiss);
    var close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", t[2]);
    close.textContent = "×";
    close.addEventListener("click", function () { dismiss(); bar.remove(); });
    bar.appendChild(text);
    bar.appendChild(link);
    bar.appendChild(close);
    document.body.insertBefore(bar, document.body.firstChild);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show);
  else show();
})();

/* Hamburgermenyn (2026-12-25): tre streck sist i menyfältet på varje sida.
 *
 * Panelen byggs ur sidans egna länkar, så att den alltid går till rätt språk:
 * startsidan (logotypens länk), sidfotens länkar utan språkbyte (reglerna,
 * om matristest, integritetspolicyn, supporten), inloggningen till
 * webbappen och appens knapp i menyfältet. Stilen står i site.css, och
 * webbappen har samma meny (WebApp/assets/app.js).
 */
(function () {
  var TEXT = {
    // Meny, stäng, startsida, logga in, till kontot, börja träna,
    // uppgradera till premium, premium, uppgradera kort (smala skärmar),
    // logga ut.
    sv: ["Meny", "Stäng menyn", "Startsida", "Logga in", "Gå till kontot", "Börja träna", "Uppgradera till premium", "Premium", "Uppgradera", "Logga ut"],
    en: ["Menu", "Close the menu", "Home", "Log in", "Go to the account", "Start training", "Upgrade to premium", "Premium", "Upgrade", "Log out"],
    de: ["Menü", "Menü schließen", "Startseite", "Anmelden", "Zum Konto", "Training starten", "Auf Premium upgraden", "Premium", "Upgraden", "Abmelden"],
    nb: ["Meny", "Lukk menyen", "Forside", "Logg inn", "Gå til kontoen", "Begynn å trene", "Oppgrader til premium", "Premium", "Oppgrader", "Logg ut"],
    da: ["Menu", "Luk menuen", "Forside", "Log ind", "Gå til kontoen", "Begynd at træne", "Opgrader til premium", "Premium", "Opgrader", "Log ud"],
    nl: ["Menu", "Menu sluiten", "Startpagina", "Inloggen", "Naar je account", "Begin met trainen", "Upgrade naar premium", "Premium", "Upgraden", "Uitloggen"],
    fr: ["Menu", "Fermer le menu", "Accueil", "Se connecter", "Aller au compte", "Commencer", "Passer à premium", "Premium", "Premium", "Se déconnecter"],
    es: ["Menú", "Cerrar el menú", "Inicio", "Iniciar sesión", "Ir a la cuenta", "Empezar a entrenar", "Mejorar a premium", "Premium", "Mejorar", "Cerrar sesión"],
    fi: ["Valikko", "Sulje valikko", "Etusivu", "Kirjaudu", "Siirry tiliin", "Aloita harjoittelu", "Päivitä premiumiin", "Premium", "Päivitä", "Kirjaudu ulos"],
    pl: ["Menu", "Zamknij menu", "Strona główna", "Zaloguj się", "Przejdź do konta", "Zacznij trenować", "Przejdź na premium", "Premium", "Premium", "Wyloguj się"]
  };
  // QR-kortet för Ladda ner appen och raden Inloggad som (2026-12-25 kväll):
  // rubrik, text, länk, inloggad som.
  var MORE = {
    sv: ["Skanna med kameran", "Appen öppnas i App Store på din iPhone.", "Öppna App Store", "Inloggad som"],
    en: ["Scan with your camera", "The app opens in the App Store on your iPhone.", "Open the App Store", "Signed in as"],
    de: ["Mit der Kamera scannen", "Die App öffnet sich im App Store auf deinem iPhone.", "App Store öffnen", "Angemeldet als"],
    nb: ["Skann med kameraet", "Appen åpnes i App Store på iPhonen din.", "Åpne App Store", "Logget inn som"],
    da: ["Scan med kameraet", "Appen åbnes i App Store på din iPhone.", "Åbn App Store", "Logget ind som"],
    nl: ["Scan met je camera", "De app opent in de App Store op je iPhone.", "Open de App Store", "Ingelogd als"],
    fr: ["Scannez avec l’appareil photo", "L’app s’ouvre dans l’App Store sur votre iPhone.", "Ouvrir l’App Store", "Connecté en tant que"],
    es: ["Escanea con la cámara", "La app se abre en la App Store de tu iPhone.", "Abrir la App Store", "Sesión iniciada como"],
    fi: ["Skannaa kameralla", "Sovellus avautuu App Storessa iPhonessasi.", "Avaa App Store", "Kirjautuneena"],
    pl: ["Zeskanuj aparatem", "Aplikacja otworzy się w App Store na Twoim iPhonie.", "Otwórz App Store", "Zalogowano jako"]
  };

  /** Ladda ner appen på datorn: ett klick öppnar ett kort med QR-koden,
   *  så att appen hämtas på telefonen. I mobilen går länken direkt. Samma
   *  kort finns i webbappen (WebApp/assets/app.js, qrCard). */
  function qrCard(nav, code) {
    var get = nav.querySelector(".cta:not(.train)");
    // App Store-knappar bredvid Träna direkt på webben (toppen och
    // köppanelen) får var sitt kort; menyfältets knapp får sitt bara där
    // toppen inte har knapparna (testsidorna).
    var stores = document.querySelectorAll(".hero-store");
    for (var i = 0; i < stores.length; i++) heroQr(stores[i], code, i);
    if (!get || document.querySelector(".hero > .actions .hero-store")) return;
    var m = MORE[code] || MORE.en;
    var desk = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 721px)");
    var card = document.createElement("div");
    card.className = "qr-card";
    card.id = "qr-card";
    card.hidden = true;
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", m[0]);
    var img = document.createElement("img");
    img.src = code === "sv" ? "/assets/img/qr-appstore-se.svg" : "/assets/img/qr-appstore.svg";
    img.width = 168; img.height = 168; img.alt = "";
    var frame = document.createElement("div");
    frame.className = "qr-frame";
    frame.appendChild(img);
    var title = document.createElement("p");
    title.className = "qr-title";
    title.textContent = m[0];
    var body = document.createElement("p");
    body.className = "qr-body";
    body.textContent = m[1];
    var open = document.createElement("a");
    open.className = "qr-link";
    open.href = get.getAttribute("href");
    open.textContent = m[2];
    card.appendChild(frame); card.appendChild(title); card.appendChild(body); card.appendChild(open);
    nav.appendChild(card);
    get.setAttribute("aria-controls", card.id);
    get.setAttribute("aria-expanded", "false");
    function set(show) {
      card.hidden = !show;
      get.setAttribute("aria-expanded", String(show));
      if (show) {
        var nb = nav.getBoundingClientRect(), gb = get.getBoundingClientRect();
        card.style.right = Math.max(8, nb.right - gb.right) + "px";
        card.style.setProperty("--arrow", Math.round(gb.width / 2 - 7) + "px");
      }
    }
    get.addEventListener("click", function (e) {
      if (!desk.matches) return;
      e.preventDefault();
      e.stopPropagation();
      set(card.hidden);
    });
    document.addEventListener("click", function (e) { if (!card.hidden && !card.contains(e.target)) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !card.hidden) { set(false); get.focus(); } });
  }

  /** Startsidan (Petters önskemål 2026-12-25): knapparna står i hjälten,
   *  inte i menyfältet, och QR-kortet hör till hjältens App Store-knapp.
   *  På datorn öppnas det när musen vilar på knappen, och ett klick
   *  öppnar det också. Kortet står ovanför knappen: hjälten klipper allt
   *  som sticker ut nedanför. I mobilen går länken direkt. */
  function heroQr(get, code, n) {
    var m = MORE[code] || MORE.en;
    var desk = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 721px)");
    var wrap = document.createElement("span");
    wrap.className = "hero-store-wrap";
    get.parentNode.insertBefore(wrap, get);
    wrap.appendChild(get);
    var card = document.createElement("div");
    card.className = "qr-card qr-up";
    card.id = "qr-card-" + n;
    card.hidden = true;
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", m[0]);
    card.innerHTML = '<div class="qr-frame"><img width="168" height="168" alt=""></div><p class="qr-title"></p><p class="qr-body"></p><a class="qr-link"></a>';
    card.querySelector("img").src = code === "sv" ? "/assets/img/qr-appstore-se.svg" : "/assets/img/qr-appstore.svg";
    card.querySelector(".qr-title").textContent = m[0];
    card.querySelector(".qr-body").textContent = m[1];
    var open = card.querySelector(".qr-link");
    open.href = get.getAttribute("href");
    open.textContent = m[2];
    wrap.appendChild(card);
    get.setAttribute("aria-controls", card.id);
    get.setAttribute("aria-expanded", "false");
    var timer = null;
    function set(show) {
      clearTimeout(timer);
      card.hidden = !show;
      get.setAttribute("aria-expanded", String(show));
    }
    wrap.addEventListener("mouseenter", function () { if (desk.matches) set(true); });
    wrap.addEventListener("mouseleave", function () {
      if (!desk.matches) return;
      clearTimeout(timer);
      timer = setTimeout(function () { set(false); }, 180);
    });
    get.addEventListener("click", function (e) {
      if (!desk.matches) return;
      e.preventDefault();
      e.stopPropagation();
      set(true);
    });
    document.addEventListener("click", function (e) { if (!card.hidden && !wrap.contains(e.target)) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !card.hidden) { set(false); get.focus(); } });
  }

  /** Inloggad som: e-postadressen överst i menyn, hämtad från kontot. Den
   *  sparas aldrig på sajten. Bara på matristest.se, där kontots kaka följer
   *  med (samma webbplats som app.matristest.se). */
  function showEmail(panel, code) {
    if (!/(^|\.)matristest\.se$/.test(location.hostname)) return;
    fetch("https://app.matristest.se/v1/me", { credentials: "include" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (me) {
        if (!me || !me.email) return;
        var m = MORE[code] || MORE.en;
        var head = document.createElement("div");
        head.className = "menu-who";
        var label = document.createElement("span");
        label.textContent = m[3];
        var mail = document.createElement("strong");
        mail.textContent = me.email;
        head.appendChild(label); head.appendChild(mail);
        if (me.unlocked) {
          var badge = document.createElement("span");
          badge.className = "premium-badge";
          badge.textContent = "Premium";
          head.appendChild(badge);
        }
        panel.insertBefore(head, panel.firstChild);
      })
      .catch(function () {});
  }

  // Webbappen får sidans språk med sig (WebApp/assets/app.js, chooseLang).
  var LOGIN = "https://app.matristest.se/konto/?logga-in&lang=";
  // Inloggningen var dold tills köpet på webben fungerade; visas igen
  // sedan det gick live (Petters beslut 2026-12-25, kväll).
  var SHOW_LOGIN = true;

  function link(href, text) {
    var li = document.createElement("li");
    var a = document.createElement("a");
    a.href = href;
    a.textContent = text;
    li.appendChild(a);
    return li;
  }

  // Inloggad i webbappen (2026-12-25 kväll): webbappen lämnar en cookie
  // på matristest.se, "in" eller "premium" och ".app" om appen finns
  // (WebApp/assets/app.js, rememberState). Inget id, ingen e-post.
  // matrixreasoning.app är en annan domän och ser den aldrig.
  function signedIn() {
    var m = document.cookie.match(/(?:^|; )matris_state=([a-z.]+)/);
    if (!m) return null;
    var parts = m[1].split(".");
    return { premium: parts[0] === "premium", app: parts.indexOf("app") > 0 };
  }

  /** Byter menyfältets och hjältens knappar efter läget. */
  function applyState(nav, state, t, code) {
    document.documentElement.classList.add("signed-in");
    var app = "https://app.matristest.se/";
    var train = nav.querySelector(".cta.train");
    if (train) {
      if (state.premium) {
        var badge = document.createElement("a");
        badge.className = "premium-badge";
        badge.href = app + "service/?lang=" + code;
        badge.textContent = t[7];
        train.parentNode.replaceChild(badge, train);
      } else {
        train.href = app + "konto/?lang=" + code + "#unlock";
        train.textContent = "";
        var full = document.createElement("span");
        full.className = "cta-full";
        full.textContent = t[6];
        var short = document.createElement("span");
        short.className = "cta-short";
        short.textContent = t[8];
        train.appendChild(full);
        train.appendChild(short);
      }
    }
    var download = nav.querySelector(".cta:not(.train)");
    if (download && state.app) download.parentNode.removeChild(download);
    // Har man appen står bara Träna direkt på webben kvar.
    if (state.app) document.querySelectorAll(".hero-store").forEach(function (el) { el.parentNode.removeChild(el); });
    var hero = document.querySelector(".hero .actions .button.light");
    if (hero && /app\.matristest\.se/.test(hero.href)) {
      hero.href = app + "service/?lang=" + code;
      hero.textContent = t[5];
    }
  }

  /** Menyfältet svämmar aldrig över: ryms det inte viker först kransen
   *  Forskning, sedan App Store-kransen och sist Logga in (som står kvar i hamburgermenyn). Mäts om när
   *  fönstret ändrar storlek. */
  /** Kransen står mitt i fältet på mobilen (site.css) och kan då nudda
   *  loggan eller en knapp; den viker hellre. */
  function crowded(nav) {
    var rating = nav.querySelector(".rating");
    if (!rating || getComputedStyle(rating).display === "none") return false;
    var r = rating.getBoundingClientRect();
    var kids = nav.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k === rating || k.classList.contains("research-rating") || k.classList.contains("spacer") || k.hidden || getComputedStyle(k).display === "none" || getComputedStyle(k).position === "absolute") continue;
      var b = k.getBoundingClientRect();
      if (b.width && b.left < r.right + 8 && b.right > r.left - 8) return true;
    }
    return false;
  }

  function fit(nav) {
    function run() {
      nav.classList.remove("fold-research", "fold-rating", "fold-login");
      // Kransen Forskning (2026-12-26) viker först, sedan App Store-kransen.
      if (nav.scrollWidth > nav.clientWidth + 1 || crowded(nav)) nav.classList.add("fold-research");
      if (nav.scrollWidth > nav.clientWidth + 1 || crowded(nav)) nav.classList.add("fold-rating");
      if (nav.scrollWidth > nav.clientWidth + 1) nav.classList.add("fold-login");
    }
    run();
    var timer;
    window.addEventListener("resize", function () { clearTimeout(timer); timer = setTimeout(run, 60); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
  }

  function build() {
    var nav = document.querySelector(".nav");
    if (!nav || nav.querySelector(".menu-button")) return;
    var code = String(document.documentElement.lang || "sv").toLowerCase().split("-")[0];
    if (code === "no" || code === "nn") code = "nb";
    var t = TEXT[code] || TEXT.en;
    var login = LOGIN + code;
    var state = signedIn();
    if (state) applyState(nav, state, t, code);

    var panel = document.createElement("div");
    panel.className = "menu-panel";
    panel.id = "menu-panel";
    panel.hidden = true;
    var list = document.createElement("ul");
    var home = nav.querySelector(".wordmark");
    if (home) list.appendChild(link(home.getAttribute("href"), t[2]));
    var footerLinks = document.querySelectorAll("footer nav:not(.footer-links) a:not([hreflang])");
    for (var i = 0; i < footerLinks.length; i++) {
      list.appendChild(link(footerLinks[i].getAttribute("href"), footerLinks[i].textContent.trim()));
    }
    var sep = document.createElement("li");
    sep.className = "menu-sep";
    sep.setAttribute("aria-hidden", "true");
    list.appendChild(sep);
    if (state) {
      list.appendChild(link("https://app.matristest.se/konto/?lang=" + code, t[4]));
      list.appendChild(link("https://app.matristest.se/konto/?logout=1&back=" + encodeURIComponent(location.pathname), t[9]));
    }
    else if (SHOW_LOGIN) list.appendChild(link(login, t[3]));
    // Menyfältets knappar, Träna nu och Ladda ner appen, står också i
    // menyn (där den vita knappen kan vara bara ett äpple).
    var ctas = nav.querySelectorAll(".cta");
    for (var c = 0; c < ctas.length; c++) {
      var label = ctas[c].querySelector(".cta-full") || ctas[c].querySelector(".cta-label") || ctas[c];
      list.appendChild(link(ctas[c].getAttribute("href"), label.textContent.trim()));
    }
    panel.appendChild(list);
    // Inloggad ser menyfältet ut som startsidans utloggade (Petters beslut
    // 2026-12-25): loggan, kransen, språken och menyn. Premium, Uppgradera
    // och Ladda ner appen står bara i hamburgermenyn. Samma i webbappen.
    if (state) {
      var extra = nav.querySelectorAll(".cta, .premium-badge");
      for (var x = 0; x < extra.length; x++) extra[x].parentNode.removeChild(extra[x]);
    }
    // Språken: syns i menyn bara på smala skärmar, där växlaren döljs.
    var langs = nav.querySelector(".lang");
    if (langs) {
      var row = document.createElement("div");
      row.className = "menu-langs";
      row.innerHTML = langs.innerHTML;
      panel.insertBefore(row, list);
    }

    var button = document.createElement("button");
    button.type = "button";
    button.className = "menu-button";
    button.setAttribute("aria-controls", panel.id);
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", t[0]);
    button.innerHTML = '<span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span>';
    function set(open) {
      panel.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? t[1] : t[0]);
    }
    button.addEventListener("click", function (e) { e.stopPropagation(); set(panel.hidden); });
    document.addEventListener("click", function (e) { if (!panel.hidden && !panel.contains(e.target)) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { set(false); button.focus(); } });
    // Logga in i menyfältet för den som inte är inloggad (Petters önskemål
    // 2026-12-25), före knapparna; den står också kvar i hamburgermenyn.
    // Webbappen har samma knapp (WebApp/assets/app.js, barButtons).
    if (!state && SHOW_LOGIN) {
      var navLogin = document.createElement("a");
      navLogin.className = "nav-login";
      navLogin.href = login;
      navLogin.textContent = t[3];
      nav.insertBefore(navLogin, nav.querySelector(".cta"));
    }
    nav.appendChild(button);
    nav.appendChild(panel);
    qrCard(nav, code);
    fit(nav);
    if (state) showEmail(panel, code);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
