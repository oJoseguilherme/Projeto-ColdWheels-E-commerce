package io.github.ojoseguilherme.service;

import io.github.ojoseguilherme.model.ItemPedido;
import io.github.ojoseguilherme.model.Pedido;
import io.github.ojoseguilherme.repository.CarrinhoRepository;
import io.github.ojoseguilherme.repository.PistaRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.util.Comparator;

@ApplicationScoped
public class EstoquePedido {
    @Inject CarrinhoRepository carrinhoRepository;
    @Inject PistaRepository pistaRepository;

    @Transactional(Transactional.TxType.MANDATORY)
    public void liberarReserva(Pedido pedido) {
        if (!pedido.temReserva()) return;
        // Mesma ordem de bloqueio usada pela reserva. O incremento ocorre no banco.
        var ordem = Comparator.comparing((ItemPedido item) -> item.getCarrinho() == null)
                .thenComparing(item -> item.getCarrinho() != null ? item.getCarrinho().getId() : item.getPista().getId());
        for (var item : pedido.getItens().stream().sorted(ordem).toList()) {
            if (item.getCarrinho() != null) {
                carrinhoRepository.update("estoque = estoque + ?1 where id = ?2", item.getQuantidade(), item.getCarrinho().getId());
            } else {
                pistaRepository.update("estoque = estoque + ?1 where id = ?2", item.getQuantidade(), item.getPista().getId());
            }
        }
        pedido.setEstoqueReservado(false);
    }

}
