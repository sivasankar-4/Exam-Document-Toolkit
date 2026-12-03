package com.examtoolkit.specification;

import com.examtoolkit.common.Auditable;
import com.examtoolkit.notification.Notification;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/**
 * One document's rules within one notification. All values come from the
 * official notification via the admin workflow; ambiguous values are left
 * null and flagged with needsReview rather than guessed.
 */
@Entity
@Table(name = "document_requirement")
public class DocumentRequirement extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "notification_id", nullable = false)
    private Notification notification;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "document_type_id", nullable = false)
    private DocumentType documentType;

    @Column(nullable = false)
    private boolean mandatory = true;

    /** JSON array of format names stored as text, e.g. ["JPEG","PNG"]. */
    @Column(name = "accepted_input_formats", columnDefinition = "TEXT")
    private String acceptedInputFormats;

    @Column(name = "output_format", length = 20)
    private String outputFormat;

    @Column(name = "min_size_bytes")
    private Long minSizeBytes;

    @Column(name = "max_size_bytes")
    private Long maxSizeBytes;

    @Column(name = "width_px")
    private Integer widthPx;

    @Column(name = "height_px")
    private Integer heightPx;

    @Column(name = "min_width_px")
    private Integer minWidthPx;

    @Column(name = "max_width_px")
    private Integer maxWidthPx;

    @Column(name = "min_height_px")
    private Integer minHeightPx;

    @Column(name = "max_height_px")
    private Integer maxHeightPx;

    @Column(name = "aspect_ratio", length = 20)
    private String aspectRatio;

    @Column(name = "background_rule", length = 300)
    private String backgroundRule;

    @Column(name = "additional_instructions", columnDefinition = "TEXT")
    private String additionalInstructions;

    @Column(name = "source_reference", length = 300)
    private String sourceReference;

    @Column(name = "needs_review", nullable = false)
    private boolean needsReview = false;

    @Column(name = "display_order", nullable = false)
    private int displayOrder = 0;

    protected DocumentRequirement() {
    }

    public DocumentRequirement(Notification notification, DocumentType documentType) {
        this.notification = notification;
        this.documentType = documentType;
    }

    public Long getId() { return id; }
    public Notification getNotification() { return notification; }
    public void setNotification(Notification notification) { this.notification = notification; }
    public DocumentType getDocumentType() { return documentType; }
    public void setDocumentType(DocumentType documentType) { this.documentType = documentType; }
    public boolean isMandatory() { return mandatory; }
    public void setMandatory(boolean mandatory) { this.mandatory = mandatory; }
    public String getAcceptedInputFormats() { return acceptedInputFormats; }
    public void setAcceptedInputFormats(String acceptedInputFormats) { this.acceptedInputFormats = acceptedInputFormats; }
    public String getOutputFormat() { return outputFormat; }
    public void setOutputFormat(String outputFormat) { this.outputFormat = outputFormat; }
    public Long getMinSizeBytes() { return minSizeBytes; }
    public void setMinSizeBytes(Long minSizeBytes) { this.minSizeBytes = minSizeBytes; }
    public Long getMaxSizeBytes() { return maxSizeBytes; }
    public void setMaxSizeBytes(Long maxSizeBytes) { this.maxSizeBytes = maxSizeBytes; }
    public Integer getWidthPx() { return widthPx; }
    public void setWidthPx(Integer widthPx) { this.widthPx = widthPx; }
    public Integer getHeightPx() { return heightPx; }
    public void setHeightPx(Integer heightPx) { this.heightPx = heightPx; }
    public Integer getMinWidthPx() { return minWidthPx; }
    public void setMinWidthPx(Integer minWidthPx) { this.minWidthPx = minWidthPx; }
    public Integer getMaxWidthPx() { return maxWidthPx; }
    public void setMaxWidthPx(Integer maxWidthPx) { this.maxWidthPx = maxWidthPx; }
    public Integer getMinHeightPx() { return minHeightPx; }
    public void setMinHeightPx(Integer minHeightPx) { this.minHeightPx = minHeightPx; }
    public Integer getMaxHeightPx() { return maxHeightPx; }
    public void setMaxHeightPx(Integer maxHeightPx) { this.maxHeightPx = maxHeightPx; }
    public String getAspectRatio() { return aspectRatio; }
    public void setAspectRatio(String aspectRatio) { this.aspectRatio = aspectRatio; }
    public String getBackgroundRule() { return backgroundRule; }
    public void setBackgroundRule(String backgroundRule) { this.backgroundRule = backgroundRule; }
    public String getAdditionalInstructions() { return additionalInstructions; }
    public void setAdditionalInstructions(String additionalInstructions) { this.additionalInstructions = additionalInstructions; }
    public String getSourceReference() { return sourceReference; }
    public void setSourceReference(String sourceReference) { this.sourceReference = sourceReference; }
    public boolean isNeedsReview() { return needsReview; }
    public void setNeedsReview(boolean needsReview) { this.needsReview = needsReview; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
}
