package io.github.ojoseguilherme.resource;

import io.github.ojoseguilherme.service.PagamentoPix;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.jwt.JsonWebToken;

import java.util.Map;

@Path("/pix")
@Produces(MediaType.APPLICATION_JSON)
public class PagamentoPixResource {
    @Inject PagamentoPix pix;
    @Inject JsonWebToken jwt;

    @GET @Path("/disponibilidade") @PermitAll
    public Map<String, Boolean> disponibilidade() { return Map.of("ativo", pix.ativo()); }

    @POST @Path("/pedido/{id}") @RolesAllowed({"CLIENTE", "ADMIN"})
    public Response emitir(@PathParam("id") Long id) {
        pix.registrarTentativa(id, jwt.getSubject());
        return Response.ok(pix.emitir(id, jwt.getSubject())).header("Cache-Control", "no-store").build();
    }

    @GET @Path("/pedido/{id}") @RolesAllowed({"CLIENTE", "ADMIN"})
    public Response consultar(@PathParam("id") Long id) {
        return Response.ok(pix.consultar(id, jwt.getSubject())).header("Cache-Control", "no-store").build();
    }

    @POST @Path("/webhook") @PermitAll
    public Response notificar(@QueryParam("data.id") Long id, @QueryParam("type") String tipo,
            @HeaderParam("x-request-id") String requestId, @HeaderParam("x-signature") String assinatura) {
        if (id == null || id <= 0 || !pix.assinaturaValida(id, requestId, assinatura)) {
            return Response.status(401).build();
        }
        if (tipo == null || "payment".equals(tipo)) pix.notificar(id);
        return Response.noContent().build();
    }
}
