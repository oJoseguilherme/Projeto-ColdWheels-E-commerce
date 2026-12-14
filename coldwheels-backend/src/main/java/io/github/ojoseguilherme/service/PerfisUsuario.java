package io.github.ojoseguilherme.service;

import io.github.ojoseguilherme.model.PerfilUsuario;
import io.github.ojoseguilherme.repository.ClienteRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

@ApplicationScoped
public class PerfisUsuario {
    @Inject EnderecosLoja enderecos;
    @Inject ClienteRepository clientes;

    public PerfilUsuario obterOuCriar(String sub, String nomeJwt, String emailJwt, String preferredUsername) {
        enderecos.bloquearConta(sub);
        PerfilUsuario existente = PerfilUsuario.buscarPorSubject(sub);
        if (existente != null) {
            return existente;
        }

        var clienteOpt = clientes.find("keycloakSubject", sub).firstResultOptional();
        String nomeCliente = clienteOpt
                .map(c -> c.getPessoa() != null ? c.getPessoa().getNome() : null)
                .orElse(null);
        String cpfCliente = clienteOpt
                .map(c -> c.getPessoa() != null ? c.getPessoa().getCpf() : null)
                .orElse(null);

        PerfilUsuario novo = new PerfilUsuario();
        novo.keycloakSubject = sub;
        novo.nomeCompleto = (nomeCliente != null && !nomeCliente.isBlank()) ? nomeCliente : (nomeJwt != null ? nomeJwt : "");
        novo.cpf = cpfCliente != null ? cpfCliente : "";
        novo.nomePreferencia = novo.nomeCompleto;
        novo.enderecoFiscal = "";
        novo.ocupacao = "";
        novo.emailComunicacao = emailJwt != null ? emailJwt : "";
        novo.telefone = "";
        novo.nomeUsuario = (preferredUsername != null && !preferredUsername.contains("@"))
                ? preferredUsername.toUpperCase()
                : (emailJwt != null && emailJwt.contains("@")
                        ? emailJwt.substring(0, emailJwt.indexOf('@')).toUpperCase()
                        : "COLECIONADOR");
        novo.nomeVerificado = !novo.nomeCompleto.isBlank();
        novo.cpfVerificado = novo.cpf != null && !novo.cpf.isBlank();
        novo.emailVerificado = novo.emailComunicacao != null && !novo.emailComunicacao.isBlank();
        novo.telefoneVerificado = novo.telefone != null && !novo.telefone.isBlank();
        novo.twoFactorAtivo = true;
        novo.persist();
        return novo;
    }

}
