package io.github.ojoseguilherme.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record DadosEnderecoLoja(
        @NotBlank @Size(max = 80) String apelido,
        @NotBlank @Size(max = 120) String destinatario,
        @NotBlank @Pattern(regexp = "[0-9]{5}-?[0-9]{3}") String cep,
        @NotBlank @Size(max = 180) String logradouro,
        @NotBlank @Size(max = 20) String numero,
        @Size(max = 120) String complemento,
        @NotBlank @Size(max = 100) String bairro,
        @NotBlank @Size(max = 100) String cidade,
        @NotBlank @Pattern(regexp = "[A-Za-z]{2}") String uf,
        Double latitude,
        Double longitude) {}
