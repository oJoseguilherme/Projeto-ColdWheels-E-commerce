package io.github.ojoseguilherme.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.Valid;
import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

public record PedidoRequestDTO(
    String numeroPedido,
    Long idCliente,
    @NotBlank String status,
    @NotEmpty List<@NotNull @Valid ItemPedidoRequestDTO> itens
) {
}
