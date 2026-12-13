package com.examtoolkit.admin;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

/**
 * Creates ONLY the built-in roles/permissions, and — when explicitly enabled
 * via environment variables — a first admin account.
 *
 * It creates NO examination data. Ever. Exam specifications enter the system
 * exclusively through the verified admin workflow (blueprint §14:
 * no fabricated presets).
 */
@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final AdminRoleRepository roleRepository;
    private final AdminPermissionRepository permissionRepository;
    private final AdminUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.bootstrap.enabled:false}")
    private boolean bootstrapEnabled;

    @Value("${app.admin.bootstrap.username:}")
    private String bootstrapUsername;

    @Value("${app.admin.bootstrap.password:}")
    private String bootstrapPassword;

    public DataInitializer(AdminRoleRepository roleRepository,
                           AdminPermissionRepository permissionRepository,
                           AdminUserRepository userRepository,
                           PasswordEncoder passwordEncoder) {
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        AdminPermission specEdit = permission("SPEC_EDIT", "Create and edit draft specifications");
        AdminPermission specVerify = permission("SPEC_VERIFY", "Record verification outcomes");
        AdminPermission specPublish = permission("SPEC_PUBLISH", "Publish and supersede specifications");
        AdminPermission userManage = permission("USER_MANAGE", "Create and manage admin users");

        AdminRole editor = role(AdminRole.EDITOR, "Creates/edits drafts and records verifications");
        editor.getPermissions().addAll(Set.of(specEdit, specVerify));
        roleRepository.save(editor);

        AdminRole admin = role(AdminRole.ADMIN, "Full access including publish/supersede and user management");
        admin.getPermissions().addAll(Set.of(specEdit, specVerify, specPublish, userManage));
        roleRepository.save(admin);

        if (bootstrapEnabled) {
            if (bootstrapUsername.isBlank() || bootstrapPassword.isBlank()) {
                log.warn("Admin bootstrap enabled but username/password not set; skipping.");
                return;
            }
            if (!userRepository.existsByUsername(bootstrapUsername)) {
                // SEC-02: the length policy is enforced only here, where a
                // new account is actually being created. If the account
                // already exists this block never runs, so an existing
                // admin (whatever their current password length) is never
                // locked out by a startup failure.
                if (!PasswordPolicy.isValid(bootstrapPassword)) {
                    throw new IllegalStateException(
                            "Admin bootstrap password " + PasswordPolicy.requirementMessage()
                            + " (set ADMIN_BOOTSTRAP_PASSWORD to a longer password). "
                            + "Refusing to create a weak bootstrap admin account.");
                }
                AdminUser user = new AdminUser(bootstrapUsername,
                        passwordEncoder.encode(bootstrapPassword), "Bootstrap Administrator");
                user.getRoles().add(admin);
                userRepository.save(user);
                log.info("Bootstrap admin account created for username '{}'. Disable bootstrap afterwards.",
                        bootstrapUsername);
            }
        }
    }

    private AdminPermission permission(String name, String description) {
        return permissionRepository.findByName(name)
                .orElseGet(() -> permissionRepository.save(new AdminPermission(name, description)));
    }

    private AdminRole role(String name, String description) {
        return roleRepository.findByName(name)
                .orElseGet(() -> roleRepository.save(new AdminRole(name, description)));
    }
}
