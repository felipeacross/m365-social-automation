import fs from 'node:fs/promises';
import { BRAND, DATA_DIR, QUEUE_FILE } from '../config.js';
import { renderCarouselForPost } from './carouselRenderer.js';

/**
 * Permite adicionar posts 100% inéditos/autorais (fora dos artigos do blog)
 * diretamente na fila com carrossel JPEG 1080x1350 e copies para Facebook, Instagram e LinkedIn.
 */
export async function addCustomPost(postInput, { renderImages = true } = {}) {
  await fs.mkdir(DATA_DIR, { recursive: true });

  let queue = [];
  try {
    queue = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8'));
  } catch {
    queue = [];
  }

  const post = {
    id: postInput.id || `post-${postInput.slug}`,
    slug: postInput.slug,
    scheduledDate: postInput.scheduledDate || new Date().toISOString().slice(0, 10),
    status: postInput.status || 'draft',
    sourceUrl: postInput.sourceUrl || `${BRAND.siteBaseUrl}/blog`,
    title: postInput.title,
    category: postInput.category || 'Segurança & Gestão',
    tone: postInput.tone || 'alerta',
    viralScore: postInput.viralScore || 98,
    slides: postInput.slides,
    media: [],
    platforms: postInput.platforms,
    publishedResults: {},
    createdAt: new Date().toISOString(),
  };

  if (renderImages) {
    post.media = await renderCarouselForPost(post);
  }

  // Replace if same slug exists, else prepend as #1
  const filtered = queue.filter((p) => p.slug !== post.slug);
  const updated = [post, ...filtered];
  await fs.writeFile(QUEUE_FILE, JSON.stringify(updated, null, 2), 'utf8');
  return post;
}

