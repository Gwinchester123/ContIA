package com.contia.security;

import com.contia.model.Funcionario;
import com.contia.repository.FuncionarioRepository;
import com.contia.repository.ProprietarioRepository;
import org.springframework.stereotype.Service;

@Service
public class SessaoTokenService {
    private final TokenService tokenSigner;
    private final ProprietarioRepository proprietarios;
    private final FuncionarioRepository funcionarios;

    public SessaoTokenService(TokenService tokenSigner, ProprietarioRepository proprietarios,
            FuncionarioRepository funcionarios) {
        this.tokenSigner = tokenSigner;
        this.proprietarios = proprietarios;
        this.funcionarios = funcionarios;
    }

    public String emitir(UsuarioAutenticado usuario, String passwordHash) {
        return tokenSigner.createSessionToken(usuario, passwordHash);
    }

    public UsuarioAutenticado autenticar(String token) {
        TokenService.SessionClaims claims;
        try {
            claims = tokenSigner.verifySessionToken(token);
        } catch (IllegalArgumentException exception) {
            return null;
        }

        var senha = senhaAtual(claims);
        return senha == null ? null : new UsuarioAutenticado(claims.id(), claims.perfil(), claims.establishmentId());
    }

    String senhaAtual(TokenService.SessionClaims claims) {
        if (claims.perfil() == PerfilAcesso.PROPRIETARIO) {
            return proprietarios.findById(claims.id())
                    .filter(proprietario -> tokenSigner.matchesPasswordHash(claims, proprietario.getSenha()))
                    .map(proprietario -> proprietario.getSenha())
                    .orElse(null);
        }

        return funcionarios.findById(claims.id())
                .filter(funcionario -> funcionario.getPerfil() == PerfilAcesso.FUNCIONARIO)
                .filter(Funcionario::isAtivo)
                .filter(funcionario -> funcionario.getEstabelecimento() != null
                        && claims.establishmentId().equals(funcionario.getEstabelecimento().getId()))
                .filter(funcionario -> tokenSigner.matchesPasswordHash(claims, funcionario.getSenha()))
                .map(Funcionario::getSenha)
                .orElse(null);
    }
}
