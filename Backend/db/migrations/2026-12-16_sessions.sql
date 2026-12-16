CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY,
    usuario_id BIGINT NOT NULL,
    perfil VARCHAR(20) NOT NULL CHECK (perfil IN ('PROPRIETARIO','FUNCIONARIO')),
    estabelecimento_id BIGINT,
    token_hash VARCHAR(64) UNIQUE NOT NULL,
    credencial VARCHAR(64) NOT NULL,
    familia_id UUID NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    expira_em TIMESTAMPTZ NOT NULL,
    limite_em TIMESTAMPTZ NOT NULL,
    revogado_em TIMESTAMPTZ,
    CHECK (expira_em <= limite_em),
    CHECK ((perfil = 'FUNCIONARIO') = (estabelecimento_id IS NOT NULL))
);
CREATE INDEX refresh_tokens_usuario ON refresh_tokens (perfil, usuario_id) WHERE revogado_em IS NULL;
CREATE INDEX refresh_tokens_familia ON refresh_tokens (familia_id);
CREATE INDEX refresh_tokens_limite ON refresh_tokens (limite_em);
