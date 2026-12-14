package io.github.ojoseguilherme.resource;

import org.eclipse.microprofile.jwt.JsonWebToken;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

import io.github.ojoseguilherme.dto.AtualizarLocalizacaoRequestDTO;
import io.github.ojoseguilherme.service.RastreamentoEntregaService;
import io.quarkus.security.identity.SecurityIdentity;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.Map;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@Path("/rastreamento")
@Produces(MediaType.APPLICATION_JSON)
@Tag(name = "Rastreamento", description = "Rastreamento em tempo real de entregas ColdWheels")
public class RastreamentoResource {

    public record CodigoEntrega(@NotNull @Pattern(regexp = "[0-9]{6}") String codigo) {}

    @Inject
    RastreamentoEntregaService service;

    @Inject
    SecurityIdentity identity;

    @Inject
    JsonWebToken jwt;

    @POST
    @Path("/pedido/{pedidoId}/iniciar")
    @RolesAllowed("ADMIN")
    @Operation(summary = "Inicia o rastreamento de um pedido e gera um token exclusivo para o entregador")
    public Response iniciar(@PathParam("pedidoId") Long pedidoId) {
        return Response.ok(service.iniciarOuGerarLink(pedidoId)).build();
    }

    @GET
    @Path("/pedido/{pedidoId}/admin")
    @RolesAllowed("ADMIN")
    @Operation(summary = "Consulta o link e o estado administrativo de rastreamento de um pedido")
    public Response obterLinkAdmin(@PathParam("pedidoId") Long pedidoId) {
        return Response.ok(service.obterLinkAdmin(pedidoId)).build();
    }

    @POST
    @Path("/pedido/{pedidoId}/revogar")
    @RolesAllowed("ADMIN")
    @Operation(summary = "Revoga imediatamente o link do entregador e encerra o rastreamento")
    public Response revogar(@PathParam("pedidoId") Long pedidoId) {
        return Response.ok(service.revogar(pedidoId)).build();
    }

    @GET
    @Path("/pedido/{pedidoId}")
    @RolesAllowed({ "CLIENTE", "ADMIN" })
    @Operation(summary = "Consulta a última localização do entregador (somente dono do pedido ou ADMIN)")
    public Response consultarLocalizacao(@PathParam("pedidoId") Long pedidoId) {
        boolean isAdmin = identity.hasRole("ADMIN");
        String subject = jwt != null ? jwt.getSubject() : null;
        return Response.ok(service.consultarParaUsuario(pedidoId, subject, isAdmin)).build();
    }

    @GET
    @Path("/pedido/{pedidoId}/codigo")
    @RolesAllowed({"CLIENTE", "ADMIN"})
    public Response codigo(@PathParam("pedidoId") Long pedidoId) {
        return Response.ok(Map.of("codigo", service.codigoParaDono(pedidoId, jwt.getSubject())))
                .header("Cache-Control", "no-store").build();
    }

    @PUT
    @Path("/pedido/{pedidoId}/destino")
    @Consumes(MediaType.APPLICATION_JSON)
    @RolesAllowed({"CLIENTE", "ADMIN"})
    public Response destino(@PathParam("pedidoId") Long pedidoId, @Valid @NotNull AtualizarLocalizacaoRequestDTO dto) {
        return Response.ok(service.salvarDestino(pedidoId, jwt.getSubject(), identity.hasRole("ADMIN"), dto)).build();
    }

    @GET
    @Path("/entregador/{token}")
    @PermitAll
    @Operation(summary = "Valida o token exclusivo do entregador e retorna dados básicos do pedido")
    public Response validarToken(@PathParam("token") String token) {
        return Response.ok(service.consultarPorToken(token)).build();
    }

    @PUT
    @Path("/entregador/{token}/localizacao")
    @Consumes(MediaType.APPLICATION_JSON)
    @PermitAll
    @Operation(summary = "Recebe atualização periódica de coordenadas GPS do entregador")
    public Response atualizarLocalizacao(
            @PathParam("token") String token,
            @Valid @NotNull AtualizarLocalizacaoRequestDTO dto) {
        return Response.ok(service.atualizarLocalizacao(token, dto)).build();
    }

    @POST
    @Path("/entregador/{token}/concluir")
    @PermitAll
    @Operation(summary = "Encerra o compartilhamento de localização e marca o pedido como ENTREGUE")
    @Consumes(MediaType.APPLICATION_JSON)
    public Response concluirEntrega(@PathParam("token") String token, @Valid @NotNull CodigoEntrega dto) {
        return Response.ok(service.concluirPorToken(token, dto.codigo())).build();
    }
}
