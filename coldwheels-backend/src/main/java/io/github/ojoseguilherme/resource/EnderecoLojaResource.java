package io.github.ojoseguilherme.resource;

import java.util.List;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;
import io.github.ojoseguilherme.dto.DadosEnderecoLoja;
import io.github.ojoseguilherme.model.EnderecoLoja;
import io.github.ojoseguilherme.service.EnderecosLoja;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;

@Path("/minha-conta/enderecos")
@RolesAllowed({"CLIENTE", "ADMIN"})
@Consumes(MediaType.APPLICATION_JSON)
@Produces(MediaType.APPLICATION_JSON)
@Transactional
public class EnderecoLojaResource {
    @Inject EnderecosLoja enderecos;
    @Inject JsonWebToken jwt;

    public record Entrada(@Valid @NotNull DadosEnderecoLoja dados, boolean padrao) {}
    public record Saida(UUID id, DadosEnderecoLoja dados, boolean padrao) {
        static Saida de(EnderecoLoja e) { return new Saida(e.id, e.dados, e.padrao); }
    }

    @GET
    public List<Saida> listar() {
        return enderecos.listar(jwt.getSubject()).stream().map(Saida::de).toList();
    }

    @POST
    public Saida criar(@Valid @NotNull Entrada entrada) {
        String titular = jwt.getSubject();
        enderecos.bloquearConta(titular);
        boolean primeiro = EnderecoLoja.count("titular", titular) == 0;
        EnderecoLoja e = new EnderecoLoja();
        e.titular = titular;
        e.dados = entrada.dados();
        e.persist();
        if (primeiro || entrada.padrao()) enderecos.definirPadrao(e);
        return Saida.de(e);
    }

    @PUT @Path("/{id}")
    public Saida alterar(@PathParam("id") UUID id, @Valid @NotNull Entrada entrada) {
        EnderecoLoja e = buscarParaAlteracao(id);
        e.dados = entrada.dados();
        if (entrada.padrao()) enderecos.definirPadrao(e);
        return Saida.de(e);
    }

    @PUT @Path("/{id}/padrao")
    public void definirPadrao(@PathParam("id") UUID id) {
        enderecos.definirPadrao(buscarParaAlteracao(id));
    }

    @DELETE @Path("/{id}")
    public void excluir(@PathParam("id") UUID id) {
        EnderecoLoja e = buscarParaAlteracao(id);
        e.delete();
        if (e.padrao) enderecos.listar(e.titular).stream().findFirst().ifPresent(proximo -> proximo.padrao = true);
    }

    private EnderecoLoja buscarParaAlteracao(UUID id) {
        String titular = jwt.getSubject();
        enderecos.bloquearConta(titular);
        return enderecos.buscar(titular, id);
    }
}
