package io.github.ojoseguilherme.repository;

import java.util.Optional;

import io.github.ojoseguilherme.model.RastreamentoEntrega;
import io.quarkus.hibernate.orm.panache.PanacheRepositoryBase;
import jakarta.enterprise.context.ApplicationScoped;

@ApplicationScoped
public class RastreamentoEntregaRepository implements PanacheRepositoryBase<RastreamentoEntrega, Long> {

    public Optional<RastreamentoEntrega> findByPedidoId(Long pedidoId) {
        return find("pedido.id", pedidoId).firstResultOptional();
    }

    public Optional<RastreamentoEntrega> findByTokenEntregador(String tokenEntregador) {
        return find("tokenEntregador", tokenEntregador).firstResultOptional();
    }
}
