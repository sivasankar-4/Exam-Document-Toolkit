package com.examtoolkit.specification;

import com.examtoolkit.common.ApiException;
import com.examtoolkit.notification.Notification;
import com.examtoolkit.notification.NotificationService;
import org.hibernate.Hibernate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class SpecificationService {

    private final DocumentTypeRepository typeRepository;
    private final DocumentRequirementRepository requirementRepository;
    private final NotificationService notificationService;

    public SpecificationService(DocumentTypeRepository typeRepository,
                                DocumentRequirementRepository requirementRepository,
                                NotificationService notificationService) {
        this.typeRepository = typeRepository;
        this.requirementRepository = requirementRepository;
        this.notificationService = notificationService;
    }

    public List<DocumentType> listTypes() {
        return typeRepository.findAll();
    }

    public DocumentType getType(Long id) {
        return typeRepository.findById(id).orElseThrow(() -> ApiException.notFound("DocumentType", id));
    }

    @Transactional
    public DocumentType createType(String code, String name, String description) {
        return typeRepository.save(new DocumentType(code, name, description));
    }

    @Transactional
    public DocumentType updateType(Long id, String code, String name, String description) {
        DocumentType type = getType(id);
        type.setCode(code);
        type.setName(name);
        type.setDescription(description);
        return typeRepository.save(type);
    }

    public List<DocumentRequirement> requirementsFor(Long notificationId) {
        return requirementRepository.findByNotificationIdOrderByDisplayOrderAscIdAsc(notificationId);
    }

    /** Public reads re-check the notification's public visibility. */
    public List<DocumentRequirement> publicRequirementsFor(Long notificationId) {
        notificationService.getPublic(notificationId);
        return requirementsFor(notificationId);
    }

    public DocumentRequirement getRequirement(Long id) {
        return requirementRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("DocumentRequirement", id));
    }

    @Transactional
    public DocumentRequirement createRequirement(Long notificationId, Long documentTypeId,
                                                 RequirementFields fields) {
        Notification notification = notificationService.lockEditable(notificationId);
        DocumentType type = getType(documentTypeId);
        DocumentRequirement requirement = new DocumentRequirement(notification, type);
        apply(requirement, fields);
        notificationService.recordContentChange(notification, "requirement added");
        return requirementRepository.save(requirement);
    }

    @Transactional
    public DocumentRequirement updateRequirement(Long id, Long documentTypeId, RequirementFields fields) {
        Notification notification = lockRequirementOwner(id);
        DocumentRequirement requirement = lockRequirement(id);
        if (requirement.getDocumentType().getId().equals(documentTypeId)
                && fields.equals(fieldsOf(requirement))) {
            // The response includes document-type metadata after the transaction closes.
            Hibernate.initialize(requirement.getDocumentType());
            return requirement;
        }
        requirement.setDocumentType(getType(documentTypeId));
        apply(requirement, fields);
        notificationService.recordContentChange(notification, "requirement edited");
        return requirementRepository.save(requirement);
    }

    @Transactional
    public void deleteRequirement(Long id) {
        Notification notification = lockRequirementOwner(id);
        requirementRepository.delete(lockRequirement(id));
        notificationService.recordContentChange(notification, "requirement removed");
    }

    private Notification lockRequirementOwner(Long id) {
        Long ownerId = requirementRepository.findOwnerId(id)
                .orElseThrow(() -> ApiException.notFound("DocumentRequirement", id));
        return notificationService.lockEditable(ownerId);
    }

    private DocumentRequirement lockRequirement(Long id) {
        return requirementRepository.findForUpdate(id)
                .orElseThrow(() -> ApiException.notFound("DocumentRequirement", id));
    }

    private RequirementFields fieldsOf(DocumentRequirement r) {
        return new RequirementFields(r.isMandatory(), r.getAcceptedInputFormats(), r.getOutputFormat(),
                r.getMinSizeBytes(), r.getMaxSizeBytes(), r.getWidthPx(), r.getHeightPx(),
                r.getMinWidthPx(), r.getMaxWidthPx(), r.getMinHeightPx(), r.getMaxHeightPx(),
                r.getAspectRatio(), r.getBackgroundRule(), r.getAdditionalInstructions(),
                r.getSourceReference(), r.isNeedsReview(), r.getDisplayOrder());
    }

    private void apply(DocumentRequirement r, RequirementFields f) {
        r.setMandatory(f.mandatory());
        r.setAcceptedInputFormats(f.acceptedInputFormats());
        r.setOutputFormat(f.outputFormat());
        r.setMinSizeBytes(f.minSizeBytes());
        r.setMaxSizeBytes(f.maxSizeBytes());
        r.setWidthPx(f.widthPx());
        r.setHeightPx(f.heightPx());
        r.setMinWidthPx(f.minWidthPx());
        r.setMaxWidthPx(f.maxWidthPx());
        r.setMinHeightPx(f.minHeightPx());
        r.setMaxHeightPx(f.maxHeightPx());
        r.setAspectRatio(f.aspectRatio());
        r.setBackgroundRule(f.backgroundRule());
        r.setAdditionalInstructions(f.additionalInstructions());
        r.setSourceReference(f.sourceReference());
        r.setNeedsReview(f.needsReview());
        r.setDisplayOrder(f.displayOrder());
    }

    /** Mutable fields of a requirement, shared by create/update. */
    public record RequirementFields(
            boolean mandatory,
            String acceptedInputFormats,
            String outputFormat,
            Long minSizeBytes,
            Long maxSizeBytes,
            Integer widthPx,
            Integer heightPx,
            Integer minWidthPx,
            Integer maxWidthPx,
            Integer minHeightPx,
            Integer maxHeightPx,
            String aspectRatio,
            String backgroundRule,
            String additionalInstructions,
            String sourceReference,
            boolean needsReview,
            int displayOrder) {
    }
}
