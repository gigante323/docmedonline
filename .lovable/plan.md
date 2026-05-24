## Objetivo

Hoje o atestado (PDF + QR code de validação) só é gerado **depois** que o pagamento é confirmado (via `analyze-receipt` quando a IA valida o comprovante, ou via `payment-webhook`). Você quer que o PDF e o QR code sejam gerados **assim que o cliente finaliza o formulário**, mesmo com o pedido ainda `pending`.

## ⚠️ Aviso importante antes de prosseguir

Esta mudança remove a barreira "pagamento → atestado". Na prática:

- Qualquer pessoa que preencher o formulário recebe o PDF válido sem pagar.
- O endpoint público `/validar/<id>` vai retornar o atestado como válido mesmo sem pagamento confirmado.
- A função `analyze-receipt` (validação de comprovante por IA) deixa de ser a porta de entrada para liberar o documento.

Se a intenção é só **mostrar uma prévia/QR code antes do pagamento** mas manter o atestado oficial bloqueado até pagar, o plano seria diferente. Confirme antes de eu implementar.

## Plano (assumindo geração total no momento da criação)

### 1. Disparar `generate-certificate` logo após o insert do pedido
Em `src/pages/Formulario.tsx` (linha ~457), após o `supabase.from("orders").insert(...)` retornar sucesso:

- Chamar `supabase.functions.invoke("generate-certificate", { body: { orderId } })`.
- Aguardar a resposta (ou disparar em background com `void`), e em seguida redirecionar para a tela de pagamento já com o `pdf_url` populado.
- Tratar falha de geração com toast, sem bloquear o fluxo de pagamento.

### 2. Ajustar a tela de pagamento / pós-pedido
- A tela atual de "envie o comprovante para liberar" continua existindo (para você acompanhar quem pagou), mas o link/QR do atestado já fica disponível assim que o PDF é gerado.
- Mostrar o link/botão de download do atestado e o QR code de `/validar/<id>` na própria tela de confirmação.

### 3. Validação pública (`/validar/<id>`)
- Não precisa mudar nada na função `order-lookup`: como o `pdf_url` já estará preenchido, a página de validação vai exibir o atestado normalmente para qualquer status (`pending` incluso).
- Opcional: remover qualquer mensagem do tipo "aguardando pagamento" da página pública.

### 4. Fluxos existentes que continuam funcionando
- `analyze-receipt` e `payment-webhook` continuam atualizando `status = paid` quando o pagamento é confirmado — apenas não são mais responsáveis por gerar o PDF (já estará gerado). A chamada redundante a `generate-certificate` nessas funções pode ser mantida como no-op (a função sobrescreveria o mesmo PDF) ou removida.

### 5. Painel admin
- Nenhuma mudança obrigatória: pedidos `pending` passam a aparecer já com `pdf_url`. Os botões manuais de gerar/regerar continuam.

## Detalhes técnicos
- Arquivos alterados:
  - `src/pages/Formulario.tsx` — invocar `generate-certificate` após criar o pedido.
  - (opcional) `supabase/functions/analyze-receipt/index.ts` e `supabase/functions/payment-webhook/index.ts` — remover a chamada redundante a `generate-certificate`.
  - (opcional) tela de confirmação/pagamento — exibir link do PDF + QR já no carregamento.
- Sem migrations: nenhum schema novo é necessário.
- Sem mudanças em RLS: a policy pública de `/validar` (via `order-lookup`) já funciona para qualquer status.

## Confirme antes de eu implementar
1. Mantém **geração imediata para todos** (risco: atestado grátis sem pagar)? Ou prefere uma versão que gera só uma prévia "AGUARDANDO PAGAMENTO" e libera o oficial após o Pix?
2. Posso remover a chamada duplicada em `analyze-receipt` e `payment-webhook`, ou prefere deixar como fallback?
