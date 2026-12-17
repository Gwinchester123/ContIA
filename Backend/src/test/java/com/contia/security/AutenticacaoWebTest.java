package com.contia.security;

import com.contia.controller.ProprietarioController;
import com.contia.model.Proprietario;
import com.contia.repository.ProprietarioRepository;
import com.contia.security.SessaoTokenService;
import com.contia.security.UsuarioAutenticado;
import com.contia.service.ProprietarioService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class AutenticacaoWebTest {
    @Autowired MockMvc mvc;
    @Autowired SessaoTokenService tokenService;
    @MockitoBean ProprietarioService proprietarioService;
    @MockitoBean ProprietarioRepository proprietarios;

    @Test
    void requisicaoSemTokenEhNegada() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginDeProprietarioEmiteTokenEIdentificaPerfil() throws Exception {
        Proprietario proprietario = proprietario();
        when(proprietarioService.autenticar("dona@contia.com", "senha-correta"))
                .thenReturn(proprietario);
        when(proprietarios.findById(41L)).thenReturn(java.util.Optional.of(proprietario));

        var resposta = mvc.perform(post("/api/proprietarios/login").header("X-Contia", "1")
                        .header("Origin", "http://localhost:5174")
                        .contentType("application/json")
                        .content("{\"email\":\"dona@contia.com\",\"senha\":\"senha-correta\"}"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5174"))
                .andExpect(jsonPath("$.perfil").value("PROPRIETARIO"))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andExpect(jsonPath("$.senha").doesNotExist())
                .andExpect(jsonPath("$.senhaCriptografada").doesNotExist())
                .andReturn().getResponse();
        mvc.perform(get("/api/auth/me").cookie(resposta.getCookie("access_token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(41))
                .andExpect(jsonPath("$.perfil").value("PROPRIETARIO"));
    }

    @Test
    void preflightPermiteOrigensEHeadersDosFrontendsLocais() throws Exception {
        for (String origem : new String[] {"http://localhost:5173", "http://localhost:5174"}) {
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                            .options("/api/proprietarios/login")
                            .header("Origin", origem)
                            .header("Access-Control-Request-Method", "POST")
                            .header("Access-Control-Request-Headers", "authorization,content-type"))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Access-Control-Allow-Origin", origem))
                    .andExpect(header().string("Access-Control-Allow-Methods", org.hamcrest.Matchers.containsString("POST")))
                    .andExpect(header().string("Access-Control-Allow-Headers", org.hamcrest.Matchers.allOf(
                            org.hamcrest.Matchers.containsStringIgnoringCase("authorization"),
                            org.hamcrest.Matchers.containsStringIgnoringCase("content-type"))));
        }
    }

    @Test
    void cadastroContinuaPublico() throws Exception {
        when(proprietarioService.cadastrar(any(Proprietario.class))).thenReturn(proprietario());
        mvc.perform(post("/api/proprietarios").header("X-Contia", "1")
                        .contentType("application/json")
                        .content("{\"nome\":\"Dona\",\"email\":\"dona@contia.com\",\"senha\":\"hash\",\"telefone\":\"11999999999\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.perfil").value("PROPRIETARIO"))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andExpect(jsonPath("$.senha").doesNotExist());
    }

    @Test
    void alterarSenhaUsaOProprietarioAutenticadoERevogaSeuToken() throws Exception {
        Proprietario proprietario = proprietario();
        when(proprietarios.findById(41L)).thenReturn(java.util.Optional.of(proprietario));
        doAnswer(invocation -> {
            proprietario.setSenha("hash-da-senha-nova");
            return null;
        }).when(proprietarioService).alterarSenha(41L, "senha-antiga", "senha-nova-segura");
        String token = tokenService.emitir(UsuarioAutenticado.proprietario(41L), proprietario.getSenha());

        mvc.perform(put("/api/proprietarios/senha").header("X-Contia", "1")
                        .cookie(new jakarta.servlet.http.Cookie("access_token", token))
                        .contentType("application/json")
                        .content("{\"senhaAtual\":\"senha-antiga\",\"novaSenha\":\"senha-nova-segura\"}"))
                .andExpect(status().isNoContent());

        verify(proprietarioService).alterarSenha(41L, "senha-antiga", "senha-nova-segura");
        mvc.perform(get("/api/auth/me").cookie(new jakarta.servlet.http.Cookie("access_token", token)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void senhaIncorretaNaoAutentica() throws Exception {
        when(proprietarioService.autenticar("dona@contia.com", "errada"))
                .thenThrow(new IllegalArgumentException("E-mail ou senha inválidos."));
        mvc.perform(post("/api/proprietarios/login").header("X-Contia", "1")
                        .contentType("application/json")
                        .content("{\"email\":\"dona@contia.com\",\"senha\":\"errada\"}"))
                .andExpect(status().isBadRequest());
    }

    @Autowired org.springframework.jdbc.core.JdbcTemplate db;

    private org.springframework.mock.web.MockHttpServletResponse login() throws Exception {
        var dono = proprietario();
        when(proprietarioService.autenticar(anyString(), anyString())).thenReturn(dono);
        when(proprietarios.findById(41L)).thenReturn(java.util.Optional.of(dono));
        return mvc.perform(post("/api/proprietarios/login").header("X-Contia", "1")
                        .contentType("application/json").content("{\"email\":\"dona@contia.com\",\"senha\":\"teste\"}"))
                .andExpect(status().isOk())
                .andExpect(cookie().httpOnly("access_token", true))
                .andExpect(cookie().httpOnly("refresh_token", true))
                .andExpect(cookie().secure("access_token", true))
                .andExpect(cookie().secure("refresh_token", true))
                .andExpect(cookie().path("refresh_token", "/api/auth/refresh"))
                .andExpect(cookie().maxAge("access_token", 120))
                .andExpect(cookie().maxAge("refresh_token", 604800))
                .andReturn().getResponse();
    }

    private org.springframework.test.web.servlet.ResultActions renovar(jakarta.servlet.http.Cookie token) throws Exception {
        return mvc.perform(post("/api/auth/refresh").header("X-Contia", "1").cookie(token));
    }

    @Test
    void rotacaoDetectaReusoSemRevogarOutroDispositivo() throws Exception {
        var primeiro = login().getCookie("refresh_token");
        var outro = login().getCookie("refresh_token");
        var hash = java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256")
                .digest(primeiro.getValue().getBytes(java.nio.charset.StandardCharsets.US_ASCII)));
        org.junit.jupiter.api.Assertions.assertEquals(1, db.queryForObject(
                "select count(*) from refresh_tokens where token_hash = ? and revogado_em is null", Integer.class, hash));
        var segundo = renovar(primeiro).andExpect(status().isNoContent()).andReturn().getResponse().getCookie("refresh_token");
        org.junit.jupiter.api.Assertions.assertNotEquals(primeiro.getValue(), segundo.getValue());
        renovar(primeiro).andExpect(status().isUnauthorized());
        renovar(segundo).andExpect(status().isUnauthorized());
        renovar(outro).andExpect(status().isNoContent());
    }

    @Test
    void logoutLimpaCookiesERevogaSomenteASessaoEscolhida() throws Exception {
        var primeiro = login().getCookie("refresh_token");
        var outro = login();
        mvc.perform(post("/api/auth/refresh/logout").header("X-Contia", "1").cookie(primeiro))
                .andExpect(status().isNoContent()).andExpect(cookie().maxAge("access_token", 0))
                .andExpect(cookie().maxAge("refresh_token", 0));
        renovar(primeiro).andExpect(status().isUnauthorized());
        var terceiro = login().getCookie("refresh_token");
        mvc.perform(post("/api/auth/logout-all").header("X-Contia", "1").cookie(outro.getCookie("access_token")))
                .andExpect(status().isNoContent());
        renovar(outro.getCookie("refresh_token")).andExpect(status().isUnauthorized());
        renovar(terceiro).andExpect(status().isUnauthorized());
    }

    @Test
    void rejeitaCsrfEExpiracao() throws Exception {
        var refresh = login().getCookie("refresh_token");
        mvc.perform(post("/api/auth/refresh").cookie(refresh)).andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/refresh").header("Origin", "https://invalid.example")
                .header("X-Contia", "1").cookie(refresh)).andExpect(status().isForbidden());
        db.update("update refresh_tokens set expira_em = ? where usuario_id = 41", java.time.Instant.now().minusSeconds(10));
        renovar(refresh).andExpect(status().isUnauthorized());
        var outro = login().getCookie("refresh_token");
        db.update("update refresh_tokens set limite_em = ? where usuario_id = 41", java.time.Instant.now().plusSeconds(60));
        renovar(outro).andExpect(status().isNoContent())
                .andExpect(cookie().maxAge("refresh_token", org.hamcrest.Matchers.lessThanOrEqualTo(60)));
    }

    @Test
    void respostaPerdidaRecuperaMesmoSucessorApenasNaMesmaOperacao() throws Exception {
        var token = login().getCookie("refresh_token");
        String id = java.util.UUID.randomUUID().toString();
        var primeiro = mvc.perform(post("/api/auth/refresh").cookie(token).header("X-Contia", "1")
                        .header("X-Refresh-Id", id)).andExpect(status().isNoContent())
                .andReturn().getResponse().getCookie("refresh_token");
        mvc.perform(post("/api/auth/refresh").cookie(token).header("X-Contia", "1").header("X-Refresh-Id", id))
                .andExpect(status().isNoContent()).andExpect(cookie().value("refresh_token", primeiro.getValue()));
        mvc.perform(post("/api/auth/refresh").cookie(token).header("X-Contia", "1")
                .header("X-Refresh-Id", java.util.UUID.randomUUID().toString())).andExpect(status().isUnauthorized());
        renovar(primeiro).andExpect(status().isUnauthorized());
    }

    @Test
    void limitaRenovacoesPorFamilia() throws Exception {
        var token = login().getCookie("refresh_token");
        for (int i = 0; i < 10; i++) {
            token = renovar(token).andExpect(status().isNoContent()).andReturn().getResponse().getCookie("refresh_token");
        }
        renovar(token).andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"));
        renovar(login().getCookie("refresh_token")).andExpect(status().isNoContent());
    }

    @Test
    void limitaFalhasDaContaSemBloquearTentativaDeOutroPerfil() throws Exception {
        db.update("insert into proprietarios (nome, email, senha, telefone) values ('Teste', 'limite@example.invalid', 'hash', '123')");
        when(proprietarioService.autenticar(anyString(), anyString())).thenThrow(new IllegalArgumentException("Inválido"));
        for (int i = 0; i <= 5; i++) {
            mvc.perform(post("/api/proprietarios/login").header("X-Contia", "1").contentType("application/json")
                    .content("{\"email\":\"Limite@example.invalid\",\"senha\":\"errada\"}"))
                    .andExpect(status().is(i < 5 ? 400 : 429));
        }
        verify(proprietarioService, times(5)).autenticar(anyString(), anyString());
        for (int i = 0; i < 7; i++) {
            mvc.perform(post("/api/proprietarios/login").header("X-Contia", "1").contentType("application/json")
                    .content("{\"email\":\"outro@example.invalid\",\"senha\":\"errada\"}"))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void recuperacaoNaoFuncionaAposJanelaDeTrintaSegundos() throws Exception {
        var token = login().getCookie("refresh_token");
        String id = java.util.UUID.randomUUID().toString();
        var novo = mvc.perform(post("/api/auth/refresh").cookie(token).header("X-Contia", "1")
                .header("X-Refresh-Id", id)).andExpect(status().isNoContent())
                .andReturn().getResponse().getCookie("refresh_token");
        db.update("update refresh_tokens set revogado_em = ? where revogado_em is not null",
                java.time.Instant.now().minusSeconds(31));
        mvc.perform(post("/api/auth/refresh").cookie(token).header("X-Contia", "1")
                .header("X-Refresh-Id", id)).andExpect(status().isUnauthorized());
        renovar(novo).andExpect(status().isUnauthorized());
    }

    @Test
    void limiteDeCadastroIgnoraIpSemProvaDoProxy() throws Exception {
        when(proprietarioService.cadastrar(any(Proprietario.class))).thenReturn(proprietario());
        for (int i = 0; i < 6; i++) {
            mvc.perform(post("/api/proprietarios").with(req -> { req.setRemoteAddr("192.0.2.23"); return req; })
                    .header("X-Contia", "1").header("X-Contia-IP", "192.0.2." + i)
                    .contentType("application/json").content("{}")).andExpect(status().is(i < 5 ? 201 : 429));
        }
    }

    private Proprietario proprietario() {
        Proprietario proprietario = new Proprietario();
        ReflectionTestUtils.setField(proprietario, "id", 41L);
        proprietario.setNome("Dona");
        proprietario.setEmail("dona@contia.com");
        proprietario.setTelefone("+5511999999999");
        proprietario.setSenha("$2a$12$hash-interno-nao-retornado");
        return proprietario;
    }
}
