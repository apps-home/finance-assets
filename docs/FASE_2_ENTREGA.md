# Fase 2 — Checklist de Entrega

Análise qualitativa de ações BR com o Hermes Agent. Tudo o que falta fazer antes de commitar.

## 1. Configuração do Hermes na VM Oracle

- [ ] `API_SERVER_ENABLED=true` no `.env` do Hermes
- [ ] `API_SERVER_KEY=<chave forte nova>` (gere uma)
- [ ] `API_SERVER_HOST=0.0.0.0` no `.env`
- [ ] **SEM `ports: ['8642:8642']`** no docker-compose (nenhuma publicação)
- [ ] Container na `public_network`
- [ ] Toolsets da plataforma `api_server` restritos a busca e leitura na web (sem terminal)
- [ ] Reiniciar o container do Hermes
- [ ] Testar: `curl -H 'Authorization: Bearer <KEY>' http://localhost:8642/v1/runs -X POST -H 'Content-Type: application/json' -d '{"input": "teste"}'` (deve responder com `run_id`)

## 2. GitHub secrets e variáveis (apps-home/finance-assets)

- [ ] Secret `HERMES_API_KEY` = a mesma chave do passo 1
- [ ] Variable `HERMES_API_URL` = `http://hermes:8642` (nome do container na rede Docker)
- [ ] _(Opcionais)_ Variable `HERMES_MODEL` e `HERMES_PROVIDER` (deixar em branco se não quiser fixar)
- [ ] Adicionar as três ao `.env.example` do service

## 3. Novu — workflow `stock-insight-ready`

- [ ] Criar novo workflow com ID `stock-insight-ready`
- [ ] Um passo In-App:
  - Assunto: `Análise de {{payload.ticker}} {{payload.statusLabel}}`
  - Corpo: `A análise de {{payload.ticker}} está {{payload.statusLabel}}.` (ou texto similar)
  - Redirecionamento: `{{payload.url}}`
- [ ] Salvar e publicar

## 4. OpenBot — regenerar secret

- [ ] A signing secret do print ficou exposta aqui na conversa
- [ ] Gere uma nova secret no painel do OpenBot
- [ ] Atualize o workflow se for usar aquele endpoint
- [ ] _(Ou)_ apague a rotina do webhook se não for usar

## 5. Migration do banco (Neon de testes)

- [ ] `pnpm --filter @lib/finance-assets-db migrate:deploy`
- [ ] Conferir a tabela `stock_insights` foi criada: `node ~/.claude/scripts/neon-sql.mjs --db finance "SELECT * FROM \"finance-assets\".stock_insights LIMIT 1;"` (deve responder `0 rows` ou coluna vazia)

## 6. Verificação final

- [ ] `pnpm --filter api test` — todos os testes passando (533)
- [ ] `pnpm --filter api check` — sem erros de Biome
- [ ] `npx --no-install tsc --noEmit -p apps/service/tsconfig.json --ignoreDeprecations 6.0` — sem erros de tipo
- [ ] `pnpm --filter web typecheck` — web sem erros
- [ ] `pnpm check-versions` — pode falhar no `dotenv`, mas já falhava (ignorar)

## 7. Commits (ordem: lib primeiro, app depois, sem "deploy")

- [ ] **Submódulo da lib (`packages/lib-finance-assets-db`)**
  ```bash
  cd packages/lib-finance-assets-db
  git add -A
  git commit -m "feat: add stock fundamentals and insights schema"
  git push
  ```

- [ ] **Repositório principal — Fase 1**
  ```bash
  git add -A
  git commit -m "feat: add fundamental stock screening"
  ```
  _(Inclui: Fundamentus provider, Yahoo CAGR, avisos de DY e CAGR, tabelas, e tudo do backend/web)_

- [ ] **Repositório principal — Fase 2**
  ```bash
  git add -A
  git commit -m "feat: add qualitative stock insights via Hermes agent"
  ```
  _(Inclui: Hermes gateway, consumer da fila, StockInsightSection, hooks e rotas)_

- [ ] **Push de ambos os commits**
  ```bash
  git push origin main
  ```

---

## Teste ponta a ponta (opcional, antes de commitar)

1. Túnel até o Hermes (sem publicar porta):
   ```bash
   ssh -L 8642:<container>:8642 user@vm
   ```

2. `.env` local do service: `HERMES_API_URL=http://localhost:8642` e `HERMES_API_KEY=<key>`

3. No navegador em `/analysis?acao=WEGE3`: pedir análise de WEGE3, GRND3 (aviso de DY) e um banco

4. Conferir:
   - Resultado aparece na tela após alguns segundos
   - Novu envia aviso
   - Segunda vez que abre a mesma ação, o resultado vem do cache (data mais antiga)
