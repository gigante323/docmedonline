## Objetivo

Quando o cliente selecionar o hospital/clínica na etapa 7 e clicar em "Próximo", o sistema deve:
1. Criar o pedido no banco (status `pending`).
2. Gerar imediatamente um PDF do atestado **com marca d'água "PRÉVIA — AGUARDANDO PAGAMENTO"**.
3. Exibir essa prévia na etapa 8 (no lugar do modelo estático atual) para o cliente conferir os próprios dados antes de pagar.
4. Após o pagamento confirmado, gerar/sobrescrever o PDF oficial **sem** marca d'água (fluxo atual já faz isso via `analyze-receipt` / `payment-webhook`).

## ⚠️ Confirmação necessária antes de implementar

O documento `AGENTS.md` proíbe alterações em `supabase/functions/` sem instrução explícita do proprietário. Esta mudança **exige** editar `supabase/functions/generate-certificate/index.ts` para aceitar o modo `preview` e desenhar a marca d'água. Confirme que está autorizando essa edição.

## Plano

### 1. `supabase/functions/generate-certificate/index.ts`
- Aceitar novo parâmetro opcional `preview: boolean` no body.
- Quando `preview === true`:
  - Desenhar marca d'água diagonal em cada página: texto "PRÉVIA - AGUARDANDO PAGAMENTO", cinza claro com transparência (~25% opacity), rotacionada ~45°, centralizada e repetida.
  - Salvar o arquivo em `preview_${orderId}.pdf` no bucket `certificates`.
  - **Não** atualizar `orders.pdf_url` (mantém vazio até pagamento).
  - **Não** disparar e-mail de "atestado pronto" nem `notify-utmify`.
  - Retornar `{ previewUrl }`.
- Quando `preview` não enviado/`false`: comportamento atual (PDF oficial, atualiza `pdf_url`, dispara e-mails). Se já existir um `preview_*.pdf`, opcionalmente removê-lo.

### 2. `src/pages/Formulario.tsx`
- **Mover a criação do pedido** da etapa 10 para o clique de "Próximo" da etapa 7 (após `UnidadeMedicaStep`).
  - Reaproveitar a lógica de dedupe já existente (`last_order` em `sessionStorage` por `cpf|dataInicio`).
  - Após `insert` em `orders`, chamar `supabase.functions.invoke("generate-certificate", { body: { orderId, preview: true } })` e guardar `previewUrl` em state + `sessionStorage`.
  - Exibir um loader enquanto a prévia é gerada para não travar a UX (transição 7 → 8 prossegue, mas etapa 8 mostra spinner até `previewUrl` chegar).
- **Etapa 8 (`Modelo do Atestado`)**: substituir a imagem `modeloAtestadoImg` por um `<iframe>` (ou `<embed>`) carregando `previewUrl`, com altura responsiva e fallback (link "Abrir em nova aba"). Manter o texto explicativo curto acima.
- **Etapa 10 (`Finalizar Pagamento`)**: remover a criação do pedido daqui (já foi criado na etapa 7). O botão passa apenas a redirecionar para `/pagamento` com o `orderId` salvo. Mantém limpeza de `form_step`/`form_data`.
- Se o cliente voltar e mudar a data de início → dedupe key muda → cria novo pedido e nova prévia (comportamento já existente).

### 3. `src/pages/Pagamento.tsx` e fluxos pós-pagamento
- Sem mudanças. O fluxo atual (analyze-receipt e payment-webhook) continua chamando `generate-certificate` sem `preview`, o que gera o PDF oficial limpo e popula `orders.pdf_url`.

### 4. Validação pública `/validar/<id>`
- Sem mudanças. Como `pdf_url` só é preenchido após o pagamento, a validação pública continua exibindo apenas o atestado oficial (a prévia fica num arquivo separado, fora do `pdf_url`).

## Detalhes técnicos
- Arquivos alterados:
  - `supabase/functions/generate-certificate/index.ts` (novo modo `preview`)
  - `src/pages/Formulario.tsx` (mover insert + invoke preview, trocar etapa 8 por iframe)
- Sem migrations.
- Sem mudanças em RLS, triggers ou policies.
- Bucket `certificates` já é público — a URL da prévia funciona sem signed URL.

## Confirme antes de implementar
1. Autoriza a edição da edge function `generate-certificate` (apesar da restrição em `AGENTS.md`)?
2. Texto da marca d'água: **"PRÉVIA - AGUARDANDO PAGAMENTO"** está bom, ou prefere outro (ex.: "AMOSTRA", "NÃO VÁLIDO SEM PAGAMENTO")?
3. Tudo bem se a prévia ficar acessível por URL pública direta (qualquer um com o link vê), já que o bucket `certificates` é público?
