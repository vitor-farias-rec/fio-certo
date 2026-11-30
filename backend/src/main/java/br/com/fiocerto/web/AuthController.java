package br.com.fiocerto.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService accounts;
    private final Map<String, Integer> attempts = new HashMap<>();
    private long windowStart = System.nanoTime();

    public AuthController(AuthService accounts) { this.accounts = accounts; }

    public record Credentials(String name, String email, String password, String convite) {}
    public record Choice(String role) {}
    public record Recovery(String email, String recoveryCode, String password) {}

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthService.Account register(@RequestBody Credentials body, HttpServletRequest request) {
        limit("signup", request.getRemoteAddr(), 20);
        return signIn(request, accounts.register(body.email(), body.password(), body.name(),body.convite()));
    }

    @PostMapping("/login")
    public AuthService.Account login(@RequestBody Credentials body, HttpServletRequest request) {
        limit("login", request.getRemoteAddr(), 90);
        return signIn(request, accounts.login(body.email(), body.password()));
    }

    @PostMapping("/recover")
    public AuthService.Account recover(@RequestBody Recovery body, HttpServletRequest request) {
        limit("recover", request.getRemoteAddr(), 20);
        return signIn(request, accounts.recover(body.email(), body.recoveryCode(), body.password()));
    }

    @GetMapping("/me")
    public AuthService.Account me(HttpServletRequest request) {
        HttpSession s = authenticated(request);
        synchronized (s) {
            return accounts.describe((Integer)s.getAttribute("uid"), (String)s.getAttribute("role"), null);
        }
    }

    @PostMapping("/role")
    public AuthService.Account role(@RequestBody Choice body, HttpServletRequest request) {
        HttpSession s = authenticated(request);
        String role = body.role();
        if (role == null || !java.util.Set.of("faccao","atacadista","representante","lojista").contains(role))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecione um dos perfis disponíveis.");
        synchronized (s) {
            int uid = (Integer)s.getAttribute("uid");
            AuthService.Grant grant = accounts.grant(uid, role);
            s.setAttribute("workspaceId", grant.workspace());
            s.setAttribute("actorId", grant.actor());
            s.setAttribute("role", role);
            return accounts.describe(uid, role, null);
        }
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request) {
        HttpSession s = request.getSession(false);
        if (s != null) s.invalidate();
    }

    private AuthService.Account signIn(HttpServletRequest request, AuthService.Ticket ticket) {
        AuthService.Account account = accounts.describe(ticket.uid(), null, ticket.recoveryCode());
        HttpSession previous = request.getSession(false);
        if (previous != null) previous.invalidate();
        HttpSession fresh = request.getSession(true);
        fresh.setAttribute("uid", ticket.uid());
        fresh.setAttribute("authVersion", ticket.version());
        return account;
    }

    private static HttpSession authenticated(HttpServletRequest request) {
        HttpSession s = request.getSession(false);
        if (s == null || !(s.getAttribute("uid") instanceof Integer))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre para continuar.");
        return s;
    }

    private synchronized void limit(String action, String peer, int max) {
        long now = System.nanoTime();
        if (now - windowStart >= Duration.ofMinutes(5).toNanos()) {
            windowStart = now;
            attempts.clear();
        }
        // Usa a origem da conexão normalizada pelo servidor, nunca um
        // X-Forwarded-For recebido diretamente de um cliente.
        String key = action + ":" + peer;
        if ((!attempts.containsKey(key) && attempts.size() >= 20_000) || attempts.getOrDefault(key, 0) >= max)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Aguarde alguns minutos e tente novamente.");
        attempts.merge(key, 1, Integer::sum);
    }
}
