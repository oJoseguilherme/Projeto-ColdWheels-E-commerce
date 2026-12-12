package io.github.ojoseguilherme.resource;

import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

import io.github.ojoseguilherme.dto.ClienteRequestDTO;
import io.github.ojoseguilherme.service.ClienteService;
import jakarta.inject.Inject;
import jakarta.annotation.security.RolesAllowed;
import io.github.ojoseguilherme.model.Cliente;
import io.github.ojoseguilherme.security.KeycloakAdminService;
import jakarta.persistence.EntityManager;
import java.util.HashSet;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@Path("/clientes")
@RolesAllowed("ADMIN")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@Tag(
    name = "Clientes",
    description = "Endpoints para gerenciamento de clientes do ColdWheels"
)
public class ClienteResource {

    @Inject
    ClienteService service;

    @GET
    @Operation(summary = "Lista todos os clientes")
    public Response buscarTodos() {
        return Response.ok(service.findAll()).build();
    }

    @Inject EntityManager entityManager;
    @Inject KeycloakAdminService keycloak;

    public record ContaPendente(String id, String nome, String email) {}

    @GET
    @Path("/contas-pendentes")
    public Response contasPendentes() {
        var vinculados = new HashSet<>(entityManager.createQuery(
                "select c.keycloakSubject from " + Cliente.class.getSimpleName() + " c where c.keycloakSubject is not null",
                String.class).getResultList());
        keycloak.listarUsuariosPorRole("ADMIN").forEach(usuario -> vinculados.add(usuario.id()));
        var contas = keycloak.listarUsuariosPorRole("CLIENTE").stream()
                .filter(usuario -> !vinculados.contains(usuario.id()))
                .map(usuario -> new ContaPendente(usuario.id(), usuario.nome(), usuario.email()))
                .sorted(java.util.Comparator.comparing(ContaPendente::nome, String.CASE_INSENSITIVE_ORDER))
                .toList();
        return Response.ok(contas).header("Cache-Control", "no-store").build();
    }

    @GET
    @Path("/{id}")
    @Operation(summary = "Busca um cliente pelo ID")
    public Response buscarPorId(@PathParam("id") Long id) {
        return Response.ok(service.findById(id)).build();
    }

    @POST
    @Operation(summary = "Cadastra um novo cliente")
    public Response incluir(@Valid ClienteRequestDTO dto) {
        return Response.status(Response.Status.CREATED)
                .entity(service.create(dto))
                .build();
    }

    @PUT
    @Path("/{id}")
    @Operation(summary = "Atualiza um cliente existente")
    public Response alterar(
            @PathParam("id") Long id,
            @Valid ClienteRequestDTO dto) {

        return Response.ok(service.update(id, dto)).build();
    }

    @DELETE
    @Path("/{id}")
    @Operation(summary = "Exclui um cliente")
    public Response deletar(@PathParam("id") Long id) {
        service.delete(id);
        return Response.noContent().build();
    }
}