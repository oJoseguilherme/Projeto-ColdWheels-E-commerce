package io.github.ojoseguilherme.resource;

import java.util.ArrayList;
import java.util.List;
import io.github.ojoseguilherme.service.CarrinhoService;
import io.github.ojoseguilherme.service.PistaService;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

@Path("/catalogo")
@RolesAllowed({"CLIENTE", "ADMIN"})
@Produces(MediaType.APPLICATION_JSON)
public class CatalogoResource {
    @Inject CarrinhoService carrinhos;
    @Inject PistaService pistas;

    public record Produto(Long id, String tipo, String nome, Number preco, String imagemUrl) {}

    @GET
    @Transactional
    public List<Produto> listar() {
        List<Produto> itens = new ArrayList<>();
        for (var c : carrinhos.findAll()) {
            var imagem = c.getImagemPrincipal();
            itens.add(new Produto(c.getId(), "Carrinho", c.getNome(), c.getPreco(),
                    imagem == null ? null : "/arquivos/" + imagem.getId()));
        }
        for (var p : pistas.findAll()) {
            itens.add(new Produto(p.id(), "Pista", p.nome(), p.preco(), p.imagemUrl()));
        }
        return itens;
    }
}
