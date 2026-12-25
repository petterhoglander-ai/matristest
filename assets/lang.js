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
    sv: ["Meny", "Stäng menyn", "Startsida", "Logga in"],
    en: ["Menu", "Close the menu", "Home", "Log in"],
    de: ["Menü", "Menü schließen", "Startseite", "Anmelden"],
    nb: ["Meny", "Lukk menyen", "Forside", "Logg inn"],
    da: ["Menu", "Luk menuen", "Forside", "Log ind"],
    nl: ["Menu", "Menu sluiten", "Startpagina", "Inloggen"],
    fr: ["Menu", "Fermer le menu", "Accueil", "Se connecter"],
    es: ["Menú", "Cerrar el menú", "Inicio", "Iniciar sesión"],
    fi: ["Valikko", "Sulje valikko", "Etusivu", "Kirjaudu"],
    pl: ["Menu", "Zamknij menu", "Strona główna", "Zaloguj się"]
  };
  // Webbappen får sidans språk med sig (WebApp/assets/app.js, chooseLang).
  var LOGIN = "https://app.matristest.se/service/?lang=";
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

  function build() {
    var nav = document.querySelector(".nav");
    if (!nav || nav.querySelector(".menu-button")) return;
    var code = String(document.documentElement.lang || "sv").toLowerCase().split("-")[0];
    if (code === "no" || code === "nn") code = "nb";
    var t = TEXT[code] || TEXT.en;
    var login = LOGIN + code;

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
    if (SHOW_LOGIN) list.appendChild(link(login, t[3]));
    // Menyfältets knappar, Träna nu och Ladda ner appen, står också i
    // menyn (där den vita knappen kan vara bara ett äpple).
    var ctas = nav.querySelectorAll(".cta");
    for (var c = 0; c < ctas.length; c++) list.appendChild(link(ctas[c].getAttribute("href"), ctas[c].textContent.trim()));
    panel.appendChild(list);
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
    nav.appendChild(button);
    nav.appendChild(panel);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
