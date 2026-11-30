# Guia Prático: Criação das 4 Redes Sociais e Chaves de API (Custo R$ 0)

> **Projeto:** Redes Sociais M365 Empresas (Imperium I.T.)  
> **Redes:** LinkedIn, Facebook, Instagram e TikTok  
> **Arquitetura:** Node.js local + GitHub Actions + APIs Oficiais (100% gratuito, sem Docker)

---

## 1. Antes de Criar Qualquer Conta: Identidade Segura (Anti-Bloqueio)

Como o site [microsoft365empresas.com.br](https://microsoft365empresas.com.br/) pertence à **Imperium I.T.** (revendedor/parceiro autorizado Microsoft), siga estas regras para **nunca sofrer bloqueio por marca registrada da Microsoft**:

* **NUNCA use** o nome apenas `"Microsoft 365 Empresas"` ou o logotipo oficial de 4 quadrados da Microsoft como foto de perfil.
* **USE um padrão seguro e padronizado nas 4 redes:**
  * **Nome de exibição:** `M365 Empresas | Imperium I.T.`
  * **`@username` sugerido (tente manter igual nas 4 redes):** `@m365empresas` *(alternativas: `@m365.empresas` ou `@m365imperiumit`)*
  * **Foto de perfil:** Logotipo próprio do portal `microsoft365empresas.com.br/images/logo.png` (fundo `#0A64E0` ou branco com alto contraste).
  * **Bio pronta para copiar e colar:**
    > 💼 Licenciamento corporativo, segurança e produtividade em nuvem  
    > ✅ Parceiro Autorizado Microsoft • por Imperium I.T.  
    > 🔒 Guias práticos de M365, Teams, Copilot, Intune e NCE  
    > 👇 Artigos e consultoria:  
    > https://microsoft365empresas.com.br
  * **E-mail corporativo único:** use um e-mail dedicado da empresa (ex.: `social@microsoft365empresas.com.br` ou `marketing@imperiumit.com.br`) e ative **autenticação em 2 fatores (2FA)** em todas as 4 contas.

---

## 2. Checklist de Criação das 4 Contas (Faça nesta Ordem!)

### Passo A — Facebook (Página Comercial) + Meta Business Suite
1. Acesse [facebook.com/pages/create](https://www.facebook.com/pages/create) usando um perfil pessoal real (seu ou de um sócio).
2. Crie a Página com nome **`M365 Empresas | Imperium I.T.`**, categoria **Serviços de tecnologia da informação / Consultoria de TI**.
3. Preencha site (`https://microsoft365empresas.com.br`), telefone/WhatsApp comercial (`+55 31 3568-5408`), foto de perfil, capa e bio.
4. Acesse [business.facebook.com](https://business.facebook.com/) (**Meta Business Suite**), crie/selecione o **Portfólio Empresarial** da **Imperium I.T.** e confirme que a Página está dentro dele.

### Passo B — Instagram (Conta Profissional vinculada ao Facebook)
1. Crie a conta no Instagram com o `@username` escolhido (ex.: `@m365empresas`) e o e-mail corporativo.
2. No app/site do Instagram, vá em **Configurações → Tipo de conta e ferramentas → Mudar para conta profissional → Empresa** *(obrigatório para qualquer API publicar e ler métricas!)*.
3. Preencha nome, bio, categoria (Serviços de TI) e link do site.
4. **Passo OBRIGATÓRIO:** No **Meta Business Suite** → **Configurações do Negócio → Contas → Contas do Instagram**, clique em **Adicionar** e **vincule o Instagram à Página do Facebook** criada no Passo A.

### Passo C — LinkedIn (Company Page)
1. Usando um perfil pessoal ativo no LinkedIn (com histórico real — contas pessoais recém-criadas às vezes são bloqueadas para criar páginas), acesse [linkedin.com/company/setup/new](https://www.linkedin.com/company/setup/new/).
2. Selecione **Empresa** e crie a página **`M365 Empresas | Imperium I.T.`**.
3. Configure URL personalizada (`linkedin.com/company/m365empresas`), logotipo, capa, descrição, setor (**Serviços de TI e Consultoria de TI**) e site `https://microsoft365empresas.com.br`.
4. Garanta que seu perfil pessoal conste como **Superadministrador** da página.

### Passo D — TikTok (Conta Corporativa / Criador)
1. Crie a conta no TikTok com o mesmo `@username` (`@m365empresas`) e e-mail corporativo.
2. **Dica estratégica importante (Conta Business vs. Conta Pessoal/Creator):**
   * **Conta Business:** libera link clicável na bio mais cedo (ou com verificação comercial/CNPJ), mas só permite músicas comerciais livres de direitos.
   * **Conta Pessoal/Creator:** permite usar áudios virais em alta, mas só libera link clicável na bio após 1.000 seguidores.
   * **Recomendação para B2B:** comece como **Conta Business** (cadastrando o CNPJ da Imperium I.T.) para ter link direto para o site e foco em carrosséis educativos de alto impacto.
3. Configure foto, bio e ative a conta como **Pública**.

---

## 3. Configuração das Chaves Gratuitas de API (R$ 0)

> **Importante:** Só faça esta etapa **depois** de criar as 4 contas acima. Todas as APIs abaixo são **oficiais e 100% gratuitas**.

### 3.1. Meta for Developers (Facebook + Instagram em uma única API)
1. Acesse [developers.facebook.com](https://developers.facebook.com/) e clique em **Meus aplicativos → Criar aplicativo**.
2. Escolha o caso de uso **Outro** → tipo **Empresa (Business)**, dê o nome `M365 Social Automation` e vincule ao Portfólio Empresarial da **Imperium I.T.**.
3. Adicione os produtos: **Instagram Graph API** e **Facebook Login for Business**.
4. Gere um **System User Token (Token Permanente de Usuário do Sistema)** dentro do **Meta Business Suite → Configurações do Negócio → Usuários → Usuários do Sistema**:
   * Crie um usuário do sistema `m365-bot` (função **Administrador**).
   * Clique em **Atribuir ativos** e dê controle total da **Página do Facebook** e da **Conta do Instagram**.
   * Clique em **Gerar novo token** selecionando o app criado e as permissões:
     * `pages_show_list`
     * `pages_read_engagement`
     * `pages_manage_posts`
     * `pages_manage_engagement`
     * `instagram_basic`
     * `instagram_content_publish`
     * `instagram_manage_comments`
     * `instagram_manage_insights`
   * Escolha expiração **Nunca** (Never) e guarde o token com segurança!
5. Descubra seus IDs (o nosso script `npm run check:auth` ajuda a validar tudo):
   * `META_ACCESS_TOKEN` (o token gerado acima)
   * `META_FACEBOOK_PAGE_ID` (ID da Página do Facebook)
   * `META_INSTAGRAM_ACCOUNT_ID` (ID da Conta Instagram Business vinculada)

### 3.2. LinkedIn Developers (Company Page)
1. Acesse [linkedin.com/developers/apps](https://www.linkedin.com/developers/apps) → **Create app**.
2. Nome: `M365 Social Automation` e **vincule à Company Page** recém-criada (`M365 Empresas | Imperium I.T.`).
3. Na aba **Settings**, clique em **Verify** para confirmar a propriedade da Company Page (como você é Super Admin, é instantâneo).
4. Na aba **Products**, solicite acesso gratuito a:
   * **Community Management API** *(é o produto que libera `w_organization_social`, `r_organization_social` e `rw_organization_admin` para postar e ler métricas/comentários da Company Page — o nível Development já atende a sua própria página! Costuma levar de 2 a 5 dias úteis para aprovação gratuita).*
5. Na aba **Auth**, adicione como Redirect URL: `http://localhost:3456/callback/linkedin`.
6. Guarde:
   * `LINKEDIN_CLIENT_ID`
   * `LINKEDIN_CLIENT_SECRET`
   * `LINKEDIN_ORGANIZATION_ID` (o número no endereço da sua Company Page, ex.: `12345678`)
   * Depois da aprovação, rode `npm run auth:linkedin` localmente uma única vez para gerar `LINKEDIN_ACCESS_TOKEN` e `LINKEDIN_REFRESH_TOKEN`.

### 3.3. TikTok for Developers (Content Posting API — Carrosséis de Fotos e Vídeos)
1. Acesse [developers.tiktok.com](https://developers.tiktok.com/) → **Manage apps → Connect a new app**.
2. Nome: `M365 Social Automation`. Informe os links já existentes do seu site:
   * **Terms of Service:** `https://microsoft365empresas.com.br/termos-de-uso`
   * **Privacy Policy:** `https://microsoft365empresas.com.br/politica-de-privacidade`
3. Adicione os produtos gratuitos:
   * **Login Kit**
   * **Content Posting API** (marque *Direct Post* e *Photo/Video upload*)
4. Adicione a Redirect URI: `http://localhost:3456/callback/tiktok`.
5. **Atenção à regra oficial do TikTok (App não auditado vs. Auditado):**
   * **Imediatamente (sem auditoria):** configuramos `TIKTOK_POST_MODE=MEDIA_UPLOAD` — o robô envia o carrossel pronto em JPEG automaticamente para a **Caixa de Rascunhos (Inbox)** do app TikTok no seu celular. Você recebe a notificação, opcionalmente escolhe uma música em alta e toca em **Publicar** (1 clique!).
   * **Publicação 100% automática pública (`DIRECT_POST`):** basta submeter o app para a **auditoria gratuita do TikTok** (enviar vídeo curto demonstrando o fluxo). Após aprovado, basta trocar `TIKTOK_POST_MODE=DIRECT_POST` no `.env` / GitHub Secrets!
6. Guarde:
   * `TIKTOK_CLIENT_KEY`
   * `TIKTOK_CLIENT_SECRET`
   * `TIKTOK_ACCESS_TOKEN` e `TIKTOK_REFRESH_TOKEN` (gerados via `npm run auth:tiktok`).

---

## 4. Hospedagem Gratuita de Imagens e Automação 24/7 (GitHub Free — R$ 0)

As APIs do **Instagram** e do **TikTok** exigem que as imagens dos carrosséis estejam em uma **URL pública HTTPS** no momento da publicação. Como resolvemos isso com **R$ 0** e sem precisar de servidor:

1. Crie uma conta gratuita no [github.com](https://github.com/) (se ainda não tiver) e crie um repositório **privado** (ex.: `m365-social-automation`) para o código/tokens + um repositório **público** simples ou **GitHub Pages** apenas para servir os arquivos de mídia gerados (ex.: `https://<seu-usuario>.github.io/m365-media/posts/...jpg`), **OU** use uma pasta pública no servidor do próprio site `microsoft365empresas.com.br/social-media/`.
2. No repositório do projeto no GitHub, vá em **Settings → Secrets and variables → Actions → New repository secret** e cadastre as mesmas variáveis do arquivo `.env.example`.
3. Os workflows já prontos em `.github/workflows/`:
   * `daily-publish.yml`: roda todo dia automaticamente às **09:00 (horário de Brasília)**, mesmo com seu notebook desligado, publicando o conteúdo agendado do dia nas 4 redes.
   * `daily-monitor.yml`: roda todo dia às **19:00 (horário de Brasília)**, coleta métricas (alcance, curtidas, comentários) e gera o relatório diário em `reports/`.

---

## 5. Resumo Rápido do que Fazer Hoje

- [ ] Criar Página do Facebook + configurar no Meta Business Suite
- [ ] Criar Instagram, mudar para **Empresa** e vincular à Página do Facebook
- [ ] Criar Company Page no LinkedIn
- [ ] Criar conta no TikTok (Business)
- [ ] Criar App gratuito no Meta for Developers (gera token na hora!)
- [ ] Criar App gratuito no LinkedIn Developers e solicitar **Community Management API** *(faça o quanto antes pois leva alguns dias para aprovar)*
- [ ] Criar App gratuito no TikTok for Developers (Login Kit + Content Posting API)
- [ ] Criar repositório no GitHub para ativar o agendamento 24/7 gratuito
