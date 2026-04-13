

## Plan: Analisar PDFs automaticamente (não enviar para aprovação manual)

### Problema
Atualmente, quando um PDF é enviado como comprovante, o código pula a análise da IA e envia direto para "aprovação manual" (linhas 43-55 do `analyze-receipt`). Isso significa que PDFs com "agendamento" não são rejeitados automaticamente.

### Solução
Remover o bypass de PDFs na edge function `analyze-receipt`. Todos os comprovantes (imagem ou PDF) passarão pela análise da IA. O Gemini aceita URLs de PDF/imagem igualmente via `image_url`.

### Mudança

**`supabase/functions/analyze-receipt/index.ts`**
- Remover o bloco que verifica `isImage` e pula PDFs (linhas 43-55)
- Todos os arquivos (imagem e PDF) serão analisados pela IA com as mesmas regras: verificar valor, detectar agendamento, e aprovar/rejeitar automaticamente
- Manter o fallback para aprovação manual apenas quando a IA não consegue analisar de jeito nenhum

