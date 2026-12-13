package com.examtoolkit.admin;

import com.examtoolkit.common.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin sign-in / sign-out / password change (SEC-01, SEC-02).
 *
 * Login exchanges username + password (sent once, over HTTPS) for an
 * expiring bearer token; the password itself is never stored by the
 * client or sent again. Failed logins are throttled per username + IP.
 * Changing the password revokes every existing token, including the
 * caller's, so all sessions must sign in again with the new password.
 */
@RestController
@RequestMapping("/api/admin/auth")
public class AdminAuthController {

    private final AuthenticationManager authenticationManager;
    private final AdminTokenService tokenService;
    private final LoginAttemptService loginAttempts;
    private final AdminUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public AdminAuthController(AuthenticationManager authenticationManager,
                               AdminTokenService tokenService,
                               LoginAttemptService loginAttempts,
                               AdminUserRepository userRepository,
                               PasswordEncoder passwordEncoder,
                               AuditService auditService) {
        this.authenticationManager = authenticationManager;
        this.tokenService = tokenService;
        this.loginAttempts = loginAttempts;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {
    }

    public record LoginResponse(String token, String tokenType, String expiresAt, String username) {
    }

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = PasswordPolicy.MIN_LENGTH,
                    message = "must be at least " + PasswordPolicy.MIN_LENGTH + " characters")
            String newPassword) {
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request,
                                               HttpServletRequest httpRequest) {
        String clientIp = httpRequest.getRemoteAddr();
        long lockedFor = loginAttempts.lockedForSeconds(request.username(), clientIp);
        if (lockedFor > 0) {
            throw tooManyAttempts(lockedFor);
        }
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.username(), request.password()));
        } catch (AuthenticationException e) {
            // Unknown user, wrong password and disabled account all look the
            // same to the caller; only the throttle counter learns anything.
            if (loginAttempts.recordFailure(request.username(), clientIp)) {
                throw tooManyAttempts(loginAttempts.lockedForSeconds(request.username(), clientIp));
            }
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid username or password");
        }
        loginAttempts.recordSuccess(request.username(), clientIp);
        AdminTokenService.IssuedToken issued = tokenService.issue(authentication.getName());
        return ResponseEntity.ok(new LoginResponse(
                issued.token(), "Bearer", issued.expiresAt().toString(), authentication.getName()));
    }

    @PostMapping("/logout")
    @PreAuthorize("isAuthenticated()")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false)
                       String authorization) {
        tokenService.revoke(BearerTokenAuthenticationFilter.extractToken(authorization));
    }

    @PostMapping("/change-password")
    @PreAuthorize("isAuthenticated()")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        Authentication authentication = org.springframework.security.core.context
                .SecurityContextHolder.getContext().getAuthentication();
        AdminUser user = userRepository.findByUsername(authentication.getName())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Session is no longer valid"));
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("New password must be different from the current password");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        tokenService.revokeAllForUser(user.getUsername());
        auditService.record("CHANGE_PASSWORD", "AdminUser", user.getId(), "password changed; all sessions revoked");
    }

    private static ApiException tooManyAttempts(long retryAfterSeconds) {
        long minutes = Math.max(1, (retryAfterSeconds + 59) / 60);
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                "Too many failed sign-in attempts. Try again in about " + minutes
                        + (minutes == 1 ? " minute." : " minutes."));
    }
}
