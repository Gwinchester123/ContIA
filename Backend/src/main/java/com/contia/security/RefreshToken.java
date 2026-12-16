package com.contia.security;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "refresh_tokens")
public class RefreshToken {
    @Id UUID id;
    @Column(nullable = false) Long usuarioId;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20) PerfilAcesso perfil;
    Long estabelecimentoId;
    @Column(nullable = false, unique = true, length = 64) String tokenHash;
    @Column(nullable = false, length = 64) String credencial;
    @Column(nullable = false) UUID familiaId;
    @Column(nullable = false) Instant criadoEm;
    @Column(nullable = false) Instant expiraEm;
    @Column(nullable = false) Instant limiteEm;
    Instant revogadoEm;

    protected RefreshToken() {}

    RefreshToken(UsuarioAutenticado usuario, String hash, String credencial, UUID familia,
            Instant agora, Instant expira, Instant limite) {
        id = UUID.randomUUID();
        usuarioId = usuario.id();
        perfil = usuario.perfil();
        estabelecimentoId = usuario.estabelecimentoId();
        tokenHash = hash;
        this.credencial = credencial;
        familiaId = familia;
        criadoEm = agora;
        expiraEm = expira;
        limiteEm = limite;
    }
}
