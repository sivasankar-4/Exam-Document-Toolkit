package com.examtoolkit.examination;

import com.examtoolkit.authority.AuthorityService;
import com.examtoolkit.authority.ExamAuthority;
import com.examtoolkit.common.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class ExaminationService {

    private final ExaminationRepository repository;
    private final AuthorityService authorityService;

    public ExaminationService(ExaminationRepository repository, AuthorityService authorityService) {
        this.repository = repository;
        this.authorityService = authorityService;
    }

    public List<Examination> list() {
        return repository.findAll();
    }

    public List<Examination> byAuthority(Long authorityId) {
        return repository.findByAuthorityId(authorityId);
    }

    public List<Examination> byCategory(String category) {
        return repository.findByCategoryIgnoreCase(category);
    }

    public List<Examination> search(String query) {
        if (query == null || query.isBlank()) {
            return repository.findAll();
        }
        return repository.findByNameContainingIgnoreCaseOrCodeContainingIgnoreCase(query, query);
    }

    public Examination get(Long id) {
        return repository.findById(id).orElseThrow(() -> ApiException.notFound("Examination", id));
    }

    @Transactional
    public Examination create(Long authorityId, String name, String code, String category, String description) {
        ExamAuthority authority = authorityService.get(authorityId);
        return repository.save(new Examination(authority, name, code, category, description));
    }

    @Transactional
    public Examination update(Long id, Long authorityId, String name, String code, String category,
                              String description) {
        Examination examination = get(id);
        examination.setAuthority(authorityService.get(authorityId));
        examination.setName(name);
        examination.setCode(code);
        examination.setCategory(category);
        examination.setDescription(description);
        return repository.save(examination);
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(get(id));
    }
}
