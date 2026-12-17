package com.contia.security;

import jakarta.servlet.http.HttpServletResponse;
import java.security.*;
import java.time.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class Sessoes {
    private final RefreshTokenRepository tokens;
    private final SessaoTokenService usuarios;
    private final TokenService assinador;
    private final Limites limites;
    private final JdbcTemplate db;
    private final SecureRandom random = new SecureRandom();

    public Sessoes(RefreshTokenRepository tokens, SessaoTokenService usuarios, TokenService assinador, Limites limites,
            JdbcTemplate db) {
        this.db = db;
        this.limites = limites;
        this.tokens = tokens;
        this.usuarios = usuarios;
        this.assinador = assinador;
    }

    @Transactional
    public void iniciar(UsuarioAutenticado usuario, String senha, HttpServletResponse response) {
        Instant agora = Instant.now();
        emitir(usuario, senha, UUID.randomUUID(), agora, agora.plus(Duration.ofDays(30)), aleatorio(), response);
    }

    private String aleatorio() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private void emitir(UsuarioAutenticado usuario, String senha, UUID familia, Instant agora, Instant limite,
            String refresh, HttpServletResponse response) {
        long segundos = Math.min(Duration.ofDays(7).toSeconds(), Duration.between(agora, limite).toSeconds());
        Instant expira = agora.plusSeconds(segundos);
        tokens.saveAndFlush(new RefreshToken(usuario, hash(refresh), assinador.credentialFingerprint(senha),
                familia, agora, expira, limite));
        enviar(usuario, senha, refresh, agora, segundos, response);
    }

    private void enviar(UsuarioAutenticado usuario, String senha, String refresh, Instant agora, long segundos,
            HttpServletResponse response) {
        long acesso = Math.min(120, segundos);
        String jwt = assinador.createSessionToken(usuario, senha, agora.plusSeconds(acesso).toEpochMilli());
        cookies(response, jwt, acesso, refresh, segundos);
    }

    @Transactional
    public boolean renovar(String valor, String tentativa, HttpServletResponse response) {
        bloquearTitular(valor);
        RefreshToken atual = buscar(valor);
        Instant agora = Instant.now();
        if (atual == null) return false;
        limites.refresh(atual.familiaId.toString());
        boolean identificada = tentativa != null && tentativa.matches("(?i)[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}");
        String proximo = identificada ? assinador.derivar("rotacao", valor + ":" + tentativa) : aleatorio();
        boolean repetida = atual.revogadoEm != null;
        if (repetida) {
            // Só a mesma operação pode recuperar o sucessor sem guardar o token original.
            RefreshToken sucessor = identificada && agora.isBefore(atual.revogadoEm.plusSeconds(30))
                    ? buscar(proximo) : null;
            if (sucessor == null || sucessor.revogadoEm != null || !atual.familiaId.equals(sucessor.familiaId)) {
                tokens.revogarFamilia(atual.familiaId, agora);
                return false;
            }
            atual = sucessor;
        } else {
            atual.revogadoEm = agora;
        }
        if (agora.plusSeconds(1).isAfter(atual.expiraEm) || agora.plusSeconds(1).isAfter(atual.limiteEm)) return false;
        var claims = new TokenService.SessionClaims(atual.usuarioId, atual.perfil, atual.estabelecimentoId, atual.credencial);
        String senha = usuarios.senhaAtual(claims);
        if (senha == null) return false;
        var usuario = new UsuarioAutenticado(atual.usuarioId, atual.perfil, atual.estabelecimentoId);
        if (repetida) {
            enviar(usuario, senha, proximo, agora, Duration.between(agora, atual.expiraEm).toSeconds(), response);
        } else {
            emitir(usuario, senha, atual.familiaId, agora, atual.limiteEm, proximo, response);
        }
        return true;
    }

    @Transactional
    public void sair(String valor) {
        bloquearTitular(valor);
        RefreshToken atual = buscar(valor);
        if (atual != null) tokens.revogarFamilia(atual.familiaId, Instant.now());
    }

    // O bloqueio da conta vem antes do token para serializar rotação, logout e troca de senha.
    private void bloquearTitular(String valor) {
        if (valor == null || valor.length() != 43) return;
        db.query("select usuario_id, perfil from refresh_tokens where token_hash = ?",
                (RowCallbackHandler) rs ->
                        bloquearConta(PerfilAcesso.valueOf(rs.getString(2)), rs.getLong(1)), hash(valor));
    }

    private void bloquearConta(PerfilAcesso perfil, Long id) {
        String sql = perfil == PerfilAcesso.PROPRIETARIO
                ? "select id from proprietarios where id = ? for update"
                : "select id from funcionarios where id = ? for update";
        db.queryForList(sql, Long.class, id);
    }

    @Transactional
    public void sairDeTodos(UsuarioAutenticado usuario) {
        bloquearConta(usuario.perfil(), usuario.id());
        tokens.revogarTodos(usuario.perfil(), usuario.id(), Instant.now());
    }

    private RefreshToken buscar(String valor) {
        if (valor == null || valor.length() != 43) return null;
        return tokens.findByTokenHash(hash(valor)).orElse(null);
    }

    private static String hash(String valor) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(valor.getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    public static void limpar(HttpServletResponse response) {
        cookies(response, "", 0, "", 0);
    }

    private static void cookies(HttpServletResponse response, String jwt, long acesso, String refresh, long duracao) {
        response.addHeader(HttpHeaders.SET_COOKIE, cookie("access_token", jwt, "/api", acesso));
        response.addHeader(HttpHeaders.SET_COOKIE, cookie("refresh_token", refresh, "/api/auth/refresh", duracao));
        response.addHeader(HttpHeaders.SET_COOKIE, cookie("refresh_token", "", "/api/auth", 0));
    }

    private static String cookie(String nome, String valor, String caminho, long segundos) {
        return ResponseCookie.from(nome, valor).httpOnly(true).secure(true).sameSite("Lax")
                .path(caminho).maxAge(segundos).build().toString();
    }
}
