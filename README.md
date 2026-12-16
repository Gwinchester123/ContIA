# ContIA

O repositório está dividido em dois projetos independentes:

- [Frontend](./Frontend/README.md): React e Vite; configure a raiz do projeto Vercel como `Frontend`.
- `Backend`: API Spring Boot/Java 25; implante em um provedor que ofereça suporte a Java ou Docker. O projeto do backend precisa executar o JAR ou o Dockerfile. Veja o [guia de implantação das sessões](Backend/SESSOES.md).

## Desenvolvimento local

Crie um banco PostgreSQL chamado `contia` e inicialize as tabelas a partir de um banco vazio:

```powershell
Set-Location Backend
psql -U postgres -d contia -f .\db\migrations\2026-12-16_schema_inicial.sql
```

O comando solicita a senha do usuário `postgres`. Em seguida, copie `Backend/.env.example` para `Backend/.env` e preencha `DB_PASSWORD` com essa senha e configure `CONTIA_JWT_SECRET` com pelo menos 32 bytes aleatórios. A migration inicial representa o schema atual completo; em um banco novo, não execute também as migrations históricas de novembro e dezembro, pois elas já estão incorporadas nela.

Inicie o backend em um terminal PowerShell:

```powershell
Set-Location Backend
.\mvnw.cmd spring-boot:run
```

Inicie o frontend em outro terminal:

```powershell
Set-Location Frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

O frontend usa `http://localhost:8080/api` por padrão em desenvolvimento. Ajuste `VITE_API_BASE_URL` no `Frontend/.env.local` se necessário.

## Implantação independente

### Frontend na Vercel

Crie um projeto Vercel apontando para este repositório e defina **Root Directory** como `Frontend`. O projeto usa `npm run build`, gera os arquivos em `dist/` e inclui a função `api/proxy.js` para encaminhar as chamadas de API.

Defina a variável `BACKEND_URL` nos ambientes Vercel necessários como a origem HTTPS do backend, sem `/api` no final (por exemplo, `https://contia-api.exemplo.com`). Não configure `VITE_API_BASE_URL` na Vercel.

Consulte o [guia de sessões](Backend/SESSOES.md) antes de atualizar um banco existente ou publicar os dois projetos.

### Backend em provedor com suporte a Java

Implante o projeto da pasta `Backend` em um serviço com Java 25 ou Docker. O [Dockerfile](./Backend/Dockerfile) pode ser usado com `Backend` como contexto de build. Configure:

- `SPRING_PROFILES_ACTIVE=neon`
- `DB_URL`, `DB_USERNAME` e `DB_PASSWORD` para o PostgreSQL
- `CONTIA_JWT_SECRET` com pelo menos 32 caracteres aleatórios

O serviço lê a porta atribuída pelo provedor por meio de `PORT` (padrão `8080`). O exemplo das variáveis de banco está em `Backend/.env.example`; localmente, a aplicação carrega opcionalmente `Backend/.env` quando iniciada com `Backend` como diretório de trabalho. Na hospedagem, configure as variáveis diretamente no provedor. Não salve credenciais em arquivos versionados.

O perfil `neon`, em `Backend/src/main/resources/application-neon.properties`, exige um schema já criado e usa `spring.jpa.hibernate.ddl-auto=validate`; a aplicação não executa migrações automaticamente. Para um banco Neon vazio, aplique a migration inicial `Backend/db/migrations/2026-12-16_schema_inicial.sql` uma vez antes de iniciar o serviço. Ela representa o schema atual completo; não aplique também as migrations históricas de novembro e dezembro nesse banco novo. Para bancos já existentes, continue aplicando somente as migrations incrementais pertinentes. O backend carrega opcionalmente `Backend/.env` quando iniciado com `Backend` como diretório de trabalho. Os scripts SQL disponíveis estão em `Backend/db/migrations`.

### Recuperação de senha

Em bancos anteriores à recuperação de senha, se a tabela `password_reset_tokens` ainda não existir, aplique `Backend/db/migrations/2026-12-01_password_reset_tokens.sql` no banco PostgreSQL. O fluxo cobre as contas de proprietários e funcionários.

No backend e no projeto Frontend/Vercel, configure o mesmo segredo aleatório de pelo menos 32 caracteres em `CONTIA_INTERNAL_API_SECRET`. No projeto Frontend/Vercel, configure também `CONTIA_FRONTEND_URL` com a URL pública do app e as credenciais SMTP `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` e `SMTP_FROM`. Não use o prefixo `VITE_` nessas variáveis: elas são segredos usados apenas no servidor. O `BACKEND_URL` existente continua sendo necessário.

Para desenvolvimento local, configure as variáveis SMTP e a URL no `Frontend/.env` ou `Frontend/.env.local` (o modelo está em `Frontend/.env.example`). Defina o mesmo `CONTIA_INTERNAL_API_SECRET` em ambos os arquivos `.env`. Para Gmail, crie uma Senha de app com a verificação em duas etapas ativada e coloque-a em `SMTP_PASS`; não use a senha normal da conta. O link enviado expira em 30 minutos e pode ser usado uma única vez.
