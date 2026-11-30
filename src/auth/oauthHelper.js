import http from 'node:http';
import crypto from 'node:crypto';
import { ENV } from '../config.js';

const provider = (process.argv[2] || '').toLowerCase();
if (!['linkedin', 'tiktok'].includes(provider)) {
  console.log('Uso: node src/auth/oauthHelper.js <linkedin|tiktok>');
  process.exit(1);
}

const state = crypto.randomBytes(12).toString('hex');

function getAuthUrl() {
  if (provider === 'linkedin') {
    if (!ENV.linkedin.clientId || !ENV.linkedin.clientSecret) {
      throw new Error('Configure LINKEDIN_CLIENT_ID e LINKEDIN_CLIENT_SECRET no arquivo .env primeiro.');
    }
    const scopes = 'w_organization_social r_organization_social rw_organization_admin';
    const u = new URL('https://www.linkedin.com/oauth/v2/authorization');
    u.searchParams.set('response_type', 'code');
    u.searchParams.set('client_id', ENV.linkedin.clientId);
    u.searchParams.set('redirect_uri', ENV.linkedin.redirectUri);
    u.searchParams.set('state', state);
    u.searchParams.set('scope', scopes);
    return u.toString();
  }

  if (!ENV.tiktok.clientKey || !ENV.tiktok.clientSecret) {
    throw new Error('Configure TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET no arquivo .env primeiro.');
  }
  const u = new URL('https://www.tiktok.com/v2/auth/authorize/');
  u.searchParams.set('client_key', ENV.tiktok.clientKey);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('scope', 'user.info.basic,video.publish,video.upload');
  u.searchParams.set('redirect_uri', ENV.tiktok.redirectUri);
  u.searchParams.set('state', state);
  return u.toString();
}

async function exchangeCode(code) {
  if (provider === 'linkedin') {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: ENV.linkedin.redirectUri,
      client_id: ENV.linkedin.clientId,
      client_secret: ENV.linkedin.clientSecret,
    });
    const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    return res.json();
  }

  const body = new URLSearchParams({
    client_key: ENV.tiktok.clientKey,
    client_secret: ENV.tiktok.clientSecret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: ENV.tiktok.redirectUri,
  });
  const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  return res.json();
}

const authUrl = getAuthUrl();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost:3456');
  if (!url.pathname.startsWith('/callback/')) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');
  if (!code || returnedState !== state) {
    res.writeHead(400);
    res.end('Erro de estado ou codigo ausente.');
    return;
  }

  try {
    const tokenData = await exchangeCode(code);
    console.log('\n✅ Tokens recebidos! Copie para o seu .env e GitHub Secrets:\n');
    console.log(JSON.stringify(tokenData, null, 2));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h2>Autorização concluída!</h2><p>Volte ao terminal para copiar os tokens para o seu .env.</p>');
  } catch (err) {
    console.error('Erro ao trocar código:', err);
    res.writeHead(500);
    res.end(`Erro: ${err.message}`);
  } finally {
    setTimeout(() => server.close(), 500);
  }
});

server.listen(3456, () => {
  console.log(`\n🔐 Abra este link no navegador para autorizar o ${provider.toUpperCase()}:\n`);
  console.log(authUrl);
  console.log('\nAguardando retorno em http://localhost:3456 ...');
});
