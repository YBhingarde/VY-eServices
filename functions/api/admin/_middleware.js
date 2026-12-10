// /api/admin/*: no access without a valid login (401); staff only where the route allows it (403)
import { guard } from '../../../lib/auth.js';

export function onRequest(ctx) {
  return guard(ctx, ctx.access, ctx.next);
}
