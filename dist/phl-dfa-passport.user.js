// ==UserScript==
// @name         PHL Form Filler — DFA Passport Appointment
// @namespace    https://github.com/phl-form-filler
// @version      0.1.0-alpha.1
// @description  Compact floating form filler and schedule checker for DFA Passport appointments. Runs in your real browser session.
// @match        https://*.passport.gov.ph/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist/phl-dfa-passport.user.js
// @downloadURL  https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist/phl-dfa-passport.user.js
// ==/UserScript==

(() => {
  // src/core/dom.js
  var pageWindow = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
  var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function setInputValue(target, value, opts = {}) {
    const el2 = typeof target === "string" ? document.querySelector(target) : target;
    if (!el2 || value === void 0 || value === null) return false;
    if (opts.skipReadOnly && (el2.readOnly || el2.hasAttribute("readonly"))) return false;
    let clean = String(value);
    if (opts.singleLine) clean = clean.replace(/\r?\n/g, " ").trim();
    if (opts.lettersOnly) {
      clean = clean.replace(/[^a-zA-Z0-9\s-]/g, "").replace(/\s+/g, " ").trim();
    }
    if (opts.uppercase) clean = clean.toUpperCase();
    if (el2.maxLength > 0 && clean.length > el2.maxLength) {
      opts.onWarn?.(`Truncated "${el2.id || el2.name}" to ${el2.maxLength} chars.`);
      clean = clean.slice(0, el2.maxLength);
    }
    el2.value = clean;
    el2.dispatchEvent(new Event("input", { bubbles: true }));
    el2.dispatchEvent(new Event("change", { bubbles: true }));
    if (opts.blur) el2.dispatchEvent(new Event("blur", { bubbles: true }));
    if (opts.dirty && el2.id && typeof pageWindow.setIsDirty === "function") {
      pageWindow.setIsDirty(el2.id);
    }
    return true;
  }
  function setSelectValue(target, desired, opts = {}) {
    const el2 = typeof target === "string" ? document.querySelector(target) : target;
    if (!el2 || desired === void 0 || desired === null || desired === "") return false;
    const candidates = Array.isArray(desired) ? desired.filter(Boolean).map(String) : [String(desired)];
    const options = Array.from(el2.options).filter((o) => !o.disabled);
    let match = null;
    for (const c of candidates) {
      const norm = c.trim().toUpperCase();
      match = options.find((o) => o.value.trim().toUpperCase() === norm) || options.find((o) => o.textContent.trim().toUpperCase() === norm);
      if (match) break;
    }
    if (!match) {
      for (const c of candidates) {
        const norm = c.trim().toUpperCase();
        match = options.find((o) => o.textContent.trim().toUpperCase().includes(norm));
        if (match) break;
      }
    }
    if (!match) {
      opts.onWarn?.(`Option "${candidates[0]}" not found in ${el2.id || el2.name || target}.`);
      return false;
    }
    el2.value = match.value;
    el2.dispatchEvent(new Event("change", { bubbles: true }));
    if (opts.jquery !== false && pageWindow.jQuery) {
      pageWindow.jQuery(el2).trigger("change");
    }
    return true;
  }
  function setCheckbox(target, checked, opts = {}) {
    const el2 = typeof target === "string" ? document.querySelector(target) : target;
    if (!el2) return false;
    if (el2.checked !== Boolean(checked)) {
      el2.checked = Boolean(checked);
      el2.dispatchEvent(new Event("change", { bubbles: true }));
      if (opts.click) el2.dispatchEvent(new Event("click", { bubbles: true }));
      if (opts.jquery && pageWindow.jQuery) pageWindow.jQuery(el2).trigger("change");
    }
    return true;
  }
  async function waitForAjax(timeout = 8e3) {
    const start = Date.now();
    while (pageWindow.jQuery && pageWindow.jQuery.active > 0 && Date.now() - start < timeout) {
      await sleep(150);
    }
    await sleep(250);
  }

  // src/core/storage.js
  var hasGM = typeof GM_getValue === "function" && typeof GM_setValue === "function";
  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function deepMerge(defaults, saved) {
    if (Array.isArray(defaults)) {
      if (!Array.isArray(saved)) return structuredClone(defaults);
      return defaults.map((item, idx) => {
        if (idx >= saved.length) return structuredClone(item);
        if (isPlainObject(item) && isPlainObject(saved[idx])) {
          return deepMerge(item, saved[idx]);
        }
        return saved[idx];
      });
    }
    if (!isPlainObject(defaults)) {
      return saved !== void 0 ? saved : defaults;
    }
    const result = {};
    const source = isPlainObject(saved) ? saved : {};
    for (const key of Object.keys(defaults)) {
      result[key] = Object.prototype.hasOwnProperty.call(source, key) ? deepMerge(defaults[key], source[key]) : structuredClone(defaults[key]);
    }
    return result;
  }
  function getByPath(obj, path) {
    return path.split(".").reduce((acc, part) => acc == null ? void 0 : acc[part], obj);
  }
  function setByPath(obj, path, value) {
    const parts = path.split(".");
    let curr = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (curr[part] == null || typeof curr[part] !== "object") {
        curr[part] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      }
      curr = curr[part];
    }
    curr[parts[parts.length - 1]] = value;
  }
  function createStorage(storageKey, defaults) {
    function readRaw() {
      try {
        if (hasGM) {
          const val2 = GM_getValue(storageKey, null);
          return typeof val2 === "string" ? JSON.parse(val2) : val2;
        }
        const val = localStorage.getItem(storageKey);
        return val ? JSON.parse(val) : null;
      } catch {
        return null;
      }
    }
    function writeRaw(data) {
      const serialized = JSON.stringify(data);
      if (hasGM) {
        GM_setValue(storageKey, serialized);
      } else {
        localStorage.setItem(storageKey, serialized);
      }
    }
    return {
      load() {
        return deepMerge(defaults, readRaw());
      },
      save(profile) {
        const merged = deepMerge(defaults, profile);
        writeRaw(merged);
        return merged;
      },
      reset() {
        const fresh = structuredClone(defaults);
        writeRaw(fresh);
        return fresh;
      },
      exportJSON(profile) {
        return JSON.stringify(profile ?? this.load(), null, 2);
      },
      importJSON(jsonText) {
        let parsed;
        try {
          parsed = JSON.parse(jsonText);
        } catch (err) {
          throw new Error(`Invalid JSON: ${err.message}`);
        }
        if (!isPlainObject(parsed)) {
          throw new Error("Profile JSON must be an object.");
        }
        return this.save(parsed);
      }
    };
  }
  function downloadJSON(filename, text) {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1e3);
  }

  // src/core/folder.js
  function isFolderPickerSupported() {
    return typeof window.showDirectoryPicker === "function";
  }
  async function pickFolder(pickerId = "identity-docs") {
    if (!isFolderPickerSupported()) {
      throw new Error(
        "Your browser does not support folder picking (showDirectoryPicker). Please use Chrome, Edge, or Brave, or upload the files manually."
      );
    }
    return window.showDirectoryPicker({
      id: pickerId,
      mode: "read"
    });
  }
  async function verifyRequiredFiles(dirHandle, expectedFiles) {
    const results = [];
    for (const item of expectedFiles) {
      const name = typeof item === "string" ? item : item.fileName;
      const label = typeof item === "string" ? item : item.label || item.fileName;
      const key = typeof item === "string" ? item : item.key || item.fileName;
      if (!name) {
        results.push({ key, label, name: "", found: false, file: null });
        continue;
      }
      if (!dirHandle) {
        results.push({ key, label, name, found: false, file: null });
        continue;
      }
      try {
        const fileHandle = await dirHandle.getFileHandle(name);
        const file = await fileHandle.getFile();
        results.push({ key, label, name, found: true, file });
      } catch {
        results.push({ key, label, name, found: false, file: null });
      }
    }
    return results;
  }

  // src/core/widget.js
  var STYLES = `
  :host {
    all: initial;
    color-scheme: light dark;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    font-size: 12px;
    --ff-bg: #f6f7f9;
    --ff-bg-alt: #eceff4;
    --ff-bg-input: #fafbfc;
    --ff-fg: #1e293b;
    --ff-fg-muted: #475569;
    --ff-border: #cbd5e1;
    --ff-border-soft: #dce3ec;
    --ff-header-bg: #1e293b;
    --ff-header-fg: #eef2f6;
    --ff-badge-bg: #334155;
    --ff-badge-fg: #e2e8f0;
    --ff-accent: #2563eb;
    --ff-accent-hover: #1d4ed8;
    --ff-accent-fg: #f8fafc;
    --ff-tab-active-bg: #e2ebfb;
    --ff-tab-active-fg: #1e40af;
    --ff-ok-bg: #e3f5e8;
    --ff-ok-fg: #166534;
    --ff-warn-bg: #fef3d6;
    --ff-warn-fg: #854d0e;
    --ff-err-bg: #fde8e8;
    --ff-err-fg: #991b1b;
    --ff-err-border: #f5bcbc;
    --ff-info-bg: #e9f1fc;
    --ff-info-border: #bfd4f2;
    --ff-info-fg: #1e3a8a;
    color: var(--ff-fg);
    accent-color: var(--ff-accent);
  }
  @media (prefers-color-scheme: dark) {
    :host {
      --ff-bg: #181d29;
      --ff-bg-alt: #212838;
      --ff-bg-input: #141824;
      --ff-fg: #dce3ee;
      --ff-fg-muted: #9aa7bd;
      --ff-border: #384459;
      --ff-border-soft: #2a3346;
      --ff-header-bg: #111622;
      --ff-header-fg: #e2e8f0;
      --ff-badge-bg: #2a3447;
      --ff-badge-fg: #d5deec;
      --ff-accent: #3b82f6;
      --ff-accent-hover: #60a5fa;
      --ff-accent-fg: #f1f5f9;
      --ff-tab-active-bg: #243554;
      --ff-tab-active-fg: #bfdbfe;
      --ff-ok-bg: #162e22;
      --ff-ok-fg: #86efac;
      --ff-warn-bg: #2f2514;
      --ff-warn-fg: #fcd34d;
      --ff-err-bg: #321b1e;
      --ff-err-fg: #fca5a5;
      --ff-err-border: #6b2d34;
      --ff-info-bg: #1a263d;
      --ff-info-border: #2e4369;
      --ff-info-fg: #bfdbfe;
    }
  }
  * { box-sizing: border-box; }
  :focus-visible {
    outline: 2px solid var(--ff-accent);
    outline-offset: 2px;
  }
  .panel {
    position: fixed;
    right: 16px;
    bottom: 16px;
    width: 320px;
    max-width: calc(100vw - 24px);
    background: var(--ff-bg);
    border: 1px solid var(--ff-border);
    border-radius: 10px;
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.22);
    z-index: 2147483647;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .panel.collapsed {
    width: auto;
    min-width: 190px;
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 10px;
    background: var(--ff-header-bg);
    color: var(--ff-header-fg);
    cursor: grab;
    user-select: none;
  }
  .header:active { cursor: grabbing; }
  .title-wrap {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .title {
    font-weight: 600;
    font-size: 12px;
    white-space: nowrap;
  }
  .badge {
    font-size: 10px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 999px;
    background: var(--ff-badge-bg);
    color: var(--ff-badge-fg);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 120px;
  }
  .badge.active { background: #15803d; color: #f0fdf4; }
  .icon-btn {
    border: 1px solid rgba(226, 232, 240, 0.16);
    background: rgba(226, 232, 240, 0.12);
    color: var(--ff-header-fg);
    width: 24px;
    height: 24px;
    border-radius: 5px;
    cursor: pointer;
    font-size: 13px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .icon-btn:hover { background: rgba(226, 232, 240, 0.24); }
  .body {
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .actions {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  button.btn {
    appearance: none;
    border: 1px solid var(--ff-border);
    background: var(--ff-bg-alt);
    color: var(--ff-fg);
    border-radius: 6px;
    padding: 6px 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.12s ease;
  }
  button.btn:hover { filter: brightness(0.95); }
  button.btn:disabled { opacity: 0.55; cursor: not-allowed; }
  button.btn-primary {
    background: var(--ff-accent);
    border-color: var(--ff-accent);
    color: var(--ff-accent-fg);
    flex: 1;
  }
  button.btn-primary:hover { background: var(--ff-accent-hover); filter: none; }
  button.btn-sm { padding: 4px 8px; font-size: 11px; }
  button.btn-danger {
    color: var(--ff-err-fg);
    border-color: var(--ff-err-border);
    background: var(--ff-err-bg);
  }
  .status {
    font-size: 11px;
    padding: 6px 8px;
    border-radius: 6px;
    background: var(--ff-bg-alt);
    color: var(--ff-fg-muted);
    line-height: 1.35;
    word-break: break-word;
    max-height: 84px;
    overflow-y: auto;
  }
  .status.ok { background: var(--ff-ok-bg); color: var(--ff-ok-fg); }
  .status.warn { background: var(--ff-warn-bg); color: var(--ff-warn-fg); }
  .status.err { background: var(--ff-err-bg); color: var(--ff-err-fg); }
  .drawer {
    border-top: 1px solid var(--ff-border-soft);
    padding-top: 8px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .tabs {
    display: flex;
    align-items: center;
    gap: 4px;
    border-bottom: 1px solid var(--ff-border-soft);
    padding-bottom: 6px;
  }
  .tabs-spacer { flex: 1; }
  .tab-util-btn {
    border: 1px solid var(--ff-border);
    background: var(--ff-bg-alt);
    color: var(--ff-fg);
    font-size: 11px;
    font-weight: 600;
    padding: 3px 7px;
    border-radius: 5px;
    cursor: pointer;
  }
  .tab-util-btn:hover { filter: brightness(0.95); }
  .tab {
    border: none;
    background: transparent;
    color: var(--ff-fg-muted);
    font-size: 11px;
    font-weight: 600;
    padding: 4px 8px;
    border-radius: 5px;
    cursor: pointer;
  }
  .tab.active {
    background: var(--ff-tab-active-bg);
    color: var(--ff-tab-active-fg);
  }
  .scroll-area {
    max-height: 290px;
    overflow-y: auto;
    padding-right: 2px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  details.group {
    border: 1px solid var(--ff-border-soft);
    border-radius: 6px;
    background: var(--ff-bg-alt);
  }
  details.group summary {
    cursor: pointer;
    padding: 6px 8px;
    font-weight: 600;
    font-size: 11px;
    color: var(--ff-fg);
    list-style: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  details.group summary::-webkit-details-marker { display: none; }
  details.group summary::after { content: '\u25B8'; color: var(--ff-fg-muted); }
  details.group[open] summary::after { content: '\u25BE'; }
  .group-body {
    padding: 6px 8px 8px;
    border-top: 1px solid var(--ff-border-soft);
    background: var(--ff-bg);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .field.checkbox-field {
    flex-direction: row;
    align-items: center;
    gap: 6px;
  }
  .field label {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--ff-fg-muted);
  }
  .field input[type="text"],
  .field input[type="password"],
  .field input[type="email"],
  .field input[type="number"],
  .field input[type="date"],
  .field select,
  textarea.json-box {
    width: 100%;
    border: 1px solid var(--ff-border);
    border-radius: 5px;
    padding: 4px 6px;
    font-size: 11.5px;
    color: var(--ff-fg);
    background: var(--ff-bg-input);
  }
  textarea.json-box {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    min-height: 150px;
    resize: vertical;
  }
  .hint {
    font-size: 10px;
    color: var(--ff-fg-muted);
    line-height: 1.3;
  }
  .files-box {
    border: 1px solid var(--ff-info-border);
    background: var(--ff-info-bg);
    border-radius: 6px;
    padding: 7px 8px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .files-title {
    font-size: 11px;
    font-weight: 700;
    color: var(--ff-info-fg);
  }
  .file-list {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 11px;
  }
  .file-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    background: var(--ff-bg-input);
    border: 1px solid var(--ff-info-border);
    border-radius: 4px;
    padding: 3px 6px;
  }
  .file-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--ff-fg);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 10.5px;
  }
  .file-ok { color: var(--ff-ok-fg); font-weight: 700; white-space: nowrap; }
  .file-miss { color: var(--ff-err-fg); font-weight: 700; white-space: nowrap; }
  .hidden { display: none !important; }
  dialog.modal-dialog {
    margin: auto;
    padding: 0;
    width: min(860px, 94vw);
    height: min(84vh, 760px);
    max-width: none;
    max-height: none;
    background: var(--ff-bg);
    color: var(--ff-fg);
    border: 1px solid var(--ff-border);
    border-radius: 12px;
    box-shadow: 0 24px 48px rgba(15, 23, 42, 0.35);
    overflow: hidden;
  }
  dialog.modal-dialog[open] {
    display: flex;
    flex-direction: column;
  }
  dialog.modal-dialog:modal {
    overscroll-behavior: contain;
  }
  dialog.modal-dialog::backdrop {
    background: rgba(15, 23, 42, 0.55);
    backdrop-filter: blur(2px);
    overflow: hidden;
    overscroll-behavior: contain;
  }
  dialog.modal-dialog.fullscreen-mode {
    width: 100vw;
    height: 100vh;
    border-radius: 0;
    border: none;
  }
  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 14px;
    background: var(--ff-header-bg);
    color: var(--ff-header-fg);
  }
  .modal-title {
    margin: 0;
    font-weight: 600;
    font-size: 13px;
  }
  .modal-controls {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .modal-body {
    padding: 12px 14px;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .modal-body .drawer {
    border-top: none;
    padding-top: 0;
    flex: 1;
    min-height: 0;
  }
  .modal-body .scroll-area {
    max-height: none;
    flex: 1;
    min-height: 0;
  }
  .modal-body .group-body {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 8px 12px;
  }
  .modal-body .field.checkbox-field {
    align-self: end;
    padding-bottom: 4px;
  }
  .modal-body .json-tab {
    flex: 1;
    min-height: 0;
  }
  .modal-body textarea.json-box {
    flex: 1;
    min-height: 300px;
    resize: none;
  }
  @media (forced-colors: active) {
    .panel, dialog.modal-dialog, button.btn, .icon-btn, .tab-util-btn {
      border: 1px solid ButtonText;
    }
  }
`;
  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, val] of Object.entries(attrs)) {
      if (key === "className") node.className = val;
      else if (key === "text") node.textContent = val;
      else if (key.startsWith("on") && typeof val === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (val !== void 0 && val !== null && val !== false) {
        node.setAttribute(key, val === true ? "" : String(val));
      }
    }
    for (const child of children) {
      if (child) node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
    return node;
  }
  function createFormFillerWidget(config) {
    const {
      id,
      title,
      storageKey,
      defaults,
      schema,
      detectStep: detectStep2,
      extraActions = [],
      getRequiredFiles = null,
      pickerId = "identity-docs",
      exportFilename = `${id}-profile.json`
    } = config;
    if (document.getElementById(`ff-host-${id}`)) return;
    const storage = createStorage(storageKey, defaults);
    let profile = storage.load();
    let dirHandle = null;
    let collapsed = false;
    let drawerOpen = false;
    let activeTab = "form";
    let isBusy = false;
    const host = document.createElement("div");
    host.id = `ff-host-${id}`;
    const shadow = host.attachShadow({ mode: "open" });
    shadow.appendChild(el("style", { text: STYLES }));
    const badgeEl = el("span", { className: "badge", text: "Checking..." });
    const collapseBtn = el("button", {
      className: "icon-btn",
      title: "Collapse / Expand",
      "aria-label": "Collapse or expand panel",
      "aria-expanded": "true",
      text: "\u2212",
      onClick: (e) => {
        e.stopPropagation();
        collapsed = !collapsed;
        panel.classList.toggle("collapsed", collapsed);
        bodyEl.classList.toggle("hidden", collapsed);
        collapseBtn.textContent = collapsed ? "+" : "\u2212";
        collapseBtn.setAttribute("aria-expanded", String(!collapsed));
      }
    });
    const headerEl = el("div", { className: "header" }, [
      el("div", { className: "title-wrap" }, [
        el("span", { className: "title", text: title }),
        badgeEl
      ]),
      collapseBtn
    ]);
    const statusEl = el("div", { className: "status", text: "Ready. Click Fill Step or edit your profile." });
    function setStatus(message, kind = "") {
      statusEl.textContent = message;
      statusEl.className = `status ${kind}`.trim();
    }
    const fillBtn = el("button", {
      className: "btn btn-primary",
      text: "Fill Current Step",
      onClick: async () => {
        if (isBusy) return;
        const step = detectStep2();
        if (!step) {
          setStatus("No supported form step detected on this page.", "warn");
          return;
        }
        isBusy = true;
        fillBtn.disabled = true;
        setStatus(`Filling "${step.label}"...`);
        try {
          const result = await step.fill({
            profile,
            dirHandle,
            setStatus,
            refreshFiles
          });
          if (result?.message) {
            setStatus(result.message, result.level || "ok");
          } else {
            setStatus(`Filled "${step.label}". Review before submitting.`, "ok");
          }
        } catch (err) {
          console.error(`[${title}] Fill error:`, err);
          setStatus(`Error: ${err?.message || err}`, "err");
        } finally {
          isBusy = false;
          fillBtn.disabled = false;
        }
      }
    });
    const drawerToggleBtn = el("button", {
      className: "btn",
      text: "Profile / JSON",
      onClick: () => {
        if (poppedOut) {
          closeModal(true);
          return;
        }
        drawerOpen = !drawerOpen;
        drawerEl.classList.toggle("hidden", !drawerOpen);
        if (drawerOpen) {
          refreshFormInputs();
          jsonArea.value = storage.exportJSON(profile);
          refreshFiles();
        }
      }
    });
    const extraActionBtns = extraActions.map(
      (action) => el("button", {
        className: "btn btn-sm hidden",
        text: action.label,
        onClick: async () => {
          if (isBusy) return;
          isBusy = true;
          setStatus(`Running "${action.label}"...`);
          try {
            const result = await action.run({ profile, dirHandle, setStatus });
            if (result?.message) setStatus(result.message, result.level || "ok");
          } catch (err) {
            setStatus(`Error: ${err?.message || err}`, "err");
          } finally {
            isBusy = false;
          }
        }
      })
    );
    const fileListEl = el("div", { className: "file-list" });
    const selectFolderBtn = el("button", {
      className: "btn btn-sm",
      text: "Select Docs Folder",
      onClick: async () => {
        try {
          dirHandle = await pickFolder(pickerId);
          const statuses = await refreshFiles();
          const foundCount = statuses.filter((s) => s.found).length;
          setStatus(
            `Folder "${dirHandle.name}" connected (${foundCount}/${statuses.length} required files found).`,
            foundCount === statuses.length ? "ok" : "warn"
          );
        } catch (err) {
          if (err?.name !== "AbortError") {
            setStatus(err?.message || "Could not open folder.", "warn");
          }
        }
      }
    });
    const filesBoxEl = el("div", { className: "files-box hidden" }, [
      el("div", { className: "files-title", text: "Files Needed (Read-Only Local Folder)" }),
      el("div", {
        className: "hint",
        text: isFolderPickerSupported() ? "Select the local folder containing your IDs (read-only, stays in your browser)." : "Folder picker not supported in this browser \u2014 use Chrome, Edge, or upload files manually."
      }),
      selectFolderBtn,
      fileListEl
    ]);
    async function refreshFiles() {
      if (!getRequiredFiles) {
        filesBoxEl.classList.add("hidden");
        return [];
      }
      const step = detectStep2();
      const expected = getRequiredFiles(profile, step) || [];
      if (expected.length === 0) {
        filesBoxEl.classList.add("hidden");
        return [];
      }
      filesBoxEl.classList.remove("hidden");
      const statuses = await verifyRequiredFiles(dirHandle, expected);
      fileListEl.innerHTML = "";
      for (const st of statuses) {
        fileListEl.appendChild(
          el("div", { className: "file-row" }, [
            el("span", { className: "file-name", title: st.name || "(not set)", text: `${st.label}: ${st.name || "\u2014"}` }),
            el("span", {
              className: st.found ? "file-ok" : "file-miss",
              text: st.found ? "\u2713 Found" : "\u2717 Missing"
            })
          ])
        );
      }
      return statuses;
    }
    const inputBindings = [];
    const formScrollEl = el("div", { className: "scroll-area" });
    for (const section of schema) {
      const groupBody = el("div", { className: "group-body" });
      for (const field of section.fields) {
        const currentVal = getByPath(profile, field.path);
        const fieldId = `ff-${id}-${field.path.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
        if (field.type === "checkbox") {
          const input = el("input", {
            id: fieldId,
            type: "checkbox",
            checked: Boolean(currentVal),
            onChange: () => {
              setByPath(profile, field.path, input.checked);
              profile = storage.save(profile);
              jsonArea.value = storage.exportJSON(profile);
            }
          });
          inputBindings.push({ field, input });
          groupBody.appendChild(
            el("div", { className: "field checkbox-field" }, [
              input,
              el("label", { for: fieldId, text: field.label })
            ])
          );
        } else if (field.type === "select") {
          const select = el("select", {
            id: fieldId,
            onChange: () => {
              setByPath(profile, field.path, select.value);
              profile = storage.save(profile);
              jsonArea.value = storage.exportJSON(profile);
            }
          });
          for (const opt of field.options) {
            const val = typeof opt === "string" ? opt : opt.value;
            const lbl = typeof opt === "string" ? opt : opt.label;
            select.appendChild(el("option", { value: val, text: lbl, selected: String(currentVal) === String(val) }));
          }
          inputBindings.push({ field, input: select });
          groupBody.appendChild(
            el("div", { className: "field" }, [
              el("label", { for: fieldId, text: field.label }),
              select,
              field.hint ? el("div", { className: "hint", text: field.hint }) : null
            ])
          );
        } else {
          const input = el("input", {
            id: fieldId,
            type: field.type || "text",
            placeholder: field.placeholder || "",
            value: currentVal ?? "",
            onChange: () => {
              setByPath(profile, field.path, input.value);
              profile = storage.save(profile);
              jsonArea.value = storage.exportJSON(profile);
              if (field.isFileName) refreshFiles();
            }
          });
          inputBindings.push({ field, input });
          groupBody.appendChild(
            el("div", { className: "field" }, [
              el("label", { for: fieldId, text: field.label }),
              input,
              field.hint ? el("div", { className: "hint", text: field.hint }) : null
            ])
          );
        }
      }
      const details = el("details", { className: "group", open: Boolean(section.defaultOpen) }, [
        el("summary", { text: section.title }),
        groupBody
      ]);
      formScrollEl.appendChild(details);
    }
    function refreshFormInputs() {
      for (const { field, input } of inputBindings) {
        const val = getByPath(profile, field.path);
        if (field.type === "checkbox") input.checked = Boolean(val);
        else input.value = val ?? "";
      }
    }
    const jsonArea = el("textarea", { className: "json-box", spellcheck: "false" });
    jsonArea.value = storage.exportJSON(profile);
    const jsonTabEl = el("div", { className: "json-tab hidden", style: "display:flex;flex-direction:column;gap:6px;" }, [
      jsonArea,
      el("div", { className: "actions" }, [
        el("button", {
          className: "btn btn-sm btn-primary",
          text: "Import JSON",
          onClick: () => {
            try {
              profile = storage.importJSON(jsonArea.value);
              refreshFormInputs();
              refreshFiles();
              jsonArea.value = storage.exportJSON(profile);
              setStatus("Profile imported and saved.", "ok");
            } catch (err) {
              setStatus(err.message, "err");
            }
          }
        }),
        el("button", {
          className: "btn btn-sm",
          text: "Copy",
          onClick: async () => {
            try {
              await navigator.clipboard.writeText(storage.exportJSON(profile));
              setStatus("Profile JSON copied to clipboard.", "ok");
            } catch {
              jsonArea.select();
              setStatus("Selected JSON \u2014 press Ctrl+C to copy.", "warn");
            }
          }
        }),
        el("button", {
          className: "btn btn-sm",
          text: "Download",
          onClick: () => {
            downloadJSON(exportFilename, storage.exportJSON(profile));
            setStatus(`Downloaded ${exportFilename}.`, "ok");
          }
        }),
        el("button", {
          className: "btn btn-sm btn-danger",
          text: "Reset",
          onClick: () => {
            profile = storage.reset();
            refreshFormInputs();
            refreshFiles();
            jsonArea.value = storage.exportJSON(profile);
            setStatus("Profile reset to blank defaults.", "warn");
          }
        })
      ])
    ]);
    const tabFormBtn = el("button", {
      className: "tab active",
      text: "Form",
      onClick: () => switchTab("form")
    });
    const tabJsonBtn = el("button", {
      className: "tab",
      text: "JSON",
      onClick: () => switchTab("json")
    });
    function switchTab(next) {
      activeTab = next;
      tabFormBtn.classList.toggle("active", next === "form");
      tabJsonBtn.classList.toggle("active", next === "json");
      formScrollEl.classList.toggle("hidden", next !== "form");
      jsonTabEl.classList.toggle("hidden", next !== "json");
      if (next === "json") jsonArea.value = storage.exportJSON(profile);
    }
    let poppedOut = false;
    let modalFullscreen = false;
    const popoutBtn = el("button", {
      className: "tab-util-btn",
      title: "Pop out to larger modal",
      text: "\u2922 Popout",
      onClick: () => openModal()
    });
    const drawerEl = el("div", { className: "drawer hidden" }, [
      el("div", { className: "tabs" }, [tabFormBtn, tabJsonBtn, el("span", { className: "tabs-spacer" }), popoutBtn]),
      formScrollEl,
      jsonTabEl
    ]);
    const bodyEl = el("div", { className: "body" }, [
      el("div", { className: "actions" }, [fillBtn, drawerToggleBtn]),
      el("div", { className: "actions" }, extraActionBtns),
      filesBoxEl,
      statusEl,
      drawerEl
    ]);
    const panel = el("div", { className: "panel" }, [headerEl, bodyEl]);
    const fullscreenBtn = el("button", {
      className: "icon-btn",
      title: "Toggle Fullscreen",
      "aria-label": "Toggle Fullscreen",
      text: "\u26F6",
      onClick: () => {
        modalFullscreen = !modalFullscreen;
        modalDialogEl.classList.toggle("fullscreen-mode", modalFullscreen);
        fullscreenBtn.textContent = modalFullscreen ? "\u{1F5D7}" : "\u26F6";
      }
    });
    const dockBtn = el("button", {
      className: "icon-btn",
      title: "Dock back to widget",
      "aria-label": "Dock back to widget",
      text: "\u2921",
      onClick: () => closeModal(true)
    });
    const closeModalBtn = el("button", {
      className: "icon-btn",
      title: "Close modal",
      "aria-label": "Close modal",
      text: "\u2715",
      onClick: () => closeModal(false)
    });
    const modalTitleId = `ff-modal-title-${id}`;
    const modalBodyEl = el("div", { className: "modal-body" });
    const modalDialogEl = el("dialog", {
      className: "modal-dialog",
      closedby: "any",
      "aria-labelledby": modalTitleId,
      onClose: () => {
        if (poppedOut) closeModal(true);
      },
      onClick: (e) => {
        if (e.target === modalDialogEl) closeModal(true);
      }
    }, [
      el("div", { className: "modal-header" }, [
        el("h2", { id: modalTitleId, className: "modal-title", text: `${title} \u2014 Profile & JSON` }),
        el("div", { className: "modal-controls" }, [fullscreenBtn, dockBtn, closeModalBtn])
      ]),
      modalBodyEl
    ]);
    function openModal() {
      if (poppedOut) return;
      poppedOut = true;
      drawerOpen = true;
      drawerEl.classList.remove("hidden");
      popoutBtn.classList.add("hidden");
      modalBodyEl.appendChild(drawerEl);
      modalDialogEl.showModal();
      refreshFormInputs();
      jsonArea.value = storage.exportJSON(profile);
      refreshFiles();
    }
    function closeModal(keepDrawerOpen = true) {
      if (!poppedOut) return;
      poppedOut = false;
      modalFullscreen = false;
      modalDialogEl.classList.remove("fullscreen-mode");
      fullscreenBtn.textContent = "\u26F6";
      if (modalDialogEl.open) modalDialogEl.close();
      popoutBtn.classList.remove("hidden");
      bodyEl.appendChild(drawerEl);
      drawerOpen = keepDrawerOpen;
      drawerEl.classList.toggle("hidden", !keepDrawerOpen);
    }
    shadow.appendChild(panel);
    shadow.appendChild(modalDialogEl);
    document.body.appendChild(host);
    let dragOffset = null;
    headerEl.addEventListener("pointerdown", (e) => {
      if (e.target === collapseBtn) return;
      const rect = panel.getBoundingClientRect();
      dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      headerEl.setPointerCapture(e.pointerId);
    });
    headerEl.addEventListener("pointermove", (e) => {
      if (!dragOffset) return;
      const x = Math.max(8, Math.min(window.innerWidth - panel.offsetWidth - 8, e.clientX - dragOffset.x));
      const y = Math.max(8, Math.min(window.innerHeight - panel.offsetHeight - 8, e.clientY - dragOffset.y));
      panel.style.left = `${x}px`;
      panel.style.top = `${y}px`;
      panel.style.right = "auto";
      panel.style.bottom = "auto";
    });
    headerEl.addEventListener("pointerup", () => {
      dragOffset = null;
    });
    let lastStepId = null;
    function updateStepState() {
      const step = detectStep2();
      const stepId = step?.id || null;
      if (step) {
        badgeEl.textContent = step.label;
        badgeEl.classList.add("active");
        fillBtn.disabled = false;
        fillBtn.textContent = step.buttonLabel || `Fill: ${step.label}`;
      } else {
        badgeEl.textContent = "Idle";
        badgeEl.classList.remove("active");
        fillBtn.disabled = true;
        fillBtn.textContent = "No Step Detected";
      }
      extraActions.forEach((action, idx) => {
        const visible = !action.visibleWhen || action.visibleWhen(step);
        extraActionBtns[idx].classList.toggle("hidden", !visible);
      });
      if (stepId !== lastStepId) {
        lastStepId = stepId;
        refreshFiles();
      }
    }
    updateStepState();
    setInterval(updateStepState, 1500);
  }

  // src/sites/phl_dfa.js
  var DEFAULTS = {
    site: {
      defaultSiteId: "6",
      targetSiteIds: "490,13,704,488,4,6,5,9,7,423",
      checkDelayMs: "1500"
    },
    personal: {
      agreeWarning: true,
      phoneNumber: "",
      mobileNumber: "",
      email: "",
      lastName: "",
      firstName: "",
      middleName: "",
      birthMonth: "",
      birthDay: "",
      birthYear: "",
      gender: "M",
      civilStatus: "S",
      birthLegitimacy: "L",
      birthCountry: "PHL",
      pobProvince: "",
      pobMunicipality: "",
      companionName: "",
      companionRelationship: "",
      companionContact: ""
    },
    family: {
      fatherLastName: "",
      fatherFirstName: "",
      fatherMiddleName: "",
      fatherCitizenship: "PHL",
      motherMaidenLastName: "",
      motherFirstName: "",
      motherMaidenMiddleName: "",
      motherCitizenship: "PHL",
      spouseLastName: "",
      spouseFirstName: "",
      spouseMiddleName: "",
      spouseCitizenship: "PHL"
    },
    application: {
      applicationType: "N",
      oldPassportNumber: "",
      oldPassportIssueMonth: "",
      oldPassportIssueDay: "",
      oldPassportIssueYear: "",
      oldPassportPlaceIssued: "",
      citizenshipBasis: "B",
      citizenshipRemarks: "",
      hasForeignPassport: false,
      foreignCountry: "",
      emergencyContactPerson: "",
      emergencyContactNumber: ""
    },
    contact: {
      completeAddress: "",
      city: "",
      province: "",
      occupation: "",
      officeNumber: "",
      officeAddress: ""
    }
  };
  var SCHEMA = [
    {
      title: "Site & Schedule Finder",
      fields: [
        { path: "site.defaultSiteId", label: "Default Site ID", placeholder: "e.g. 6 (NCR East)" },
        { path: "site.targetSiteIds", label: "Site IDs to Scan (comma-separated)", placeholder: "490,13,704,4,6,5" },
        { path: "site.checkDelayMs", label: "Delay Between Sites (ms)", type: "number", placeholder: "1500" }
      ]
    },
    {
      title: "Personal Information",
      defaultOpen: true,
      fields: [
        { path: "personal.firstName", label: "First Name (+ suffix)", placeholder: "e.g. JUAN" },
        { path: "personal.middleName", label: "Middle Name", placeholder: "e.g. SANTOS" },
        { path: "personal.lastName", label: "Last Name", placeholder: "e.g. DELA CRUZ" },
        { path: "personal.mobileNumber", label: "Mobile (country code, no +)", placeholder: "e.g. 639171234567" },
        { path: "personal.phoneNumber", label: "Phone / Alt Mobile (optional)", placeholder: "e.g. 63281234567" },
        { path: "personal.email", label: "Email (Gmail/Yahoo recommended)", type: "email", placeholder: "name@gmail.com" },
        { path: "personal.birthMonth", label: "Birth Month (1-12)", placeholder: "e.g. 10" },
        { path: "personal.birthDay", label: "Birth Day (1-31)", placeholder: "e.g. 27" },
        { path: "personal.birthYear", label: "Birth Year (YYYY)", placeholder: "e.g. 1995" },
        {
          path: "personal.gender",
          label: "Gender",
          type: "select",
          options: [
            { value: "M", label: "Male" },
            { value: "F", label: "Female" }
          ]
        },
        {
          path: "personal.civilStatus",
          label: "Civil Status",
          type: "select",
          options: [
            { value: "S", label: "Single" },
            { value: "M", label: "Married" },
            { value: "W", label: "Widowed" },
            { value: "P", label: "Separated" },
            { value: "A", label: "Annulled" }
          ]
        },
        {
          path: "personal.birthLegitimacy",
          label: "Birth Legitimacy",
          type: "select",
          options: [
            { value: "L", label: "Legitimate" },
            { value: "I", label: "Illegitimate" }
          ]
        },
        { path: "personal.birthCountry", label: "Birth Country (3-letter code)", placeholder: "PHL" },
        { path: "personal.pobProvince", label: "Place of Birth Province", placeholder: "e.g. LAGUNA" },
        { path: "personal.pobMunicipality", label: "Place of Birth City/Municipality", placeholder: "e.g. CALAMBA" },
        { path: "personal.companionName", label: "Companion Name (minors)", placeholder: "" },
        { path: "personal.companionRelationship", label: "Companion Relationship", placeholder: "" },
        { path: "personal.companionContact", label: "Companion Contact", placeholder: "" },
        { path: "personal.agreeWarning", label: 'Check "I agree" notice automatically', type: "checkbox" }
      ]
    },
    {
      title: "Family Information",
      fields: [
        { path: "family.fatherLastName", label: "Father's Last Name" },
        { path: "family.fatherFirstName", label: "Father's First Name" },
        { path: "family.fatherMiddleName", label: "Father's Middle Name" },
        { path: "family.fatherCitizenship", label: "Father's Citizenship", placeholder: "PHL" },
        { path: "family.motherMaidenLastName", label: "Mother's Maiden Last Name" },
        { path: "family.motherFirstName", label: "Mother's First Name" },
        { path: "family.motherMaidenMiddleName", label: "Mother's Maiden Middle Name" },
        { path: "family.motherCitizenship", label: "Mother's Citizenship", placeholder: "PHL" },
        { path: "family.spouseLastName", label: "Spouse's Last Name (if married)" },
        { path: "family.spouseFirstName", label: "Spouse's First Name" },
        { path: "family.spouseMiddleName", label: "Spouse's Middle Name" },
        { path: "family.spouseCitizenship", label: "Spouse's Citizenship", placeholder: "PHL" }
      ]
    },
    {
      title: "Application Information",
      fields: [
        {
          path: "application.applicationType",
          label: "Application Type",
          type: "select",
          options: [
            { value: "N", label: "New" },
            { value: "R", label: "Renewal" },
            { value: "L", label: "Lost" }
          ]
        },
        { path: "application.oldPassportNumber", label: "Old Passport No. (Renewal/Lost)" },
        { path: "application.oldPassportIssueMonth", label: "Issue Month (1-12)" },
        { path: "application.oldPassportIssueDay", label: "Issue Day (1-31)" },
        { path: "application.oldPassportIssueYear", label: "Issue Year (YYYY)" },
        { path: "application.oldPassportPlaceIssued", label: "Place Issued", placeholder: "e.g. DFA MANILA" },
        {
          path: "application.citizenshipBasis",
          label: "Basis of Citizenship",
          type: "select",
          options: [
            { value: "B", label: "Birth" },
            { value: "E", label: "Election" },
            { value: "N", label: "Naturalization" },
            { value: "R", label: "R.A. 9225" },
            { value: "O", label: "Others" }
          ]
        },
        { path: "application.citizenshipRemarks", label: "Citizenship Remarks (if Others)" },
        { path: "application.hasForeignPassport", label: "Has Foreign Passport", type: "checkbox" },
        { path: "application.foreignCountry", label: "Foreign Country Code", placeholder: "e.g. USA" },
        { path: "application.emergencyContactPerson", label: "Emergency Contact Name" },
        { path: "application.emergencyContactNumber", label: "Emergency Contact No. (no +)", placeholder: "e.g. 639171234567" }
      ]
    },
    {
      title: "Contact Information",
      fields: [
        { path: "contact.completeAddress", label: "Complete Address (max 100 chars)" },
        { path: "contact.city", label: "City (letters/spaces only)" },
        { path: "contact.province", label: "Province (no comma)" },
        { path: "contact.occupation", label: "Occupation (max 150 chars)" },
        { path: "contact.officeNumber", label: "Office Number (optional, no +)", placeholder: "e.g. 63281234567" },
        { path: "contact.officeAddress", label: "Office Address (optional, max 100 chars)" }
      ]
    }
  ];
  async function fillSite({ profile }) {
    const select = document.getElementById("SiteID");
    if (!select) return { level: "warn", message: "Site dropdown not found." };
    setSelectValue(select, profile.site.defaultSiteId);
    await sleep(300);
    const visibleBox = Array.from(document.querySelectorAll(".notif-checkbox")).find(
      (cb) => cb.offsetParent !== null
    );
    if (visibleBox) setCheckbox(visibleBox, true, { jquery: true });
    return { level: "ok", message: "Site selected and notice checked. Click Next when ready." };
  }
  async function checkSchedules({ profile, setStatus }) {
    const select = document.getElementById("SiteID");
    const nextDateEl = document.getElementById("next-available-date");
    if (!select || !nextDateEl) {
      return { level: "warn", message: "Open the Site Location step to scan schedules." };
    }
    const targetIds = String(profile.site.targetSiteIds || "").split(",").map((s) => s.trim()).filter(Boolean);
    const delayMs = Math.max(500, parseInt(profile.site.checkDelayMs, 10) || 1500);
    const options = Array.from(select.options).filter(
      (opt) => targetIds.length === 0 || targetIds.includes(opt.value)
    );
    const waitForUpdate = (timeout = 8e3) => new Promise((resolve) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const text = nextDateEl.textContent.trim();
        const ajaxDone = !pageWindow.jQuery || pageWindow.jQuery.active === 0;
        if (text !== "Checking..." && ajaxDone || Date.now() - start > timeout) {
          clearInterval(timer);
          resolve(text);
        }
      }, 200);
    });
    const results = [];
    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      setStatus(`Checking (${i + 1}/${options.length}): ${opt.text}...`);
      nextDateEl.textContent = "Checking...";
      select.value = opt.value;
      select.dispatchEvent(new Event("change"));
      if (pageWindow.jQuery) pageWindow.jQuery(select).trigger("change");
      const earliestDate = await waitForUpdate();
      const isAvailable = earliestDate && earliestDate !== "Checking..." && !earliestDate.toLowerCase().includes("no available");
      if (isAvailable) {
        results.push({ SiteID: opt.value, Site: opt.text, EarliestDate: earliestDate });
      }
      await sleep(delayMs);
    }
    console.table(results);
    if (results.length === 0) {
      return { level: "warn", message: `Checked ${options.length} sites \u2014 none currently available.` };
    }
    const summary = results.map((r) => `${r.Site}: ${r.EarliestDate}`).join(" | ");
    return { level: "ok", message: `Available (${results.length}): ${summary}` };
  }
  async function fillPersonal({ profile }) {
    const c = profile.personal;
    const warnings = [];
    const onWarn = (msg) => warnings.push(msg);
    setInputValue("#PhoneNumber", c.phoneNumber, { blur: true });
    setInputValue("#MobileNumber", c.mobileNumber, { blur: true });
    setInputValue("#EmailAddress", c.email, { blur: true });
    setInputValue("#ConfirmEmailAddress", c.email, { blur: true });
    setInputValue("#LastName", c.lastName, { blur: true });
    setInputValue("#FirstName", c.firstName, { blur: true });
    setInputValue("#MiddleName", c.middleName, { blur: true });
    if (c.birthMonth) setSelectValue("#Birthday_Month", String(parseInt(c.birthMonth, 10)), { onWarn });
    if (c.birthDay) setSelectValue("#Birthday_Day", String(parseInt(c.birthDay, 10)), { onWarn });
    if (c.birthYear) setSelectValue("#Birthday_Year", c.birthYear, { onWarn });
    const genderRadio = document.querySelector(`input[name="Gender"][value="${c.gender}"]`);
    if (genderRadio) setCheckbox(genderRadio, true);
    setSelectValue("#CivilStatus", c.civilStatus, { onWarn });
    setSelectValue("#BirthRight", c.birthLegitimacy, { onWarn });
    setSelectValue("#BirthCountry", c.birthCountry, { onWarn });
    if (c.birthCountry === "PHL" && c.pobProvince && setSelectValue("#POBProvince", c.pobProvince, { onWarn })) {
      await waitForAjax();
      if (c.pobMunicipality) setSelectValue("#POBMunicipality", c.pobMunicipality, { onWarn });
    }
    const companion = document.getElementById("Companion");
    if (companion && !companion.classList.contains("hidden")) {
      setInputValue("#CompanionName", c.companionName, { blur: true });
      setInputValue("#CompanionRelationship", c.companionRelationship, { blur: true });
      setInputValue("#CompanionContact", c.companionContact, { blur: true });
    }
    if (c.agreeWarning) setCheckbox("#renewal-notif-checkbox", true, { jquery: true });
    return {
      level: warnings.length ? "warn" : "ok",
      message: warnings.length ? `Personal info filled with warnings: ${warnings.join("; ")}` : "Personal Information filled. Review name & DOB before clicking Next."
    };
  }
  function fillFamily({ profile }) {
    const f = profile.family;
    const warnings = [];
    const onWarn = (msg) => warnings.push(msg);
    setInputValue("#FatherLastName", f.fatherLastName, { blur: true });
    setInputValue("#FatherFirstName", f.fatherFirstName, { blur: true });
    setInputValue("#FatherMiddleName", f.fatherMiddleName, { blur: true });
    setSelectValue("#FatherCitizenship", f.fatherCitizenship, { onWarn });
    setInputValue("#MotherLastName", f.motherMaidenLastName, { blur: true });
    setInputValue("#MotherFirstName", f.motherFirstName, { blur: true });
    setInputValue("#MotherMiddleName", f.motherMaidenMiddleName, { blur: true });
    setSelectValue("#MotherCitizenship", f.motherCitizenship, { onWarn });
    const spouseFieldset = document.querySelector("#SpouseLastName")?.closest("fieldset");
    if (spouseFieldset && !spouseFieldset.classList.contains("hidden")) {
      setInputValue("#SpouseLastName", f.spouseLastName, { blur: true });
      setInputValue("#SpouseFirstName", f.spouseFirstName, { blur: true });
      setInputValue("#SpouseMiddleName", f.spouseMiddleName, { blur: true });
      setSelectValue("#SpouseCitizenship", f.spouseCitizenship, { onWarn });
    }
    return {
      level: warnings.length ? "warn" : "ok",
      message: warnings.length ? `Family info filled with warnings: ${warnings.join("; ")}` : "Family Information filled. Double-check spellings before clicking Next."
    };
  }
  function fillApplication({ profile }) {
    const a = profile.application;
    const warnings = [];
    const onWarn = (msg) => warnings.push(msg);
    setSelectValue("#ApplicationType", a.applicationType, { onWarn });
    if (a.applicationType === "R" || a.applicationType === "L") {
      setInputValue("#PassportNumber", a.oldPassportNumber, { blur: true });
      if (a.oldPassportIssueMonth) setSelectValue("#DateIssued_Month", String(parseInt(a.oldPassportIssueMonth, 10)), { onWarn });
      if (a.oldPassportIssueDay) setSelectValue("#DateIssued_Day", String(parseInt(a.oldPassportIssueDay, 10)), { onWarn });
      setSelectValue("#DateIssued_Year", a.oldPassportIssueYear, { onWarn });
      setInputValue("#PlaceIssued", a.oldPassportPlaceIssued, { blur: true });
    }
    setSelectValue("#Citizenship", a.citizenshipBasis, { onWarn });
    if (a.citizenshipBasis === "O") {
      setInputValue("#CitizenshipRemarks", a.citizenshipRemarks, { blur: true });
    }
    const foreignRadio = document.querySelector(
      `input[name="HasForeignPassport"][value="${a.hasForeignPassport ? "True" : "False"}"]`
    );
    if (foreignRadio) setCheckbox(foreignRadio, true, { jquery: true });
    if (a.hasForeignPassport) setSelectValue("#ForeignCountry", a.foreignCountry, { onWarn });
    setInputValue("#EmergencyContactPerson", a.emergencyContactPerson, { blur: true });
    setInputValue("#EmergencyContactNumber", a.emergencyContactNumber, { blur: true });
    return {
      level: warnings.length ? "warn" : "ok",
      message: warnings.length ? `Application info filled with warnings: ${warnings.join("; ")}` : "Application Information filled. Wait a couple seconds, then click Next."
    };
  }
  function fillContact({ profile }) {
    const c = profile.contact;
    const warnings = [];
    const onWarn = (msg) => warnings.push(msg);
    setInputValue("#CompleteAddress", c.completeAddress, { singleLine: true, blur: true, onWarn });
    setInputValue("#City", c.city, { singleLine: true, lettersOnly: true, blur: true, onWarn });
    setInputValue("#Province", c.province, { singleLine: true, lettersOnly: true, blur: true, onWarn });
    setInputValue("#Occupation", c.occupation, { singleLine: true, blur: true, onWarn });
    setInputValue("#OfficeNumber", c.officeNumber, { singleLine: true, blur: true, onWarn });
    setInputValue("#OfficeAddress", c.officeAddress, { singleLine: true, blur: true, onWarn });
    return {
      level: warnings.length ? "warn" : "ok",
      message: warnings.length ? `Contact info filled with warnings: ${warnings.join("; ")}` : "Contact Information filled. Wait 2\u20133 seconds, then click Next."
    };
  }
  var STEP_MAP = {
    site: { id: "site", label: "Site Select", buttonLabel: "Select Site & Agree", fill: fillSite },
    personal: { id: "personal", label: "Personal Info", fill: fillPersonal },
    family: { id: "family", label: "Family Info", fill: fillFamily },
    application: { id: "application", label: "Application Info", fill: fillApplication },
    contact: { id: "contact", label: "Contact Info", fill: fillContact }
  };
  function detectStep() {
    const val = document.getElementById("CurrentStep")?.value;
    return STEP_MAP[val] || null;
  }
  createFormFillerWidget({
    id: "dfa-passport",
    title: "DFA Passport Filler",
    storageKey: "ff_profile_dfa_passport",
    defaults: DEFAULTS,
    schema: SCHEMA,
    detectStep,
    extraActions: [
      {
        label: "Check Schedules",
        visibleWhen: (step) => step?.id === "site",
        run: checkSchedules
      }
    ],
    exportFilename: "dfa-passport-profile.json"
  });
})();
