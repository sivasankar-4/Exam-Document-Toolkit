# Milestone 2 Prompt 3 — CORS Hardening (2026-12-11)
Changed: SecurityConfig.java (validateOrigins + prod profile
check), new CorsValidationTest.java (6 tests).
Before: any origin string accepted, localhost default always.
After: blank/missing, wildcard, malformed, path/query/fragment/
credentials rejected always; with spring profile prod/production
HTTPS required (localhost/HTTP fail startup); multiple explicit
origins supported; dev default preserved. Methods/headers/
credentials/auth/actuator unchanged.
Verification: backend tests NOT run here (no Java/Maven in this
environment). Run on laptop:
  mvn "-Dtest=CorsValidationTest,AdminSecurityTest" test
  mvn test
MySQL tests already verified 18/18 earlier; not re-run.
Limitations: prod detection relies on spring.profiles.active
containing prod/production; no deployed-origin runtime check.
Revision: empty comma entries rejected; production contract
SPRING_PROFILES_ACTIVE=prod + explicit CORS_ALLOWED_ORIGINS
(HTTPS only) documented; CorsSecurityTest adds bean-startup
failure cases (missing/HTTP/localhost/wildcard/malformed/empty
entry), valid HTTPS acceptance, MockMvc preflight allowed/
unapproved, protected endpoint still 401.
Tests NOT executed here (no Java/Maven); laptop run required:
  mvn "-Dtest=CorsValidationTest,CorsSecurityTest,AdminSecurityTest" test
  mvn test
Final revision: env binding verified in application.yml —
app.cors.allowed-origins: ${CORS_ALLOWED_ORIGINS:http://localhost:5173}
so CORS_ALLOWED_ORIGINS is the exact variable; production
contract SPRING_PROFILES_ACTIVE=prod + CORS_ALLOWED_ORIGINS=
https://<frontend-origin>. Real Spring startup tests boot the
full context with prod+test profiles (test=H2 DB): unsafe
origins fail context startup, valid HTTPS starts. Limitation:
not a deployed prod environment. Preflight asserts Allow-Origin,
Credentials, Methods, Headers. Dev/test profile keeps localhost
default (application-test.yml). Tests NOT run here (no Java/
Maven in this environment); laptop run required as before.
Correction (2 review findings): (1) production detection now via
injected Environment.getActiveProfiles() (prod/production),
works for programmatic activation; @Value profile reading
removed. (2) CorsSecurityTest startup origins passed as
command-line args, which outrank application.yml, so test input
cannot be overridden by YAML default. Tests NOT run here (no
Java/Maven); laptop run required.
