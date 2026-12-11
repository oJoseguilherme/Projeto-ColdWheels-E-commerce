package io.github.ojoseguilherme.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

public record CheckoutRequestDTO(
        @NotNull UUID tentativa, @NotNull UUID enderecoId,
        @NotBlank @Pattern(regexp = "economico|expresso|full") String modalidade,
        @NotBlank @Pattern(regexp = "PIX|CARTAO|BOLETO") String pagamento,
        @Size(max = 30) String cupom, @NotNull @PositiveOrZero BigDecimal totalEsperado,
        @NotEmpty @Size(max = 200) List<@NotNull @Valid ItemPedidoRequestDTO> itens) {}
