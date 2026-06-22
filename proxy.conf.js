const SAP_USER = 'k901970';
const SAP_PASS = 'AVjune7-2022';
const authHeader = 'Basic ' + Buffer.from(`${SAP_USER}:${SAP_PASS}`).toString('base64');

const MYSAPSSO2 = '';

// Paths that are OData – only these should have JSON headers forced
function isOData(url) {
  return url && url.toLowerCase().includes('odata');
}

function makeHandlers(port) {
  return {
    onProxyReq(proxyReq, req) {
      // Always inject Basic Auth
      proxyReq.setHeader('Authorization', authHeader);

      if (MYSAPSSO2) {
        const existing = proxyReq.getHeader('Cookie') || '';
        proxyReq.setHeader('Cookie', existing
          ? `${existing}; MYSAPSSO2=${MYSAPSSO2}`
          : `MYSAPSSO2=${MYSAPSSO2}`);
      }

      // Only force JSON for OData. SOAP/SRT must NOT have these.
      if (isOData(req.url)) {
        proxyReq.setHeader('Accept', 'application/json, text/plain, */*');
        proxyReq.setHeader('X-Requested-With', 'XMLHttpRequest');
      } else {
        // For SOAP: remove X-Requested-With and let the service's Accept/Content-Type pass through
        proxyReq.removeHeader('X-Requested-With');
        console.log(`[Proxy:SOAP] Final headers for ${req.url}:`, proxyReq.getHeaders());
      }

      console.log(`[proxy:${port} -> SAP] ${req.method} ${req.url} (isOData: ${isOData(req.url)})`);
    },

    onProxyRes(proxyRes, req) {
      const exposed = proxyRes.headers['access-control-expose-headers'] || '';
      proxyRes.headers['access-control-expose-headers'] = exposed
        ? `${exposed}, x-csrf-token`
        : 'x-csrf-token';
      proxyRes.headers['access-control-allow-credentials'] = 'true';
      delete proxyRes.headers['www-authenticate'];

      if (proxyRes.statusCode === 401) {
        console.error(`[proxy:${port} <- SAP] 401 Unauthorized.`);
      }
      console.log(`[proxy:${port} <- SAP] ${req.method} ${req.url} -> ${proxyRes.statusCode}`);
    },

    onError(err, req, res) {
      console.error(`[proxy:${port}] Network error:`, err.message);
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'SAP unreachable', detail: err.message }));
    }
  };
}

module.exports = {
  // ── Finance list service (HTTPS, port 44300) ──────────────────
  '/sap/opu/odata/sap/ZVEN_PORTAL_SRV_SRV': {
    target: 'https://AZKTLDS5CP.kcloud.com:44300',
    secure: false,
    changeOrigin: true,
    logLevel: 'debug',
    cookieDomainRewrite: { '*': 'localhost' },
    ...makeHandlers(44300)
  },

  // ── All other SAP paths: Login, CSRF, SOAP PDF (port 8000) ────
  '/sap': {
    target: 'http://AZKTLDS5CP.kcloud.com:8000',
    secure: false,
    changeOrigin: true,
    logLevel: 'debug',
    cookieDomainRewrite: { '*': 'localhost' },
    ...makeHandlers(8000)
  }
};
