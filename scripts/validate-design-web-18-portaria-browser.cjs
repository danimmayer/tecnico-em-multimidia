const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const workshop = process.env.WORKSHOP_URL ||
  pathToFileURL(resolve(__dirname, '../modelos/design-web/aula-18/index.html')).href;
const gameKey = 'senai-design-web-aula18-portaria-v1';
const draftKey = 'senai-design-web-aula18-project-v1';
const layouts = [
  [['alert','go'], ['answer','back']],
  [['alert','context','go'], ['answer','back']],
  [['short-alert','go'], ['short-answer','context','back']],
  [['alert','go','decoy'], ['answer','back']],
  [['alert','go'], ['answer','back']],
  [['alert','go'], ['short-answer','context','back']],
  [['alert','go','poster'], ['answer','back']],
  [['short-alert','go','decoy'], ['short-answer','context','back']],
  [['short-alert','context','go'], ['answer','back']]
];

const fromDeck = (page,id) => page.locator(`#call-deck [data-call-card="${id}"]`);
const saved = (page,key) => page.evaluate(key => JSON.parse(localStorage.getItem(key)),key);

async function selectPage(page,name) {
  await page.getByRole('button',{name,exact:true}).click();
}

async function place(page,home,info) {
  await selectPage(page,'Página inicial');
  for (const id of home) await fromDeck(page,id).click();
  await selectPage(page,'Página de informações');
  for (const id of info) await fromDeck(page,id).click();
}

async function visit(page,linkLabel) {
  await page.getByRole('button',{name:'Simular visita'}).click();
  await page.locator('#call-visit').getByRole('button',{name:linkLabel,exact:true}).click();
  await page.getByRole('button',{name:'Voltar ao início',exact:true}).click();
}

async function validateDesktop(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await page.goto(workshop);
  await page.getByRole('link',{name:'Ir para o projeto'}).click();
  await page.getByRole('button',{name:'Abrir exemplo',exact:true}).click();
  await page.locator('#mobile-action').fill('Meu projeto guardado');
  const initialDraft = await saved(page,draftKey);
  await page.getByRole('button',{name:'Guardar',exact:true}).click();
  await page.getByRole('button',{name:'Jogar Caos na portaria',exact:true}).click();
  const initialGame = await saved(page,gameKey);
  assert.equal(new Set(initialGame.queue).size,9,'Os nove chamados são diferentes');
  assert.equal(await page.locator('#call-next').isVisible(),false);

  const visited = new Set();
  for (const [index,[home,info]] of layouts.entries()) {
    const brief = await page.locator('#call-shift').innerText();
    assert(!visited.has(brief));
    visited.add(brief);
    const label = await fromDeck(page,'go').locator('strong').innerText();
    if (index === 0) {
      const decoy = await fromDeck(page,'decoy').locator('strong').innerText();
      await fromDeck(page,'decoy').click();
      await page.getByRole('button',{name:'Simular visita'}).click();
      await page.locator('#call-visit').getByRole('button',{name:decoy,exact:true}).click();
      assert.match(await page.locator('#call-status').innerText(),/Programação geral/);
      assert.equal(await page.locator('#call-next').isVisible(),false);
      await page.locator('#call-placed [data-call-card="decoy"]').click();
    }
    if (index === 2) {
      await fromDeck(page,'alert').click();
      await fromDeck(page,'go').click();
      assert.match(await page.locator('#call-status').innerText(),/Tire uma carta da tela/);
      await page.locator('#call-placed [data-call-card="alert"]').click();
    }
    await place(page,home,info);
    if (index === 2) {
      await page.reload();
      assert.deepEqual((await saved(page,gameKey)).home,home);
      assert.deepEqual((await saved(page,gameKey)).info,info);
    }
    await visit(page,label);
    assert.match(await page.locator('#call-status').innerText(),/Chamado resolvido em dois toques/);
    assert.match(await page.locator('#call-score').innerText(),new RegExp(`^${index+1} de 9 resolvidos`));
    if (index < layouts.length - 1) await page.getByRole('button',{name:'Próximo chamado'}).click();
  }
  assert(await page.getByRole('heading',{name:'Portaria reaberta'}).isVisible());
  assert.match(await page.locator('#call-score').innerText(),/8 de primeira/);
  await page.reload();
  assert(await page.getByRole('heading',{name:'Portaria reaberta'}).isVisible());
  await page.getByRole('button',{name:'Refazer este chamado'}).click();
  const label = await page.locator('#call-placed [data-call-card="go"] strong').innerText();
  await visit(page,label);
  assert.match(await page.locator('#call-score').innerText(),/9 de 9 resolvidos · 8 de primeira/);
  assert.deepEqual(await saved(page,draftKey),initialDraft);
  await page.getByRole('button',{name:'Sortear outro plantão'}).click();
  assert.deepEqual((await saved(page,gameKey)).home,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}

async function validatePhone(browser) {
  const page = await browser.newPage({ viewport:{width:320,height:690}, isMobile:true, hasTouch:true });
  page.setDefaultTimeout(5500);
  await page.goto(workshop + '#portaria');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),320);
  const label = await fromDeck(page,'go').locator('strong').innerText();
  for (const id of ['alert','go']) await fromDeck(page,id).tap();
  await page.getByRole('button',{name:'Página de informações',exact:true}).tap();
  for (const id of ['answer','back']) await fromDeck(page,id).tap();
  await page.getByRole('button',{name:'Simular visita'}).tap();
  await page.locator('#call-visit').getByRole('button',{name:label,exact:true}).tap();
  await page.getByRole('button',{name:'Voltar ao início',exact:true}).tap();
  assert.match(await page.locator('#call-score').innerText(),/^1 de 9 resolvidos/);
  await page.close();
}

async function run() {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome',headless:true});
  try {
    await validateDesktop(browser);
    await validatePhone(browser);
    console.log('Caos na portaria validado nos nove chamados, com limites de espaço, ida e volta, persistência, revanche e toque a 320 px.');
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
