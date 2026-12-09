// Public: serve an image uploaded from the admin panel
export async function onRequestGet({ env, params }) {
  const row = await env.DB.prepare('SELECT mime, data FROM media WHERE id = ?').bind(parseInt(params.id, 10)).first();
  if (!row) return new Response('Not found', { status: 404 });
  const bin = Uint8Array.from(atob(row.data), (c) => c.charCodeAt(0));
  return new Response(bin, { headers: { 'content-type': row.mime, 'cache-control': 'public, max-age=31536000, immutable' } });
}
