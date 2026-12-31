// ==UserScript==
// @name         PHL Form Filler — BDO Credit Card
// @namespace    https://github.com/phl-form-filler
// @version      0.1.0-alpha.1
// @description  Compact floating form filler for BDO Credit Card applications with local GM_setValue profile and JSON import/export.
// @match        https://*.bdo.com.ph/*
// @match        https://*.powerappsportals.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist/phl-bdo-cc.user.js
// @downloadURL  https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist/phl-bdo-cc.user.js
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

  // src/sites/phl_bdo.js
  var DEFAULTS = {
    firstname: "",
    middlename: "",
    lastname: "",
    salutation: "",
    birthMonth: "",
    birthDay: "",
    birthYear: "",
    mobileNumber: "",
    email: "",
    homeAreaCode: "",
    telephone: "",
    homeAddress: {
      street: "",
      subdivision: "",
      country: "Philippines",
      province: "Metro Manila",
      city: "",
      barangay: "",
      zipCode: "",
      homeOwnership: "",
      lengthOfStayYears: "",
      lengthOfStayMonths: ""
    },
    alternateAddress: {
      hasAlternateAddress: false,
      street: "",
      subdivision: "",
      country: "Philippines",
      province: "Metro Manila",
      city: "",
      barangay: "",
      zipCode: ""
    },
    personalDetails: {
      countryOfBirth: "PHILIPPINES",
      citizenship: "FILIPINO",
      gender: "1",
      civilStatus: "1"
    },
    idDetails: {
      idType: "Philippine Identification System or PhilID and ePhilID",
      idNumber: ""
    }
  };
  var SCHEMA = [
    {
      title: "Personal Details",
      defaultOpen: true,
      fields: [
        { path: "firstname", label: "First Name", placeholder: "e.g. JUAN" },
        { path: "middlename", label: "Middle Name", placeholder: "e.g. SANTOS" },
        { path: "lastname", label: "Last Name", placeholder: "e.g. DELA CRUZ" },
        { path: "salutation", label: "Suffix (optional)", placeholder: "e.g. JR., III" }
      ]
    },
    {
      title: "Date of Birth",
      defaultOpen: true,
      fields: [
        { path: "birthMonth", label: "Month (1-12)", placeholder: "e.g. 10" },
        { path: "birthDay", label: "Day (1-31)", placeholder: "e.g. 27" },
        { path: "birthYear", label: "Year (YYYY)", placeholder: "e.g. 1995" }
      ]
    },
    {
      title: "Contact Info",
      defaultOpen: true,
      fields: [
        { path: "mobileNumber", label: "Mobile (10 digits, no leading 0)", placeholder: "e.g. 9171234567" },
        { path: "email", label: "Email Address", type: "email", placeholder: "name@example.com" },
        { path: "homeAreaCode", label: "Home Area Code (optional)", placeholder: "e.g. 100000000 for 02" },
        { path: "telephone", label: "Landline (optional)", placeholder: "" }
      ]
    },
    {
      title: "Home Address",
      defaultOpen: false,
      fields: [
        { path: "homeAddress.street", label: "Unit / House No. and Street (max 30)", placeholder: "e.g. 123 RIZAL ST" },
        { path: "homeAddress.subdivision", label: "Subdivision / Village (max 30)", placeholder: "e.g. SAN LORENZO VILLAGE" },
        { path: "homeAddress.country", label: "Country", placeholder: "e.g. Philippines" },
        { path: "homeAddress.province", label: "Province / State", placeholder: "e.g. Metro Manila" },
        { path: "homeAddress.city", label: "City / Municipality", placeholder: "e.g. Quezon City" },
        { path: "homeAddress.barangay", label: "Barangay", placeholder: "e.g. Diliman" },
        { path: "homeAddress.zipCode", label: "Zip Code (auto-filled for PH)", placeholder: "e.g. 1101" },
        {
          path: "homeAddress.homeOwnership",
          label: "Home Ownership (Installment Card only)",
          type: "select",
          options: [
            { value: "", label: "\u2014 Skip / Not applicable \u2014" },
            { value: "1", label: "Owned" },
            { value: "2", label: "Rented" },
            { value: "3", label: "Used Free" },
            { value: "4", label: "Living with Relatives" },
            { value: "5", label: "Mortgaged" }
          ]
        },
        { path: "homeAddress.lengthOfStayYears", label: "Length of Stay (Years)", placeholder: "e.g. 5" },
        { path: "homeAddress.lengthOfStayMonths", label: "Length of Stay (Months)", placeholder: "e.g. 6" }
      ]
    },
    {
      title: "Permanent / Alternate Address",
      defaultOpen: false,
      fields: [
        { path: "alternateAddress.hasAlternateAddress", label: "Have another home or address?", type: "checkbox" },
        { path: "alternateAddress.street", label: "Alt Unit / House No. and Street (max 30)", placeholder: "" },
        { path: "alternateAddress.subdivision", label: "Alt Subdivision / Village (max 30)", placeholder: "" },
        { path: "alternateAddress.country", label: "Alt Country", placeholder: "e.g. Philippines" },
        { path: "alternateAddress.province", label: "Alt Province / State", placeholder: "e.g. Metro Manila" },
        { path: "alternateAddress.city", label: "Alt City / Municipality", placeholder: "" },
        { path: "alternateAddress.barangay", label: "Alt Barangay", placeholder: "" },
        { path: "alternateAddress.zipCode", label: "Alt Zip Code", placeholder: "" }
      ]
    },
    {
      title: "Personal Details (Step 4)",
      defaultOpen: false,
      fields: [
        { path: "personalDetails.countryOfBirth", label: "Country of Birth", placeholder: "e.g. PHILIPPINES" },
        { path: "personalDetails.citizenship", label: "Citizenship", placeholder: "e.g. FILIPINO" },
        {
          path: "personalDetails.gender",
          label: "Gender",
          type: "select",
          options: [
            { value: "1", label: "Male" },
            { value: "2", label: "Female" }
          ]
        },
        {
          path: "personalDetails.civilStatus",
          label: "Civil Status",
          type: "select",
          options: [
            { value: "1", label: "Single" },
            { value: "2", label: "Married" },
            { value: "3", label: "Separated" },
            { value: "4", label: "Divorced" },
            { value: "5", label: "Annulled" },
            { value: "6", label: "Widow/er" }
          ]
        }
      ]
    },
    {
      title: "ID Details (Steps 5 & 6)",
      defaultOpen: false,
      fields: [
        { path: "idDetails.idType", label: "ID Type", placeholder: "e.g. Philippine Identification System or PhilID and ePhilID" },
        { path: "idDetails.idNumber", label: "ID Number (Step 6, max 30)", placeholder: "e.g. 1234-5678-9012-3456" }
      ]
    }
  ];
  function findFormDocument(predicate) {
    if (predicate(document)) return document;
    for (const frame of document.querySelectorAll("iframe")) {
      try {
        const doc = frame.contentDocument;
        if (doc && predicate(doc)) return doc;
      } catch {
      }
    }
    return null;
  }
  function isFieldVisible(doc, selector) {
    const el2 = doc.querySelector(selector);
    if (!el2) return false;
    const view = doc.defaultView || window;
    const style = view.getComputedStyle(el2);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const row = el2.closest("tr");
    if (row && view.getComputedStyle(row).display === "none") return false;
    return !el2.disabled;
  }
  async function waitForSelectOptions(doc, selector, timeout = 5e3) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const el2 = doc.querySelector(selector);
      if (el2 && el2.options.length > 1) return true;
      await sleep(150);
    }
    return false;
  }
  function isOptionAlreadySelected(doc, selector, desired) {
    const el2 = doc.querySelector(selector);
    if (!el2 || !desired) return false;
    const selected = el2.options[el2.selectedIndex];
    if (!selected) return false;
    const norm = String(desired).trim().toUpperCase();
    return selected.value.trim().toUpperCase() === norm || selected.textContent.trim().toUpperCase() === norm;
  }
  async function fillAddressBlock(doc, addr, ids, { log, warn }) {
    let filled = 0;
    if (addr.country && !isOptionAlreadySelected(doc, ids.country, addr.country)) {
      if (setSelectValue(doc.querySelector(ids.country), addr.country, { onWarn: warn })) {
        filled++;
        await waitForAjax(5e3);
      }
    }
    if (addr.street && setInputValue(doc.querySelector(ids.street), addr.street, { uppercase: true, dirty: true, onWarn: warn })) {
      filled++;
    }
    if (addr.subdivision) {
      if (isFieldVisible(doc, ids.subdivision)) {
        if (setInputValue(doc.querySelector(ids.subdivision), addr.subdivision, { uppercase: true, dirty: true, onWarn: warn })) filled++;
      } else if (ids.barangayOther && isFieldVisible(doc, ids.barangayOther)) {
        if (setInputValue(doc.querySelector(ids.barangayOther), addr.subdivision, { uppercase: true, dirty: true, onWarn: warn })) filled++;
      }
    }
    if (addr.province) {
      if (isFieldVisible(doc, ids.provinceSelect)) {
        if (!isOptionAlreadySelected(doc, ids.provinceSelect, addr.province)) {
          if (setSelectValue(doc.querySelector(ids.provinceSelect), addr.province, { onWarn: warn })) {
            filled++;
            await waitForAjax(5e3);
          }
        } else {
          log?.(`Province already set to ${addr.province}`);
        }
      } else if (ids.provinceOther && isFieldVisible(doc, ids.provinceOther)) {
        if (setInputValue(doc.querySelector(ids.provinceOther), addr.province, { uppercase: true, dirty: true, onWarn: warn })) filled++;
      }
    }
    if (addr.city) {
      if (isFieldVisible(doc, ids.citySelect)) {
        if (setSelectValue(doc.querySelector(ids.citySelect), addr.city, { onWarn: warn })) {
          filled++;
          await waitForAjax(5e3);
          await waitForSelectOptions(doc, ids.barangaySelect, 4e3);
        }
      } else if (ids.cityOther && isFieldVisible(doc, ids.cityOther)) {
        if (setInputValue(doc.querySelector(ids.cityOther), addr.city, { uppercase: true, dirty: true, onWarn: warn })) filled++;
      }
    }
    if (addr.barangay) {
      if (isFieldVisible(doc, ids.barangaySelect)) {
        if (setSelectValue(doc.querySelector(ids.barangaySelect), addr.barangay, { onWarn: warn })) {
          filled++;
          await waitForAjax(3e3);
        }
      } else if (ids.barangayOther && isFieldVisible(doc, ids.barangayOther)) {
        if (setInputValue(doc.querySelector(ids.barangayOther), addr.barangay, { uppercase: true, dirty: true, onWarn: warn })) filled++;
      }
    }
    if (addr.zipCode) {
      if (setInputValue(doc.querySelector(ids.zipCode), addr.zipCode, { skipReadOnly: true, dirty: true, onWarn: warn })) {
        filled++;
      }
    }
    return filled;
  }
  function fillStep1({ profile }, doc = document) {
    const formData = {
      firstname: profile.firstname,
      middlename: profile.middlename,
      lastname: profile.lastname,
      salutation: profile.salutation,
      infy_monthplaceholder: profile.birthMonth,
      infy_dayplaceholder: profile.birthDay,
      infy_cc_yearplaceholder_cp: profile.birthYear,
      infy_mobilenumberplaceholder_cp: profile.mobileNumber,
      emailaddress1: profile.email,
      infy_cc_homeareacode: profile.homeAreaCode,
      telephone1: profile.telephone
    };
    let filled = 0;
    for (const [id, value] of Object.entries(formData)) {
      if (value === "" || value == null) continue;
      if (setInputValue(doc.getElementById(id), value, { dirty: true })) filled++;
    }
    if (profile.birthMonth && profile.birthDay && profile.birthYear) {
      const formattedDate = `${profile.birthMonth}/${profile.birthDay}/${profile.birthYear}`;
      setInputValue(doc.getElementById("infy_dob"), formattedDate);
      setInputValue(doc.getElementById("infy_dob_datepicker_description"), formattedDate, { dirty: true });
    }
    return {
      level: filled > 0 ? "ok" : "warn",
      message: filled > 0 ? `Filled ${filled} fields. Review your details before proceeding.` : "No fields filled \u2014 open Profile / JSON to enter your details first."
    };
  }
  async function fillHomeAddress({ profile, log, warn }, doc = document) {
    let filled = 0;
    const home = profile.homeAddress || {};
    filled += await fillAddressBlock(
      doc,
      home,
      {
        street: "#address1_line1",
        subdivision: "#address1_line2",
        country: "#infy_homeaddresscountryid",
        provinceSelect: "#infy_homeaddressstateid",
        provinceOther: "#infy_homeaddressstateother",
        citySelect: "#city",
        cityOther: "#infy_homeaddresscityother",
        barangaySelect: "#drpvillage",
        barangayOther: "#infy_homeaddressbarangayother",
        zipCode: "#address1_postalcode"
      },
      { log, warn }
    );
    if (home.homeOwnership && isFieldVisible(doc, "#infy_cc_homeownershipntb")) {
      if (setSelectValue(doc.querySelector("#infy_cc_homeownershipntb"), home.homeOwnership, { onWarn: warn })) {
        filled++;
        if (typeof pageWindow.setIsDirty === "function") pageWindow.setIsDirty("infy_cc_homeownershipntb");
      }
    }
    if (home.lengthOfStayYears !== "" && home.lengthOfStayYears != null) {
      if (setInputValue(doc.querySelector("#infy_cc_lengthofstayyears"), home.lengthOfStayYears, { dirty: true })) filled++;
    }
    if (home.lengthOfStayMonths !== "" && home.lengthOfStayMonths != null) {
      if (setInputValue(doc.querySelector("#infy_cc_lengthofstaymonths"), home.lengthOfStayMonths, { dirty: true })) filled++;
    }
    const alt = profile.alternateAddress || {};
    const hasAlt = Boolean(alt.hasAlternateAddress);
    const radioSelector = `input[name$="infy_sameashomeaddresscode"][value="${hasAlt ? "0" : "1"}"]`;
    const radioEl = doc.querySelector(radioSelector);
    if (radioEl && !radioEl.checked) {
      radioEl.click();
      await sleep(600);
    }
    if (hasAlt) {
      filled += await fillAddressBlock(
        doc,
        alt,
        {
          street: "#infy_permaddressline1",
          subdivision: "#infy_cc_permaddressline2",
          country: "#infy_permaddresscountryid",
          provinceSelect: "#infy_permaddressstateid",
          provinceOther: "#infy_permaddressstateother",
          citySelect: "#city2",
          cityOther: "#infy_permaddresscityother",
          barangaySelect: "#drpvillage2",
          barangayOther: "#infy_permaddressbarangayother",
          zipCode: "#infy_permpostalcode"
        },
        { log, warn }
      );
    }
    return {
      level: filled > 0 ? "ok" : "warn",
      message: filled > 0 ? `Filled ${filled} home address fields. Verify Zip Code and details before clicking Next.` : "No fields filled \u2014 open Profile / JSON to enter your Home Address first."
    };
  }
  async function fillPersonalDetails({ profile, warn }, doc = document) {
    let filled = 0;
    const details = profile.personalDetails || {};
    if (details.countryOfBirth) {
      if (setSelectValue(doc.querySelector("#infy_contactcountryofbirth"), details.countryOfBirth, { onWarn: warn })) {
        filled++;
        if (typeof pageWindow.setIsDirty === "function") pageWindow.setIsDirty("infy_contactcountryofbirth");
      }
    }
    if (details.citizenship) {
      if (setSelectValue(doc.querySelector("#infy_contactcitizenship"), details.citizenship, { onWarn: warn })) {
        filled++;
        if (typeof pageWindow.setIsDirty === "function") pageWindow.setIsDirty("infy_contactcitizenship");
      }
    }
    if (details.gender) {
      const val = String(details.gender).trim().toLowerCase();
      const radioVal = val === "m" || val === "male" || val === "1" ? "1" : val === "f" || val === "female" || val === "2" ? "2" : "";
      if (radioVal) {
        const radioEl = doc.querySelector(`input[name$="infy_gendercode"][value="${radioVal}"]`);
        if (radioEl) {
          if (!radioEl.checked) radioEl.click();
          filled++;
        }
      }
    }
    if (details.civilStatus) {
      if (setSelectValue(doc.querySelector("#infy_civilstatuscode"), details.civilStatus, { onWarn: warn })) {
        filled++;
        if (typeof pageWindow.setIsDirty === "function") pageWindow.setIsDirty("infy_civilstatuscode");
      }
    }
    return {
      level: filled > 0 ? "ok" : "warn",
      message: filled > 0 ? `Filled ${filled} personal detail fields. Review before clicking Next.` : "No fields filled \u2014 open Profile / JSON to enter your Personal Details first."
    };
  }
  async function fillIdType({ profile, warn }, doc = document) {
    let filled = 0;
    const idDetails = profile.idDetails || {};
    if (idDetails.idType) {
      await waitForSelectOptions(doc, "#infy_cc_idtype", 4e3);
      if (setSelectValue(doc.querySelector("#infy_cc_idtype"), idDetails.idType, { onWarn: warn })) {
        filled++;
        if (typeof pageWindow.setIsDirty === "function") pageWindow.setIsDirty("infy_cc_idtype");
      }
    }
    return {
      level: filled > 0 ? "ok" : "warn",
      message: filled > 0 ? "Selected ID Type. Review before clicking Next." : "No ID Type set \u2014 open Profile / JSON to enter your ID Type."
    };
  }
  async function fillIdDocuments({ profile, warn }, doc = document) {
    let filled = 0;
    const idDetails = profile.idDetails || {};
    if (idDetails.idType) {
      await waitForSelectOptions(doc, "#infy_cc_idtype", 4e3);
      if (setSelectValue(doc.querySelector("#infy_cc_idtype"), idDetails.idType, { onWarn: warn })) {
        filled++;
        if (typeof pageWindow.setIsDirty === "function") pageWindow.setIsDirty("infy_cc_idtype");
      }
    }
    if (idDetails.idNumber) {
      if (setInputValue(doc.querySelector("#infy_ocr_idnumber"), idDetails.idNumber, { dirty: true, onWarn: warn })) {
        filled++;
      }
    }
    return {
      level: filled > 0 ? "ok" : "warn",
      message: filled > 0 ? `Filled ${filled} ID fields. Upload your ID and selfie photos manually before clicking Next.` : "No ID details set \u2014 open Profile / JSON to enter your ID Type and ID Number."
    };
  }
  function detectStep() {
    const step1Doc = findFormDocument((d) => d.getElementById("firstname") && d.getElementById("emailaddress1"));
    if (step1Doc) {
      return {
        id: "bdo_step1",
        label: "Applicant Info",
        buttonLabel: "Fill Applicant Info",
        fill: (ctx) => fillStep1(ctx, step1Doc)
      };
    }
    const homeDoc = findFormDocument((d) => d.getElementById("address1_line1") && d.getElementById("infy_homeaddresscountryid"));
    if (homeDoc) {
      return {
        id: "bdo_home_address",
        label: "Home Address (3 of 6)",
        buttonLabel: "Fill Home Address",
        fill: (ctx) => fillHomeAddress(ctx, homeDoc)
      };
    }
    const personalDoc = findFormDocument((d) => d.getElementById("infy_contactcountryofbirth") && d.getElementById("infy_civilstatuscode"));
    if (personalDoc) {
      return {
        id: "bdo_personal_details",
        label: "Personal Details (4 of 6)",
        buttonLabel: "Fill Personal Details",
        fill: (ctx) => fillPersonalDetails(ctx, personalDoc)
      };
    }
    const idDocsDoc = findFormDocument((d) => d.getElementById("infy_primaryidfront") && d.getElementById("infy_ocr_idnumber"));
    if (idDocsDoc) {
      return {
        id: "bdo_id_documents",
        label: "ID Documents (6 of 6)",
        buttonLabel: "Fill ID Details",
        fill: (ctx) => fillIdDocuments(ctx, idDocsDoc)
      };
    }
    const idTypeDoc = findFormDocument((d) => d.getElementById("infy_cc_idtype") && !d.getElementById("infy_primaryidfront"));
    if (idTypeDoc) {
      return {
        id: "bdo_id_type",
        label: "ID Type (5 of 6)",
        buttonLabel: "Fill ID Type",
        fill: (ctx) => fillIdType(ctx, idTypeDoc)
      };
    }
    return null;
  }
  createFormFillerWidget({
    id: "bdo-cc",
    title: "BDO CC Filler",
    storageKey: "ff_profile_bdo_cc",
    defaults: DEFAULTS,
    schema: SCHEMA,
    detectStep,
    exportFilename: "bdo-cc-profile.json"
  });
})();
