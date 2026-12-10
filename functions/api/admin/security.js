// Admin 2FA (TOTP) setup: admin only. The secret is stored in secure_kv and never returned after setup.
import { json, bad, body } from '../../../lib/util.js';
import { logAct } from '../../../lib/auth.js';
import { kvGet, kvSet, kvDel, verifyTotp, newSecret } from '../../../lib/security.js';

const ISSUER = 'VY E-Services';

export const totpRoute = {
  async onRequestGet({ env }) {
    return json({ ok: true, on: !!(await kvGet(env, 'totp_secret')) });
  },
  // { action: 'setup' } → new pending secret + otpauth URI (shown once as QR)
  // { action: 'confirm', code } → turns 2FA on · { action: 'disable', code } → turns it off
  async onRequestPost(ctx) {
    const { env } = ctx, b = await body(ctx.request), action = String(b.action || ''), code = String(b.code || '').replace(/\s/g, '');
    const on = await kvGet(env, 'totp_secret');
    if (action === 'setup') {
      if (on) return bad('already_on', 409);
      const secret = newSecret();
      await kvSet(env, 'totp_pending', secret).run();
      const label = encodeURIComponent(`${ISSUER}:admin`);
      return json({ ok: true, secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(ISSUER)}&algorithm=SHA1&digits=6&period=30` });
    }
    if (action !== 'confirm' && action !== 'disable') return bad('invalid');
    if (!/^\d{6}$/.test(code)) return bad('invalid');
    if (action === 'confirm') {
      const pending = await kvGet(env, 'totp_pending');
      if (!pending) return bad('no_setup', 409);
      const step = await verifyTotp(pending, code);
      if (step < 0) return bad('wrong_otp');
      await env.DB.batch([kvSet(env, 'totp_secret', pending), kvSet(env, 'totp_last', step), kvDel(env, 'totp_pending')]);
      logAct(ctx, 'enable', '2fa', null, '');
      return json({ ok: true, on: true });
    }
    if (!on) return bad('not_on', 409);
    const step = await verifyTotp(on, code, +((await kvGet(env, 'totp_last')) || -1));
    if (step < 0) return bad('wrong_otp');
    await env.DB.batch([kvDel(env, 'totp_secret'), kvDel(env, 'totp_last'), kvDel(env, 'totp_pending')]);
    logAct(ctx, 'disable', '2fa', null, '');
    return json({ ok: true, on: false });
  },
};
