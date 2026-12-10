// Phase 3 UI test: login error messages, lockout message, 2FA setup → login with code → disable (admin panel)
import { chromium } from 'playwright';
import { createHmac } from 'node:crypto';
import { check, done, BASE, ADMIN_PASS } from './lib.mjs';

const b32d = (s) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0, v = 0; const o = []; for (const ch of s.replace(/=|\s/g, '')) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { o.push((v >>> (bits - 8)) & 255); bits -= 8; v &= (1 << bits) - 1; } } return Buffer.from(o); };
const code = (secret, step) => { const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(step)); const h = createHmac('sha1', b32d(secret)).update(m).digest(), o = h[19] & 15; return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1000000).padStart(6, '0'); };
const step = () => Math.floor(Date.now() / 30000);
const ip = () => '192.168.' + Math.floor(Math.random() * 250) + '.' + Math.floor(Math.random() * 250);

const browser = await chromium.launch();
const errors = [];
for (const [vname, vp] of [['desktop', { width: 1366, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const V = `[${vname}]`;
  const ctx = await browser.newContext({ viewport: vp, extraHTTPHeaders: { 'cf-connecting-ip': ip() } });
  await ctx.route(/fonts\.(gstatic|googleapis)\.com|\.woff2?(\?|$)/, (r) => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 40[0-9]|status of 429|ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  const tryLogin = async (pw, otp) => {
    await p.fill('#un', ''); await p.fill('#pw', pw); if (otp !== undefined) await p.fill('#otp', otp);
    await p.click('#loginForm button'); await p.waitForTimeout(700);
  };
  await p.goto(BASE + '/admin/', { waitUntil: 'load' });
  await tryLogin('wrong-pass');
  check((await p.textContent('#loginErr')).includes('चुकीचा'), `${V} wrong password message shown`, await p.textContent('#loginErr'));
  await tryLogin(ADMIN_PASS); await p.waitForSelector('#app:not([hidden])');

  // ---- turn 2FA on from Settings ----
  await p.evaluate(() => VYA.go('settings')); await p.waitForFunction(() => /2FA/.test(document.querySelector('#tfState').textContent));
  await p.click('#tfBtn'); await p.waitForSelector('#tfQr canvas');
  const secret = (await p.textContent('#tfKey')).replace(/\s/g, '');
  check(/^[A-Z2-7]{32}$/.test(secret) && await p.isVisible('#tfQr canvas'), `${V} 2FA setup shows QR + key`);
  await p.fill('#tfCode', '000000'); await p.click('#tfBtn'); await p.waitForTimeout(500);
  check(!(await p.textContent('#tfState')).includes('✅'), `${V} wrong confirm code keeps 2FA off`);
  const s0 = step();
  await p.fill('#tfCode', code(secret, s0)); await p.click('#tfBtn'); await p.waitForFunction(() => document.querySelector('#tfState').textContent.includes('✅'));
  check(true, `${V} 2FA turned on`);

  // ---- log out, log in: password → code box appears → code ----
  await p.evaluate(() => document.getElementById('logout').click()); await p.waitForSelector('#loginView:not([hidden])');
  await tryLogin(ADMIN_PASS);
  check(await p.isVisible('#otp') && (await p.textContent('#loginErr')).includes('2FA'), `${V} password OK → asks for 2FA code`);
  await tryLogin(ADMIN_PASS, '123456');
  check((await p.textContent('#loginErr')).includes('चुकीचा'), `${V} wrong 2FA code message`);
  await tryLogin(ADMIN_PASS, code(secret, s0 + 1)); await p.waitForSelector('#app:not([hidden])', { timeout: 10000 });
  check(true, `${V} logged in with password + code`);

  // ---- turn it off again (needs a code newer than the last used one) ----
  while (step() < s0 + 2) await p.waitForTimeout(1000);
  await Promise.all([p.waitForResponse((r) => r.url().endsWith('/api/admin/totp') && r.request().method() === 'GET'), p.evaluate(() => VYA.go('settings'))]);
  await p.waitForFunction(() => document.querySelector('#tfState').textContent.includes('✅'));
  await p.click('#tfBtn'); await p.fill('#tfCode', code(secret, step())); await p.click('#tfBtn');
  const offOk = await p.waitForFunction(() => !document.querySelector('#tfState').textContent.includes('✅'), null, { timeout: 8000 }).then(() => true).catch(() => false);
  if (!offOk) console.log('DEBUG toast:', await p.evaluate(() => (document.querySelector('.toast, #toast') || {}).textContent), 'mode btn:', await p.textContent('#tfBtn'));
  check(offOk, `${V} 2FA turned off`);
  const hs = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(hs <= 1, `${V} settings page no horizontal scroll`);

  // ---- lockout message ----
  await p.evaluate(() => document.getElementById('logout').click()); await p.waitForSelector('#loginView:not([hidden])');
  for (let i = 0; i < 5; i++) await tryLogin('bad-' + i);
  await tryLogin(ADMIN_PASS);
  check((await p.textContent('#loginErr')).includes('15 मिनिटांनी'), `${V} lockout message after 5 failures`);
  check(await p.isHidden('#app'), `${V} still logged out while locked`);
  await ctx.close();
}
await browser.close();
check(errors.length === 0, 'no console/page errors', errors);
done('phase3 ui');
