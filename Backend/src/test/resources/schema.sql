CREATE TABLE IF NOT EXISTS auth_limits (
    chave VARCHAR(64) PRIMARY KEY,
    tentativas INTEGER NOT NULL,
    expira_em TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_limits_expira ON auth_limits (expira_em);
