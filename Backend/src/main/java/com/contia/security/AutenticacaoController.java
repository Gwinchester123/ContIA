package com.contia.security;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AutenticacaoController {
    private final Limites limites;
    private final Sessoes sessoes;

    public AutenticacaoController(Sessoes sessoes, Limites limites) {
        this.limites = limites;
        this.sessoes = sessoes;
    }

    @PostMapping("/refresh")
    public ResponseEntity<Void> renovar(@CookieValue(name = "refresh_token", required = false) String token,
            @RequestHeader(value = "X-Refresh-Id", required = false) String tentativa,
            HttpServletResponse response) {
        limites.limparSeNecessario();
        limites.refreshIp();
        if (sessoes.renovar(token, tentativa, response)) return ResponseEntity.noContent().build();
        Sessoes.limpar(response);
        return ResponseEntity.status(401).build();
    }

    @PostMapping("/refresh/logout")
    public ResponseEntity<Void> sair(@CookieValue(name = "refresh_token", required = false) String token,
            HttpServletResponse response) {
        sessoes.sair(token);
        Sessoes.limpar(response);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/logout-all")
    public ResponseEntity<Void> sairDeTodos(@AuthenticationPrincipal UsuarioAutenticado usuario,
            HttpServletResponse response) {
        sessoes.sairDeTodos(usuario);
        Sessoes.limpar(response);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public UsuarioAutenticado usuarioAtual(@AuthenticationPrincipal UsuarioAutenticado usuario) {
        return usuario;
    }
}
