package com.contia.security;

import com.contia.model.Estabelecimento;
import com.contia.model.Funcionario;
import com.contia.model.Proprietario;
import com.contia.repository.FuncionarioRepository;
import com.contia.repository.ProprietarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SessaoTokenServiceTest {
    private static final String SECRET = "test-secret-with-at-least-32-characters";
    private final TokenService tokenSigner = new TokenService(SECRET);
    private final ProprietarioRepository proprietarios = mock(ProprietarioRepository.class);
    private final FuncionarioRepository funcionarios = mock(FuncionarioRepository.class);
    private final SessaoTokenService service = new SessaoTokenService(tokenSigner, proprietarios, funcionarios);

    @BeforeEach
    void limparRepositorios() {
        org.mockito.Mockito.reset(proprietarios, funcionarios);
    }

    @Test
    void tokenContinuaValidoEmOutraInstanciaDoServico() {
        Proprietario proprietario = proprietario("hash-da-senha");
        when(proprietarios.findById(41L)).thenReturn(Optional.of(proprietario));
        UsuarioAutenticado usuario = UsuarioAutenticado.proprietario(41L);
        String token = service.emitir(usuario, proprietario.getSenha());

        SessaoTokenService novaInstancia = new SessaoTokenService(
                new TokenService(SECRET), proprietarios, funcionarios);

        assertEquals(usuario, novaInstancia.autenticar(token));
    }

    @Test
    void trocaDeSenhaInvalidaTokensExistentes() {
        Proprietario proprietario = proprietario("hash-antigo");
        when(proprietarios.findById(41L)).thenReturn(Optional.of(proprietario));
        String token = service.emitir(UsuarioAutenticado.proprietario(41L), proprietario.getSenha());
        proprietario.setSenha("hash-novo");

        assertNull(service.autenticar(token));
    }

    @Test
    void tokenExpiradoOuAlteradoEhRejeitado() {
        UsuarioAutenticado usuario = UsuarioAutenticado.proprietario(41L);
        String expirado = tokenSigner.createSessionToken(usuario, "hash", System.currentTimeMillis() - 1);
        String valido = tokenSigner.createSessionToken(usuario, "hash");
        String alterado = (valido.charAt(0) == 'a' ? "b" : "a") + valido.substring(1);

        assertNull(service.autenticar(expirado));
        assertNull(service.autenticar(alterado));
    }

    @Test
    void funcionarioDesativadoOuEmOutroEstabelecimentoNaoMantemSessao() {
        Funcionario funcionario = funcionario(9L, true);
        when(funcionarios.findById(71L)).thenReturn(Optional.of(funcionario));
        UsuarioAutenticado usuario = new UsuarioAutenticado(71L, PerfilAcesso.FUNCIONARIO, 9L);
        String token = service.emitir(usuario, funcionario.getSenha());
        funcionario.setAtivo(false);

        assertNull(service.autenticar(token));

        funcionario.setAtivo(true);
        Estabelecimento outroEstabelecimento = new Estabelecimento();
        ReflectionTestUtils.setField(outroEstabelecimento, "id", 10L);
        funcionario.setEstabelecimento(outroEstabelecimento);
        assertNull(service.autenticar(token));
    }

    private Proprietario proprietario(String passwordHash) {
        Proprietario proprietario = new Proprietario();
        ReflectionTestUtils.setField(proprietario, "id", 41L);
        proprietario.setSenha(passwordHash);
        return proprietario;
    }

    private Funcionario funcionario(Long estabelecimentoId, boolean ativo) {
        Estabelecimento estabelecimento = new Estabelecimento();
        ReflectionTestUtils.setField(estabelecimento, "id", estabelecimentoId);
        Funcionario funcionario = new Funcionario();
        ReflectionTestUtils.setField(funcionario, "id", 71L);
        funcionario.setPerfil(PerfilAcesso.FUNCIONARIO);
        funcionario.setAtivo(ativo);
        funcionario.setSenha("hash-funcionario");
        funcionario.setEstabelecimento(estabelecimento);
        return funcionario;
    }
}
