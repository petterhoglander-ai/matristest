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
