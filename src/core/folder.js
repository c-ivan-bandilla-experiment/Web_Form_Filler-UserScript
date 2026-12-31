export function isFolderPickerSupported() {
  return typeof window.showDirectoryPicker === 'function';
}

export async function pickFolder(pickerId = 'identity-docs') {
  if (!isFolderPickerSupported()) {
    throw new Error(
      'Your browser does not support folder picking (showDirectoryPicker). Please use Chrome, Edge, or Brave, or upload the files manually.'
    );
  }
  return window.showDirectoryPicker({
    id: pickerId,
    mode: 'read',
  });
}

export async function verifyRequiredFiles(dirHandle, expectedFiles) {
  const results = [];
  for (const item of expectedFiles) {
    const name = typeof item === 'string' ? item : item.fileName;
    const label = typeof item === 'string' ? item : item.label || item.fileName;
    const key = typeof item === 'string' ? item : item.key || item.fileName;

    if (!name) {
      results.push({ key, label, name: '', found: false, file: null });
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
