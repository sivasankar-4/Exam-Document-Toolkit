package com.examtoolkit.recruitment;

import com.examtoolkit.common.ApiException;
import com.examtoolkit.examination.Examination;
import com.examtoolkit.examination.ExaminationService;
import com.examtoolkit.notification.NotificationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class RecruitmentService {

    private final RecruitmentRepository repository;
    private final ExaminationService examinationService;

    public RecruitmentService(RecruitmentRepository repository, ExaminationService examinationService) {
        this.repository = repository;
        this.examinationService = examinationService;
    }

    public List<Recruitment> byExamination(Long examinationId) {
        return repository.findByExaminationId(examinationId);
    }

    public List<Recruitment> publicByExamination(Long examinationId) {
        return repository.findPublicByExamination(examinationId, NotificationService.officialDateToday());
    }

    public Recruitment getPublic(Long id) {
        return repository.findPublicById(id, NotificationService.officialDateToday())
                .orElseThrow(() -> ApiException.notFound("Recruitment", id));
    }

    public Recruitment get(Long id) {
        return repository.findById(id).orElseThrow(() -> ApiException.notFound("Recruitment", id));
    }

    @Transactional
    public Recruitment create(Long examinationId, String name, Integer examYear, String description) {
        Examination examination = examinationService.get(examinationId);
        return repository.save(new Recruitment(examination, name, examYear, description));
    }

    @Transactional
    public Recruitment update(Long id, Long examinationId, String name, Integer examYear, String description) {
        Recruitment recruitment = get(id);
        recruitment.setExamination(examinationService.get(examinationId));
        recruitment.setName(name);
        recruitment.setExamYear(examYear);
        recruitment.setDescription(description);
        return repository.save(recruitment);
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(get(id));
    }
}
