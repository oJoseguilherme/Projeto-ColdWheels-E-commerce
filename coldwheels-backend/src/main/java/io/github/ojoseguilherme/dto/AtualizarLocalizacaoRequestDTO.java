package io.github.ojoseguilherme.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

public record AtualizarLocalizacaoRequestDTO(
        @NotNull(message = "A latitude é obrigatória.")
        @DecimalMin(value = "-90.0", message = "Latitude deve estar entre -90 e 90.")
        @DecimalMax(value = "90.0", message = "Latitude deve estar entre -90 e 90.")
        Double latitude,

        @NotNull(message = "A longitude é obrigatória.")
        @DecimalMin(value = "-180.0", message = "Longitude deve estar entre -180 e 180.")
        @DecimalMax(value = "180.0", message = "Longitude deve estar entre -180 e 180.")
        Double longitude,

        @DecimalMin(value = "0.0", message = "A precisão não pode ser negativa.")
        Double precisaoMetros
) {
}
