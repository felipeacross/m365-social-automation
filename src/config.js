import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');

export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const ARTICLES_FILE = path.join(DATA_DIR, 'articles.json');
export const QUEUE_FILE = path.join(DATA_DIR, 'queue.json');
export const MEDIA_DIR = path.join(DATA_DIR, 'media');
export const REPORTS_DIR = path.join(ROOT_DIR, 'reports');

export const BRAND = {
  siteBaseUrl: (process.env.SITE_BASE_URL || 'https://microsoft365empresas.com.br').replace(/\/$/, ''),
  name: process.env.BRAND_NAME || 'M365 Empresas | Imperium I.T.',
  shortName: 'M365 Empresas',
  partnerLabel: 'Parceiro Autorizado Microsoft • por Imperium I.T.',
  handle: process.env.BRAND_HANDLE || '@m365empresas',
  publicMediaBaseUrl: (process.env.PUBLIC_MEDIA_BASE_URL || '').replace(/\/$/, ''),
  colors: {
    primary: '#0A64E0',
    primaryDark: '#0956C3',
    ink: '#18181B',
    muted: '#52525B',
    surface: '#F6F8FB',
    white: '#FFFFFF',
    border: '#E4E4E7',
    alert: '#DC2626',
    amber: '#FFB900',
    green: '#16A34A',
  },
};

export const ENV = {
  dryRun: String(process.env.DRY_RUN || 'false').toLowerCase() === 'true',
  meta: {
    graphVersion: process.env.META_GRAPH_VERSION || 'v22.0',
    accessToken: process.env.META_ACCESS_TOKEN || '',
    facebookPageId: process.env.META_FACEBOOK_PAGE_ID || '',
    instagramAccountId: process.env.META_INSTAGRAM_ACCOUNT_ID || '',
  },
  linkedin: {
    clientId: process.env.LINKEDIN_CLIENT_ID || '',
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET || '',
    organizationId: process.env.LINKEDIN_ORGANIZATION_ID || '',
    accessToken: process.env.LINKEDIN_ACCESS_TOKEN || '',
    refreshToken: process.env.LINKEDIN_REFRESH_TOKEN || '',
    redirectUri: process.env.LINKEDIN_REDIRECT_URI || 'http://localhost:3456/callback/linkedin',
  },
  tiktok: {
    clientKey: process.env.TIKTOK_CLIENT_KEY || '',
    clientSecret: process.env.TIKTOK_CLIENT_SECRET || '',
    accessToken: process.env.TIKTOK_ACCESS_TOKEN || '',
    refreshToken: process.env.TIKTOK_REFRESH_TOKEN || '',
    redirectUri: process.env.TIKTOK_REDIRECT_URI || 'http://localhost:3456/callback/tiktok',
    postMode: (process.env.TIKTOK_POST_MODE || 'MEDIA_UPLOAD').toUpperCase(),
    privacyLevel: (process.env.TIKTOK_PRIVACY_LEVEL || 'PUBLIC_TO_EVERYONE').toUpperCase(),
  },
};
