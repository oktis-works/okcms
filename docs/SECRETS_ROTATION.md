# Rotação de Secrets — OkCMS

## Secrets que devem ser rotacionados periodicamente

| Variável | Uso | Quando rotacionar |
|----------|-----|-------------------|
| `JWT_SECRET` | Assinatura de tokens de acesso | A cada 90 dias, ou imediatamente após suspeita de vazamento |
| `ADMIN_JWT_SECRET` | Assinatura de tokens do admin | A cada 90 dias |
| `CSRF_SECRET` | Chave de proteção CSRF | A cada 90 dias |
| `WEBHOOK_SECRET` | Assinatura de webhooks | A cada 90 dias |
| `S3_SECRET_ACCESS_KEY` / `R2_SECRET_ACCESS_KEY` / credenciais de storage | Acesso a buckets | A cada 90 dias |
| `SMTP_PASS` / `RESEND_API_KEY` | Envio de e-mail | A cada 90 dias |

## Procedimento de rotação

1. Gere um novo valor (ex.: `openssl rand -base64 32`).
2. Adicione o novo valor ao `.env` com um sufixo de versão (ex.: `JWT_SECRET_V2`).
3. Faça deploy com ambas as versões presentes (antiga e nova).
4. O servidor aceita tokens assinados com qualquer versão ativa durante a janela de sobreposição.
5. Após confirmar que nenhum cliente depende da versão antiga, remova-a e mantenha apenas a atual.
6. Nunca commite secrets no git. Use `.env` (não versionado) ou um gerenciador de secrets (AWS Secrets Manager, GCP Secret Manager, Vault, etc.).

## Em produção

O servidor se recusa a inicializar sem `JWT_SECRET`, `CSRF_SECRET` e `WEBHOOK_SECRET` definidos com valores não-padrão. Valores como `generate-with-openssl-rand-base64-32` são apenas placeholders de desenvolvimento.
