package com.examtoolkit.notification;

import com.examtoolkit.common.ApiException;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
public class NotificationImportController {
    private static final long MAX_PDF_BYTES = 8L * 1024 * 1024;
    private final NotificationPdfExtractor extractor;
    private final NotificationImportService drafts;

    public NotificationImportController(NotificationPdfExtractor extractor, NotificationImportService drafts) {
        this.extractor = extractor;
        this.drafts = drafts;
    }

    @PostMapping(path = "/api/admin/notifications/import-preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public NotificationPdfExtractor.Preview preview(@RequestParam("file") MultipartFile file) {
        return extract(file);
    }

    @PostMapping(path = "/api/admin/notifications/import-draft", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public NotificationController.NotificationResponse saveDraft(@RequestPart("file") MultipartFile file,
                                                                 @Valid @RequestPart("draft") NotificationController.NotificationRequest draft) {
        return NotificationController.NotificationResponse.from(drafts.create(draft, extract(file)), false);
    }

    @GetMapping("/api/admin/notifications/{id}/import-evidence")
    @PreAuthorize("hasAnyRole('ADMIN','EDITOR')")
    public NotificationPdfExtractor.Preview evidence(@PathVariable Long id) {
        return drafts.evidence(id);
    }

    private NotificationPdfExtractor.Preview extract(MultipartFile file) {
        if (file.isEmpty()) throw ApiException.badRequest("Choose a non-empty notification PDF.");
        if (file.getSize() > MAX_PDF_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "Notification PDFs must be no larger than 8 MB.");
        }
        try {
            return extractor.preview(file.getBytes());
        } catch (IOException ex) {
            throw ApiException.badRequest("The file is not a readable, unencrypted PDF.");
        }
    }
}
