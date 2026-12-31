import { createStorage, downloadJSON, getByPath, setByPath } from './storage.js';
import { isFolderPickerSupported, pickFolder, verifyRequiredFiles } from './folder.js';

const STYLES = `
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
  details.group summary::after { content: '▸'; color: var(--ff-fg-muted); }
  details.group[open] summary::after { content: '▾'; }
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
    if (key === 'className') node.className = val;
    else if (key === 'text') node.textContent = val;
    else if (key.startsWith('on') && typeof val === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), val);
    } else if (val !== undefined && val !== null && val !== false) {
      node.setAttribute(key, val === true ? '' : String(val));
    }
  }
  for (const child of children) {
    if (child) node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

export function createFormFillerWidget(config) {
  const {
    id,
    title,
    storageKey,
    defaults,
    schema,
    detectStep,
    extraActions = [],
    getRequiredFiles = null,
    pickerId = 'identity-docs',
    exportFilename = `${id}-profile.json`,
  } = config;

  if (document.getElementById(`ff-host-${id}`)) return;

  const storage = createStorage(storageKey, defaults);
  let profile = storage.load();
  let dirHandle = null;
  let collapsed = false;
  let drawerOpen = false;
  let activeTab = 'form';
  let isBusy = false;

  const host = document.createElement('div');
  host.id = `ff-host-${id}`;
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.appendChild(el('style', { text: STYLES }));

  const badgeEl = el('span', { className: 'badge', text: 'Checking...' });
  const collapseBtn = el('button', {
    className: 'icon-btn',
    title: 'Collapse / Expand',
    'aria-label': 'Collapse or expand panel',
    'aria-expanded': 'true',
    text: '−',
    onClick: (e) => {
      e.stopPropagation();
      collapsed = !collapsed;
      panel.classList.toggle('collapsed', collapsed);
      bodyEl.classList.toggle('hidden', collapsed);
      collapseBtn.textContent = collapsed ? '+' : '−';
      collapseBtn.setAttribute('aria-expanded', String(!collapsed));
    },
  });

  const headerEl = el('div', { className: 'header' }, [
    el('div', { className: 'title-wrap' }, [
      el('span', { className: 'title', text: title }),
      badgeEl,
    ]),
    collapseBtn,
  ]);

  const statusEl = el('div', { className: 'status', text: 'Ready. Click Fill Step or edit your profile.' });

  function setStatus(message, kind = '') {
    statusEl.textContent = message;
    statusEl.className = `status ${kind}`.trim();
  }

  const fillBtn = el('button', {
    className: 'btn btn-primary',
    text: 'Fill Current Step',
    onClick: async () => {
      if (isBusy) return;
      const step = detectStep();
      if (!step) {
        setStatus('No supported form step detected on this page.', 'warn');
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
          refreshFiles,
        });
        if (result?.message) {
          setStatus(result.message, result.level || 'ok');
        } else {
          setStatus(`Filled "${step.label}". Review before submitting.`, 'ok');
        }
      } catch (err) {
        console.error(`[${title}] Fill error:`, err);
        setStatus(`Error: ${err?.message || err}`, 'err');
      } finally {
        isBusy = false;
        fillBtn.disabled = false;
      }
    },
  });

  const drawerToggleBtn = el('button', {
    className: 'btn',
    text: 'Profile / JSON',
    onClick: () => {
      if (poppedOut) {
        closeModal(true);
        return;
      }
      drawerOpen = !drawerOpen;
      drawerEl.classList.toggle('hidden', !drawerOpen);
      if (drawerOpen) {
        refreshFormInputs();
        jsonArea.value = storage.exportJSON(profile);
        refreshFiles();
      }
    },
  });

  const extraActionBtns = extraActions.map((action) =>
    el('button', {
      className: 'btn btn-sm hidden',
      text: action.label,
      onClick: async () => {
        if (isBusy) return;
        isBusy = true;
        setStatus(`Running "${action.label}"...`);
        try {
          const result = await action.run({ profile, dirHandle, setStatus });
          if (result?.message) setStatus(result.message, result.level || 'ok');
        } catch (err) {
          setStatus(`Error: ${err?.message || err}`, 'err');
        } finally {
          isBusy = false;
        }
      },
    })
  );

  // Files Needed Section
  const fileListEl = el('div', { className: 'file-list' });
  const selectFolderBtn = el('button', {
    className: 'btn btn-sm',
    text: 'Select Docs Folder',
    onClick: async () => {
      try {
        dirHandle = await pickFolder(pickerId);
        const statuses = await refreshFiles();
        const foundCount = statuses.filter((s) => s.found).length;
        setStatus(
          `Folder "${dirHandle.name}" connected (${foundCount}/${statuses.length} required files found).`,
          foundCount === statuses.length ? 'ok' : 'warn'
        );
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setStatus(err?.message || 'Could not open folder.', 'warn');
        }
      }
    },
  });

  const filesBoxEl = el('div', { className: 'files-box hidden' }, [
    el('div', { className: 'files-title', text: 'Files Needed (Read-Only Local Folder)' }),
    el('div', {
      className: 'hint',
      text: isFolderPickerSupported()
        ? 'Select the local folder containing your IDs (read-only, stays in your browser).'
        : 'Folder picker not supported in this browser — use Chrome, Edge, or upload files manually.',
    }),
    selectFolderBtn,
    fileListEl,
  ]);

  async function refreshFiles() {
    if (!getRequiredFiles) {
      filesBoxEl.classList.add('hidden');
      return [];
    }
    const step = detectStep();
    const expected = getRequiredFiles(profile, step) || [];
    if (expected.length === 0) {
      filesBoxEl.classList.add('hidden');
      return [];
    }
    filesBoxEl.classList.remove('hidden');
    const statuses = await verifyRequiredFiles(dirHandle, expected);
    fileListEl.innerHTML = '';
    for (const st of statuses) {
      fileListEl.appendChild(
        el('div', { className: 'file-row' }, [
          el('span', { className: 'file-name', title: st.name || '(not set)', text: `${st.label}: ${st.name || '—'}` }),
          el('span', {
            className: st.found ? 'file-ok' : 'file-miss',
            text: st.found ? '✓ Found' : '✗ Missing',
          }),
        ])
      );
    }
    return statuses;
  }

  // Form Tab
  const inputBindings = [];
  const formScrollEl = el('div', { className: 'scroll-area' });

  for (const section of schema) {
    const groupBody = el('div', { className: 'group-body' });
    for (const field of section.fields) {
      const currentVal = getByPath(profile, field.path);
      const fieldId = `ff-${id}-${field.path.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
      if (field.type === 'checkbox') {
        const input = el('input', {
          id: fieldId,
          type: 'checkbox',
          checked: Boolean(currentVal),
          onChange: () => {
            setByPath(profile, field.path, input.checked);
            profile = storage.save(profile);
            jsonArea.value = storage.exportJSON(profile);
          },
        });
        inputBindings.push({ field, input });
        groupBody.appendChild(
          el('div', { className: 'field checkbox-field' }, [
            input,
            el('label', { for: fieldId, text: field.label }),
          ])
        );
      } else if (field.type === 'select') {
        const select = el('select', {
          id: fieldId,
          onChange: () => {
            setByPath(profile, field.path, select.value);
            profile = storage.save(profile);
            jsonArea.value = storage.exportJSON(profile);
          },
        });
        for (const opt of field.options) {
          const val = typeof opt === 'string' ? opt : opt.value;
          const lbl = typeof opt === 'string' ? opt : opt.label;
          select.appendChild(el('option', { value: val, text: lbl, selected: String(currentVal) === String(val) }));
        }
        inputBindings.push({ field, input: select });
        groupBody.appendChild(
          el('div', { className: 'field' }, [
            el('label', { for: fieldId, text: field.label }),
            select,
            field.hint ? el('div', { className: 'hint', text: field.hint }) : null,
          ])
        );
      } else {
        const input = el('input', {
          id: fieldId,
          type: field.type || 'text',
          placeholder: field.placeholder || '',
          value: currentVal ?? '',
          onChange: () => {
            setByPath(profile, field.path, input.value);
            profile = storage.save(profile);
            jsonArea.value = storage.exportJSON(profile);
            if (field.isFileName) refreshFiles();
          },
        });
        inputBindings.push({ field, input });
        groupBody.appendChild(
          el('div', { className: 'field' }, [
            el('label', { for: fieldId, text: field.label }),
            input,
            field.hint ? el('div', { className: 'hint', text: field.hint }) : null,
          ])
        );
      }
    }
    const details = el('details', { className: 'group', open: Boolean(section.defaultOpen) }, [
      el('summary', { text: section.title }),
      groupBody,
    ]);
    formScrollEl.appendChild(details);
  }

  function refreshFormInputs() {
    for (const { field, input } of inputBindings) {
      const val = getByPath(profile, field.path);
      if (field.type === 'checkbox') input.checked = Boolean(val);
      else input.value = val ?? '';
    }
  }

  // JSON Tab
  const jsonArea = el('textarea', { className: 'json-box', spellcheck: 'false' });
  jsonArea.value = storage.exportJSON(profile);

  const jsonTabEl = el('div', { className: 'json-tab hidden', style: 'display:flex;flex-direction:column;gap:6px;' }, [
    jsonArea,
    el('div', { className: 'actions' }, [
      el('button', {
        className: 'btn btn-sm btn-primary',
        text: 'Import JSON',
        onClick: () => {
          try {
            profile = storage.importJSON(jsonArea.value);
            refreshFormInputs();
            refreshFiles();
            jsonArea.value = storage.exportJSON(profile);
            setStatus('Profile imported and saved.', 'ok');
          } catch (err) {
            setStatus(err.message, 'err');
          }
        },
      }),
      el('button', {
        className: 'btn btn-sm',
        text: 'Copy',
        onClick: async () => {
          try {
            await navigator.clipboard.writeText(storage.exportJSON(profile));
            setStatus('Profile JSON copied to clipboard.', 'ok');
          } catch {
            jsonArea.select();
            setStatus('Selected JSON — press Ctrl+C to copy.', 'warn');
          }
        },
      }),
      el('button', {
        className: 'btn btn-sm',
        text: 'Download',
        onClick: () => {
          downloadJSON(exportFilename, storage.exportJSON(profile));
          setStatus(`Downloaded ${exportFilename}.`, 'ok');
        },
      }),
      el('button', {
        className: 'btn btn-sm btn-danger',
        text: 'Reset',
        onClick: () => {
          profile = storage.reset();
          refreshFormInputs();
          refreshFiles();
          jsonArea.value = storage.exportJSON(profile);
          setStatus('Profile reset to blank defaults.', 'warn');
        },
      }),
    ]),
  ]);

  const tabFormBtn = el('button', {
    className: 'tab active',
    text: 'Form',
    onClick: () => switchTab('form'),
  });
  const tabJsonBtn = el('button', {
    className: 'tab',
    text: 'JSON',
    onClick: () => switchTab('json'),
  });

  function switchTab(next) {
    activeTab = next;
    tabFormBtn.classList.toggle('active', next === 'form');
    tabJsonBtn.classList.toggle('active', next === 'json');
    formScrollEl.classList.toggle('hidden', next !== 'form');
    jsonTabEl.classList.toggle('hidden', next !== 'json');
    if (next === 'json') jsonArea.value = storage.exportJSON(profile);
  }

  let poppedOut = false;
  let modalFullscreen = false;

  const popoutBtn = el('button', {
    className: 'tab-util-btn',
    title: 'Pop out to larger modal',
    text: '⤢ Popout',
    onClick: () => openModal(),
  });

  const drawerEl = el('div', { className: 'drawer hidden' }, [
    el('div', { className: 'tabs' }, [tabFormBtn, tabJsonBtn, el('span', { className: 'tabs-spacer' }), popoutBtn]),
    formScrollEl,
    jsonTabEl,
  ]);

  const bodyEl = el('div', { className: 'body' }, [
    el('div', { className: 'actions' }, [fillBtn, drawerToggleBtn]),
    el('div', { className: 'actions' }, extraActionBtns),
    filesBoxEl,
    statusEl,
    drawerEl,
  ]);

  const panel = el('div', { className: 'panel' }, [headerEl, bodyEl]);

  const fullscreenBtn = el('button', {
    className: 'icon-btn',
    title: 'Toggle Fullscreen',
    'aria-label': 'Toggle Fullscreen',
    text: '⛶',
    onClick: () => {
      modalFullscreen = !modalFullscreen;
      modalDialogEl.classList.toggle('fullscreen-mode', modalFullscreen);
      fullscreenBtn.textContent = modalFullscreen ? '🗗' : '⛶';
    },
  });

  const dockBtn = el('button', {
    className: 'icon-btn',
    title: 'Dock back to widget',
    'aria-label': 'Dock back to widget',
    text: '⤡',
    onClick: () => closeModal(true),
  });

  const closeModalBtn = el('button', {
    className: 'icon-btn',
    title: 'Close modal',
    'aria-label': 'Close modal',
    text: '✕',
    onClick: () => closeModal(false),
  });

  const modalTitleId = `ff-modal-title-${id}`;
  const modalBodyEl = el('div', { className: 'modal-body' });
  const modalDialogEl = el('dialog', {
    className: 'modal-dialog',
    closedby: 'any',
    'aria-labelledby': modalTitleId,
    onClose: () => {
      if (poppedOut) closeModal(true);
    },
    onClick: (e) => {
      if (e.target === modalDialogEl) closeModal(true);
    },
  }, [
    el('div', { className: 'modal-header' }, [
      el('h2', { id: modalTitleId, className: 'modal-title', text: `${title} — Profile & JSON` }),
      el('div', { className: 'modal-controls' }, [fullscreenBtn, dockBtn, closeModalBtn]),
    ]),
    modalBodyEl,
  ]);

  function openModal() {
    if (poppedOut) return;
    poppedOut = true;
    drawerOpen = true;
    drawerEl.classList.remove('hidden');
    popoutBtn.classList.add('hidden');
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
    modalDialogEl.classList.remove('fullscreen-mode');
    fullscreenBtn.textContent = '⛶';
    if (modalDialogEl.open) modalDialogEl.close();
    popoutBtn.classList.remove('hidden');
    bodyEl.appendChild(drawerEl);
    drawerOpen = keepDrawerOpen;
    drawerEl.classList.toggle('hidden', !keepDrawerOpen);
  }

  shadow.appendChild(panel);
  shadow.appendChild(modalDialogEl);
  document.body.appendChild(host);

  // Draggable header
  let dragOffset = null;
  headerEl.addEventListener('pointerdown', (e) => {
    if (e.target === collapseBtn) return;
    const rect = panel.getBoundingClientRect();
    dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    headerEl.setPointerCapture(e.pointerId);
  });
  headerEl.addEventListener('pointermove', (e) => {
    if (!dragOffset) return;
    const x = Math.max(8, Math.min(window.innerWidth - panel.offsetWidth - 8, e.clientX - dragOffset.x));
    const y = Math.max(8, Math.min(window.innerHeight - panel.offsetHeight - 8, e.clientY - dragOffset.y));
    panel.style.left = `${x}px`;
    panel.style.top = `${y}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
  });
  headerEl.addEventListener('pointerup', () => {
    dragOffset = null;
  });

  // Periodic step detection
  let lastStepId = null;
  function updateStepState() {
    const step = detectStep();
    const stepId = step?.id || null;
    if (step) {
      badgeEl.textContent = step.label;
      badgeEl.classList.add('active');
      fillBtn.disabled = false;
      fillBtn.textContent = step.buttonLabel || `Fill: ${step.label}`;
    } else {
      badgeEl.textContent = 'Idle';
      badgeEl.classList.remove('active');
      fillBtn.disabled = true;
      fillBtn.textContent = 'No Step Detected';
    }

    extraActions.forEach((action, idx) => {
      const visible = !action.visibleWhen || action.visibleWhen(step);
      extraActionBtns[idx].classList.toggle('hidden', !visible);
    });

    if (stepId !== lastStepId) {
      lastStepId = stepId;
      refreshFiles();
    }
  }

  updateStepState();
  setInterval(updateStepState, 1500);
}
