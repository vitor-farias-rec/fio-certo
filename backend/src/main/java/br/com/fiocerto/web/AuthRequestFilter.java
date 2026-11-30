package br.com.fiocerto.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class AuthRequestFilter extends OncePerRequestFilter {
    private static final Set<String> READ_METHODS = Set.of("GET", "HEAD", "OPTIONS");
    private static final Set<String> OPEN_PATHS = Set.of("/api/auth/register","/api/auth/login","/api/auth/recover","/api/auth/logout");
    private final AuthService accounts;

    public AuthRequestFilter(AuthService accounts) { this.accounts = accounts; }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        if (request.getServletPath().startsWith("/api/")) {
            response.setHeader("Cache-Control", "no-store, private");
            response.setHeader("X-Content-Type-Options", "nosniff");
            // A aplicação usa proxy da mesma origem. Um formulário de outro site
            // não envia este cabeçalho; requisições CORS exigiriam preflight.
            if (!READ_METHODS.contains(request.getMethod()) && !"web".equals(request.getHeader("X-Fio-Certo"))) {
                response.setStatus(403);
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"message\":\"Requisição inválida. Recarregue a página.\"}");
                return;
            }
            HttpSession session = request.getSession(false);
            if (session != null && !OPEN_PATHS.contains(request.getServletPath())
                    && session.getAttribute("uid") instanceof Integer uid
                    && (!(session.getAttribute("authVersion") instanceof Integer version) || !accounts.currentSession(uid,version))) {
                response.setStatus(401);
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"message\":\"Sua sessão expirou. Entre novamente.\"}");
                return;
            }
        }
        chain.doFilter(request, response);
    }
}
