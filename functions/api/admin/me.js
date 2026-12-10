import { json } from '../../../lib/util.js';
// Who is logged in (role decides which menu items the panel shows; the API enforces it again)
export const onRequestGet = ({ user }) => json({ ok: true, role: user.r, user: user.u });
