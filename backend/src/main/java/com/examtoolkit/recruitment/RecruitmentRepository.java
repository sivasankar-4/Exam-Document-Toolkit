package com.examtoolkit.recruitment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RecruitmentRepository extends JpaRepository<Recruitment, Long> {
    List<Recruitment> findByExaminationId(Long examinationId);
}
