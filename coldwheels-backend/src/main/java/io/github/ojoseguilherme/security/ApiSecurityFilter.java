package io.github.ojoseguilherme.security;

import java.util.Set;
import io.vertx.core.http.HttpHeaders;
import io.vertx.ext.web.Router;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.ws.rs.Priorities;
import jakarta.annotation.Priority;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.container.PreMatching;
import jakarta.ws.rs.container.ContainerResponseContext;
import jakarta.ws.rs.container.ContainerResponseFilter;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;

@Provider
@PreMatching
@Priority(Priorities.AUTHENTICATION)
@ApplicationScoped
public class ApiSecurityFilter implements ContainerRequestFilter, ContainerResponseFilter {
    private static final Set<String> LEITURA = Set.of("GET", "HEAD", "OPTIONS");

    @Override
    public void filter(ContainerRequestContext request) {
        if (!LEITURA.contains(request.getMethod()) && request.getCookies().containsKey("q_session")
                && !"1".equals(request.getHeaderString("X-ColdWheels-Request"))) {
            request.abortWith(Response.status(403).build());
        }
    }

    @Override
    public void filter(ContainerRequestContext request, ContainerResponseContext response) {
        if (request.getUriInfo().getPath().replaceFirst("^/", "").startsWith("auth/")) {
            response.getHeaders().putSingle(HttpHeaders.CACHE_CONTROL.toString(), "no-store");
        }
    }

    void protegerLogout(@Observes Router router) {
        router.route("/auth/logout").order(-10000).handler(ctx -> {
            if ("cross-site".equals(ctx.request().getHeader("Sec-Fetch-Site"))) {
                ctx.response().setStatusCode(403).end();
            } else {
                ctx.next();
            }
        });
    }
}
