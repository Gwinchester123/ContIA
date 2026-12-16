package com.contia.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.UUID;
import java.util.Date;
import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class TokenService {
	private static final long TOKEN_LIFETIME_MILLIS = 86_400_000L;
	private static final long SESSION_TOKEN_LIFETIME_MILLIS = 120_000L;
	private final byte[] secret;

	public TokenService(@Value("${contia.jwt.secret}") String secret) {
		this.secret = secret.getBytes(StandardCharsets.UTF_8);
		if (secret.isBlank() || this.secret.length < 32) {
			throw new IllegalStateException("CONTIA_JWT_SECRET must contain at least 32 bytes.");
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
		try {
			var claims = new JWTClaimsSet.Builder()
					.subject(usuario.id().toString())
					.issuer("contia")
					.jwtID(UUID.randomUUID().toString())
					.issueTime(new Date())
					.expirationTime(new Date(expiresAtMillis))
					.claim("perfil", usuario.perfil().name())
					.claim("estabelecimento", usuario.estabelecimentoId())
					.claim("credencial", credentialFingerprint(passwordHash))
					.build();
			var jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims);
			jwt.sign(new MACSigner(secret));
			return jwt.serialize();
		} catch (JOSEException ex) {
			throw new IllegalStateException(ex);
		}
	}

	public SessionClaims verifySessionToken(String token) {
		if (token == null || token.isBlank()) throw new IllegalArgumentException("Missing access token");
		try {
			var jwt = SignedJWT.parse(token);
			if (!JWSAlgorithm.HS256.equals(jwt.getHeader().getAlgorithm()) || !jwt.verify(new MACVerifier(secret))) {
				throw new IllegalArgumentException("Invalid signature");
			}
			var claims = jwt.getJWTClaimsSet();
			if (!"contia".equals(claims.getIssuer()) || claims.getExpirationTime() == null
					|| !claims.getExpirationTime().after(new Date())) {
				throw new IllegalArgumentException("Invalid or expired access token");
			}
			return new SessionClaims(Long.valueOf(claims.getSubject()), PerfilAcesso.valueOf(claims.getStringClaim("perfil")),
					claims.getLongClaim("estabelecimento"), claims.getStringClaim("credencial"));
		} catch (java.text.ParseException | JOSEException ex) {
			throw new IllegalArgumentException("Invalid access token", ex);
		}
	}

	public boolean matchesPasswordHash(SessionClaims claims, String passwordHash) {
		return passwordHash != null && !passwordHash.isBlank()
				&& MessageDigest.isEqual(
						claims.credentialFingerprint().getBytes(StandardCharsets.US_ASCII),
						credentialFingerprint(passwordHash).getBytes(StandardCharsets.US_ASCII));
	}

	String credentialFingerprint(String passwordHash) {
		return Base64.getUrlEncoder().withoutPadding()
				.encodeToString(sign("credential:" + passwordHash));
	}

	String derivar(String dominio, String valor) {
		return Base64.getUrlEncoder().withoutPadding().encodeToString(sign(dominio + ":" + valor));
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
