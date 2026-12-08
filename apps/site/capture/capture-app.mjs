// Reproducible screenshots of the newer REAL web-app screens (pairing success, plan, organisation, operator console)
// against the REAL gateway and agents. Browser captures only (desktop Chrome, 1440x900 @2x). Every account is a made-up
// "@example.test" address on a throw-away local gateway; no real accounts or data. These go to docs/evidence, not the website.
// Run from apps/web:  PW_LOCAL_CHROME=1 node ../site/capture/capture-app.mjs <outdir>
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const repo = resolve(import.meta.dirname, '../../..');
const require = createRequire(join(repo, 'apps/web/package.json'));
const { chromium } = require('@playwright/test');
const { startGateway, startAgent, agentCli, tempDir, sleep, Browser, pair } = await import(join(repo, 'tests/integration/harness.mjs'));

const out = resolve(process.argv[2] ?? join(repo, 'apps/site/screenshots-app'));
mkdirSync(join(out, 'failed'), { recursive: true });
const uidOf = (email) => 'dev-' + createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 20);
const OPERATOR = 'operator.demo@example.test', OWNER = 'owner.demo@example.test', BOB = 'bob.demo@example.test', CAROL = 'carol.demo@example.test';

const demoRoot = tempDir('app-demo-root');
execFileSync('python3', [join(repo, 'apps/site/capture/make-demo-files.py'), demoRoot]);
const states = { op: tempDir('app-op'), own: tempDir('app-own'), bob: tempDir('app-bob') };
agentCli(states.op, 'roots', 'add', 'Operator files', demoRoot);
agentCli(states.own, 'roots', 'add', 'Home Documents', demoRoot);
agentCli(states.bob, 'roots', 'add', 'Laptop files', demoRoot);

const env = { ...process.env, VITE_GATEWAY_URL: 'http://127.0.0.1:5199', VITE_AUTH_MODE: 'dev', VITE_REGISTER_SW: 'false' };
const vite = spawn('npx', ['vite', '--mode', 'e2e', '--port', '5173', '--strictPort'], { cwd: join(repo, 'apps/web'), env, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch('http://localhost:5173')).ok) break; } catch { /* starting */ } await sleep(500); }
const gateway = await startGateway({ OrbitDrive__DataDirectory: tempDir('app-data'), OrbitDrive__OperatorUids__0: uidOf(OPERATOR) }, 5199);
const agentOp = await startAgent(gateway, states.op, 'Operator PC');
const agentOwn = await startAgent(gateway, states.own, 'Home PC');
const agentBob = await startAgent(gateway, states.bob, 'Bob laptop');
const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repo }).toString().trim();
const manifest = { generatedBy: 'apps/site/capture/capture-app.mjs', commit: sha, webVersion: JSON.parse(execFileSync('node', ['-p', 'JSON.stringify(require("./package.json"))'], { cwd: join(repo, 'apps/web') }).toString()).version,
  accounts: 'made-up @example.test addresses on a throw-away local gateway (dev auth); no real data', surface: 'web app in desktop Chrome, 1440x900 @2x, light theme', captures: [], failed: [] };
const browser = await chromium.launch({ channel: process.env.PW_LOCAL_CHROME ? 'chrome' : undefined });

