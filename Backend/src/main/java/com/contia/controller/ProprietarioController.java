package com.contia.controller;

import com.contia.model.Proprietario;
import com.contia.security.PerfilAcesso;
import com.contia.security.Sessoes;
import com.contia.security.Limites;
import jakarta.servlet.http.HttpServletResponse;
import com.contia.security.UsuarioAutenticado;
import com.contia.service.ProprietarioService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/proprietarios")
public class ProprietarioController {

    private final ProprietarioService proprietarioService;
    private final Sessoes sessoes;
    private final Limites limites;

    public ProprietarioController(ProprietarioService proprietarioService, Sessoes sessoes, Limites limites) {
        this.limites = limites;
        this.proprietarioService = proprietarioService;
        this.sessoes = sessoes;
    }

    @GetMapping("/me")
    public ProprietarioContaResposta minhaConta(@AuthenticationPrincipal UsuarioAutenticado usuario) {
        Proprietario proprietario = proprietarioService.buscarPorId(usuario.id());
        return new ProprietarioContaResposta(proprietario.getId(), proprietario.getNome(), proprietario.getEmail());
    }

    @PutMapping("/senha")
    public ResponseEntity<Void> alterarSenha(@RequestBody AlterarSenhaRequest request,
            @AuthenticationPrincipal UsuarioAutenticado usuario, HttpServletResponse response) {
        proprietarioService.alterarSenha(usuario.id(), request.senhaAtual(), request.novaSenha());
        Sessoes.limpar(response);
        return ResponseEntity.noContent().build();
    }

    public record ProprietarioContaResposta(Long id, String nome, String email) {}
    public record AlterarSenhaRequest(String senhaAtual, String novaSenha) {}

    @PostMapping
    public ResponseEntity<ProprietarioResposta> cadastrar(
            @RequestBody Proprietario proprietario, HttpServletResponse response) {

        limites.cadastro();
        Proprietario salvo = proprietarioService.cadastrar(proprietario);

        return ResponseEntity.status(HttpStatus.CREATED).body(iniciarSessao(salvo, response));
    }

    private ProprietarioResposta iniciarSessao(Proprietario conta, HttpServletResponse response) {
        sessoes.iniciar(UsuarioAutenticado.proprietario(conta.getId()), conta.getSenha(), response);
        return new ProprietarioResposta(conta.getId(), conta.getNome(), conta.getEmail(), conta.getTelefone(),
                PerfilAcesso.PROPRIETARIO.name());
    }

    public record ProprietarioResposta(
            Long id,
            String nome,
            String email,
            String telefone,
            String perfil
    ) {
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<String> tratarErro(IllegalArgumentException erro) {
        return ResponseEntity.badRequest().body(erro.getMessage());
    }

    @PostMapping("/login")
    public ResponseEntity<ProprietarioResposta> login(@RequestBody LoginRequest dados, HttpServletResponse response) {
        limites.limparSeNecessario();
        String reserva = limites.login(dados.email(), PerfilAcesso.PROPRIETARIO);
        Proprietario proprietario = proprietarioService.autenticar(dados.email(), dados.senha());
        limites.sucesso(reserva);
        return ResponseEntity.ok(iniciarSessao(proprietario, response));
    }

    public record LoginRequest(String email, String senha) {}
}
