/**
 * translator.js
 * Language: JavaScript (ES2022, browser module)
 * Role: UI controller + direct API calls + fallback for GitHub Pages
 */

"use strict";

// ── Constants ────────────────────────────────────────────────────
const DIRECT_API   = "https://translate.argosopentech.com/translate";
const PHP_PROXY    = "./php/translate.php";
const CSHARP_API   = "http://localhost:5000/api/translate"; // change to your deployed URL

const LANGUAGES = [
  ["auto","Detect language"],
  ["af","Afrikaans"],["ar","Arabic"],["az","Azerbaijani"],
  ["be","Belarusian"],["bg","Bulgarian"],["bn","Bengali"],
  ["ca","Catalan"],["cs","Czech"],["cy","Welsh"],
  ["da","Danish"],["de","German"],["el","Greek"],
  ["en","English"],["eo","Esperanto"],["es","Spanish"],
  ["et","Estonian"],["eu","Basque"],["fa","Persian"],
  ["fi","Finnish"],["fr","French"],["ga","Irish"],
  ["gl","Galician"],["gu","Gujarati"],["he","Hebrew"],
  ["hi","Hindi"],["hr","Croatian"],["hu","Hungarian"],
  ["hy","Armenian"],["id","Indonesian"],["is","Icelandic"],
  ["it","Italian"],["ja","Japanese"],["ka","Georgian"],
  ["kn","Kannada"],["ko","Korean"],["lt","Lithuanian"],
  ["lv","Latvian"],["mk","Macedonian"],["ml","Malayalam"],
  ["mr","Marathi"],["ms","Malay"],["mt","Maltese"],
  ["nl","Dutch"],["no","Norwegian"],["pa","Punjabi"],
  ["pl","Polish"],["pt","Portuguese"],["ro","Romanian"],
  ["ru","Russian"],["sk","Slovak"],["sl","Slovenian"],
  ["sq","Albanian"],["sr","Serbian"],["sv","Swedish"],
  ["sw","Swahili"],["ta","Tamil"],["te","Telugu"],
  ["th","Thai"],["tl","Filipino"],["tr","Turkish"],
  ["uk","Ukrainian"],["ur","Urdu"],["vi","Vietnamese"],
  ["zh","Chinese (Simplified)"],["zt","Chinese (Traditional)"]
];

// ── State ─────────────────────────────────────────────────────────
let activeBackend = "js";
let historyItems  = [];

// ── DOM helpers ───────────────────────────────────────────────────
const $ = id => document.getElementById(id);

const srcLangEl      = $("srcLang");
const tgtLangEl      = $("tgtLang");
const srcTextEl      = $("srcText");
const outputEl       = $("output");
const translateBtn   = $("translateBtn");
const statusEl       = $("status");
const charCountEl    = $("charCount");
const detectedLangEl = $("detectedLang");
const historySec     = $("historySection");
const historyListEl  = $("historyList");

// ── Populate selects ──────────────────────────────────────────────
LANGUAGES.forEach(([code, name]) => {
  const opt = new Option(name, code);
  srcLangEl.add(opt.cloneNode(true));
  if (code !== "auto") tgtLangEl.add(opt.cloneNode(true));
});
srcLangEl.value = "auto";
tgtLangEl.value = "en";

// ── Helpers ───────────────────────────────────────────────────────
const langName = code => LANGUAGES.find(([c]) => c === code)?.[1] ?? code;

function setStatus(msg, type = "") {
  statusEl.textContent = msg;
  statusEl.className   = "status" + (type ? ` ${type}` : "");
}

function setOutput(text, placeholder = false) {
  outputEl.textContent = text;
  outputEl.classList.toggle("placeholder", placeholder);
}

// ── Backend URL resolver ──────────────────────────────────────────
function getEndpoint() {
  if (activeBackend === "php")    return PHP_PROXY;
  if (activeBackend === "csharp") return CSHARP_API;
  return DIRECT_API; // js — direct call
}

