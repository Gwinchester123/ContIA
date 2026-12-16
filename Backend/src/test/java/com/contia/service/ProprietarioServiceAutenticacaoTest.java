package com.contia.service;

import com.contia.model.Proprietario;
import com.contia.security.RefreshTokenRepository;
import com.contia.repository.ProprietarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProprietarioServiceAutenticacaoTest {
    private final RefreshTokenRepository refreshTokens = mock(RefreshTokenRepository.class);

    @Test
    void cadastraComUmaConsultaDeDuplicidadeEArmazenaSenhaCriptografada() {
        ProprietarioRepository repository = mock(ProprietarioRepository.class);
        ProprietarioService service = new ProprietarioService(refreshTokens, repository);
        Proprietario novo = new Proprietario();
        novo.setNome(" Dona ");
        novo.setEmail("DONA@CONTIA.COM ");
        novo.setTelefone("(11) 99999-9999");
        novo.setSenha("senha-segura");
        when(repository.existsByEmailOrTelefone("dona@contia.com", "+5511999999999")).thenReturn(false);
        when(repository.save(novo)).thenReturn(novo);

        Proprietario cadastrado = service.cadastrar(novo);

        assertSame(novo, cadastrado);
        assertEquals("Dona", cadastrado.getNome());
        assertEquals("dona@contia.com", cadastrado.getEmail());
        assertEquals("+5511999999999", cadastrado.getTelefone());
        assertTrue(new BCryptPasswordEncoder().matches("senha-segura", cadastrado.getSenha()));
        verify(repository).existsByEmailOrTelefone("dona@contia.com", "+5511999999999");
        verify(repository, never()).existsByEmail(anyString());
        verify(repository, never()).findByTelefone(anyString());
    }

    @Test
    void informaSeEmailJaEstaCadastrado() {
        ProprietarioRepository repository = mock(ProprietarioRepository.class);
        ProprietarioService service = new ProprietarioService(refreshTokens, repository);
        Proprietario novo = novoProprietario();
        when(repository.existsByEmailOrTelefone("dona@contia.com", "+5511999999999")).thenReturn(true);
        when(repository.existsByEmail("dona@contia.com")).thenReturn(true);

        IllegalArgumentException erro = assertThrows(IllegalArgumentException.class, () -> service.cadastrar(novo));

        assertEquals("Este e-mail já está cadastrado.", erro.getMessage());
        verify(repository, never()).findByTelefone(anyString());
    }

    @Test
    void informaSeTelefoneJaEstaCadastrado() {
        ProprietarioRepository repository = mock(ProprietarioRepository.class);
        ProprietarioService service = new ProprietarioService(refreshTokens, repository);
        Proprietario novo = novoProprietario();
        when(repository.existsByEmailOrTelefone("dona@contia.com", "+5511999999999")).thenReturn(true);
        when(repository.existsByEmail("dona@contia.com")).thenReturn(false);

        IllegalArgumentException erro = assertThrows(IllegalArgumentException.class, () -> service.cadastrar(novo));

        assertEquals("Este telefone já está cadastrado.", erro.getMessage());
    }

    @Test
    void mantemPrioridadeDoErroDeEmailQuandoTelefoneEstaInvalido() {
        ProprietarioRepository repository = mock(ProprietarioRepository.class);
        ProprietarioService service = new ProprietarioService(refreshTokens, repository);
        Proprietario novo = novoProprietario();
        novo.setTelefone("123");
        when(repository.existsByEmail("dona@contia.com")).thenReturn(true);

        IllegalArgumentException erro = assertThrows(IllegalArgumentException.class, () -> service.cadastrar(novo));

        assertEquals("Este e-mail já está cadastrado.", erro.getMessage());
        verify(repository, never()).existsByEmailOrTelefone(anyString(), anyString());
    }

    @Test
    void aceitaSenhaBcryptDoProprietarioExistente() {
        ProprietarioRepository repository = mock(ProprietarioRepository.class);
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        Proprietario existente = new Proprietario();
        existente.setEmail("dona@contia.com");
        existente.setSenha(encoder.encode("senha-correta"));
        when(repository.findByEmail("dona@contia.com")).thenReturn(Optional.of(existente));

        Proprietario autenticado = new ProprietarioService(refreshTokens, repository).autenticar("DONA@contia.com", "senha-correta");
        assertSame(existente, autenticado);
        verify(repository).findByEmail("dona@contia.com");
    }

    @Test
    void rejeitaSenhaIncorreta() {
        ProprietarioRepository repository = mock(ProprietarioRepository.class);
        Proprietario existente = new Proprietario();
        existente.setSenha(new BCryptPasswordEncoder().encode("senha-correta"));
        when(repository.findByEmail("dona@contia.com")).thenReturn(Optional.of(existente));
        assertThrows(IllegalArgumentException.class,
                () -> new ProprietarioService(refreshTokens, repository).autenticar("dona@contia.com", "senha-errada"));
    }

    @Test
    void alteraSenhaAtualizandoSomenteHashBcrypt() {
        ProprietarioRepository repository = mock(ProprietarioRepository.class);
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        Proprietario existente = new Proprietario();
        existente.setSenha(encoder.encode("senha-atual-segura"));
        when(repository.findById(41L)).thenReturn(Optional.of(existente));
        when(repository.save(existente)).thenReturn(existente);

        new ProprietarioService(refreshTokens, repository).alterarSenha(41L, "senha-atual-segura", "senha-nova-segura");

        assertTrue(encoder.matches("senha-nova-segura", existente.getSenha()));
        assertFalse(encoder.matches("senha-atual-segura", existente.getSenha()));
        verify(repository).save(existente);
    }

    @Test
    void naoAlteraSenhaSeSenhaAtualNaoConfere() {
        ProprietarioRepository repository = mock(ProprietarioRepository.class);
        Proprietario existente = new Proprietario();
        existente.setSenha(new BCryptPasswordEncoder().encode("senha-atual-segura"));
        when(repository.findById(41L)).thenReturn(Optional.of(existente));

        assertThrows(IllegalArgumentException.class,
                () -> new ProprietarioService(refreshTokens, repository).alterarSenha(41L, "incorreta", "senha-nova-segura"));
        verify(repository, never()).save(any(Proprietario.class));
    }

    private Proprietario novoProprietario() {
        Proprietario proprietario = new Proprietario();
        proprietario.setNome("Dona");
        proprietario.setEmail("dona@contia.com");
        proprietario.setTelefone("(11) 99999-9999");
        proprietario.setSenha("senha-segura");
        return proprietario;
    }
}
