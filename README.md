# PHL Form Filler Userscripts

Sharable **Tampermonkey** userscripts for filling Philippine government and bank web forms inside your real browser session (no Playwright/headless automation, so protections like DFA's Cloudflare Turnstile work normally).

Each userscript renders a **compact, draggable floating widget** with:
- **Auto-detected current step** + one-click **Fill Current Step** button.
- **Profile / JSON drawer** stored locally in Tampermonkey storage (`GM_setValue` / `GM_getValue`), never hardcoded in the script.
- **Read-only local folder picker** for steps that need ID/selfie/document uploads (Virtual Pag-IBIG).

---

## 1. Install (for End Users)

1. Install the [Tampermonkey](https://www.tampermonkey.net/) browser extension (Chrome, Edge, or Brave recommended for folder upload support).
2. Click the raw `.user.js` link for the site you want — Tampermonkey will automatically intercept it and prompt you to click **Install**:
   - **BDO Credit Card**: [Install phl-bdo-cc.user.js](https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist/phl-bdo-cc.user.js)
   - **DFA Passport Appointment**: [Install phl-dfa-passport.user.js](https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist/phl-dfa-passport.user.js)
   - **Virtual Pag-IBIG (Registration, MP2 Enrollment & Payment)**: [Install phl-virtual-pagibig.user.js](https://raw.githubusercontent.com/c-ivan-bandilla-experiment/Web_Form_Filler-UserScript/main/dist/phl-virtual-pagibig.user.js)

---

## 2. How to Use the Floating Widget

1. Open the target website normally and complete any login or Cloudflare/CAPTCHA check yourself.
2. Look for the floating widget in the bottom-right corner (you can drag it by its dark header or collapse it with `−`).
3. Click **Profile / JSON**:
   - **Form tab**: Fill out your details in the grouped, collapsible sections. Changes save automatically in Tampermonkey storage.
   - **JSON tab**: Paste a saved JSON profile and click **Import JSON**, or click **Copy** / **Download** to back up your profile. Sample blank templates are in [`templates/`](./templates/).
4. On each page/step, wait until the green badge shows the detected step, then click **Fill Current Step**.
5. **Always review the filled values** and complete any CAPTCHA or final submission button yourself.

> **DFA Tip**: On the Site Location step, a **Check Schedules** button appears in the widget. It scans your configured Site IDs and prints available earliest dates to the widget status bar and browser console.

---

## 3. Preparing Your Document Folder (File Uploads)

Some Virtual Pag-IBIG steps (Online Account Registration and MP2 Proof of Identity) require uploading scanned IDs, a selfie, or proof of income.

Because browsers block websites from silently reading your hard drive, the script uses the browser's built-in **read-only folder picker** (`showDirectoryPicker`). Your files **never leave your computer** — they are only passed into the portal's upload box when you click Fill.

### Step-by-step setup
1. Create one folder on your computer, e.g. `C:\Users\<You>\Documents\pagibig-docs\`.
2. Put all required files **directly inside that folder** (not in subfolders):
   - For **Online Account Registration**: ID 1 image, ID 2 image, Selfie image.
   - For **MP2 Proof of Identity**: Valid ID image, Selfie with ID image, Proof of Income (e.g., COE or payslip PDF/image).
3. Open the widget's **Profile / JSON → Form** tab and type the **exact filename including the extension** (e.g. `phil_id.jpg`, `coe_payslip.pdf`) into each filename field.
4. When you are on an upload step, the blue **Files Needed (Read-Only Local Folder)** box appears in the widget.
5. Click **Select Docs Folder**, choose your folder, and click **View files** / **Allow** when your browser asks for read-only permission.
6. Check the live status list:
   - `✓ Found` — ready to upload.
   - `✗ Missing` — double-check the exact filename and extension, or confirm the file is directly inside the selected folder.
7. Click **Fill Current Step** to attach the files to the form, then wait for the site's upload progress bars to finish before submitting.

> **Browser note**: `showDirectoryPicker` is supported in **Chrome, Edge, and Brave** (desktop). On Firefox or Safari, the widget will still fill all text/dropdown fields and remind you to attach the files manually.

---

## 4. Build (for Maintainers)

```bash
npm install
npm run build
```

To embed your GitHub raw URLs for automatic Tampermonkey updates:

```powershell
$env:USERSCRIPT_RAW_BASE="https://raw.githubusercontent.com/<YOU>/<REPO>/main/dist"
npm run build
```

Standalone outputs are written to `dist/`:
- `dist/phl-bdo-cc.user.js`
- `dist/phl-dfa-passport.user.js`
- `dist/phl-virtual-pagibig.user.js`

---

## 5. Privacy Note

The legacy raw snippet folders (`phl_bdo_cc_application/`, `phl_dfa/`, `phl_virtual_pagibig/`) are kept locally as reference only and contain personal data from earlier testing. **Do not commit those raw folders to a public GitHub repository** — only commit `src/`, `scripts/`, `templates/`, `dist/`, `package.json`, `.gitignore`, and `README.md`.
