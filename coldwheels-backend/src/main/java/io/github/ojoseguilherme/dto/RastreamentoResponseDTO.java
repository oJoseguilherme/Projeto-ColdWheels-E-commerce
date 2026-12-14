package io.github.ojoseguilherme.dto;

public record RastreamentoResponseDTO(
        Long pedidoId,
        String numeroPedido,
        String statusPedido,
        String statusCompartilhamento,
        boolean ativo,
        Double latitude,
        Double longitude,
        Double precisaoMetros,
        String ultimaAtualizacao,
        String concluidoEm,
        Double latitudeDestino,
        Double longitudeDestino,
        String enderecoDestino,
        String expiraEm
) {
}
