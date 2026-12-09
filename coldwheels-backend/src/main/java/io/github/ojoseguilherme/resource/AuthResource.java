package io.github.ojoseguilherme.resource;

import java.net.URI;
import java.util.List;
import java.util.Map;

import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.jwt.JsonWebToken;

import io.github.ojoseguilherme.dto.ClienteRequestDTO;
import io.github.ojoseguilherme.repository.ClienteRepository;
import io.github.ojoseguilherme.service.ClienteService;
import io.quarkus.oidc.IdToken;
import io.quarkus.security.Authenticated;
import io.quarkus.security.identity.SecurityIdentity;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@Path("/auth")
@Produces(MediaType.APPLICATION_JSON)
public class AuthResource {
    @Inject SecurityIdentity identity;
    @Inject @IdToken JsonWebToken token;
    @Inject ClienteRepository clientes;
    @Inject ClienteService service;
    @ConfigProperty(name = "coldwheels.frontend") URI frontend;

    public record Sessao(boolean autenticado, String nome, String email, List<String> roles,
                         boolean cadastroCompleto) {}

    @GET
    @Path("/login")
    @Authenticated
    public Response login() {
        return Response.seeOther(frontend.resolve("/entrar")).build();
    }

    @GET
    @Path("/saiu")
    @PermitAll
    public Response saiu() {
        return Response.seeOther(frontend.resolve("/entrar")).build();
    }

    @GET
    @Path("/me")
    @PermitAll
    @Transactional
    public Sessao me() {
        if (identity.isAnonymous()) {
            return new Sessao(false, "", "", List.of(), false);
        }
        var roles = List.of("ADMIN", "CLIENTE").stream().filter(identity::hasRole).toList();
        String nome = token.getClaim("name");
        String email = token.getClaim("email");
        boolean completo = identity.hasRole("ADMIN") || clientes.count("keycloakSubject", token.getSubject()) > 0;
        return new Sessao(true, nome == null ? identity.getPrincipal().getName() : nome,
                email == null ? "" : email, roles, completo);
    }

    @POST
    @Path("/perfil")
    @Consumes(MediaType.APPLICATION_JSON)
    @RolesAllowed("CLIENTE")
    @Transactional
    public Response completarPerfil(@Valid @NotNull ClienteRequestDTO dados) {
        String email = token.getClaim("email");
        if (email == null || !email.equalsIgnoreCase(dados.email().trim())) {
            return Response.status(400).entity(Map.of("message", "Use o e-mail da sua conta.")).build();
        }
        String subject = token.getSubject();
        if (clientes.count("keycloakSubject", subject) > 0) {
            return Response.status(409).entity(Map.of("message", "Sua conta já possui cadastro.")).build();
        }
        var perfil = service.create(dados);
        clientes.findById(perfil.id()).setKeycloakSubject(subject);
        clientes.flush();
        return Response.status(201).entity(perfil).build();
    }
}
