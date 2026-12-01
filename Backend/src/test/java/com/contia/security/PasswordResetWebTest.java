package com.contia.security;

import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.contia.model.Estabelecimento;
import com.contia.model.Funcionario;
import com.contia.model.Proprietario;
import com.contia.repository.EstabelecimentoRepository;
import com.contia.repository.FuncionarioRepository;
import com.contia.repository.ProprietarioRepository;
import com.fasterxml.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = "contia.internal-api-secret=test-internal-secret-with-at-least-32-chars")
class PasswordResetWebTest {
    private static final String INTERNAL_SECRET = "test-internal-secret-with-at-least-32-chars";

    @Autowired MockMvc mvc;
    @Autowired PasswordResetTokenRepository tokens;
    @Autowired ProprietarioRepository proprietarios;
    @Autowired FuncionarioRepository funcionarios;
    @Autowired EstabelecimentoRepository estabelecimentos;
    @Autowired PasswordEncoder passwordEncoder;

    @BeforeEach
    void limparDados() {
        tokens.deleteAll();
        funcionarios.deleteAll();
        estabelecimentos.deleteAll();
        proprietarios.deleteAll();
    }

    @Test
    void redefinicaoDeSenhaFuncionaParaProprietarioEFuncionarioComTokenDeUsoUnico() throws Exception {
        Proprietario proprietario = novoProprietario("dona@contia.com");
        proprietarios.save(proprietario);
        Estabelecimento estabelecimento = new Estabelecimento();
        estabelecimento.setNome("Loja");
        estabelecimento.setProprietario(proprietario);
        estabelecimentos.save(estabelecimento);
        Funcionario funcionario = new Funcionario();
        funcionario.setNome("Ana");
        funcionario.setEmail("ana@contia.com");
        funcionario.setSenha(passwordEncoder.encode("senha-antiga"));
        funcionario.setEstabelecimento(estabelecimento);
        funcionarios.save(funcionario);

        redefinirSenha("dona@contia.com", "senha-nova-proprietaria");
        redefinirSenha("ana@contia.com", "senha-nova-funcionaria");

        org.junit.jupiter.api.Assertions.assertTrue(passwordEncoder.matches("senha-nova-proprietaria",
                proprietarios.findByEmail("dona@contia.com").orElseThrow().getSenha()));
        org.junit.jupiter.api.Assertions.assertTrue(passwordEncoder.matches("senha-nova-funcionaria",
                funcionarios.findByEmail("ana@contia.com").orElseThrow().getSenha()));
        org.junit.jupiter.api.Assertions.assertTrue(tokens.findAll().isEmpty());
    }

    @Test
    void endpointInternoExigeSegredoEEmailNaoCadastradoNaoGeraToken() throws Exception {
        mvc.perform(post("/api/internal/password-reset/request")
                        .contentType("application/json")
                        .content("{\"email\":\"nao-existe@contia.com\"}"))
                .andExpect(status().isUnauthorized());

        mvc.perform(post("/api/internal/password-reset/request")
                        .header("X-Internal-Api-Secret", INTERNAL_SECRET)
                        .contentType("application/json")
                        .content("{\"email\":\"nao-existe@contia.com\"}"))
                .andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertTrue(tokens.findAll().isEmpty());
    }

    private void redefinirSenha(String email, String novaSenha) throws Exception {
        MvcResult solicitacao = mvc.perform(post("/api/internal/password-reset/request")
                        .header("X-Internal-Api-Secret", INTERNAL_SECRET)
                        .contentType("application/json")
                        .content("{\"email\":\"" + email + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andReturn();

        String rawToken = JsonMapper.builder().build()
                .readTree(solicitacao.getResponse().getContentAsString()).get("token").asText();
        String storedHash = tokens.findAll().get(0).getTokenHash();
        assertNotEquals(rawToken, storedHash);

        String content = JsonMapper.builder().build().createObjectNode()
                .put("token", rawToken)
                .put("password", novaSenha)
                .toString();
        mvc.perform(post("/api/internal/password-reset/confirm")
                        .header("X-Internal-Api-Secret", INTERNAL_SECRET)
                        .contentType("application/json")
                        .content(content))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/internal/password-reset/confirm")
                        .header("X-Internal-Api-Secret", INTERNAL_SECRET)
                        .contentType("application/json")
                        .content(content))
                .andExpect(status().isBadRequest());
    }

    private Proprietario novoProprietario(String email) {
        Proprietario proprietario = new Proprietario();
        proprietario.setNome("Dona");
        proprietario.setEmail(email);
        proprietario.setSenha(passwordEncoder.encode("senha-antiga"));
        proprietario.setTelefone("+5511999999999");
        return proprietario;
    }
}
