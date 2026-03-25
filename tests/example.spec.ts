import { test, chromium, Page, Locator } from '@playwright/test';
import fs from 'fs';
import { loadConfig } from './config';

/**
 * Moves the mouse to random coordinates to mimic a human "idling"
 */
async function randomMouseMove(page: Page) {
  const size = page.viewportSize();
  if (size) {
    const x = Math.floor(Math.random() * (size.width - 200)) + 100;
    const y = Math.floor(Math.random() * (size.height - 200)) + 100;
    const steps = Math.floor(Math.random() * 15) + 10;
    await page.mouse.move(x, y, { steps });
  }
}

/**
 * Waits for 5-20 seconds while performing random mouse movements
 */
async function humanIdle(page: Page) {
  const waitTime = Math.floor(Math.random() * (20000 - 5000 + 1)) + 5000;
  console.log(`  [IDLE] Simulating human wait for ${(waitTime / 1000).toFixed(2)}s...`);

  const endTime = Date.now() + waitTime;
  while (Date.now() < endTime) {
    await randomMouseMove(page);
    await page.waitForTimeout(Math.random() * 1000 + 500);
  }
}

async function processThisConnection(
  page: Page,
  connectionLink: Locator,
  index: number,
  myMsg: string,
  resumePath: string,
  sentByMarker: string,
) {
  try {
    await humanIdle(page);

    const btn = await connectionLink.getByText('message');

    console.log('  [Action] Clicking Message button...');
    await btn.click();
    await humanIdle(page);

    const msgBoxContent = await page
      .locator('.msg-overlay-conversation-bubble__content-wrapper')
      .textContent();
    if (msgBoxContent?.includes(sentByMarker)) {
      await closeChatWindow(page);
      return;
    }

    await humanIdle(page);
    console.log('  [Action] Filling textbox...');
    const textbox = page.getByRole('textbox').nth(1);
    await textbox.fill(myMsg);

    if (fs.existsSync(resumePath)) {
      console.log('  [Action] Attaching resume file...');
      const fileChooserPromise = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'file' }).click();
      const fileChooser = await fileChooserPromise;
      await fileChooser.setFiles(resumePath);
      console.log('  [Wait] Giving LinkedIn time to process attachment...');
      await humanIdle(page);
      await page.getByRole("button", { name: "send" }).nth(0).click();
      await humanIdle(page);   
    } else {
      console.warn(`  [Skip] Resume not found at ${resumePath} — continuing without attachment.`);
    }

    console.log('  [Action] Closing compose without sending (discard flow)...');
    await closeChatWindow(page);
  } catch (err) {
    console.error(`  ❌ Error on contact ${index}`, err);
    await page.keyboard.press('Escape');
  }
}

async function closeChatWindow(page: Page) {
  try {
    await humanIdle(page);
    await page.getByRole('button', { name: 'close' }).click();
    await humanIdle(page);
    await page.getByRole('button', { name: 'discard' }).click({ timeout: 3000 });
    await humanIdle(page);
  } catch (err) {
    console.error('Error in closing chat window', err);
  }
}

test('LinkedIn Automated Messaging and Job Scrape', async () => {
  const config = loadConfig(process.cwd());

  const context = await chromium.launchPersistentContext(config.userDataDir, {
    headless: config.browser.headless,
    slowMo: config.browser.slowMo,
  });

  const page = await context.newPage();

  console.log('📡 Step 1: Navigating to Search URL');
  await page.goto(config.searchUrl);

  let hasNextPage = true;
  let pageCounter = 1;

  while (hasNextPage) {
    console.log(`\n📄 [PAGE ${pageCounter}] Processing messages...`);
    await humanIdle(page);

    while (true) {
      const chatBoxes = await page.getByRole('button', { name: 'close' });
      const c = await chatBoxes.count();
      if (c === 0) break;
      for (let i = 0; i < c; i++) {
        const closeBtn = chatBoxes.nth(i);
        await closeBtn.click();
        await humanIdle(page);
      }
    }

    await humanIdle(page);
    const connectionLinks = page.getByRole('link').filter({ hasText: '1st' });
    const connectLinksCount = await connectionLinks.count();
    console.log(`✅ Found ${connectLinksCount} connection links.`);

    for (let i = 0; i < connectLinksCount; i++) {
      console.log(`\n  [Contact ${i + 1}/${connectLinksCount}] Beginning interaction...`);
      try {
        const textContent = await connectionLinks.nth(i).textContent();
        const linkLocator: Locator = connectionLinks.nth(i);
        const shouldSkip = config.peopleToSkip.some((name) =>
          name ? textContent?.includes(name) : false,
        );
        if (!shouldSkip) {
          await processThisConnection(
            page,
            linkLocator,
            i,
            config.message,
            config.resumePath,
            config.sentByMarker,
          );
        }
      } catch (err) {
        console.error(`  ❌ Error on contact ${i + 1}:`, err);
        await page.keyboard.press('Escape');
      }
    }

    console.log(`\n🔄 Page ${pageCounter} finished. Checking for Next button...`);
    const nextBtn = page
      .locator('[data-testid="pagination-controls-next-button-visible"]')
      .getByText('Next');

    if (await nextBtn.isVisible()) {
      await humanIdle(page);
      console.log('➡️ Clicking Next Page...');
      await nextBtn.click();
      await humanIdle(page);
      pageCounter++;
    } else {
      hasNextPage = false;
    }
  }

  await humanIdle(page);
  await context.close();
});
