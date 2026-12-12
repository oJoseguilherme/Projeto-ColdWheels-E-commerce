package io.github.ojoseguilherme.model;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Locale;
import io.github.ojoseguilherme.exception.BusinessValidationException;

public record ValoresCheckout(BigDecimal subtotal, BigDecimal desconto, BigDecimal frete) {
    public static ValoresCheckout calcular(BigDecimal subtotal, String modalidade, String codigo) {
        String cupom = codigo == null ? "" : codigo.trim().toUpperCase(Locale.ROOT);
        int percentual = switch (cupom) {
            case "", "FRETEGRATIS" -> 0;
            case "COLD10" -> 10;
            case "GELO15" -> 15;
            case "JANIOPHP" -> 60;
            default -> throw new BusinessValidationException("Cupom inválido.");
        };
        int centavos = switch (modalidade) {
            case "gratis" -> 0;
            case "expresso" -> 1999;
            default -> throw new BusinessValidationException("Modalidade de entrega inválida.");
        };
        BigDecimal desconto = subtotal.multiply(BigDecimal.valueOf(percentual, 2)).setScale(2, RoundingMode.HALF_UP);
        return new ValoresCheckout(subtotal, desconto, "FRETEGRATIS".equals(cupom) ? BigDecimal.ZERO : BigDecimal.valueOf(centavos, 2));
    }

    public BigDecimal total() { return subtotal.subtract(desconto).add(frete); }
}
