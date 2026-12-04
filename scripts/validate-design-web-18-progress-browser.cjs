const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const workshopUrl = process.env.WORKSHOP_URL ||
  pathToFileURL(resolve(__dirname, '../modelos/design-web/aula-18/index.html')).href;
const roundKey = 'senai-design-web-aula18-puzzle-v1';

async function play(page, count, mistake = false) {
  await page.getByRole('button', { name: 'Jogar Pane no celular' }).click();
  const ids = await page.locator('.symptom').evaluateAll(cards => cards.map(card => card.dataset.id));
  for (const [index, id] of ids.slice(0, count).entries()) {
    const match = mistake && index < 2 ? ids[1 - index] : id;
    await page.locator(`.symptom[data-id="${id}"]`).click();
    await page.locator(`.repair[data-id="${match}"]`).click();
  }
  assert.equal(await page.locator('#wires path').count(), count);
  if (count === ids.length) await page.getByRole('button', { name: 'Conferir ligações' }).click();
}

async function expectRound(page, summary) {
  assert.equal(await page.getByText(summary, { exact: false }).filter({ visible: true }).count(), 1, summary);
  await page.getByRole('button', { name: 'Voltar ao quebra-cabeça' }).click();
}

async function completedRound(browser) {
  const page = await browser.newPage();
  await page.goto(workshopUrl);
  await play(page, 5);
  const summary = 'Rodada concluída. 5 de 5 panes resolvidas.';
  await page.getByRole('button', { name: 'Levar para o projeto' }).click();
  await expectRound(page, summary);
  assert.equal(await page.locator('#wires path').count(), 5);
  await page.getByRole('button', { name: 'Levar para o projeto' }).click();
  await page.getByRole('button', { name: 'Abrir exemplo' }).click();
  await page.getByRole('button', { name: 'Página de informações', exact: true }).click();
  await page.locator('#mobile-action').fill('Voltar ao festival');
  await expectRound(page, summary);
  await page.getByRole('button', { name: 'Levar para o projeto' }).click();
  assert.match(page.url(), /#editar$/);
  assert.equal(await page.locator('#mobile-action').inputValue(), 'Voltar ao festival');
  await page.reload();
  await expectRound(page, summary);
  assert.equal(await page.locator('#wires path').count(), 5);

  const legacy = await page.evaluate(key => {
    const value = JSON.parse(localStorage.getItem(key));
    delete value.checked;
    localStorage.setItem(key, JSON.stringify(value));
    return value;
  }, roundKey);
  assert.equal(legacy.complete, true);
  await page.reload();
  await page.getByRole('button', { name: 'Levar para o projeto' }).click();
  await expectRound(page, summary);
  assert.equal(await page.locator('#wires path').count(), 5);
  await page.close();
}

async function unfinishedRound(browser, count, mistake, summary) {
  const page = await browser.newPage({ viewport: { width: 320, height: 690 }, hasTouch: true, isMobile: true });
  await page.goto(workshopUrl);
  await play(page, count, mistake);
  await page.getByRole('button', { name: 'Projeto ↗', exact: true }).click();
  await page.reload();
  await expectRound(page, summary);
  assert.equal(await page.locator('#wires path').count(), count);
  assert.match(await page.locator('#puzzle-status').innerText(), new RegExp(summary));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await page.close();
}

async function run() {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless: true });
  try {
    await completedRound(browser);
    await unfinishedRound(browser, 2, false, '2 de 5 ligações feitas');
    await unfinishedRound(browser, 5, true, '3 de 5 panes resolvidas');
    console.log('Aula 18 preserva ligações e placar ao alternar jogo e projeto, recarregar e reabrir rodadas antigas.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
