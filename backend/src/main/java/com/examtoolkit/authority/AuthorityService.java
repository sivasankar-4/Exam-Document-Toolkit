package com.examtoolkit.authority;

import com.examtoolkit.common.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class AuthorityService {

    private final ExamAuthorityRepository repository;

    public AuthorityService(ExamAuthorityRepository repository) {
        this.repository = repository;
    }

    public List<ExamAuthority> list() {
        return repository.findAll();
    }

    public ExamAuthority get(Long id) {
        return repository.findById(id).orElseThrow(() -> ApiException.notFound("ExamAuthority", id));
    }

    @Transactional
    public ExamAuthority create(String name, String shortName, String websiteUrl, String description) {
        return repository.save(new ExamAuthority(name, shortName, websiteUrl, description));
    }

    @Transactional
    public ExamAuthority update(Long id, String name, String shortName, String websiteUrl, String description) {
        ExamAuthority authority = get(id);
        authority.setName(name);
        authority.setShortName(shortName);
        authority.setWebsiteUrl(websiteUrl);
        authority.setDescription(description);
        return repository.save(authority);
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(get(id));
    }
}
