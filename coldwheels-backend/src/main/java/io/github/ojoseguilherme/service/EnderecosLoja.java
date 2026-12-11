package io.github.ojoseguilherme.service;

import java.util.List;
import java.util.UUID;
import io.github.ojoseguilherme.model.EnderecoLoja;
import io.github.ojoseguilherme.exception.ResourceNotFoundException;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

@ApplicationScoped
public class EnderecosLoja {
    @Inject EntityManager em;

    // Serializa alterações da mesma conta, inclusive a criação do primeiro endereço.
    public void bloquearConta(String titular) {
        em.createNativeQuery("select 1 from pg_advisory_xact_lock(hashtext(?1))")
                .setParameter(1, titular).getSingleResult();
    }

    public List<EnderecoLoja> listar(String titular) {
        return EnderecoLoja.list("titular = ?1 order by padrao desc, id", titular);
    }

    public EnderecoLoja buscar(String titular, UUID id) {
        return EnderecoLoja.<EnderecoLoja>find("titular = ?1 and id = ?2", titular, id)
                .firstResultOptional().orElseThrow(() -> new ResourceNotFoundException("Endereço não encontrado."));
    }

    public void definirPadrao(EnderecoLoja endereco) {
        EnderecoLoja.update("padrao = false where titular = ?1 and padrao = true and id <> ?2", endereco.titular, endereco.id);
        endereco.padrao = true;
    }
}
