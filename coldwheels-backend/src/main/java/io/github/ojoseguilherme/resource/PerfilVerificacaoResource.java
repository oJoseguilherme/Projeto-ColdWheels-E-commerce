package io.github.ojoseguilherme.resource;

import java.util.Locale;
import java.util.Map;

import org.eclipse.microprofile.jwt.JsonWebToken;

import io.github.ojoseguilherme.model.PerfilUsuario;
import io.github.ojoseguilherme.repository.ClienteRepository;
import io.github.ojoseguilherme.service.VerificacaoService;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@Path("/perfil")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RolesAllowed({"CLIENTE", "ADMIN"})
public class PerfilVerificacaoResource {

    @Inject JsonWebToken jwt;
    @Inject ClienteRepository clientes;
    @Inject VerificacaoService verificacaoService;
    @Inject io.github.ojoseguilherme.service.EnderecosLoja enderecos;

    public record PerfilResponse(
            String nomeCompleto,
            String cpf,
            String nomePreferencia,
            String enderecoFiscal,
            String ocupacao,
            String emailComunicacao,
            String telefone,
            String nomeUsuario,
            boolean nomeVerificado,
            boolean cpfVerificado,
            boolean emailVerificado,
            boolean telefoneVerificado,
            boolean twoFactorAtivo) {}

    public record CampoSimplesRequest(
            @NotBlank String campo,
            String valor,
            Boolean twoFactorAtivo) {}

    public record SolicitarVerificacaoRequest(
            @NotBlank String campo,
            @NotBlank String canal,
            String novoValor) {}

    public record CampoProtegidoRequest(
            @NotBlank String campo,
            @NotBlank String valor,
            @NotBlank String codigo) {}

    @GET
    @Path("/me")
    @Transactional
    public PerfilResponse meuPerfil() {
        PerfilUsuario perfil = obterOuCriarPerfil();
        return toResponse(perfil);
    }

    @PUT
    @Path("/me/simples")
    @Transactional
    public PerfilResponse atualizarCampoSimples(@Valid @NotNull CampoSimplesRequest req) {
        PerfilUsuario perfil = obterOuCriarPerfil();
        switch (req.campo()) {
            case "nomePreferencia" -> perfil.nomePreferencia = limpar(req.valor());
            case "enderecoFiscal" -> perfil.enderecoFiscal = limpar(req.valor());
            case "ocupacao" -> perfil.ocupacao = limpar(req.valor());
            case "nomeUsuario" -> perfil.nomeUsuario = limpar(req.valor());
            case "twoFactorAtivo" -> {
                if (req.twoFactorAtivo() != null) {
                    perfil.twoFactorAtivo = req.twoFactorAtivo();
                }
            }
            default -> throw new WebApplicationException(
                    Response.status(Response.Status.BAD_REQUEST)
                            .entity(Map.of("erro", "Campo inválido para edição direta."))
                            .build());
        }
        return toResponse(perfil);
    }

    @POST
    @Path("/verificacao/solicitar")
    @Transactional
    public Response solicitarVerificacao(@Valid @NotNull SolicitarVerificacaoRequest req) {
        PerfilUsuario perfil = obterOuCriarPerfil();
        String finalidade = mapearFinalidade(req.campo());
        if (!"EMAIL".equals(req.canal())) {
            throw new jakarta.ws.rs.BadRequestException("O código só pode ser enviado por e-mail.");
        }
        String novoValor = normalizarValor(req.campo(), req.novoValor());
        String destinoEmail = "emailComunicacao".equals(req.campo()) ? novoValor : jwt.<String>getClaim("email");

        verificacaoService.gerarEEnviarCodigo(
                perfil.keycloakSubject,
                destinoEmail,
                req.canal(),
                finalidade,
                perfil.nomeCompleto,
                novoValor);

        return Response.ok(Map.of(
                "mensagem", "Código de verificação solicitado para " + VerificacaoService.mascararEmail(destinoEmail),
                "destinoMascarado", VerificacaoService.mascararEmail(destinoEmail),
                "canal", req.canal().toUpperCase(),
                "expiraMinutos", 5)).build();
    }

    @PUT
    @Path("/me/protegido")
    @Transactional
    public PerfilResponse atualizarCampoProtegido(@Valid @NotNull CampoProtegidoRequest req) {
        PerfilUsuario perfil = obterOuCriarPerfil();
        String finalidade = mapearFinalidade(req.campo());

        String val = normalizarValor(req.campo(), req.valor());
        verificacaoService.validarCodigo(perfil.keycloakSubject, finalidade, req.codigo(), val);

        switch (req.campo()) {
            case "nomeCompleto" -> {
                perfil.nomeCompleto = val;
                perfil.nomeVerificado = true;
            }
            case "cpf" -> {
                perfil.cpf = val;
                perfil.cpfVerificado = true;
            }
            case "emailComunicacao" -> {
                perfil.emailComunicacao = val.toLowerCase();
                perfil.emailVerificado = true;
            }
            case "telefone" -> {
                perfil.telefone = val;
                perfil.telefoneVerificado = false;
            }
            default -> throw new WebApplicationException(
                    Response.status(Response.Status.BAD_REQUEST)
                            .entity(Map.of("erro", "Campo protegido inválido."))
                            .build());
        }
        return toResponse(perfil);
    }

