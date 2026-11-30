# M365 Empresas — Automação Gratuita de Redes Sociais (R$ 0)

Automação ultraleve em **Node.js + APIs Oficiais + GitHub Actions + Servidor MCP próprio** (sem Docker, sem mensalidades) para alimentar **LinkedIn, Facebook, Instagram e TikTok** diretamente a partir de [microsoft365empresas.com.br](https://microsoft365empresas.com.br/).

## Documentação Inicial
👉 Leia primeiro o passo a passo completo em [docs/GUIA_CONTAS_E_APIS.md](docs/GUIA_CONTAS_E_APIS.md).

## Comandos Principais

```powershell
# 1. Extrair todos os artigos do site (via sitemap.xml)
npm run extract

# 2. Gerar fila de posts + carrosséis visuais JPEG (1080x1350)
npm run generate -- --count=7

# 3. Verificar quais APIs já estão configuradas
npm run check:auth

# 4. Simular publicação sem postar de verdade
npm run publish -- --dry-run

# 5. Publicar o post agendado do dia (após configurar .env)
npm run publish

# 6. Coletar métricas e comentários do dia (salva em reports/)
npm run monitor

# 7. Rodar o servidor MCP local (para conectar em clientes MCP)
npm run mcp
```

## Como conectar o MCP local (substituindo o `upload-post-mcp` de graça)

```json
{
  "mcpServers": {
    "m365-social": {
      "command": "node",
      "args": ["c:/Rede Social MS365empresas/src/mcp/server.js"]
    }
  }
}
```
