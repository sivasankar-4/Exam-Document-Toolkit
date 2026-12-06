package com.examtoolkit.notification;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.LocalDateTime;
import java.util.Objects;

@Entity
@Table(name = "official_source")
public class OfficialSource {

    public enum SourceType {
        NOTIFICATION_PDF,
        OFFICIAL_PAGE,
        GAZETTE,
        OTHER
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "notification_id", nullable = false)
    private Notification notification;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 30)
    private SourceType sourceType;

    @Column(length = 500)
    private String url;

    @Column(name = "document_reference", length = 300)
    private String documentReference;

    @Column(name = "page_reference", length = 100)
    private String pageReference;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected OfficialSource() {
    }

    public OfficialSource(Notification notification, SourceType sourceType, String url,
                          String documentReference, String pageReference, String notes) {
        this.notification = notification;
        update(sourceType, url, documentReference, pageReference, notes);
    }

    boolean update(SourceType sourceType, String url, String documentReference,
                   String pageReference, String notes) {
        if (this.sourceType == sourceType && Objects.equals(this.url, url)
                && Objects.equals(this.documentReference, documentReference)
                && Objects.equals(this.pageReference, pageReference) && Objects.equals(this.notes, notes)) {
            return false;
        }
        this.sourceType = sourceType;
        this.url = url;
        this.documentReference = documentReference;
        this.pageReference = pageReference;
        this.notes = notes;
        return true;
    }

    @PrePersist
    void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public Notification getNotification() { return notification; }
    public SourceType getSourceType() { return sourceType; }
    public String getUrl() { return url; }
    public String getDocumentReference() { return documentReference; }
    public String getPageReference() { return pageReference; }
    public String getNotes() { return notes; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