    private String normalizarValor(String campo, String valor) {
        String limpo = valor == null ? "" : valor.trim();
        boolean valido = switch (campo) {
            case "nomeCompleto" -> !limpo.isBlank() && limpo.length() <= 160;
            case "emailComunicacao" -> limpo.length() <= 160 && limpo.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+");
            case "cpf" -> limpo.matches("[0-9]{11}|[0-9]{3}\\.[0-9]{3}\\.[0-9]{3}-[0-9]{2}");
            case "telefone" -> limpo.length() <= 30 && limpo.matches("[0-9+() -]{10,30}")
                    && limpo.replaceAll("[^0-9]", "").length() >= 10;
            default -> false;
        };
        if (!valido) {
            throw new WebApplicationException(Response.status(Response.Status.BAD_REQUEST)
                    .entity(Map.of("erro", "Confira o novo valor para este campo.")).build());
        }
        return "emailComunicacao".equals(campo) ? limpo.toLowerCase(Locale.ROOT) : limpo;
    }

    private String mapearFinalidade(String campo) {
        return switch (campo) {
            case "nomeCompleto" -> "PERFIL_NOME";
            case "cpf" -> "PERFIL_CPF";
            case "emailComunicacao" -> "PERFIL_EMAIL";
            case "telefone" -> "PERFIL_TELEFONE";
            default -> throw new WebApplicationException(
                    Response.status(Response.Status.BAD_REQUEST)
                            .entity(Map.of("erro", "Campo não requer verificação OTP: " + campo))
                            .build());
        };
    }

    private PerfilUsuario obterOuCriarPerfil() {
        String sub = jwt.getSubject();
        enderecos.bloquearConta(sub);
        PerfilUsuario existente = PerfilUsuario.buscarPorSubject(sub);
        if (existente != null) {
            return existente;
        }

        String nomeJwt = jwt.<String>getClaim("name");
        String emailJwt = jwt.<String>getClaim("email");
        String preferredUsername = jwt.<String>getClaim("preferred_username");
        var clienteOpt = clientes.find("keycloakSubject", sub).firstResultOptional();
        String nomeCliente = clienteOpt
                .map(c -> c.getPessoa() != null ? c.getPessoa().getNome() : null)
                .orElse(null);
        String cpfCliente = clienteOpt
                .map(c -> c.getPessoa() != null ? c.getPessoa().getCpf() : null)
                .orElse(null);

        PerfilUsuario novo = new PerfilUsuario();
        novo.keycloakSubject = sub;
        novo.nomeCompleto = (nomeCliente != null && !nomeCliente.isBlank()) ? nomeCliente : (nomeJwt != null ? nomeJwt : "");
        novo.cpf = cpfCliente != null ? cpfCliente : "";
        novo.nomePreferencia = novo.nomeCompleto;
        novo.enderecoFiscal = "";
        novo.ocupacao = "";
        novo.emailComunicacao = emailJwt != null ? emailJwt : "";
        novo.telefone = "";
        novo.nomeUsuario = (preferredUsername != null && !preferredUsername.contains("@"))
                ? preferredUsername.toUpperCase()
                : (emailJwt != null && emailJwt.contains("@")
                        ? emailJwt.substring(0, emailJwt.indexOf('@')).toUpperCase()
                        : "COLECIONADOR");
        novo.nomeVerificado = !novo.nomeCompleto.isBlank();
        novo.cpfVerificado = novo.cpf != null && !novo.cpf.isBlank();
        novo.emailVerificado = novo.emailComunicacao != null && !novo.emailComunicacao.isBlank();
        novo.telefoneVerificado = novo.telefone != null && !novo.telefone.isBlank();
        novo.twoFactorAtivo = true;
        novo.persist();
        return novo;
    }

    private PerfilResponse toResponse(PerfilUsuario p) {
        return new PerfilResponse(
                nvl(p.nomeCompleto),
                nvl(p.cpf),
                nvl(p.nomePreferencia),
                nvl(p.enderecoFiscal),
                nvl(p.ocupacao),
                nvl(p.emailComunicacao),
                nvl(p.telefone),
                nvl(p.nomeUsuario),
                p.nomeVerificado,
                p.cpfVerificado,
                p.emailVerificado,
                p.telefoneVerificado,
                p.twoFactorAtivo);
    }

    private String nvl(String s) {
        return s != null ? s : "";
    }

    private String limpar(String s) {
        return s != null ? s.trim() : "";
    }
}
