# Implantação das sessões do ContIA

## Preparação

- Use dois projetos na Vercel, com raízes `Frontend` e `Backend`. Confirme que o segundo executa o JAR com Java 25 ou o Dockerfile. A origem pública sozinha não identifica o método de build.
- Para homologação, use uma branch isolada do Neon e URLs estáveis de Preview. Substitua os endereços de produção abaixo pelos de homologação nos dois projetos. Use segredos independentes e um destinatário de teste para o SMTP.
- Registre os deployments anteriores dos dois projetos e confirme a possibilidade de restauração no Neon antes da primeira publicação. O login anterior em Bearer exige nova autenticação após a atualização.

## Banco PostgreSQL

Confirme o projeto, a branch e o banco selecionados no Neon SQL Editor. Verifique o estado existente antes de executar qualquer script.

```sql
SELECT current_database(), current_schema(),
       to_regclass('public.proprietarios'), to_regclass('public.funcionarios'),
       to_regclass('public.password_reset_tokens'), to_regclass('public.refresh_tokens'),
       to_regclass('public.auth_limits');
```

1. Banco vazio recebe apenas [o esquema inicial](db/migrations/2026-12-16_schema_inicial.sql). Ele já inclui todas as tabelas desta versão.
2. Banco existente com a versão anterior do ContIA recebe apenas as migrações correspondentes às tabelas ausentes. Para recuperação de senha use [password_reset_tokens](db/migrations/2026-12-01_password_reset_tokens.sql), para sessões use [refresh_tokens](db/migrations/2026-12-16_sessions.sql) e para limites use [auth_limits](db/migrations/2026-12-16_z_auth_limits.sql).
3. Execute cada migração incremental em transação. Se uma tabela já existir com outra estrutura, compare as colunas e os índices antes de prosseguir. Não recrie tabelas que contêm dados.
4. Repita a consulta e valide o cadastro, o login e a renovação na homologação. A aplicação não executa as migrações automaticamente.

## Variáveis na Vercel

| Projeto | Variável | Valor de produção |
|---|---|---|
| Frontend | BACKEND_URL | https://contia-backend-k642.vercel.app |
| Frontend | CONTIA_FRONTEND_URL | https://cont-ia-web.vercel.app |
| Frontend | SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM | Configuração de recuperação de senha |
| Ambos | CONTIA_INTERNAL_API_SECRET | Mesmo segredo aleatório nos dois servidores, com pelo menos 32 caracteres |
| Backend | SPRING_PROFILES_ACTIVE | neon |
| Backend | DB_URL | jdbc:postgresql://HOST-DO-NEON/BANCO |
| Backend | DB_USERNAME, DB_PASSWORD | Credenciais separadas da URL |
| Backend | DB_POOL_SIZE | Opcional, padrão de 4 conexões por instância |
| Backend | CONTIA_JWT_SECRET | Segredo aleatório exclusivo de pelo menos 32 bytes |
| Backend | CONTIA_FRONTEND_ORIGIN, CONTIA_CORS_ALLOWED_ORIGINS | https://cont-ia-web.vercel.app |

Use os nomes dos hosts reais. Para a aplicação, prefira o endpoint com pool do Neon. Não inclua credenciais, parâmetros que enfraqueçam a verificação TLS nem `sslmode=require` na URL JDBC. O perfil Neon configura `verify-full` com a cadeia de confiança do Java. Para migrações use o editor SQL ou a conexão direta.

Mantenha disponíveis as variáveis de sistema da Vercel, incluindo `VERCEL=1`. Não use prefixo `VITE_` para segredos. O build publicado usa `/api` na origem do frontend. Configure exatamente a origem HTTPS canônica, sem caminho. Se houver aliases, redirecione-os à origem canônica antes do login. O proxy valida a origem das escritas, encaminha o IP fornecido pela plataforma com prova interna e evita repassar cookies estranhos à API.

## Publicação e verificação

1. Inclua os novos arquivos Java, SQL, testes, componentes e configurações no controle de versão. Execute `mvnw.cmd package` em Backend com Java 25. Em Frontend execute `npm.cmd ci`, `node --test` e `npm.cmd run build`.
2. Valide os dois deployments de homologação juntos. Verifique a comunicação entre os projetos caso o Preview tenha proteção de acesso.
3. Após validar as migrações de produção, publique o backend e em seguida o frontend em uma janela coordenada. Mudanças de variáveis requerem novo deployment. Atualize também o PWA instalado.
4. Entre com contas de teste de proprietário e funcionário. Verifique o escopo do estabelecimento, o painel e a restrição de acesso do funcionário. Confira os dois Set-Cookie separados, sem registros de credenciais nos logs. Nunca compartilhe os valores.
5. Espere mais de dois minutos e abra uma tela protegida em duas abas. A renovação deve retornar 204 e a leitura seguinte deve funcionar. Teste logout, logout global, redefinição por e-mail e desativação de funcionário. Confira o HTTP 429 e Retry-After em homologação.
6. Monitore erros 401, 403, 429 e 5xx, latência e conexões Neon. Se houver regressão, restaure os dois deployments anteriores com suas configurações compatíveis. Preserve as tabelas aditivas. Em caso de revogação necessária, invalide as sessões afetadas antes de voltar à nova versão. Não confie no rollback de código para restaurar ou revogar dados.

## Contrato e limites

As escritas usam `X-Contia: 1`. O navegador recebe cookies HttpOnly, Secure e SameSite=Lax, sem tokens no JSON. O JWT vale até 120 segundos no caminho `/api`. O refresh opaco vale até 7 dias com limite absoluto de 30 dias e caminho `/api/auth/refresh`. Só o hash do refresh é persistido.

- `GET /api/auth/me` valida o JWT. Falha de transporte permite uma repetição da consulta.
- `POST /api/auth/refresh` gira os dois cookies. O mesmo `X-Refresh-Id` e o mesmo token anterior podem recuperar o sucessor ativo por até 30 segundos. Reutilização com outro identificador ou fora da janela revoga a família. O navegador persiste temporariamente o identificador da operação, sem o valor do cookie.
- `POST /api/auth/refresh/logout` encerra a família atual mesmo com o acesso expirado. A rota anterior `/api/auth/logout` foi substituída para restringir o caminho do cookie.
- `POST /api/auth/logout-all` exige acesso válido e revoga as renovações do perfil em todos os dispositivos. Uma cópia do JWT pode valer por até dois minutos após o logout. Senha e situação do funcionário são conferidas a cada acesso.

| Operação | Limite por janela |
|---|---|
| Login | 5 tentativas por conta e perfil em 15 minutos, zeradas com sucesso, e 100 chamadas por IP em 15 minutos |
| Cadastro | 5 por IP por hora |
| Solicitação de recuperação | 3 por e-mail e 30 por IP em 30 minutos |
| Confirmação de senha | 30 por IP em 15 minutos |
| Renovação | 10 por família e 180 por IP por minuto |

Os contadores compartilhados usam chaves HMAC. A tentativa de proprietário anterior ao login de funcionário consome uma chamada do limite por IP. A limpeza é acionada pelo tráfego de login e renovação, no máximo uma vez a cada cinco minutos por instância. Processa lotes de até 2.000 registros de refresh após o limite da família, 1.000 contadores vencidos há mais de uma hora e 1.000 tokens de recuperação vencidos. Sem tráfego os registros vencidos podem permanecer no banco, sem recuperar validade.
