# Corrigir cobranças PIX duplicadas no FreePay

## Causa

A função `create-payment` chama o FreePay toda vez que é invocada, sem checar se o pedido já tem PIX gerado. O frontend (`Pagamento.tsx`) invoca várias vezes pro mesmo `orderId`:

- React StrictMode roda o `useEffect` 2x em dev.
- Refresh da página ou abrir em outra aba esvazia o `sessionStorage` e dispara nova cobrança.
- Voltar/avançar no navegador remonta a tela.

Resultado: 1 pedido = N transações criadas no gateway.

## Correção

### 1. Banco — já aplicada

Adicionadas 4 colunas em `orders` pra persistir o PIX gerado:
- `pix_copy_paste`
- `pix_qr_code_base64`
- `pix_transaction_id`
- `pix_generated_at`

### 2. `supabase/functions/create-payment/index.ts` — tornar idempotente

Antes de chamar o FreePay:

- Se `order.status = 'paid'` → retorna 409 (não gera cobrança).
- Se `order.pix_copy_paste` já existe **e** `pix_generated_at` é mais recente que 25 minutos (TTL típico do PIX) → retorna o mesmo PIX, sem chamar o gateway.
- Caso contrário → cria cobrança nova no FreePay e **grava** `pix_copy_paste`, `pix_qr_code_base64`, `pix_transaction_id`, `pix_generated_at` na linha do pedido junto com o `update` de status que já existe.

### 3. `src/pages/Pagamento.tsx` — manter, mas simplificar

O `sessionStorage["pix_cache"]` continua útil como cache rápido na mesma aba, mas o servidor agora é a fonte da verdade — refresh ou nova aba vão receber o mesmo PIX, não um novo.

## Sem mudanças em

- Fluxo do cliente
- Webhook do FreePay
- Geração de PDF / fluxo pós-pagamento
- Outras edge functions

## Aprovar?

Confirma que posso aplicar a mudança na `create-payment`.
