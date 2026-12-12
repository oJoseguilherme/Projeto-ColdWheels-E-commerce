package io.github.ojoseguilherme.security;

import io.vertx.core.http.HttpHeaders;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerResponseContext;
import jakarta.ws.rs.container.ContainerResponseFilter;
import jakarta.ws.rs.ext.Provider;

@Provider
@ApplicationScoped
public class ApiSecurityFilter implements ContainerResponseFilter {

    @Override
    public void filter(ContainerRequestContext request, ContainerResponseContext response) {
        String caminho = request.getUriInfo().getPath().replaceFirst("^/", "");
        if (caminho.startsWith("auth/") || caminho.startsWith("perfil/")
                || caminho.startsWith("minha-conta/") || caminho.equals("pedidos/meus")
                || caminho.startsWith("pedidos/meus/") || caminho.startsWith("rastreamento/")) {
            response.getHeaders().putSingle(HttpHeaders.CACHE_CONTROL.toString(), "no-store");
        }
    }
}
