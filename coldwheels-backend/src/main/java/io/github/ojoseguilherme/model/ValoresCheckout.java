package io.github.ojoseguilherme.model;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Locale;
import io.github.ojoseguilherme.exception.BusinessValidationException;

public record ValoresCheckout(BigDecimal subtotal, BigDecimal desconto, BigDecimal frete) {
    public static ValoresCheckout calcular(BigDecimal subtotal, String cep, String modalidade, String codigo) {
        String cupom = codigo == null ? "" : codigo.trim().toUpperCase(Locale.ROOT);
        int percentual = switch (cupom) {
            case "", "FRETEGRATIS" -> 0;
            case "COLD10" -> 10;
            case "GELO15" -> 15;
            case "JANIOPHP" -> 60;
            default -> throw new BusinessValidationException("Cupom inválido.");
        };
        int regiao = Character.digit(cep.charAt(0), 10);
        int adicional = regiao <= 3 ? 0 : regiao <= 6 ? 4 : 7;
        boolean faixaGratis = subtotal.compareTo(BigDecimal.valueOf(249)) >= 0;
        int centavos = switch (modalidade) {
            case "economico" -> faixaGratis ? 0 : 1490 + 100 * adicional;
            case "expresso" -> faixaGratis ? 990 : 2690 + 100 * adicional;
            case "full" -> faixaGratis ? 0 : 1990 + 100 * adicional;
            default -> throw new BusinessValidationException("Modalidade de entrega inválida.");
        };
        BigDecimal desconto = subtotal.multiply(BigDecimal.valueOf(percentual, 2)).setScale(2, RoundingMode.HALF_UP);
        return new ValoresCheckout(subtotal, desconto, "FRETEGRATIS".equals(cupom) ? BigDecimal.ZERO : BigDecimal.valueOf(centavos, 2));
    }

    public BigDecimal total() { return subtotal.subtract(desconto).add(frete); }
}
