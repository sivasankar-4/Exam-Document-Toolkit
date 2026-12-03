# Exam Document Toolkit

A universal, examination-specific document preparation platform for Indian
government-job and entrance-exam applicants.

The applicant selects an examination, its recruitment and the exact
notification, sees every required document, and prepares each file —
photograph, signature, thumb impression, handwritten declaration and
certificates/PDFs — entirely in the browser, against the verified official
specification for that notification. Every output passes through a universal
validation engine before download.

## Product principles (non-negotiable)

1. Mobile-first experience.
2. **No applicant registration or login.**
3. **Browser-first document processing** — applicant documents are not
   uploaded to the backend by default.
4. **No document retention by default.**
5. Official examination specifications only.
6. Notification-specific requirements.
7. **No fabricated exam presets.** Only specifications verified against an
   official source and published through the admin workflow appear as
   official presets.
8. Every output undergoes validation (PASS / REVIEW / FAIL).
9. Users can manually adjust every result.
10. No AI APIs and no third-party document transmission.

## Repository layout

```
exam-document-toolkit/
├── backend/    Java 21 · Spring Boot 3 · modular monolith · MySQL 8 · Flyway
├── frontend/   React · TypeScript · Vite · Tailwind CSS
├── docs/       Architecture, coding standards, testing, security, trade-offs
└── docker-compose.yml   MySQL + backend + frontend for local development
```

## Quick start (Docker)

```bash
cp .env.example .env        # set DB passwords and (optionally) admin bootstrap
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8080/api
- The database starts **empty of exam data**. There are no seeded presets.
  Specifications are created and verified by an administrator.

## Quick start (without Docker)

Backend (requires Java 21, Maven 3.9+, MySQL 8):

```bash
cd backend
export DB_URL='jdbc:mysql://localhost:3306/exam_toolkit'
export DB_USERNAME=exam_toolkit
export DB_PASSWORD=change-me
mvn spring-boot:run
```

For local MySQL on Windows, launch Maven from the backend directory so Spring Boot
can load the external, Git-ignored config/application-local.properties file. In a
new checkout, create that file with only these non-secret settings:

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/exam_toolkit
spring.datasource.username=exam_toolkit
spring.datasource.password=${EXAM_TOOLKIT_DB_PASSWORD}
```

Set EXAM_TOOLKIT_DB_PASSWORD in the launch process's
environment. Do not put the value in the properties file, on the command line,
or in a checked-in launch configuration. Then opt in to the local profile:

```powershell
cd backend
$env:SPRING_PROFILES_ACTIVE = 'local'
mvn spring-boot:run
```

For a packaged JAR launched from another directory, point
SPRING_CONFIG_ADDITIONAL_LOCATION to the absolute backend/config/ directory
(with a trailing slash), and activate local explicitly. Production does not
activate this profile and still uses DB_URL, DB_USERNAME, and DB_PASSWORD.


Frontend (requires Node 20+):

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_BASE_URL=http://localhost:8080/api
npm run dev
```

## Admin bootstrap (optional, disabled by default)

Set `ADMIN_BOOTSTRAP_ENABLED=true` plus `ADMIN_BOOTSTRAP_USERNAME` and
`ADMIN_BOOTSTRAP_PASSWORD` in the backend environment to create a first
`ROLE_ADMIN` account on startup. Leave it disabled in shared environments and
create admins deliberately. See `docs/SECURITY.md`.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Coding standards](docs/CODING_STANDARDS.md)
- [Testing strategy](docs/TESTING_STRATEGY.md)
- [Security & privacy](docs/SECURITY.md)
- [Technical trade-offs](docs/TRADEOFFS.md)

## Status

Built in phases per the master product blueprint (Phases 0–8). The frontend
falls back to clearly-labelled **demonstration data** only when the backend
API is unreachable; demonstration items are always badged
"Demonstration data — not a verified official preset" and are never official
specifications.
