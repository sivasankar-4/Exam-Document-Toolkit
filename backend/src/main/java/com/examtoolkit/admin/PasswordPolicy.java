package com.examtoolkit.admin;

/**
 * Single source of truth for the admin password length policy (SEC-02).
 * Applies to every NEW password: user creation, password change and the
 * bootstrap account. It is never applied to an existing stored hash, so
 * raising the minimum cannot lock out an account created earlier.
 */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 14;

    private PasswordPolicy() {
    }

    public static boolean isValid(String password) {
        return password != null && password.length() >= MIN_LENGTH;
    }

    public static String requirementMessage() {
        return "must be at least " + MIN_LENGTH + " characters";
    }
}
