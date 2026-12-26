// Cloudflare redirects /page.html to /page. Serve the .html address directly instead, so existing
// links and the Google Search Console verification file keep answering 200 at the same URL.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/index.html')) return env.ASSETS.fetch(request);
    url.pathname = url.pathname.replace(/\.html$/, '');
    return env.ASSETS.fetch(new Request(url, request));
  },
};
