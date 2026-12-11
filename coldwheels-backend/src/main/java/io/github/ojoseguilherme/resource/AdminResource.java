package io.github.ojoseguilherme.resource;

import java.util.List;
import java.util.Map;

import org.eclipse.microprofile.jwt.JsonWebToken;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

import io.github.ojoseguilherme.security.KeycloakAdminService;
import io.github.ojoseguilherme.security.KeycloakAdminService.UsuarioKeycloak;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@Path("/administradores")
@RolesAllowed("ADMIN")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(name = "Administradores", description = "Gerenciamento de administradores diretamente no Keycloak via API")
public class AdminResource {

    @Inject
    KeycloakAdminService keycloak;

    @Inject
    JsonWebToken jwt;

    public record AdminCreateRequest(
            @NotBlank(message = "Informe o nome do administrador.") String nome,
            @NotBlank(message = "Informe o e-mail.") @Email(message = "E-mail inválido.") String email,
            @NotBlank(message = "Informe uma senha.") @Size(min = 6, message = "A senha deve ter pelo menos 6 caracteres.") String senha) {}

    public record StatusRequest(boolean enabled) {}

    @GET
    @Operation(summary = "Lista todos os administradores cadastrados no Keycloak")
    public List<UsuarioKeycloak> listar() {
        return keycloak.listarUsuariosPorRole("ADMIN");
    }

    @POST
    @Operation(summary = "Cadastra um novo administrador no Keycloak com a role ADMIN")
    public Response criar(@Valid @NotNull AdminCreateRequest req) {
        String id = keycloak.criarUsuario(req.nome(), req.email(), req.senha(), "ADMIN");
        return Response.status(Response.Status.CREATED).entity(
                new UsuarioKeycloak(id, req.nome().trim(), req.email().trim().toLowerCase(), true, List.of("ADMIN"))
        ).build();
    }

    @PATCH
    @Path("/{id}/status")
    @Operation(summary = "Ativa ou desativa um administrador no Keycloak")
    public Response atualizarStatus(@PathParam("id") String id, @NotNull StatusRequest req) {
        if (jwt != null && id.equals(jwt.getSubject()) && !req.enabled()) {
            return Response.status(400)
                    .entity(Map.of("message", "Você não pode desativar sua própria conta de administrador."))
                    .build();
        }
        keycloak.atualizarStatusUsuario(id, req.enabled());
        return Response.noContent().build();
    }

    @DELETE
    @Path("/{id}")
    @Operation(summary = "Remove um administrador do Keycloak")
    public Response remover(@PathParam("id") String id) {
        if (jwt != null && id.equals(jwt.getSubject())) {
            return Response.status(400)
                    .entity(Map.of("message", "Você não pode excluir sua própria conta de administrador."))
                    .build();
        }
        keycloak.excluirUsuario(id);
        return Response.noContent().build();
    }
}
