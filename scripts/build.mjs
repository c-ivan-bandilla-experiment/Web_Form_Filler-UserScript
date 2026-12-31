import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import esbuild from 'esbuild';

const REPO_RAW_BASE =
  process.env.USERSCRIPT_RAW_BASE ||
  'https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist';

const pkg = JSON.parse(await readFile(resolve('package.json'), 'utf8'));
const VERSION = process.env.USERSCRIPT_VERSION || pkg.version;

const SITES = [
  {
    entry: 'src/sites/phl_bdo.js',
    outfile: 'dist/phl-bdo-cc.user.js',
    meta: {
      name: 'PHL Form Filler — BDO Credit Card',
      namespace: 'https://github.com/phl-form-filler',
      version: VERSION,
      description: 'Compact floating form filler for BDO Credit Card applications with local GM_setValue profile and JSON import/export.',
      matches: [
        'https://*.bdo.com.ph/*',
        'https://*.powerappsportals.com/*',
      ],
    },
  },
  {
    entry: 'src/sites/phl_dfa.js',
    outfile: 'dist/phl-dfa-passport.user.js',
    meta: {
      name: 'PHL Form Filler — DFA Passport Appointment',
      namespace: 'https://github.com/phl-form-filler',
      version: VERSION,
      description: 'Compact floating form filler and schedule checker for DFA Passport appointments. Runs in your real browser session.',
      matches: [
        'https://*.passport.gov.ph/*',
      ],
    },
  },
  {
    entry: 'src/sites/phl_pagibig.js',
    outfile: 'dist/phl-virtual-pagibig.user.js',
    meta: {
      name: 'PHL Form Filler — Virtual Pag-IBIG',
      namespace: 'https://github.com/phl-form-filler',
      version: VERSION,
      description: 'Compact floating form filler for Virtual Pag-IBIG registration, MP2 enrollment, and MP2 payment with read-only local folder document upload.',
      matches: [
        'https://www.pagibigfundservices.com/*',
        'https://*.pagibigfundservices.com/*',
      ],
    },
  },
];

function buildBanner(meta, filename) {
  const rawUrl = `${REPO_RAW_BASE.replace(/\/$/, '')}/${filename}`;
  const lines = [
    '// ==UserScript==',
    `// @name         ${meta.name}`,
    `// @namespace    ${meta.namespace}`,
    `// @version      ${meta.version}`,
    `// @description  ${meta.description}`,
    ...meta.matches.map((m) => `// @match        ${m}`),
    '// @grant        GM_getValue',
    '// @grant        GM_setValue',
    '// @grant        unsafeWindow',
    '// @run-at       document-idle',
    `// @updateURL    ${rawUrl}`,
    `// @downloadURL  ${rawUrl}`,
    '// ==/UserScript==',
    '',
  ];
  return lines.join('\n');
}

await mkdir(resolve('dist'), { recursive: true });

for (const site of SITES) {
  const filename = site.outfile.split('/').pop();
  const result = await esbuild.build({
    entryPoints: [site.entry],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    write: false,
    minify: false,
    banner: {
      js: buildBanner(site.meta, filename),
    },
  });

  const code = result.outputFiles[0].text;
  await writeFile(resolve(site.outfile), code, 'utf8');
  console.log(`Built ${site.outfile} (${code.length} bytes)`);
}
