package com.examtoolkit.verification;

import com.examtoolkit.notification.Notification;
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

@Entity
@Table(name = "verification_record")
public class VerificationRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "notification_id", nullable = false)
    private Notification notification;

    @Column(name = "content_revision", nullable = false, updatable = false)
    private long contentRevision;

    @Column(name = "verified_by", nullable = false, length = 100)
    private String verifiedBy;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private VerificationOutcome outcome;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "verified_at", nullable = false, updatable = false)
    private LocalDateTime verifiedAt;

    protected VerificationRecord() {
    }

    public VerificationRecord(Notification notification, String verifiedBy, VerificationOutcome outcome,
                              String notes) {
        this.notification = notification;
        this.contentRevision = notification.getContentRevision();
        this.verifiedBy = verifiedBy;
        this.outcome = outcome;
        this.notes = notes;
    }

    @PrePersist
    void onCreate() {
        this.verifiedAt = LocalDateTime.now();
    }

    public long getContentRevision() { return contentRevision; }
    public Long getId() { return id; }
    public Notification getNotification() { return notification; }
    public String getVerifiedBy() { return verifiedBy; }
    public VerificationOutcome getOutcome() { return outcome; }
    public String getNotes() { return notes; }
    public LocalDateTime getVerifiedAt() { return verifiedAt; }
}
