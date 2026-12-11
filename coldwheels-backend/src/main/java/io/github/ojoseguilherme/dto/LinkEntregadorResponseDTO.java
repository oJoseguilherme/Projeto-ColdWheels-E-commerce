package io.github.ojoseguilherme.dto;

public record LinkEntregadorResponseDTO(
        Long pedidoId,
        String numeroPedido,
        String statusPedido,
        String statusCompartilhamento,
        String tokenEntregador,
        String expiraEm,
        boolean ativo
) {
}
