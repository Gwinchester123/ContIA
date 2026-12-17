package com.contia.security;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.*;
import org.springframework.transaction.annotation.Transactional;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<RefreshToken> findByTokenHash(String hash);

    @Modifying(flushAutomatically = true)
    @Query("update RefreshToken r set r.revogadoEm = :agora where r.familiaId = :familia and r.revogadoEm is null")
    void revogarFamilia(UUID familia, Instant agora);

    @Transactional
    @Modifying(flushAutomatically = true)
    @Query("update RefreshToken r set r.revogadoEm = :agora where r.perfil = :perfil and r.usuarioId = :id and r.revogadoEm is null")
    void revogarTodos(PerfilAcesso perfil, Long id, Instant agora);
}
