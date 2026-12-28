// Two things Cloudflare static assets do differently, handled here:
//  - /page.html is redirected to /page. Serve the .html address directly instead, so existing links
//    and the Google Search Console verification file keep answering 200 at the same URL.
//  - Range requests get the whole file. Safari and iPhones need 206 responses to play video.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (/\.(mp4|webm)$/.test(url.pathname)) return serveVideo(request, env);
    if (url.pathname.endsWith('/index.html')) return env.ASSETS.fetch(request);
    url.pathname = url.pathname.replace(/\.html$/, '');
    return env.ASSETS.fetch(new Request(url, request));
  },
};

async function serveVideo(request, env) {
  const asset = await env.ASSETS.fetch(request);
  const type = asset.headers.get('Content-Type') || '';
  if (asset.status !== 200 || !type.startsWith('video/')) return asset;

  const headers = new Headers(asset.headers);
  headers.set('Accept-Ranges', 'bytes');
  const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
  const ifRange = request.headers.get('If-Range');
  const stale = ifRange && ifRange !== asset.headers.get('ETag');
  if (request.method !== 'GET' || !match || (!match[1] && !match[2]) || stale) {
    return new Response(asset.body, { status: 200, headers });
  }

  const file = await asset.arrayBuffer();
  const size = file.byteLength;
  // "bytes=-500" means the last 500 bytes
  const start = match[1] ? Number(match[1]) : Math.max(size - Number(match[2]), 0);
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start >= size || start > end) {
    headers.delete('Content-Length');
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(new Uint8Array(file, start, end - start + 1), { status: 206, headers });
}
