import { BRAND } from '../config.js';
import { publishInstagramStoryByUrl } from './metaPublisher.js';

const STORIES = [
  { label: 'Quem Somos', file: 'story-quem-somos.jpg' },
  { label: 'Planos M365', file: 'story-planos-m365.jpg' },
  { label: 'Segurança', file: 'story-seguranca.jpg' },
  { label: 'Fale Conosco', file: 'story-fale-conosco.jpg' },
];

const dryRun = process.argv.includes('--dry-run');

if (!BRAND.publicMediaBaseUrl) {
  console.error('PUBLIC_MEDIA_BASE_URL não definida no .env');
  process.exit(1);
}

for (const s of STORIES) {
  const url = `${BRAND.publicMediaBaseUrl}/destaques/${s.file}`;
  try {
    const res = await publishInstagramStoryByUrl(url, { dryRun });
    console.log(`✅ Story "${s.label}" ->`, JSON.stringify(res));
  } catch (err) {
    console.error(`❌ Story "${s.label}" falhou:`, err.message);
  }
}
