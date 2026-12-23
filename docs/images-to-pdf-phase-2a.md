# Images to PDF — Phase 2A verification

The editor creates one portrait A4 page per image with 36 pt margins. Pages
follow the visible list. Rotation is clockwise from the camera-corrected
orientation. Replacing an image resets its manual rotation and preserves its
position. An unreadable replacement leaves the previous page in place.

## Compatibility checks

| Environment | Status | What to verify |
| --- | --- | --- |
| Chromium desktop, 1366 × 900 | Served build tested | Keyboard controls, preview and exported pages |
| Chromium touch emulation, 390 × 844 | Served build tested | Touch targets, preview and exported pages |
| Real Android Chrome | Pending | Camera and gallery picker, touch edits, saved PDF in Files |
| Firefox | Pending | Keyboard order, dialog focus, image orientation and PDF download |
| iOS Safari | Pre-release check pending | Photo library, HEIC where supported, orientation and Save to Files |

Run Vite preview and the test browser in the same execution environment.
Separate sessions have timed out reaching the loopback listener. No network
or security changes are required for the shared-session check.

For pending checks, use synthetic portrait and landscape images marked at
opposite corners. Move a page, turn it 90°, replace another and remove one.
Compare numbering, corners and margins in the preview and the downloaded PDF.
Edit again and confirm the old download disappears. Try an invalid replacement
and confirm the correct page is retained.
