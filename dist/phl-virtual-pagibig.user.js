// ==UserScript==
// @name         PHL Form Filler — Virtual Pag-IBIG
// @namespace    https://github.com/phl-form-filler
// @version      0.1.0-alpha.1
// @description  Compact floating form filler for Virtual Pag-IBIG registration, MP2 enrollment, and MP2 payment with read-only local folder document upload.
// @match        https://www.pagibigfundservices.com/*
// @match        https://*.pagibigfundservices.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist/phl-virtual-pagibig.user.js
// @downloadURL  https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist/phl-virtual-pagibig.user.js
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
  function setInputByName(name, value, opts = {}) {
    return setInputValue(`[name="${name}"]`, value, opts);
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
  function waitForVisible(selector, timeout = 15e3) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const el2 = document.querySelector(selector);
        if (el2) {
          const style = window.getComputedStyle(el2);
          if (style.display !== "none" && style.visibility !== "hidden" && el2.offsetWidth > 0) {
            clearInterval(timer);
            resolve(el2);
            return;
          }
        }
        if (Date.now() - start > timeout) {
          clearInterval(timer);
          reject(new Error(`Timed out waiting for ${selector}`));
        }
      }, 250);
    });
  }
  function runAndWaitForUpdatePanel(actionFn, panelIds = ["ContentPlaceHolder1_up1", "ContentPlaceHolder1_up"], timeout = 8e3) {
    const panel = panelIds.map((id) => document.getElementById(id)).find(Boolean) || null;
    const prm = pageWindow.Sys?.WebForms?.PageRequestManager?.getInstance?.() || null;
    return new Promise((resolve) => {
      let settled = false;
      let observer = null;
      let endHandler = null;
      let timer = null;
      const done = () => {
        if (settled) return;
        settled = true;
        observer?.disconnect();
        if (prm && endHandler) prm.remove_endRequest(endHandler);
        clearTimeout(timer);
        setTimeout(resolve, 250);
      };
      if (panel) {
        observer = new MutationObserver(() => done());
        observer.observe(panel, { childList: true, subtree: true });
      }
      if (prm) {
        endHandler = () => done();
        prm.add_endRequest(endHandler);
      }
      timer = setTimeout(done, timeout);
      actionFn();
    });
  }
  async function selectRadComboBoxItem(comboId, targetText) {
    if (!targetText) return false;
    let combo = pageWindow.$find ? pageWindow.$find(comboId) : null;
    let attempts = 0;
    while (!combo && attempts < 25) {
      await sleep(200);
      combo = pageWindow.$find ? pageWindow.$find(comboId) : null;
      attempts++;
    }
    if (combo && typeof combo.findItemByText === "function") {
      const item = combo.findItemByText(targetText);
      if (item) {
        item.select();
        const hasAutoPostBack = typeof combo.get_autoPostBack === "function" && combo.get_autoPostBack() || typeof combo.get_autopostback === "function" && combo.get_autopostback();
        if (hasAutoPostBack && typeof combo.postback === "function") {
          combo.postback();
        }
        return true;
      }
    }
    const dropdownList = document.querySelector(`#${comboId}_DropDown .rcbList`);
    if (dropdownList) {
      const items = Array.from(dropdownList.querySelectorAll(".rcbItem, .rcbHovered"));
      const match = items.find((el2) => el2.textContent.trim().toLowerCase() === targetText.trim().toLowerCase());
      if (match) {
        match.click();
        return true;
      }
    }
    const input = document.getElementById(`${comboId}_Input`);
    if (input) {
      input.value = targetText;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return false;
  }
  function waitForRadComboOptions(comboId, timeout = 6e3) {
    return new Promise((resolve) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const combo = pageWindow.$find ? pageWindow.$find(comboId) : null;
        const hasComboItems = combo && typeof combo.get_items === "function" && combo.get_items().get_count() > 0;
        const hasDomItems = document.querySelectorAll(`#${comboId}_DropDown .rcbList li`).length > 0;
        if (hasComboItems || hasDomItems) {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - start > timeout) {
          clearInterval(timer);
          resolve(false);
        }
      }, 200);
    });
  }
  function uploadFileToDropZone(file, dropZoneSelector, fileInputSelector = null) {
    if (!file) return false;
    let dispatched = false;
    if (fileInputSelector) {
      const fileInput = document.querySelector(fileInputSelector);
      if (fileInput) {
        const dt = new DataTransfer();
        dt.items.add(file);
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event("input", { bubbles: true }));
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        dispatched = true;
      }
    }
    if (dropZoneSelector) {
      const dropZone = document.querySelector(dropZoneSelector);
      if (dropZone) {
        const dtDrop = new DataTransfer();
        dtDrop.items.add(file);
        dropZone.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: dtDrop }));
        dropZone.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dtDrop }));
        dropZone.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dtDrop }));
        dispatched = true;
      }
    }
    return dispatched;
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
      getRequiredFiles: getRequiredFiles2 = null,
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
      if (!getRequiredFiles2) {
        filesBoxEl.classList.add("hidden");
        return [];
      }
      const step = detectStep2();
      const expected = getRequiredFiles2(profile, step) || [];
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

  // src/sites/phl_pagibig.js
  var DEFAULTS = {
    member: {
      mid: "",
      lastName: "",
      firstName: "",
      middleName: "",
      dateOfBirth: "",
      email: "",
      mobileNo10: "",
      mobilePrefix: "",
      mobileNo7: "",
      countryCode: "+63",
      areaCode: "",
      landline: ""
    },
    registration: {
      tempPassword: "",
      newPassword: "",
      mothersMaidenName: "",
      pobRegion: "",
      pobProvince: "",
      pobCity: "",
      q1Text: "In what town or city did your mother and father meet?",
      q1Answer: "",
      q2Text: "What was the house number and street name you lived in as a child?",
      q2Answer: "",
      q3Text: "What primary school did you attend?",
      q3Answer: "",
      id1Type: "Philippine Identification (PhilID) Card",
      id1File: "",
      id2Type: "National Bureau of Investigation (NBI) Clearance",
      id2File: "",
      selfieFile: "",
      checkPrivacy: true
    },
    mp2Registration: {
      classification: "ACTIVE",
      modeOfPayment: "COLLECTING_PARTNERS",
      monthlySavings: "500.00",
      sourceOfFunds: "EMPLOYMENT_INCOME",
      validIdFile: "",
      selfieWithIdFile: "",
      proofOfIncomeFile: "",
      autoContinueClass: true,
      autoProceed: false
    },
    mp2Payment: {
      membershipCategory: "1",
      paymentMethod: "EW",
      mp2AccountNo: "",
      amount: "500.00",
      monthStart: "1",
      yearStart: String((/* @__PURE__ */ new Date()).getFullYear()),
      duration: "1",
      autoClickVerify: true,
      autoClickNext: false,
      addressLine1: "",
      addressLine2: "",
      cityMunicipality: "",
      zipCode: "",
      country: "PH",
      agreeTerms: true
    }
  };
  var SCHEMA = [
    {
      title: "Member Profile",
      defaultOpen: true,
      fields: [
        { path: "member.mid", label: "Pag-IBIG MID (12 digits)" },
        { path: "member.firstName", label: "First Name" },
        { path: "member.middleName", label: "Middle Name" },
        { path: "member.lastName", label: "Last Name" },
        { path: "member.dateOfBirth", label: "Date of Birth", type: "date" },
        { path: "member.email", label: "Email Address", type: "email" },
        { path: "member.countryCode", label: "Country Code", placeholder: "+63" },
        { path: "member.mobileNo10", label: "Mobile (10 digits, e.g. 9171234567)" },
        { path: "member.mobilePrefix", label: "Mobile Prefix (payment, e.g. 917)" },
        { path: "member.mobileNo7", label: "Mobile Last 7 Digits (payment)" },
        { path: "member.areaCode", label: "Area Code (optional)" },
        { path: "member.landline", label: "Landline (optional)" }
      ]
    },
    {
      title: "Account Registration & Files",
      fields: [
        { path: "registration.mothersMaidenName", label: "Mother's Maiden Name (L F M)" },
        { path: "registration.pobRegion", label: "POB Region (exact dropdown text)" },
        { path: "registration.pobProvince", label: "POB Province (exact dropdown text)" },
        { path: "registration.pobCity", label: "POB City/Municipality (exact text)" },
        { path: "registration.q1Text", label: "Security Question 1" },
        { path: "registration.q1Answer", label: "Security Answer 1" },
        { path: "registration.q2Text", label: "Security Question 2" },
        { path: "registration.q2Answer", label: "Security Answer 2" },
        { path: "registration.q3Text", label: "Security Question 3" },
        { path: "registration.q3Answer", label: "Security Answer 3" },
        { path: "registration.id1Type", label: "ID 1 Type" },
        { path: "registration.id1File", label: "ID 1 Filename", isFileName: true, placeholder: "e.g. phil_id.jpg" },
        { path: "registration.id2Type", label: "ID 2 Type" },
        { path: "registration.id2File", label: "ID 2 Filename", isFileName: true, placeholder: "e.g. nbi_clearance.jpg" },
        { path: "registration.selfieFile", label: "Selfie Filename", isFileName: true, placeholder: "e.g. selfie.png" },
        { path: "registration.checkPrivacy", label: "Check privacy agreement", type: "checkbox" },
        { path: "registration.tempPassword", label: "First-Time Login Temp Password", type: "password" },
        { path: "registration.newPassword", label: "First-Time Login New Password", type: "password" }
      ]
    },
    {
      title: "MP2 Registration & Files",
      fields: [
        {
          path: "mp2Registration.classification",
          label: "Membership Classification",
          type: "select",
          options: ["ACTIVE", "PENSIONER", "FORMER_NATURAL", "OTHERS"]
        },
        {
          path: "mp2Registration.modeOfPayment",
          label: "Mode of Payment",
          type: "select",
          options: ["COLLECTING_PARTNERS", "OTC", "SALARY_DEDUCTION"]
        },
        { path: "mp2Registration.monthlySavings", label: "Monthly Savings (min 500.00)" },
        {
          path: "mp2Registration.sourceOfFunds",
          label: "Source of Funds",
          type: "select",
          options: [
            "EMPLOYMENT_INCOME",
            "SAVINGS",
            "PROPERTY_SALE",
            "INVESTMENTS",
            "LOAN",
            "COMPANY_SALE",
            "COMPANY_DIVIDENDS",
            "GIFT",
            "INSURANCE_POLICY",
            "OTHER"
          ]
        },
        { path: "mp2Registration.validIdFile", label: "Valid ID Filename", isFileName: true, placeholder: "e.g. phil_id.jpg" },
        { path: "mp2Registration.selfieWithIdFile", label: "Selfie with ID Filename", isFileName: true, placeholder: "e.g. selfie_id.jpg" },
        { path: "mp2Registration.proofOfIncomeFile", label: "Proof of Income Filename", isFileName: true, placeholder: "e.g. coe_payslip.pdf" },
        { path: "mp2Registration.autoContinueClass", label: "Auto-click Continue on modal", type: "checkbox" },
        { path: "mp2Registration.autoProceed", label: "Auto-click Proceed", type: "checkbox" }
      ]
    },
    {
      title: "MP2 Payment",
      fields: [
        { path: "mp2Payment.mp2AccountNo", label: "MP2 Account No. (12 digits)" },
        {
          path: "mp2Payment.membershipCategory",
          label: "Membership Category",
          type: "select",
          options: [
            { value: "1", label: "Local" },
            { value: "2", label: "Overseas" }
          ]
        },
        {
          path: "mp2Payment.paymentMethod",
          label: "Payment Method",
          type: "select",
          options: [
            { value: "EW", label: "Maya / GCash (EW)" },
            { value: "CC", label: "Credit / Debit Card (CC)" }
          ]
        },
        { path: "mp2Payment.amount", label: "Amount (min 500.00)" },
        { path: "mp2Payment.monthStart", label: "Month Start (1-12)" },
        { path: "mp2Payment.yearStart", label: "Year Start (YYYY)" },
        { path: "mp2Payment.duration", label: "Duration (1-36 months)" },
        { path: "mp2Payment.addressLine1", label: "Billing Address Line 1" },
        { path: "mp2Payment.addressLine2", label: "Billing Address Line 2" },
        { path: "mp2Payment.cityMunicipality", label: "City / Municipality" },
        { path: "mp2Payment.zipCode", label: "ZIP Code" },
        { path: "mp2Payment.country", label: "Country Code", placeholder: "PH" },
        { path: "mp2Payment.agreeTerms", label: "Agree to Terms", type: "checkbox" },
        { path: "mp2Payment.autoClickVerify", label: "Auto-click Verify", type: "checkbox" },
        { path: "mp2Payment.autoClickNext", label: "Auto-click Next", type: "checkbox" }
      ]
    }
  ];
  var CLASSIFICATION_MAP = {
    ACTIVE: { id: "ContentPlaceHolder1_rbtnActive", value: "rbtnActive" },
    PENSIONER: { id: "ContentPlaceHolder1_rbtnPensioner", value: "rbtnPensioner" },
    FORMER_NATURAL: { id: "ContentPlaceHolder1_rbtnFormerNatural", value: "rbtnFormerNatural" },
    OTHERS: { id: "ContentPlaceHolder1_rbtnOthers", value: "rbtnOthers" }
  };
  var MOP_MAP = {
    SALARY_DEDUCTION: "MOP01",
    OTC: "MOP02",
    COLLECTING_PARTNERS: "MOP03"
  };
  var FUND_MAP = {
    EMPLOYMENT_INCOME: "S01",
    SAVINGS: "S02",
    PROPERTY_SALE: "S03",
    INVESTMENTS: "S04",
    LOAN: "S05",
    COMPANY_SALE: "S06",
    COMPANY_DIVIDENDS: "S07",
    GIFT: "S08",
    INSURANCE_POLICY: "S09",
    OTHER: "S10"
  };
  function getRequiredFiles(profile, step) {
    if (!step) return [];
    if (step.id === "online_account") {
      return [
        { key: "id1", label: "ID 1", fileName: profile.registration.id1File },
        { key: "id2", label: "ID 2", fileName: profile.registration.id2File },
        { key: "selfie", label: "Selfie", fileName: profile.registration.selfieFile }
      ];
    }
    if (step.id === "mp2_proof_of_identity") {
      return [
        { key: "validId", label: "Valid ID", fileName: profile.mp2Registration.validIdFile },
        { key: "selfieWithId", label: "Selfie w/ ID", fileName: profile.mp2Registration.selfieWithIdFile },
        { key: "proofOfIncome", label: "Proof of Income", fileName: profile.mp2Registration.proofOfIncomeFile }
      ];
    }
    return [];
  }
  function fillInitAccount({ profile }) {
    const m = profile.member;
    setInputByName("ctl00$ContentPlaceHolder1$txtMid", m.mid);
    setInputByName("ctl00$ContentPlaceHolder1$txtLastName", m.lastName);
    setInputByName("ctl00$ContentPlaceHolder1$txtFirstName", m.firstName);
    setInputByName("ctl00$ContentPlaceHolder1$txtMiddleName", m.middleName);
    setInputByName("ctl00$ContentPlaceHolder1$txtDOB1", m.dateOfBirth);
    setInputByName("ctl00$ContentPlaceHolder1$txtMobileNo", m.mobileNo10);
    return { level: "ok", message: "Initial registration fields filled. Review before submitting." };
  }
  function fillFirstTimeLogin({ profile }) {
    const m = profile.member;
    const r = profile.registration;
    setInputByName("ctl00$ContentPlaceHolder1$txtOldPassword", r.tempPassword);
    setInputByName("ctl00$ContentPlaceHolder1$txtEmail", m.email);
    setInputByName("ctl00$ContentPlaceHolder1$txtMemPassword", r.newPassword);
    setInputByName("ctl00$ContentPlaceHolder1$txtConfirmMemPassword", r.newPassword);
    return { level: "ok", message: "First-time login fields filled." };
  }
  async function fillOnlineAccount({ profile, dirHandle, setStatus }) {
    const m = profile.member;
    const r = profile.registration;
    setInputByName("ctl00$ContentPlaceHolder1$cb_txtEmailAddr", m.email);
    setInputByName("ctl00$ContentPlaceHolder1$cb_txtEmailAddr2", m.email);
    if (typeof pageWindow.checkEmailMatch === "function") pageWindow.checkEmailMatch();
    const questions = [
      { id: "ctl00_ContentPlaceHolder1_cb_cmbQuestion1", q: r.q1Text, a: r.q1Answer, name: "ctl00$ContentPlaceHolder1$cb_txtAnswer1" },
      { id: "ctl00_ContentPlaceHolder1_cb_cmbQuestion2", q: r.q2Text, a: r.q2Answer, name: "ctl00$ContentPlaceHolder1$cb_txtAnswer2" },
      { id: "ctl00_ContentPlaceHolder1_cb_cmbQuestion3", q: r.q3Text, a: r.q3Answer, name: "ctl00$ContentPlaceHolder1$cb_txtAnswer3" }
    ];
    for (const item of questions) {
      await selectRadComboBoxItem(item.id, item.q);
      setInputByName(item.name, item.a);
    }
    setInputByName("ctl00$ContentPlaceHolder1$cb_txtMothersName", r.mothersMaidenName);
    if (r.pobRegion) {
      await selectRadComboBoxItem("ctl00_ContentPlaceHolder1_cb_cmbRegion", r.pobRegion);
      await waitForRadComboOptions("ctl00_ContentPlaceHolder1_cb_cmbProvince");
    }
    if (r.pobProvince) {
      await selectRadComboBoxItem("ctl00_ContentPlaceHolder1_cb_cmbProvince", r.pobProvince);
      await waitForRadComboOptions("ctl00_ContentPlaceHolder1_cb_cmbCityMunicipality");
    }
    if (r.pobCity) {
      await selectRadComboBoxItem("ctl00_ContentPlaceHolder1_cb_cmbCityMunicipality", r.pobCity);
    }
    const otherIdsBtn = document.getElementById("ctl00_ContentPlaceHolder1_upd_radbUpload_ctl01");
    if (otherIdsBtn && !otherIdsBtn.classList.contains("rbChecked")) {
      otherIdsBtn.click();
      await sleep(400);
    }
    await selectRadComboBoxItem("ctl00_ContentPlaceHolder1_upd_cmbIDType1", r.id1Type);
    await selectRadComboBoxItem("ctl00_ContentPlaceHolder1_upd_cmbIDType2", r.id2Type);
    let uploadNote = "No folder selected \u2014 attach files manually or click Select Docs Folder.";
    if (dirHandle) {
      setStatus("Reading document files from selected folder...");
      const statuses = await verifyRequiredFiles(dirHandle, [
        { key: "id1", label: "ID 1", fileName: r.id1File },
        { key: "id2", label: "ID 2", fileName: r.id2File },
        { key: "selfie", label: "Selfie", fileName: r.selfieFile }
      ]);
      const zones = {
        id1: "#ctl00_ContentPlaceHolder1_upd_rauOtherID1 .ruDropZone",
        id2: "#ctl00_ContentPlaceHolder1_upd_rauOtherID2 .ruDropZone",
        selfie: "#ctl00_ContentPlaceHolder1_upd_radbUploadSelfie .ruDropZone"
      };
      let uploaded = 0;
      for (const st of statuses) {
        if (st.found && st.file) {
          uploadFileToDropZone(st.file, zones[st.key]);
          uploaded++;
        }
      }
      uploadNote = `Attached ${uploaded}/${statuses.length} document files.`;
    }
    if (r.checkPrivacy) setCheckbox("#chkPrivacy", true);
    return {
      level: dirHandle ? "ok" : "warn",
      message: `Account registration filled. ${uploadNote}`
    };
  }
  async function fillMp2Eligibility({ profile, setStatus }) {
    const m = profile.member;
    const r = profile.mp2Registration;
    const memForm = document.getElementById("ContentPlaceHolder1_memForm");
    const memFormVisible = memForm && window.getComputedStyle(memForm).display !== "none" && memForm.offsetWidth > 0;
    if (!memFormVisible) {
      setInputValue("#txtPagibigID", m.mid, { blur: true });
      setInputValue("#txtLastName", m.lastName, { uppercase: true, blur: true });
      setInputValue("#txtFirstName", m.firstName, { uppercase: true, blur: true });
      const dobText = document.getElementById("ContentPlaceHolder1_txtDOB");
      const dobDate = document.getElementById("ContentPlaceHolder1_txtDOB1");
      if (dobDate) {
        if (dobText) dobText.style.display = "none";
        dobDate.hidden = false;
        dobDate.removeAttribute("hidden");
        setInputValue("#ContentPlaceHolder1_txtDOB1", m.dateOfBirth, { blur: true });
      }
      const validateBtn = document.getElementById("ContentPlaceHolder1_btnValidate");
      if (!validateBtn) return { level: "warn", message: "Fields filled, Validate button not found." };
      validateBtn.click();
      setStatus("Waiting for membership classification modal...");
      try {
        await waitForVisible("#ContentPlaceHolder1_pnlMemClass", 15e3);
        await sleep(300);
        const target = CLASSIFICATION_MAP[r.classification] || CLASSIFICATION_MAP.ACTIVE;
        const radio = document.getElementById(target.id) || document.querySelector(`input[name="ctl00$ContentPlaceHolder1$que1"][value="${target.value}"]`);
        if (radio) setCheckbox(radio, true, { click: true });
        if (r.autoContinueClass) {
          document.getElementById("ContentPlaceHolder1_btnContMemClass")?.click();
        }
      } catch (err) {
        const errLabel = document.querySelector("#ContentPlaceHolder1_lblModalError")?.textContent?.trim();
        return { level: "err", message: errLabel || err.message };
      }
      setStatus("Waiting for contact details form...");
      await waitForVisible("#ContentPlaceHolder1_memForm", 15e3);
      await sleep(300);
    }
    setSelectValue("#ContentPlaceHolder1_ddlCountryCode", m.countryCode, { jquery: false });
    const digits = String(m.mobileNo10 || "").replace(/\D/g, "");
    const mp2Mobile = m.countryCode === "+63" && digits.length === 10 && !digits.startsWith("0") ? `0${digits}` : digits;
    setInputValue("#txtMobileNo", mp2Mobile, { blur: true });
    if (m.areaCode) setInputValue("#txtAreaCode", m.areaCode, { blur: true });
    if (m.landline) setInputValue("#txtLandline", m.landline, { blur: true });
    setInputValue("#txtEmailAdd", m.email, { blur: true });
    if (r.autoProceed) {
      document.getElementById("ContentPlaceHolder1_btnProceed")?.click();
    }
    return { level: "ok", message: "MP2 eligibility & contact details filled." };
  }
  async function fillMp2OtherInfo({ profile }) {
    const r = profile.mp2Registration;
    const mopSelect = document.getElementById("ddlPayMode");
    const targetMop = MOP_MAP[r.modeOfPayment] || r.modeOfPayment;
    if (mopSelect && mopSelect.value !== targetMop) {
      await runAndWaitForUpdatePanel(() => {
        mopSelect.value = targetMop;
        mopSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }, ["ContentPlaceHolder1_upPayMode"]);
    }
    const savingsInput = document.getElementById("txtMonthlySavings") || document.querySelector('[name$="txtMonthlySavings"]');
    if (savingsInput) {
      setInputValue(savingsInput, r.monthlySavings, { skipReadOnly: true, blur: true });
    }
    const fundSelect = document.getElementById("ContentPlaceHolder1_ddlFundSource") || document.querySelector('[name$="ddlFundSource"]');
    const targetFund = FUND_MAP[r.sourceOfFunds] || r.sourceOfFunds;
    if (fundSelect && fundSelect.value !== targetFund) {
      await runAndWaitForUpdatePanel(() => {
        fundSelect.value = targetFund;
        fundSelect.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }
    if (r.autoProceed) {
      document.getElementById("ContentPlaceHolder1_btnProceed")?.click();
    }
    return { level: "ok", message: "MP2 savings & source of funds filled." };
  }
  async function fillMp2ProofOfIdentity({ profile, dirHandle }) {
    if (!dirHandle) {
      return {
        level: "warn",
        message: 'Please click "Select Docs Folder" first to attach your ID, selfie, and proof of income.'
      };
    }
    const r = profile.mp2Registration;
    const statuses = await verifyRequiredFiles(dirHandle, [
      { key: "validId", label: "Valid ID", fileName: r.validIdFile },
      { key: "selfieWithId", label: "Selfie w/ ID", fileName: r.selfieWithIdFile },
      { key: "proofOfIncome", label: "Proof of Income", fileName: r.proofOfIncomeFile }
    ]);
    const targets = {
      validId: ["#ctl00_ContentPlaceHolder1_ruValidID .ruDropZone", "#ctl00_ContentPlaceHolder1_ruValidIDfile0"],
      selfieWithId: ["#ctl00_ContentPlaceHolder1_ruSelfiePhoto .ruDropZone", "#ctl00_ContentPlaceHolder1_ruSelfiePhotofile0"],
      proofOfIncome: ["#ctl00_ContentPlaceHolder1_ruFundSource .ruDropZone", "#ctl00_ContentPlaceHolder1_ruFundSourcefile0"]
    };
    let uploaded = 0;
    for (const st of statuses) {
      if (st.found && st.file) {
        const [dz, fi] = targets[st.key];
        uploadFileToDropZone(st.file, dz, fi);
        uploaded++;
      }
    }
    return {
      level: uploaded === statuses.length ? "ok" : "warn",
      message: `Attached ${uploaded}/${statuses.length} required files. Wait for uploads to finish before submitting.`
    };
  }
  async function fillMp2PaymentStep1({ profile }) {
    const p = profile.mp2Payment;
    const memSelect = document.getElementById("ContentPlaceHolder1_rboMembership");
    if (memSelect && memSelect.value !== p.membershipCategory) {
      setSelectValue(memSelect, p.membershipCategory, { jquery: false });
    }
    const paySelect = document.getElementById("ContentPlaceHolder1_rboPayMode");
    if (paySelect && paySelect.value !== p.paymentMethod) {
      await runAndWaitForUpdatePanel(() => {
        const el2 = document.getElementById("ContentPlaceHolder1_rboPayMode");
        el2.value = p.paymentMethod;
        el2.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }
    const memAfter = document.getElementById("ContentPlaceHolder1_rboMembership");
    if (memAfter && memAfter.value !== p.membershipCategory) {
      setSelectValue(memAfter, p.membershipCategory, { jquery: false });
    }
    setInputValue("#ContentPlaceHolder1_txtMID", p.mp2AccountNo);
    const verifyBtn = document.getElementById("ContentPlaceHolder1_btnSearch");
    if (p.autoClickVerify && verifyBtn && verifyBtn.value === "Verify") {
      await runAndWaitForUpdatePanel(() => {
        document.getElementById("ContentPlaceHolder1_btnSearch")?.click();
      });
    }
    const verifiedName = document.getElementById("ContentPlaceHolder1_txtMembersName")?.value?.trim();
    if (!verifiedName) {
      const errText = document.getElementById("ContentPlaceHolder1_lblError")?.textContent?.trim();
      return { level: "warn", message: errText || "Member name not loaded \u2014 check your MP2 Account No." };
    }
    const postbackFields = [
      ["ContentPlaceHolder1_txtAmount", p.amount],
      ["ContentPlaceHolder1_ddlMonthStart", p.monthStart],
      ["ContentPlaceHolder1_ddlYearStart", p.yearStart],
      ["ContentPlaceHolder1_ddlDuration", p.duration]
    ];
    for (const [id, value] of postbackFields) {
      const el2 = document.getElementById(id);
      if (el2 && value && el2.value !== String(value)) {
        await runAndWaitForUpdatePanel(() => {
          const fresh = document.getElementById(id);
          fresh.value = value;
          fresh.dispatchEvent(new Event("change", { bubbles: true }));
        });
      }
    }
    const totalDue = document.getElementById("ContentPlaceHolder1_txtTotal")?.value || "";
    if (p.autoClickNext) {
      (document.getElementById("ContentPlaceHolder1_btnProceed1") || document.getElementById("ContentPlaceHolder1_btnProceed"))?.click();
    }
    return {
      level: "ok",
      message: `Verified: ${verifiedName}${totalDue ? ` | Total Due: ${totalDue}` : ""}.`
    };
  }
  async function fillMp2PaymentStep2({ profile }) {
    const m = profile.member;
    const p = profile.mp2Payment;
    setInputValue("#ContentPlaceHolder1_txtLine1", p.addressLine1);
    setInputValue("#ContentPlaceHolder1_txtLine2", p.addressLine2);
    setInputValue("#ContentPlaceHolder1_txtCityMunicipality", p.cityMunicipality);
    setInputValue("#ContentPlaceHolder1_txtZipCode", p.zipCode);
    setSelectValue("#ContentPlaceHolder1_ddlCountry", [p.country, "PH", "PHILIPPINES"], { jquery: false });
    const ccSelect = document.getElementById("ContentPlaceHolder1_ddlCountryCode");
    if (ccSelect) {
      await runAndWaitForUpdatePanel(() => {
        setSelectValue(ccSelect, [m.countryCode, p.country, "PH", "+63"], { jquery: false });
      });
    }
    const rawPrefix = String(m.mobilePrefix || "").trim();
    const prefixCandidates = rawPrefix.startsWith("0") ? [rawPrefix, rawPrefix.slice(1)] : [rawPrefix, `0${rawPrefix}`];
    setSelectValue("#ContentPlaceHolder1_ddlPrefix", prefixCandidates, { jquery: false });
    setInputValue("#ContentPlaceHolder1_txtMPN", m.mobileNo7);
    setInputValue("#ContentPlaceHolder1_txtEmail", m.email);
    if (p.agreeTerms) setCheckbox("#ContentPlaceHolder1_chkAgree", true);
    document.getElementById("ContentPlaceHolder1_txtCaptcha")?.focus();
    return { level: "ok", message: "Billing & contact filled. Enter CAPTCHA and click Next." };
  }
  function detectStep() {
    if (document.getElementById("ctl00_ContentPlaceHolder1_cb_cmbQuestion1")) {
      return { id: "online_account", label: "Account Reg", fill: fillOnlineAccount };
    }
    if (document.querySelector('[name="ctl00$ContentPlaceHolder1$txtOldPassword"]')) {
      return { id: "first_time_login", label: "1st Login", fill: fillFirstTimeLogin };
    }
    if (document.querySelector('[name="ctl00$ContentPlaceHolder1$txtMid"]')) {
      return { id: "init_account", label: "Init Reg", fill: fillInitAccount };
    }
    if (document.getElementById("ctl00_ContentPlaceHolder1_ruValidID")) {
      return { id: "mp2_proof_of_identity", label: "MP2 ID Upload", fill: fillMp2ProofOfIdentity };
    }
    if (document.getElementById("ddlPayMode")) {
      return { id: "mp2_other_info", label: "MP2 Details", fill: fillMp2OtherInfo };
    }
    if (document.getElementById("txtPagibigID") && document.getElementById("ContentPlaceHolder1_btnValidate")) {
      return { id: "mp2_eligibility", label: "MP2 Eligibility", fill: fillMp2Eligibility };
    }
    if (document.getElementById("ContentPlaceHolder1_dvOPFPage2") || document.getElementById("ContentPlaceHolder1_txtLine1")) {
      return { id: "mp2_payment_step2", label: "MP2 Pay Step 2", fill: fillMp2PaymentStep2 };
    }
    if (document.getElementById("ContentPlaceHolder1_dvOPFPage1") || document.getElementById("ContentPlaceHolder1_txtMID")) {
      return { id: "mp2_payment_step1", label: "MP2 Pay Step 1", fill: fillMp2PaymentStep1 };
    }
    return null;
  }
  createFormFillerWidget({
    id: "pagibig",
    title: "Pag-IBIG Filler",
    storageKey: "ff_profile_pagibig",
    defaults: DEFAULTS,
    schema: SCHEMA,
    detectStep,
    getRequiredFiles,
    pickerId: "identity-docs",
    exportFilename: "pagibig-profile.json"
  });
})();
