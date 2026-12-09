package io.github.ojoseguilherme.security;

import io.quarkus.oidc.JavaScriptRequestChecker;
import io.quarkus.vertx.http.runtime.security.ChallengeData;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;

@ApplicationScoped
public class ApiChallenge implements JavaScriptRequestChecker {
    @Override
    public boolean isJavaScriptRequest(RoutingContext context) {
        // Somente a navegação de login inicia o fluxo OIDC, inclusive no acesso via curl.
        return !"/auth/login".equals(context.normalizedPath());
    }

    @Override
    public ChallengeData getChallenge(RoutingContext context) {
        return new ChallengeData(401, "WWW-Authenticate", "OIDC realm=\"coldwheels\"");
    }
}
