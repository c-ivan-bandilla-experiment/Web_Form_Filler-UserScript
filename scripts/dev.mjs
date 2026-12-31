import http from 'node:http';
import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.PORT || 4173);

const SITES = {
  pagibig: { label: 'Virtual Pag-IBIG', file: 'dist/phl-virtual-pagibig.user.js' },
  dfa: { label: 'DFA Passport', file: 'dist/phl-dfa-passport.user.js' },
  bdo: { label: 'BDO Credit Card', file: 'dist/phl-bdo-cc.user.js' },
};

function runBuild() {
  return new Promise((resolveBuild, rejectBuild) => {
    const child = spawn(process.execPath, [resolve('scripts/build.mjs')], {
      stdio: 'inherit',
    });
    child.on('exit', (code) => {
      if (code === 0) resolveBuild();
      else rejectBuild(new Error(`Build exited with code ${code}`));
    });
  });
}

await runBuild();

let rebuildTimer = null;
watch(resolve('src'), { recursive: true }, (_event, filename) => {
  if (!filename) return;
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => {
    console.log(`[dev] Change detected (${filename}), rebuilding...`);
    runBuild().catch((err) => console.error('[dev] Rebuild failed:', err.message));
  }, 150);
});

function renderPage(siteKey) {
  const active = SITES[siteKey] || SITES.pagibig;
  const links = Object.entries(SITES)
    .map(([key, info]) => {
      const cls = key === (SITES[siteKey] ? siteKey : 'pagibig') ? 'active' : '';
      return `<a class="${cls}" href="/?site=${key}">${info.label}</a>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <title>Userscript UI Dev — ${active.label}</title>
  <style>
    :root {
      color-scheme: light dark;
      --dev-bg: #f3f5f8;
      --dev-fg: #1e293b;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --dev-bg: #131722;
        --dev-fg: #dce3ee;
      }
    }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100vh;
      background: var(--dev-bg);
      color: var(--dev-fg);
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    }
    .dev-bar {
      position: fixed;
      top: 12px;
      left: 12px;
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 8px;
      font-size: 12px;
      background: rgba(148, 163, 184, 0.14);
      border: 1px solid rgba(148, 163, 184, 0.25);
    }
    .dev-bar a {
      text-decoration: none;
      color: inherit;
      padding: 3px 8px;
      border-radius: 5px;
      opacity: 0.75;
    }
    .dev-bar a:hover { opacity: 1; }
    .dev-bar a.active {
      background: #2563eb;
      color: #ffffff;
      opacity: 1;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="dev-bar">
    <span>Preview:</span>
    ${links}
  </div>
  <script src="/${active.file}"></script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);

  if (url.pathname === '/') {
    const siteKey = url.searchParams.get('site') || 'pagibig';
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderPage(siteKey));
    return;
  }

  if (url.pathname.startsWith('/dist/') && url.pathname.endsWith('.user.js')) {
    try {
      const filePath = resolve(url.pathname.slice(1));
      const content = await readFile(filePath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(content);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`\n[dev] Userscript UI preview running at:`);
  console.log(`      http://localhost:${PORT}/?site=pagibig`);
  console.log(`      http://localhost:${PORT}/?site=dfa`);
  console.log(`      http://localhost:${PORT}/?site=bdo`);
  console.log(`[dev] Watching src/ for changes. Press Ctrl+C to stop.\n`);
});
