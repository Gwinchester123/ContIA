package com.contia.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.contia.security.PasswordResetService.RecoveryEmail;

@RestController
@RequestMapping("/api/internal/password-reset")
public class PasswordResetInternalController {
    private final Limites limites;
    private final PasswordResetService passwordResetService;

    @Value("${contia.internal-api-secret:}")
    private String expectedSecret;

    public PasswordResetInternalController(PasswordResetService passwordResetService, Limites limites) {
        this.limites = limites;
        this.passwordResetService = passwordResetService;
    }

    @PostMapping("/request")
    public ResponseEntity<RecoveryEmail> solicitar(@RequestHeader(value = "X-Internal-Api-Secret", required = false)
            String secret, @RequestBody RequestBodyEmail request) {
        validarSecret(secret);
        limites.recuperacao(request.email());
        Optional<RecoveryEmail> recovery = passwordResetService.criarSolicitacao(request.email());
        return recovery.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/confirm")
    public ResponseEntity<Void> confirmar(@RequestHeader(value = "X-Internal-Api-Secret", required = false)
            String secret, @RequestBody RequestBodyReset request) {
        validarSecret(secret);
        limites.redefinicao();
        passwordResetService.redefinirSenha(request.token(), request.password());
        return ResponseEntity.noContent().build();
    }

    private void validarSecret(String providedSecret) {
        if (expectedSecret == null || expectedSecret.length() < 32) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Internal API secret must contain at least 32 characters.");
        }
        if (providedSecret == null || !MessageDigest.isEqual(
                expectedSecret.getBytes(StandardCharsets.UTF_8), providedSecret.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unauthorized.");
        }
    }

    public record RequestBodyEmail(String email) {
    }

    public record RequestBodyReset(String token, String password) {
    }
}
