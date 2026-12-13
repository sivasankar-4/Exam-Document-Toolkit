package com.examtoolkit.admin;

import com.examtoolkit.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Admin user management and audit-log reads. ROLE_ADMIN only. */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserController {

    private final AdminUserRepository userRepository;
    private final AdminRoleRepository roleRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public AdminUserController(AdminUserRepository userRepository,
                               AdminRoleRepository roleRepository,
                               AuditLogRepository auditLogRepository,
                               PasswordEncoder passwordEncoder,
                               AuditService auditService) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.auditLogRepository = auditLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    public record CreateUserRequest(
            @NotBlank String username,
            @NotBlank @Size(min = PasswordPolicy.MIN_LENGTH,
                    message = "must be at least " + PasswordPolicy.MIN_LENGTH + " characters") String password,
            String displayName,
            @NotBlank String role) {
    }

    public record UserResponse(Long id, String username, String displayName, boolean enabled,
                               Set<String> roles) {
        static UserResponse from(AdminUser user) {
            return new UserResponse(user.getId(), user.getUsername(), user.getDisplayName(), user.isEnabled(),
                    user.getRoles().stream().map(AdminRole::getName).collect(Collectors.toSet()));
        }
    }

    public record AuditLogResponse(Long id, String actor, String action, String entityType, Long entityId,
                                   String details, String createdAt) {
        static AuditLogResponse from(AuditLog log) {
            return new AuditLogResponse(log.getId(), log.getActor(), log.getAction(), log.getEntityType(),
                    log.getEntityId(), log.getDetails(),
                    log.getCreatedAt() == null ? null : log.getCreatedAt().toString());
        }
    }

    @GetMapping("/users")
    public List<UserResponse> listUsers() {
        return userRepository.findAll().stream().map(UserResponse::from).toList();
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createUser(@Valid @RequestBody CreateUserRequest request) {
        if (userRepository.existsByUsername(request.username())) {
            throw ApiException.conflict("Username already exists: " + request.username());
        }
        AdminRole role = roleRepository.findByName(request.role())
                .orElseThrow(() -> ApiException.badRequest("Unknown role: " + request.role()));
        AdminUser user = new AdminUser(request.username(),
                passwordEncoder.encode(request.password()), request.displayName());
        user.getRoles().add(role);
        AdminUser saved = userRepository.save(user);
        auditService.record("CREATE", "AdminUser", saved.getId(), "role=" + request.role());
        return UserResponse.from(saved);
    }

    @GetMapping("/audit-logs")
    public List<AuditLogResponse> auditLogs() {
        return auditLogRepository.findTop100ByOrderByCreatedAtDesc().stream()
                .map(AuditLogResponse::from).toList();
    }
}