const inauguralPost = {
  id: 'post-estreia-5-erros-m365',
  slug: '5-erros-silenciosos-microsoft-365-empresas',
  scheduledDate: new Date().toISOString().slice(0, 10),
  status: 'draft',
  sourceUrl: 'https://microsoft365empresas.com.br/',
  title: '5 erros silenciosos no Microsoft 365 que custam caro às empresas',
  category: 'Alerta de Gestão & TI',
  tone: 'alerta',
  viralScore: 99,
  slides: [
    {
      type: 'cover',
      heading: '5 erros silenciosos no Microsoft 365 que custam caro às empresas',
      body: 'A maioria dos gestores só descobre quando perde dados importantes ou leva um susto na fatura.',
    },
    {
      type: 'content',
      heading: 'Pagar por licenças de quem já saiu',
      body: 'Ex-funcionários frequentemente continuam com licenças pagas ativas meses após o desligamento, gerando desperdício mensal invisível no financeiro.',
      takeaway: 'Uma auditoria rápida de 15 minutos costuma reduzir 10% a 20% do custo mensal.',
    },
    {
      type: 'content',
      heading: 'Achar que a nuvem faz backup eterno',
      body: 'A Microsoft garante a disponibilidade dos servidores, mas proteger arquivos contra exclusão acidental ou ransomware é responsabilidade da empresa.',
      takeaway: 'Regra de ouro: sincronização no OneDrive não substitui política de backup.',
    },
    {
      type: 'content',
      heading: 'Negócios críticos no WhatsApp pessoal',
      body: 'Contratos, planilhas e carteira de clientes presos no celular particular criam risco trabalhista e fazem a empresa perder histórico quando alguém sai.',
      takeaway: 'O Microsoft Teams centraliza conversas e arquivos sob controle da empresa.',
    },
    {
      type: 'content',
      heading: 'Usar licenças "vitalícias" ou compartilhadas',
      body: 'Chaves de procedência duvidosa e logins divididos entre funcionários violam regras de licenciamento, expõem dados e podem bloquear a operação.',
      takeaway: 'Licenciamento oficial com nota fiscal evita passivos jurídicos e paralisações.',
    },
    {
      type: 'content',
      heading: 'Colar contratos em IAs gratuitas',
      body: 'Quando a equipe cola planilhas financeiras ou dados de clientes em chats gratuitos de IA, a empresa corre risco real de vazamento e infração à LGPD.',
      takeaway: 'Com IA corporativa no seu tenant, seus dados ficam protegidos e não treinam modelos públicos.',
    },
    {
      type: 'cta',
      heading: 'Quantos desses 5 erros existem hoje na sua empresa?',
      body: 'Comente o número abaixo (1 a 5) e confira nossos guias completos!',
    },
  ],
  platforms: {
    facebook: {
      text: [
        '⚠️ 5 erros silenciosos no Microsoft 365 que fazem empresas perderem dinheiro (e dados) sem perceber:',
        '',
        '1️⃣ Pagar licenças de ex-funcionários mês após mês',
        '2️⃣ Achar que estar na nuvem significa ter backup eterno',
        '3️⃣ Deixar contratos e clientes no WhatsApp pessoal da equipe',
        '4️⃣ Arriscar a operação com licenças compartilhadas ou "vitalícias"',
        '5️⃣ Equipe colando planilhas confidenciais em IAs gratuitas',
        '',
        'Passe as imagens para ver como evitar cada um deles na prática 👉',
        '',
        '💬 Seja sincero: qual desses 5 (de 1 a 5) você já viu acontecer em empresas? Comenta aqui embaixo!',
        '🔗 Mais guias práticos e consultoria no 1º comentário 👇',
        '',
        '#Microsoft365 #M365Empresas #GestaoDeTI #SegurancaCorporativa',
      ].join('\n'),
      firstComment: '📖 Quer revisar o licenciamento, a segurança e reduzir custos do Microsoft 365 na sua empresa? Acesse nossos guias gratuitos:\nhttps://microsoft365empresas.com.br',
    },
    instagram: {
      caption: [
        '⚠️ 5 erros silenciosos no Microsoft 365 que custam caro às empresas (e quase ninguém percebe até dar problema):',
        '',
        'Deslize o carrossel 👉 para conferir o checklist completo:',
        '1️⃣ Licenças "fantasma" de ex-funcionários',
        '2️⃣ O mito do backup eterno na nuvem',
        '3️⃣ Contratos presos no WhatsApp pessoal',
        '4️⃣ O risco jurídico de licenças irregulares',
        '5️⃣ Vazamento de dados em IAs gratuitas',
        '',
        '💬 Comente aqui embaixo o número (1 a 5) que mais acontece nas empresas hoje!',
        '📌 SALVE este post para revisar com sua TI ou financeiro.',
        '📤 ENVIE para um sócio ou gestor que precisa ver esse alerta.',
        '',
        '🔗 Guias gratuitos e consultoria no link da bio (@m365empresas) → microsoft365empresas.com.br',
        '',
        '#Microsoft365 #M365Empresas #GestaoDeTI #SegurancaDaInformacao #MicrosoftTeams #Copilot #LGPD #Empresas',
      ].join('\n'),
    },
    linkedin: {
      text: [
        '⚠️ 5 erros silenciosos no Microsoft 365 que drenam caixa e aumentam riscos nas empresas:',
        '',
        'Grande parte das empresas contrata o Microsoft 365, mas acaba descobrindo tarde demais que pagar pela licença é só metade do caminho.',
        '',
        'No carrossel de hoje, reunimos os 5 gargalos mais comuns em auditorias corporativas:',
        '▸ Licenças ativas de ex-colaboradores (desperdício invisível de 10% a 20%)',
        '▸ Confundir nuvem/OneDrive com backup corporativo',
        '▸ Operação crítica espalhada no WhatsApp pessoal',
        '▸ Exposição jurídica com licenças compartilhadas ou sem nota fiscal',
        '▸ Dados confidenciais colados em ferramentas gratuitas de IA',
        '',
        '👇 Qual desses 5 pontos gera mais dor de cabeça na rotina das empresas que você conhece? Comente o número abaixo!',
        '',
        '🔗 Link para nossos guias e diagnósticos no 1º comentário.',
        '',
        '#Microsoft365 #GestaoDeTI #SegurancaDaInformacao #CloudCorporativa #Compliance',
      ].join('\n'),
      firstComment: '📖 Acesse nossos guias práticos sobre licenciamento NCE, segurança, Teams e Copilot:\nhttps://microsoft365empresas.com.br',
    },
    videoScript: {
      durationSeconds: 30,
      hook0to3s: 'Se a sua empresa usa Microsoft 365, cuidado com 5 erros silenciosos que custam caro.',
      body3to24s: 'Primeiro: pagar licença de funcionário que já saiu. Segundo: achar que OneDrive é backup eterno. Terceiro: negociar contratos no WhatsApp pessoal em vez do Teams. Quarto: usar licença irregular. E quinto: funcionários colando planilhas no ChatGPT gratuito.',
      cta24to30s: 'Salva esse checklist, manda pro seu time de TI e segue a M365 Empresas para os próximos guias!',
    },
  },
};

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const created = await addCustomPost(inauguralPost, { renderImages: true });
  console.log(`✅ Post inaugural criado em modo "${created.status}": ${created.title}`);
  console.log(`   Slides JPEG gerados (${created.media.length}):`);
  created.media.forEach((m) => console.log(`   - ${m.localPath} -> ${m.publicUrl}`));
}
