package com.examtoolkit.monitoring;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/admin/source-settings")
@PreAuthorize("hasRole('ADMIN')")
public class SourceSettingsController {

    private final SourceSettingsService service;

    public SourceSettingsController(SourceSettingsService service) {
        this.service = service;
    }

    public record SourceRequest(@NotNull @Positive Long authorityId,
                                @NotBlank @Size(max = 200) String name,
                                @NotBlank @Size(max = 500) String url,
                                @NotBlank @Size(max = 10) String sourceType,
                                @Min(60) @Max(10_080) Integer intervalMinutes) {}

    public record ActivationRequest(@NotNull Boolean enabled) {}

    public record SourceResponse(long id, long authorityId, String name, String url,
                                 String sourceType, boolean monitoringEnabled, int intervalMinutes,
                                 LocalDateTime createdAt, LocalDateTime updatedAt) {}

    @GetMapping
    public List<SourceResponse> list() {
        return service.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SourceResponse create(@Valid @RequestBody SourceRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    public SourceResponse update(@PathVariable long id, @Valid @RequestBody SourceRequest request) {
        return service.update(id, request);
    }

    @PutMapping("/{id}/activation")
    public SourceResponse activate(@PathVariable long id, @Valid @RequestBody ActivationRequest request) {
        return service.setActivation(id, request.enabled());
    }
}
