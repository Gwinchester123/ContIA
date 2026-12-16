package com.contia.security;

import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.*;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@Service
public class Limites {
    private final JdbcTemplate db;
    private final TokenService chaves;
    private final HttpServletRequest request;
    private final String segredo;
    private final boolean vercel;
    private final AtomicLong proximaLimpeza = new AtomicLong();

    public Limites(JdbcTemplate db, TokenService chaves, HttpServletRequest request,
            @Value("${contia.internal-api-secret:}") String segredo, @Value("${VERCEL:0}") String vercel) {
        this.db = db;
        this.chaves = chaves;
        this.request = request;
        this.segredo = segredo;
        this.vercel = "1".equals(vercel);
    }

    private String origem() {
        String prova = request.getHeader("X-Contia-Proxy");
        String cliente = request.getHeader("X-Contia-IP");
        if (cliente != null && prova != null && segredo.length() >= 32 &&
                MessageDigest.isEqual(segredo.getBytes(StandardCharsets.UTF_8), prova.getBytes(StandardCharsets.UTF_8))) {
            return cliente;
        }
        String ip = request.getHeader("X-Vercel-Forwarded-For");
        return vercel && ip != null ? ip.split(",", 2)[0].trim() : request.getRemoteAddr();
    }

    @Transactional
    public void cadastro() {
        consumir("cadastro", origem(), 5, 60);
    }

    @Transactional
    public void recuperacao(String email) {
        consumir("recuperacao-ip", origem(), 30, 30);
        consumir("recuperacao", normalizar(email), 3, 30);
    }

    @Transactional
    public void redefinicao() {
        consumir("redefinicao", origem(), 30, 15);
    }

    @Transactional
    public String login(String email, PerfilAcesso perfil) {
        consumir("login-ip", origem(), 100, 15);
        String conta = normalizar(email);
        // O formulário tenta os dois perfis. Reserve tentativas apenas no perfil correspondente.
        String consulta = perfil == PerfilAcesso.PROPRIETARIO
                ? "select exists (select 1 from proprietarios where email = ?)"
                : "select exists (select 1 from funcionarios where email = ?)";
        if (!db.queryForObject(consulta, Boolean.class, conta)) return null;
        return consumir("login-" + perfil, conta, 5, 15);
    }

    public void sucesso(String chave) {
        if (chave != null) db.update("update auth_limits set tentativas = 0, expira_em = current_timestamp where chave = ?", chave);
    }

    @Transactional
    public void refreshIp() {
        consumir("refresh-ip", origem(), 180, 1);
    }

    @Transactional
    public void refresh(String familia) {
        consumir("refresh", familia, 10, 1);
    }

    private String normalizar(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private String consumir(String tipo, String valor, int maximo, int minutos) {
        String chave = chaves.derivar("limite-" + tipo, valor);
        Instant agora = Instant.now();
        Timestamp fim = Timestamp.from(agora.plus(Duration.ofMinutes(minutos)));
        db.update("insert into auth_limits (chave, tentativas, expira_em) values (?, 0, ?) on conflict do nothing",
                chave, fim);
        int alteradas = db.update("""
                update auth_limits set
                    tentativas = case when expira_em <= current_timestamp then 1 else tentativas + 1 end,
                    expira_em = case when expira_em <= current_timestamp then ? else expira_em end
                where chave = ? and (expira_em <= current_timestamp or tentativas < ?)
                """, fim, chave, maximo);
        if (alteradas == 0) {
            Timestamp ate = db.queryForObject("select expira_em from auth_limits where chave = ?", Timestamp.class, chave);
            throw new Excesso(Math.max(1, Duration.between(agora, ate.toInstant()).toSeconds() + 1));
        }
        return chave;
    }

    // Funciona mesmo sem um agendador permanente. O limite da família preserva a detecção de reuso.
    public void limparSeNecessario() {
        long agora = System.currentTimeMillis();
        long proxima = proximaLimpeza.get();
        if (proxima > agora || !proximaLimpeza.compareAndSet(proxima, agora + 300_000)) return;
        Timestamp corte = new Timestamp(agora - Duration.ofHours(1).toMillis());
        db.update("""
                delete from auth_limits where chave in
                (select chave from auth_limits where expira_em < ? order by expira_em limit 1000)
                and expira_em < ?
                """, corte, corte);
        db.update("delete from refresh_tokens where id in (select id from refresh_tokens where limite_em < current_timestamp limit 2000)");
        db.update("delete from password_reset_tokens where id in (select id from password_reset_tokens where expires_at < current_timestamp limit 1000)");
    }

    static class Excesso extends RuntimeException {
        final long segundos;
        Excesso(long segundos) { this.segundos = segundos; }
    }
}

@RestControllerAdvice
class RespostaLimite {
    @ExceptionHandler(Limites.Excesso.class)
    ResponseEntity<String> excesso(Limites.Excesso ex) {
        return ResponseEntity.status(429).header(HttpHeaders.RETRY_AFTER, Long.toString(ex.segundos))
                .body("Muitas tentativas. Aguarde e tente novamente.");
    }
}
