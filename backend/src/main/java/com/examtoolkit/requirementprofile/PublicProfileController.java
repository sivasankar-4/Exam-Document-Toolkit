package com.examtoolkit.requirementprofile;

import com.examtoolkit.common.ApiException;
import org.springframework.dao.DataAccessException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.TransactionException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/public")
public class PublicProfileController {
    private static final Pattern ID = Pattern.compile("[1-9][0-9]{0,18}");
    private static final String UNKNOWN_MESSAGE = "Checklist status could not be confirmed. Check official instructions.";
    private final PublicProfiles profiles;

    public PublicProfileController(PublicProfiles profiles) { this.profiles = profiles; }

    @GetMapping("/exam-categories")
    public ResponseEntity<List<PublicProfiles.Category>> categories() { return ok(profiles.categories()); }

    @GetMapping("/exam-categories/{categorySlug}/exams")
    public ResponseEntity<List<PublicProfiles.Exam>> exams(@PathVariable String categorySlug) {
        return ok(profiles.exams(categorySlug));
    }

    @GetMapping("/exam-catalog/{examSlug}/requirements")
    public ResponseEntity<PublicProfiles.ExamRequirements> requirements(@PathVariable String examSlug) {
        return ok(profiles.requirements(examSlug));
    }

    @GetMapping("/requirement-profiles/{profileId}/active")
    public ResponseEntity<PublicProfiles.Checklist> active(@PathVariable String profileId) {
        Long profile = parseId(profileId);
        if (profile == null) throw new ApiException(HttpStatus.BAD_REQUEST,"Malformed profile identifier");
        return ok(profiles.active(profile));
    }

    @GetMapping("/requirement-profiles/{profileId}/versions/{versionId}/status")
    public ResponseEntity<PublicProfiles.Status> status(@PathVariable String profileId, @PathVariable String versionId) {
        Long profile = parseId(profileId), version = parseId(versionId);
        if (profile == null || version == null) return unknown(HttpStatus.BAD_REQUEST,profile,version);
        try {
            return ok(profiles.status(profile,version));
        } catch (ApiException ex) {
            return unknown(ex.getStatus(),profile,version);
        } catch (DataAccessException | TransactionException ex) {
            return unknown(HttpStatus.SERVICE_UNAVAILABLE,profile,version);
        } catch (RuntimeException ex) {
            return unknown(HttpStatus.INTERNAL_SERVER_ERROR,profile,version);
        }
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String,String>> businessFailure(ApiException error) {
        return ResponseEntity.status(error.getStatus()).cacheControl(CacheControl.noStore())
            .body(Map.of("message",error.getMessage()));
    }

    @ExceptionHandler({DataAccessException.class, TransactionException.class})
    public ResponseEntity<Map<String,String>> databaseUnavailable() {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).cacheControl(CacheControl.noStore())
            .body(Map.of("message","Requirement profiles are not available"));
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String,String>> unexpected() {
        return ResponseEntity.internalServerError().cacheControl(CacheControl.noStore())
            .body(Map.of("message","Requirement profiles are not available"));
    }

    private static Long parseId(String text) {
        if (!ID.matcher(text).matches()) return null;
        try { return Long.valueOf(text); }
        catch (NumberFormatException error) { return null; }
    }

    private static ResponseEntity<PublicProfiles.Status> unknown(HttpStatus code, Long profile, Long version) {
        return ResponseEntity.status(code).cacheControl(CacheControl.noStore()).body(new PublicProfiles.Status(
            profile == null ? null : profile.toString(),version == null ? null : version.toString(),
            null,null,"STATUS_UNKNOWN",null,UNKNOWN_MESSAGE));
    }

    private static <T> ResponseEntity<T> ok(T value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(value);
    }
}
