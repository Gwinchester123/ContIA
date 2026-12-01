package com.contia.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.UUID;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class TokenService {
	private static final long TOKEN_LIFETIME_MILLIS = 86_400_000L;
	private static final long SESSION_TOKEN_LIFETIME_MILLIS = 28_800_000L;
	private final byte[] secret;

	public TokenService(@Value("${contia.jwt.secret}") String secret) {
		this.secret = secret.getBytes(StandardCharsets.UTF_8);
		if (this.secret.length < 32) {
			throw new IllegalStateException("CONTIA_JWT_SECRET must contain at least 32 characters.");
		}
	}

	public String create(UUID accountId) {
		String payload = accountId + ":" + (System.currentTimeMillis() + TOKEN_LIFETIME_MILLIS);
		String encodedPayload = Base64.getUrlEncoder().withoutPadding()
				.encodeToString(payload.getBytes(StandardCharsets.UTF_8));
		return encodedPayload + "." + Base64.getUrlEncoder().withoutPadding()
				.encodeToString(sign(encodedPayload));
	}

	public UUID verify(String token) {
		String[] parts = token.split("\\.", -1);
		if (parts.length != 2 || !MessageDigest.isEqual(sign(parts[0]), decode(parts[1]))) {
			throw new IllegalArgumentException("Invalid bearer token.");
		}

		String payload = new String(decode(parts[0]), StandardCharsets.UTF_8);
		int separator = payload.lastIndexOf(':');
		if (separator < 0 || Long.parseLong(payload.substring(separator + 1)) < System.currentTimeMillis()) {
			throw new IllegalArgumentException("Expired bearer token.");
		}
		return UUID.fromString(payload.substring(0, separator));
	}

	public String createSessionToken(UsuarioAutenticado usuario, String passwordHash) {
		return createSessionToken(usuario, passwordHash, System.currentTimeMillis() + SESSION_TOKEN_LIFETIME_MILLIS);
	}

	String createSessionToken(UsuarioAutenticado usuario, String passwordHash, long expiresAtMillis) {
		if (usuario == null || usuario.id() == null || usuario.perfil() == null
				|| passwordHash == null || passwordHash.isBlank()) {
			throw new IllegalArgumentException("Invalid session details.");
		}
		if (usuario.perfil() == PerfilAcesso.FUNCIONARIO && usuario.estabelecimentoId() == null) {
			throw new IllegalArgumentException("An employee session must include an establishment.");
		}
		if (usuario.perfil() == PerfilAcesso.PROPRIETARIO && usuario.estabelecimentoId() != null) {
			throw new IllegalArgumentException("An owner session cannot include an employee establishment.");
		}
		String establishmentId = usuario.estabelecimentoId() == null ? "" : usuario.estabelecimentoId().toString();
		String payload = String.join(":", "session", usuario.id().toString(), usuario.perfil().name(),
				establishmentId, Long.toString(expiresAtMillis), credentialFingerprint(passwordHash));
		return encodeSignedPayload(payload);
	}

	public SessionClaims verifySessionToken(String token) {
		String payload = decodeSignedPayload(token);
		String[] claims = payload.split(":", -1);
		if (claims.length != 6 || !"session".equals(claims[0])) {
			throw new IllegalArgumentException("Invalid session token.");
		}
		try {
			Long id = Long.valueOf(claims[1]);
			PerfilAcesso perfil = PerfilAcesso.valueOf(claims[2]);
			Long establishmentId = claims[3].isEmpty() ? null : Long.valueOf(claims[3]);
			long expiresAtMillis = Long.parseLong(claims[4]);
			if (id <= 0 || expiresAtMillis <= System.currentTimeMillis()
					|| (perfil == PerfilAcesso.FUNCIONARIO
							&& (establishmentId == null || establishmentId <= 0))
					|| (perfil == PerfilAcesso.PROPRIETARIO && establishmentId != null)) {
				throw new IllegalArgumentException("Expired or invalid session token.");
			}
			return new SessionClaims(id, perfil, establishmentId, claims[5]);
		} catch (IllegalArgumentException exception) {
			throw new IllegalArgumentException("Invalid session token.", exception);
		}
	}

	public boolean matchesPasswordHash(SessionClaims claims, String passwordHash) {
		return passwordHash != null && !passwordHash.isBlank()
				&& MessageDigest.isEqual(
						claims.credentialFingerprint().getBytes(StandardCharsets.US_ASCII),
						credentialFingerprint(passwordHash).getBytes(StandardCharsets.US_ASCII));
	}

	private String credentialFingerprint(String passwordHash) {
		return Base64.getUrlEncoder().withoutPadding()
				.encodeToString(sign("credential:" + passwordHash));
	}

	private String encodeSignedPayload(String payload) {
		String encodedPayload = Base64.getUrlEncoder().withoutPadding()
				.encodeToString(payload.getBytes(StandardCharsets.UTF_8));
		return encodedPayload + "." + Base64.getUrlEncoder().withoutPadding()
				.encodeToString(sign(encodedPayload));
	}

	private String decodeSignedPayload(String token) {
		if (token == null) throw new IllegalArgumentException("Invalid session token.");
		String[] parts = token.split("\\.", -1);
		if (parts.length != 2 || !MessageDigest.isEqual(sign(parts[0]), decode(parts[1]))) {
			throw new IllegalArgumentException("Invalid session token.");
		}
		return new String(decode(parts[0]), StandardCharsets.UTF_8);
	}

	private byte[] sign(String value) {
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(secret, "HmacSHA256"));
			return mac.doFinal(value.getBytes(StandardCharsets.UTF_8));
		} catch (java.security.GeneralSecurityException exception) {
			throw new IllegalStateException("Could not sign bearer token.", exception);
		}
	}

	private byte[] decode(String value) {
		try {
			return Base64.getUrlDecoder().decode(value);
		} catch (IllegalArgumentException exception) {
			throw new IllegalArgumentException("Invalid bearer token.", exception);
		}
	}

	public record SessionClaims(Long id, PerfilAcesso perfil, Long establishmentId, String credentialFingerprint) {}
}
