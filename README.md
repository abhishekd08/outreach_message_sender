# LinkedIn agent (Playwright)

This project is a **Playwright** script that automates parts of the LinkedIn website in a **real Chromium window**. It uses a **saved browser profile** (a folder on your computer) so LinkedIn treats the session like a normal logged-in browser.

**Important:** LinkedIn’s terms may restrict automation. Use this responsibly, at your own risk, and only in ways you are allowed to.

---

## What it does (plain language)

1. Opens Chromium with your **saved profile** (the same folder you create during setup).
2. Goes to a **people search URL** you choose in `config.json`.
3. Walks through **1st-degree connections** on each results page, opens **Message**, and can **fill your message** and **attach your resume** (if the file exists at the path you configured).
4. Uses the same **“close / discard”** flow as the original script (it does not click **Send** in the included flow—adjust the code if you want to send).
5. Optionally goes to a contact’s profile and walks job links to **log job text**—only if you turn **scraping** on in config (default is **off**).

---

## Why Playwright Codegen for login?

LinkedIn expects a normal logged-in browser. The setup script runs **Playwright Codegen** once with `--user-data-dir` pointed at the folder named in **`userDataDir`** in `config.json`. When you log in there, cookies and session data are stored on disk. **Tests use that same folder**, so you only need to log in once (until the session expires or you clear the folder). Setup asks you to **press Enter in the terminal** when you are done logging in so it can stop Codegen cleanly; closing the browser alone is not enough.

---

## Requirements

- **Node.js** (LTS is a good choice), **npm**
- A LinkedIn account you are permitted to use this way

---

## First-time setup (interactive)

From this project folder you can run setup alone—it runs **`npm install`** (which installs the **`@playwright/test`** npm package) and then **`npx playwright install chromium`** (which downloads the browser Playwright drives). You can still run **`npm install`** yourself first if you prefer.

```bash
npm run setup
```

The setup script will:

1. Run **`npm install`** (Playwright **npm** package and other dependencies).
2. Run **`npx playwright install chromium`** (Playwright **Chromium** browser download).
3. Create **`config.json`** from **`config.example.json`** if you do not have one yet.
4. Pause so you can open **`config.json`** in an editor if you want.
5. Run **`playwright codegen`** with your **`userDataDir`** so you can **log in to LinkedIn**. After you are logged in, **return to the terminal and press Enter** to stop Codegen and continue. Closing only the browser window often does not stop Codegen, so the script waits for Enter in the terminal on purpose.

After setup:

1. Put your **resume PDF** where **`resumePath`** in `config.json` points (or update `resumePath`).
2. Edit **`message`**, **`searchUrl`**, **`sentByMarker`**, and **`peopleToSkip`** as needed.

---

## Run the automation

```bash
npm test
```

This runs Playwright tests (the main flow lives in **`tests/example.spec.ts`**).

**Test timeout:** Playwright’s default is 30 seconds per test, which is too short for this script. [`playwright.config.ts`](playwright.config.ts) sets **`timeout: 0`** so the run is not cut off (runs can still be long because of `humanIdle` and many connections). To cap duration, set a large millisecond value instead of `0`.

---

## Configuration reference (`config.json`)

Create this file by copying **`config.example.json`** or by running **`npm run setup`**. Do **not** commit real `config.json` or your session folder to a **public** repository.

| Key | Meaning |
|-----|--------|
| **`setupCodegenStartUrl`** | URL Codegen opens during setup (default LinkedIn feed). |
| **`message`** | Full text pasted into the message box. |
| **`peopleToSkip`** | List of substrings; if a connection card’s text **contains** any of these, that person is skipped. |
| **`searchUrl`** | Full LinkedIn people search URL to open. |
| **`resumePath`** | Path to your PDF—relative to the project folder is fine (e.g. `resume.pdf`). |
| **`userDataDir`** | Folder for the persistent browser profile (must match the Codegen step in setup). |
| **`sentByMarker`** | If the open thread already contains this text (e.g. your name), the script closes the chat and skips (avoids re-drafting). |
| **`browser.headless`** | `true` / `false` (LinkedIn often needs `false`). |
| **`browser.slowMo`** | Slow-motion delay in milliseconds between actions. |
| **`scraping.enabled`** | `true` to run the optional profile/job logging block; `false` to skip it. |
| **`scraping.profileLinkName`** | Substring for the profile link (case-insensitive regex built from this string). |
| **`scraping.presentLinkName`** | Link name for the “present” employer line (LinkedIn UI text). |
| **`scraping.jobsLinkIndex`** | Which “jobs” link index to click (`nth`). |
| **`scraping.seeAllJobsLinkName`** | Accessible name of “see all jobs”. |
| **`scraping.jobAboutSectionText`** | Text used to locate the job description block. |
| **`scraping.jobsListIndex`** | Which list on the page holds job links (`nth`). |

---

## Troubleshooting

- **“Missing config.json”** — Run **`npm run setup`** or copy **`config.example.json`** to **`config.json`**.
- **Not logged in / LinkedIn asks to log in again** — Run **`npm run setup`** again and repeat the Codegen login step, or run Codegen yourself with the same **`--user-data-dir`** path as **`userDataDir`**.
- **Resume not attached** — Check **`resumePath`** and that the file exists; the script logs a warning and continues without the file if it is missing.
- **Selectors break** — LinkedIn changes its UI often. You may need to update locators in **`tests/example.spec.ts`**.

---

## What to keep private

- **`config.json`** (your message and paths)
- Your **`userDataDir`** folder (e.g. **`linkedin-session/`**) — it is like a logged-in browser
- Personal **PDFs**

The repo should only ship **`config.example.json`**, not your real config or session data.

---

## Sharing this project

Others can:

1. Clone or unzip the folder  
2. Run **`npm install`** and **`npm run setup`**  
3. Keep their own **`config.json`** and session directory local  

To create a **tarball** without using the public npm registry:

```bash
npm pack
```

That produces a `.tgz` you can share; recipients run **`npm install ./linkedin-agent-1.0.0.tgz`** (version may differ) from the unpacked package or use the folder as a normal Node project.

---

## License

See **`package.json`** (`license` field). Add a **`LICENSE`** file if you redistribute publicly.
