const hasGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function deepMerge(defaults, saved) {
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
    return saved !== undefined ? saved : defaults;
  }

  const result = {};
  const source = isPlainObject(saved) ? saved : {};
  for (const key of Object.keys(defaults)) {
    result[key] = Object.prototype.hasOwnProperty.call(source, key)
      ? deepMerge(defaults[key], source[key])
      : structuredClone(defaults[key]);
  }
  return result;
}

export function getByPath(obj, path) {
  return path.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), obj);
}

export function setByPath(obj, path, value) {
  const parts = path.split('.');
  let curr = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (curr[part] == null || typeof curr[part] !== 'object') {
      curr[part] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    }
    curr = curr[part];
  }
  curr[parts[parts.length - 1]] = value;
}

export function createStorage(storageKey, defaults) {
  function readRaw() {
    try {
      if (hasGM) {
        const val = GM_getValue(storageKey, null);
        return typeof val === 'string' ? JSON.parse(val) : val;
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
        throw new Error('Profile JSON must be an object.');
      }
      return this.save(parsed);
    },
  };
}

export function downloadJSON(filename, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
