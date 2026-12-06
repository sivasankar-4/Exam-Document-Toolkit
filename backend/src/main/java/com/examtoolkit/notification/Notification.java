package com.examtoolkit.notification;

import com.examtoolkit.common.Auditable;
import com.examtoolkit.recruitment.Recruitment;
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
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDate;

@Entity
@Table(name = "notification", uniqueConstraints =
        @UniqueConstraint(name = "uk_notification_identifier_version", columnNames = {"identifier", "version"}))
public class Notification extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "recruitment_id", nullable = false)
    private Recruitment recruitment;

    @Column(nullable = false, length = 100)
    private String identifier;

    @Column(nullable = false, length = 300)
    private String title;

    @Column(name = "exam_year")
    private Integer examYear;

    @Column(nullable = false, length = 30)
    private String version;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private NotificationStatus status = NotificationStatus.DRAFT;

    @Column(name = "publication_date")
    private LocalDate publicationDate;

    @Column(name = "effective_from")
    private LocalDate effectiveFrom;

    @Column(name = "effective_to")
    private LocalDate effectiveTo;

    @Column(name = "official_url", length = 500)
    private String officialUrl;

    @Column(name = "content_revision", nullable = false)
    private long contentRevision;

    @Column(name = "last_reviewed_date")
    private LocalDate lastReviewedDate;

    protected Notification() {
    }

    public Notification(Recruitment recruitment, String identifier, String title, Integer examYear,
                        String version, LocalDate publicationDate, LocalDate effectiveFrom,
                        LocalDate effectiveTo, String officialUrl) {
        this.recruitment = recruitment;
        this.identifier = identifier;
        this.title = title;
        this.examYear = examYear;
        this.version = version;
        this.publicationDate = publicationDate;
        this.effectiveFrom = effectiveFrom;
        this.effectiveTo = effectiveTo;
        this.officialUrl = officialUrl;
    }

    public long getContentRevision() { return contentRevision; }

    void advanceContentRevision() {
        contentRevision++;
        lastReviewedDate = null;
        if (status == NotificationStatus.VERIFIED) {
            status = NotificationStatus.DRAFT;
        }
    }

    public Long getId() { return id; }
    public Recruitment getRecruitment() { return recruitment; }
    public void setRecruitment(Recruitment recruitment) { this.recruitment = recruitment; }
    public String getIdentifier() { return identifier; }
    public void setIdentifier(String identifier) { this.identifier = identifier; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public Integer getExamYear() { return examYear; }
    public void setExamYear(Integer examYear) { this.examYear = examYear; }
    public String getVersion() { return version; }
    public void setVersion(String version) { this.version = version; }
    public NotificationStatus getStatus() { return status; }
    public void setStatus(NotificationStatus status) { this.status = status; }
    public LocalDate getPublicationDate() { return publicationDate; }
    public void setPublicationDate(LocalDate publicationDate) { this.publicationDate = publicationDate; }
    public LocalDate getEffectiveFrom() { return effectiveFrom; }
    public void setEffectiveFrom(LocalDate effectiveFrom) { this.effectiveFrom = effectiveFrom; }
    public LocalDate getEffectiveTo() { return effectiveTo; }
    public void setEffectiveTo(LocalDate effectiveTo) { this.effectiveTo = effectiveTo; }
    public String getOfficialUrl() { return officialUrl; }
    public void setOfficialUrl(String officialUrl) { this.officialUrl = officialUrl; }
    public LocalDate getLastReviewedDate() { return lastReviewedDate; }
    public void setLastReviewedDate(LocalDate lastReviewedDate) { this.lastReviewedDate = lastReviewedDate; }
}
