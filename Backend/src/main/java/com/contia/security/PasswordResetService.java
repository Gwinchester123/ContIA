package com.contia.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Locale;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.contia.model.Funcionario;
import com.contia.model.Proprietario;
import com.contia.repository.FuncionarioRepository;
import com.contia.repository.ProprietarioRepository;
import com.contia.security.PasswordResetToken.ResetUserType;

@Service
public class PasswordResetService {
    private final RefreshTokenRepository refreshTokens;
    private static final int TOKEN_BYTES = 32;
    private static final int TOKEN_LIFETIME_MINUTES = 30;
    private static final int MAX_BCRYPT_PASSWORD_BYTES = 72;

    private final PasswordResetTokenRepository tokens;
    private final ProprietarioRepository proprietarios;
    private final FuncionarioRepository funcionarios;
    private final PasswordEncoder passwordEncoder;
    private final SecureRandom secureRandom = new SecureRandom();

    public PasswordResetService(RefreshTokenRepository refreshTokens, PasswordResetTokenRepository tokens, ProprietarioRepository proprietarios,
            FuncionarioRepository funcionarios, PasswordEncoder passwordEncoder) {
        this.refreshTokens = refreshTokens;
        this.tokens = tokens;
        this.proprietarios = proprietarios;
        this.funcionarios = funcionarios;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Optional<RecoveryEmail> criarSolicitacao(String email) {
        String normalizedEmail = normalizeEmail(email);
        if (normalizedEmail.isEmpty() || normalizedEmail.length() > 254 || !normalizedEmail.contains("@")) {
            return Optional.empty();
        }

        tokens.deleteByExpiresAtBefore(Instant.now());
        Optional<Proprietario> proprietario = proprietarios.findByEmail(normalizedEmail);
        if (proprietario.isPresent()) {
            Proprietario account = proprietario.get();
            return Optional.of(criarToken(account.getEmail(), account.getNome(), ResetUserType.PROPRIETARIO,
                    account.getId()));
        }

        return funcionarios.findByEmail(normalizedEmail)
                .filter(Funcionario::isAtivo)
                .map(account -> criarToken(account.getEmail(), account.getNome(), ResetUserType.FUNCIONARIO,
                        account.getId()));
    }

    @Transactional
    public void redefinirSenha(String rawToken, String newPassword) {
        if (rawToken == null || rawToken.isBlank() || newPassword == null || newPassword.length() < 8
                || newPassword.getBytes(StandardCharsets.UTF_8).length > MAX_BCRYPT_PASSWORD_BYTES) {
            throw invalidRequest();
        }

        PasswordResetToken token = tokens.findByTokenHashForUpdate(hashToken(rawToken))
                .filter(existing -> existing.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(PasswordResetService::invalidRequest);

        if (token.getUserType() == ResetUserType.PROPRIETARIO) {
            Proprietario account = proprietarios.findById(token.getUserId()).orElseThrow(
                    PasswordResetService::invalidRequest);
            account.setSenha(passwordEncoder.encode(newPassword));
            proprietarios.save(account);
        } else {
            Funcionario account = funcionarios.findById(token.getUserId()).orElseThrow(
                    PasswordResetService::invalidRequest);
            account.setSenha(passwordEncoder.encode(newPassword));
            funcionarios.save(account);
        }
        refreshTokens.revogarTodos(PerfilAcesso.valueOf(token.getUserType().name()), token.getUserId(), Instant.now());
        tokens.deleteByUserTypeAndUserId(token.getUserType(), token.getUserId());
    }

    private RecoveryEmail criarToken(String email, String name, ResetUserType userType, Long userId) {
        tokens.deleteByUserTypeAndUserId(userType, userId);
        byte[] tokenBytes = new byte[TOKEN_BYTES];
        secureRandom.nextBytes(tokenBytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
        tokens.save(new PasswordResetToken(hashToken(rawToken), userType, userId,
                Instant.now().plus(TOKEN_LIFETIME_MINUTES, ChronoUnit.MINUTES)));
        return new RecoveryEmail(email, name, rawToken);
    }

    private static String hashToken(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable.", exception);
        }
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static ResponseStatusException invalidRequest() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Token inválido ou expirado, ou senha inválida.");
    }

    public record RecoveryEmail(String email, String name, String token) {
    }
}
