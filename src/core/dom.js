export const pageWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function setInputValue(target, value, opts = {}) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el || value === undefined || value === null) return false;
  if (opts.skipReadOnly && (el.readOnly || el.hasAttribute('readonly'))) return false;

  let clean = String(value);
  if (opts.singleLine) clean = clean.replace(/\r?\n/g, ' ').trim();
  if (opts.lettersOnly) {
    clean = clean.replace(/[^a-zA-Z0-9\s-]/g, '').replace(/\s+/g, ' ').trim();
  }
  if (opts.uppercase) clean = clean.toUpperCase();
  if (el.maxLength > 0 && clean.length > el.maxLength) {
    opts.onWarn?.(`Truncated "${el.id || el.name}" to ${el.maxLength} chars.`);
    clean = clean.slice(0, el.maxLength);
  }

  el.value = clean;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  if (opts.blur) el.dispatchEvent(new Event('blur', { bubbles: true }));
  if (opts.dirty && el.id && typeof pageWindow.setIsDirty === 'function') {
    pageWindow.setIsDirty(el.id);
  }
  return true;
}

export function setInputByName(name, value, opts = {}) {
  return setInputValue(`[name="${name}"]`, value, opts);
}

export function setSelectValue(target, desired, opts = {}) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el || desired === undefined || desired === null || desired === '') return false;

  const candidates = Array.isArray(desired) ? desired.filter(Boolean).map(String) : [String(desired)];
  const options = Array.from(el.options).filter((o) => !o.disabled);

  let match = null;
  for (const c of candidates) {
    const norm = c.trim().toUpperCase();
    match =
      options.find((o) => o.value.trim().toUpperCase() === norm) ||
      options.find((o) => o.textContent.trim().toUpperCase() === norm);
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
    opts.onWarn?.(`Option "${candidates[0]}" not found in ${el.id || el.name || target}.`);
    return false;
  }

  el.value = match.value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
  if (opts.jquery !== false && pageWindow.jQuery) {
    pageWindow.jQuery(el).trigger('change');
  }
  return true;
}

export function setCheckbox(target, checked, opts = {}) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return false;
  if (el.checked !== Boolean(checked)) {
    el.checked = Boolean(checked);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if (opts.click) el.dispatchEvent(new Event('click', { bubbles: true }));
    if (opts.jquery && pageWindow.jQuery) pageWindow.jQuery(el).trigger('change');
  }
  return true;
}

export async function waitForAjax(timeout = 8000) {
  const start = Date.now();
  while (pageWindow.jQuery && pageWindow.jQuery.active > 0 && Date.now() - start < timeout) {
    await sleep(150);
  }
  await sleep(250);
}

export function waitForVisible(selector, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = setInterval(() => {
      const el = document.querySelector(selector);
      if (el) {
        const style = window.getComputedStyle(el);
        if (style.display !== 'none' && style.visibility !== 'hidden' && el.offsetWidth > 0) {
          clearInterval(timer);
          resolve(el);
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

export function runAndWaitForUpdatePanel(actionFn, panelIds = ['ContentPlaceHolder1_up1', 'ContentPlaceHolder1_up'], timeout = 8000) {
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

export async function selectRadComboBoxItem(comboId, targetText) {
  if (!targetText) return false;
  let combo = pageWindow.$find ? pageWindow.$find(comboId) : null;
  let attempts = 0;
  while (!combo && attempts < 25) {
    await sleep(200);
    combo = pageWindow.$find ? pageWindow.$find(comboId) : null;
    attempts++;
  }

  if (combo && typeof combo.findItemByText === 'function') {
    const item = combo.findItemByText(targetText);
    if (item) {
      item.select();
      const hasAutoPostBack =
        (typeof combo.get_autoPostBack === 'function' && combo.get_autoPostBack()) ||
        (typeof combo.get_autopostback === 'function' && combo.get_autopostback());
      if (hasAutoPostBack && typeof combo.postback === 'function') {
        combo.postback();
      }
      return true;
    }
  }

  const dropdownList = document.querySelector(`#${comboId}_DropDown .rcbList`);
  if (dropdownList) {
    const items = Array.from(dropdownList.querySelectorAll('.rcbItem, .rcbHovered'));
    const match = items.find((el) => el.textContent.trim().toLowerCase() === targetText.trim().toLowerCase());
    if (match) {
      match.click();
      return true;
    }
  }

  const input = document.getElementById(`${comboId}_Input`);
  if (input) {
    input.value = targetText;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  return false;
}

export function waitForRadComboOptions(comboId, timeout = 6000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const timer = setInterval(() => {
      const combo = pageWindow.$find ? pageWindow.$find(comboId) : null;
      const hasComboItems = combo && typeof combo.get_items === 'function' && combo.get_items().get_count() > 0;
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

export function uploadFileToDropZone(file, dropZoneSelector, fileInputSelector = null) {
  if (!file) return false;
  let dispatched = false;

  if (fileInputSelector) {
    const fileInput = document.querySelector(fileInputSelector);
    if (fileInput) {
      const dt = new DataTransfer();
      dt.items.add(file);
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event('input', { bubbles: true }));
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      dispatched = true;
    }
  }

  if (dropZoneSelector) {
    const dropZone = document.querySelector(dropZoneSelector);
    if (dropZone) {
      const dtDrop = new DataTransfer();
      dtDrop.items.add(file);
      dropZone.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dtDrop }));
      dropZone.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dtDrop }));
      dropZone.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dtDrop }));
      dispatched = true;
    }
  }

  return dispatched;
}
