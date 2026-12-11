package io.github.ojoseguilherme.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record ItemPedidoRequestDTO(
    @NotBlank @Pattern(regexp = "(?i)CARRINHO|PISTA") String tipoProduto, // 'CARRINHO' ou 'PISTA'
    @NotNull @Positive Long idProduto,
    @NotNull @Positive Integer quantidade,
    BigDecimal precoUnitario
) {
}
