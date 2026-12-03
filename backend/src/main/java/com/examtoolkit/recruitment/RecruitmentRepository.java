package com.examtoolkit.recruitment;

import com.examtoolkit.notification.NotificationRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface RecruitmentRepository extends JpaRepository<Recruitment, Long> {
    List<Recruitment> findByExaminationId(Long examinationId);

    String PUBLIC_RECRUITMENT = """
            exists (select n.id from Notification n where n.recruitment = recruitment and
            """ + NotificationRepository.PUBLIC_PREDICATE + ")";

    @Query("select recruitment from Recruitment recruitment where recruitment.examination.id = :id and " + PUBLIC_RECRUITMENT)
    List<Recruitment> findPublicByExamination(@Param("id") Long examinationId, @Param("today") LocalDate today);

    @Query("select recruitment from Recruitment recruitment where recruitment.id = :id and " + PUBLIC_RECRUITMENT)
    Optional<Recruitment> findPublicById(@Param("id") Long id, @Param("today") LocalDate today);
}