async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light' });
  return { ctx, page: await ctx.newPage() };
}
async function shot(page, id, what, quick = false) {
  if (!quick) await sleep(700);
  await page.screenshot({ path: join(out, `${id}.png`) });
  manifest.captures.push({ file: `${id}.png`, id, what });
}
async function step(page, id, what, fn, quick = false) {
  try { await fn(); await shot(page, id, what, quick); }
  catch (e) { manifest.failed.push({ id, error: String(e.message).split('\n')[0] }); try { await page.screenshot({ path: join(out, 'failed', `${id}.png`) }); } catch { /* page gone */ } }
}
async function signInStart(page, email) {
  await page.goto('http://localhost:5173/');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Pair with your PC' }).first().waitFor();
}
async function pairInBrowser(page, agent, capture) {
  agent.drain(); agent.send('pair');
  const pairing = await agent.next('pairing');
  await page.getByLabel('Pairing code').fill(pairing.code);
  await page.getByRole('button', { name: 'Pair', exact: true }).click();
  await agent.next('pairing_claimed');
  agent.send('approve');
  if (capture) await step(page, 'app-01-pairing-success', 'Pairing approved: the PC and the phone joined by an orbit line', async () => {
    await page.getByTestId('paired-connect').waitFor({ timeout: 20000 }); await sleep(500);   // the orbit line is drawn for 1.8 s; take the picture while it is on screen
  }, true);
  await page.getByRole('region', { name: "This account's PCs" }).waitFor({ timeout: 30000 });
}
async function openApp(page, name) {
  await page.getByRole('button', { name: 'Apps', exact: true }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
  return page.getByRole('dialog', { name });
}

try {
  // The operator, an owner on the Office plan, and two organisation members, all invented.
  const operatorApi = await new Browser(gateway, OPERATOR).signIn();
  const owner = await new Browser(gateway, OWNER).signIn();
  const bob = await new Browser(gateway, BOB).signIn();
  const carol = await new Browser(gateway, CAROL).signIn();
  await pair(agentBob, bob, 'Bob phone');

  // Owner: pairing success, plan, organisation.
  const own = await newPage();
  await signInStart(own.page, OWNER);
  await pairInBrowser(own.page, agentOwn, true);
  const pass = await operatorApi.call('POST', `/v1/admin/users/${uidOf(OWNER)}/passes`, { planId: 'office', months: 1, reason: 'demo pass for screenshots', source: 'grant' });
  const created = await owner.call('POST', '/v1/account/org', { name: 'Demo Office' });
  if (pass.status !== 201 || created.status !== 201) manifest.failed.push({ id: 'org-setup', error: `pass ${pass.status}, org ${created.status}` });
  const invite1 = (await owner.call('POST', '/v1/account/org/invite', {})).body;
  await bob.call('POST', '/v1/account/org/join', { code: invite1?.code, label: 'Bob (demo)' });
  const invite2 = (await owner.call('POST', '/v1/account/org/invite', {})).body;
  await carol.call('POST', '/v1/account/org/join', { code: invite2?.code, label: 'Carol (demo)' });
  await own.page.reload();
  await own.page.getByRole('region', { name: "This account's PCs" }).waitFor({ timeout: 30000 });
  let settings;
  await step(own.page, 'app-02-settings-plan', 'Settings: your plan, usage and what each plan allows', async () => {
    settings = await openApp(own.page, 'Settings');
    await settings.getByTestId('my-plan').scrollIntoViewIfNeeded();
  });
  await step(own.page, 'app-03-organisation', 'Settings: the organisation (members shown by label, never by email)', async () => {
    await settings.getByTestId('org-panel').getByRole('heading', { name: 'Organisation' }).waitFor();
    await settings.getByTestId('org-panel').scrollIntoViewIfNeeded();
  });
  await own.ctx.close();

  // Operator console.
  const op = await newPage();
  await signInStart(op.page, OPERATOR);
  await pairInBrowser(op.page, agentOp, false);
  let admin;
  await step(op.page, 'app-04-operator-accounts', 'Operator console: accounts, with email, plan and usage (never file or folder names)', async () => {
    admin = await openApp(op.page, 'Administration');
    await admin.getByTestId('admin-metrics').waitFor();
    await admin.getByRole('button', { name: 'Accounts', exact: true }).click();
    await admin.getByTestId('admin-users').getByRole('row').filter({ hasText: OWNER }).waitFor();
  });
  await step(op.page, 'app-05-operator-account-details', 'Operator console: one account\'s details', async () => {
    await admin.getByTestId('admin-users').getByRole('row').filter({ hasText: OWNER }).getByRole('button', { name: /^Open account/ }).click();
    await op.page.getByTestId('admin-account-detail').waitFor();
  });
  await op.page.keyboard.press('Escape').catch(() => {});
  await op.page.getByTestId('admin-account-detail').getByRole('button', { name: 'Close' }).click().catch(() => {});
  await step(op.page, 'app-06-operator-organisations', 'Operator console: organisations', async () => { await admin.getByRole('button', { name: /^Organisations/ }).click(); });
  await step(op.page, 'app-07-operator-plans', 'Operator console: plans and prices (limits are built but switched off)', async () => {
    await admin.getByRole('button', { name: /^Billing/ }).click();
    await admin.getByRole('tab', { name: 'Plans and prices' }).click();
  });
  await step(op.page, 'app-08-operator-audit', 'Operator console: the audit log of operator actions', async () => { await admin.getByRole('button', { name: 'Audit log', exact: true }).click(); });
  await op.ctx.close();
} finally {
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await browser.close(); await agentOp.stop(); await agentOwn.stop(); await agentBob.stop(); await gateway.stop(); vite.kill();
}
console.log(`captured ${manifest.captures.length}, failed ${manifest.failed.length}`, manifest.failed);
