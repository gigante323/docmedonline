

## Plan: Notificar Utmify na aprovação manual pelo painel admin

### Problema atual
Quando você aprova manualmente um pedido pelo painel admin, a função `generate-certificate` é chamada para gerar o PDF, mas a notificação para o Utmify **não é disparada**. Atualmente, só o webhook de pagamento automático (`payment-webhook`) envia a notificação ao Utmify.

### Solução
Adicionar uma chamada à função `notify-utmify` dentro da função `generate-certificate`, para que toda vez que um atestado for gerado (seja via webhook ou aprovação manual), o Utmify seja notificado com status `paid`.

### Mudanças

**1. Editar `supabase/functions/generate-certificate/index.ts`**
- Após gerar o PDF e atualizar o pedido para `completed`, adicionar uma chamada interna à função `notify-utmify` com os dados do pedido e status `paid`.
- Usar `fetch` para chamar `${supabaseUrl}/functions/v1/notify-utmify` com o service role key, passando `{ order: orderData, status: "paid" }`.
- Tratar erros silenciosamente (log apenas) para não bloquear a geração do atestado caso o Utmify falhe.

Isso garante que a chave PIX aleatória ou qualquer método de pagamento funcione — basta aprovar no painel e o Utmify será notificado automaticamente.

