import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { ENV, ROOT_DIR } from '../config.js';

const state = crypto.randomBytes(12).toString('hex');

if (!ENV.linkedin.clientId || !ENV.linkedin.clientSecret) {
  throw new Error('Configure LINKEDIN_CLIENT_ID e LINKEDIN_CLIENT_SECRET no arquivo .env primeiro.');
}

const scopes = 'w_organization_social r_organization_social rw_organization_admin';
const authUrlObj = new URL('https://www.linkedin.com/oauth/v2/authorization');
authUrlObj.searchParams.set('response_type', 'code');
authUrlObj.searchParams.set('client_id', ENV.linkedin.clientId);
authUrlObj.searchParams.set('redirect_uri', ENV.linkedin.redirectUri);
authUrlObj.searchParams.set('state', state);
authUrlObj.searchParams.set('scope', scopes);
const authUrl = authUrlObj.toString();

async function exchangeCode(code) {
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

async function saveTokensToEnv(tokenData) {
  const envPath = path.join(ROOT_DIR, '.env');
  let content = await fs.readFile(envPath, 'utf8');
  const setVar = (key, val) => {
    if (!val) return;
    const re = new RegExp(`^${key}=.*$`, 'm');
    if (re.test(content)) {
      content = content.replace(re, `${key}=${val}`);
    } else {
      content += `\n${key}=${val}\n`;
    }
  };
  setVar('LINKEDIN_ACCESS_TOKEN', tokenData.access_token);
  if (tokenData.refresh_token) setVar('LINKEDIN_REFRESH_TOKEN', tokenData.refresh_token);
  await fs.writeFile(envPath, content, 'utf8');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost:3456');
  if (!url.pathname.startsWith('/callback/')) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const errParam = url.searchParams.get('error');
  if (errParam) {
    const desc = url.searchParams.get('error_description') || errParam;
    console.error('OAuth negado/erro:', desc);
    res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<h2>Erro na autorização:</h2><p>${desc}</p>`);
    setTimeout(() => server.close(), 500);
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
    if (!tokenData.access_token) {
      throw new Error(`Resposta sem access_token: ${JSON.stringify(tokenData)}`);
    }
    await saveTokensToEnv(tokenData);
    console.log('\n✅ LINKEDIN_ACCESS_TOKEN salvo automaticamente no .env!');
    console.log(
      JSON.stringify(
        {
          expires_in_days: Math.round((tokenData.expires_in || 0) / 86400),
          has_refresh_token: Boolean(tokenData.refresh_token),
          scope: tokenData.scope,
        },
        null,
        2
      )
    );
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h2>✅ LinkedIn autorizado com sucesso!</h2><p>O token foi salvo automaticamente no projeto. Pode fechar esta aba e voltar ao Antigravity!</p>');
  } catch (err) {
    console.error('Erro ao trocar código:', err);
    res.writeHead(500);
    res.end(`Erro: ${err.message}`);
  } finally {
    setTimeout(() => server.close(), 500);
  }
});

server.listen(3456, () => {
  console.log('AUTH_URL=' + authUrl);
  console.log('Aguardando retorno em http://localhost:3456/callback/linkedin ...');
});