// ── Core translate function ───────────────────────────────────────
async function translate() {
  const text = srcTextEl.value.trim();
  if (!text) { setStatus("Please enter some text.", "error"); return; }

  const src = srcLangEl.value;
  const tgt = tgtLangEl.value;
  if (src === tgt && src !== "auto") {
    setStatus("Source and target are the same language.", "error");
    return;
  }

  translateBtn.disabled = true;
  translateBtn.innerHTML = '<span class="spinner"></span>Translating…';
  setStatus("");
  setOutput("Translating…", true);
  detectedLangEl.textContent = "";

  try {
    const endpoint = getEndpoint();
    const payload  = { q: text, source: src, target: tgt, format: "text" };

    const response = await fetch(endpoint, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(payload),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${response.status}`);
    }

    const data       = await response.json();
    const translated = data.translatedText ?? "";

    setOutput(translated, false);
    setStatus(`Translated via ${activeBackend.toUpperCase()} backend`, "success");

    if (src === "auto" && data.detectedLanguage?.language) {
      const dl   = data.detectedLanguage.language;
      const conf = data.detectedLanguage.confidence;
      const pct  = conf != null ? ` (${Math.round(conf)}%)` : "";
      detectedLangEl.textContent = `Detected: ${langName(dl)}${pct}`;
    }

    addHistory(src, tgt, text, translated);

  } catch (err) {
    setOutput("Translation will appear here…", true);
    setStatus(`Error: ${err.message}`, "error");
  } finally {
    translateBtn.disabled  = false;
    translateBtn.textContent = "Translate";
  }
}

// ── History ───────────────────────────────────────────────────────
function addHistory(srcL, tgtL, srcT, tgtT) {
  historyItems.unshift({ srcL, tgtL, srcT, tgtT });
  if (historyItems.length > 5) historyItems.pop();

  historySec.style.display = "block";
  historyListEl.innerHTML  = "";

  historyItems.forEach(h => {
    const item = document.createElement("div");
    item.className = "history-item";
    item.setAttribute("role", "button");
    item.setAttribute("tabindex", "0");

    const clip = s => s.length > 60 ? s.slice(0, 60) + "…" : s;
    item.innerHTML = `
      <div class="history-langs">${langName(h.srcL)} → ${langName(h.tgtL)}</div>
      <div class="history-pair">
        <span title="${h.srcT}">${clip(h.srcT)}</span>
        <span style="color:var(--hint)">→</span>
        <span title="${h.tgtT}">${clip(h.tgtT)}</span>
      </div>`;

    const restore = () => {
      if (h.srcL !== "auto") srcLangEl.value = h.srcL;
      tgtLangEl.value  = h.tgtL;
      srcTextEl.value  = h.srcT;
      charCountEl.textContent = `${h.srcT.length} / 5000`;
      setOutput(h.tgtT, false);
    };
    item.addEventListener("click", restore);
    item.addEventListener("keydown", e => { if (e.key === "Enter") restore(); });
    historyListEl.appendChild(item);
  });
}

// ── Event listeners ───────────────────────────────────────────────
translateBtn.addEventListener("click", translate);

srcTextEl.addEventListener("input", () => {
  charCountEl.textContent = `${srcTextEl.value.length} / 5000`;
});

srcTextEl.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") translate();
});

$("clearBtn").addEventListener("click", () => {
  srcTextEl.value = "";
  charCountEl.textContent = "0 / 5000";
  setOutput("Translation will appear here…", true);
  detectedLangEl.textContent = "";
  setStatus("");
});

$("copySrcBtn").addEventListener("click", async () => {
  const t = srcTextEl.value.trim();
  if (!t) return;
  await navigator.clipboard.writeText(t);
  setStatus("Source copied", "success");
});

$("copyOutBtn").addEventListener("click", async () => {
  if (outputEl.classList.contains("placeholder")) return;
  await navigator.clipboard.writeText(outputEl.textContent);
  setStatus("Translation copied", "success");
});

$("swapBtn").addEventListener("click", () => {
  const sl = srcLangEl.value === "auto" ? "en" : srcLangEl.value;
  const tl = tgtLangEl.value;
  const hasOutput = !outputEl.classList.contains("placeholder");
  const outText   = outputEl.textContent;

  srcLangEl.value = tl;
  tgtLangEl.value = sl;

  if (hasOutput && outText) {
    srcTextEl.value = outText;
    charCountEl.textContent = `${outText.length} / 5000`;
    setOutput("Translation will appear here…", true);
    detectedLangEl.textContent = "";
  }
});

// Backend tab switching
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeBackend = btn.dataset.backend;
    setStatus(`Using ${btn.textContent} backend`, "");
  });
});