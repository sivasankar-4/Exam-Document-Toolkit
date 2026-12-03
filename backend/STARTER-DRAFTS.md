# Local starter drafts

This optional import contains the 56 official notices confirmed open on 3 December 2026 (India time). It does not run on normal startup. It never verifies or publishes a notice, and skips notices already present with the same identifier or official URL. Application deadlines are saved in the source notes, not as document specification effective dates. Where the original official publication date could not be established, it is left unset.

In MySQL Workbench, connect to the local development database, select the `exam_toolkit` schema, and run `backend/src/main/resources/starter-drafts.sql` in a transaction. Review the results before committing that database transaction. Alternatively, start Spring Boot with the usual local configuration and add the argument `--app.starter-drafts.enabled=true` once. Then open Admin and review the drafts. Do not import this snapshot if you only want currently open notices and these deadlines have passed.

No document rules are seeded. Compare each official notice to the draft before verifying or publishing it.

