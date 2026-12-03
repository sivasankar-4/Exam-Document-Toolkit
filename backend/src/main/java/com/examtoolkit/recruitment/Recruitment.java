package com.examtoolkit.recruitment;

import com.examtoolkit.common.Auditable;
import com.examtoolkit.examination.Examination;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "recruitment")
public class Recruitment extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "examination_id", nullable = false)
    private Examination examination;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "exam_year")
    private Integer examYear;

    @Column(columnDefinition = "TEXT")
    private String description;

    protected Recruitment() {
    }

    public Recruitment(Examination examination, String name, Integer examYear, String description) {
        this.examination = examination;
        this.name = name;
        this.examYear = examYear;
        this.description = description;
    }

    public Long getId() { return id; }
    public Examination getExamination() { return examination; }
    public void setExamination(Examination examination) { this.examination = examination; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Integer getExamYear() { return examYear; }
    public void setExamYear(Integer examYear) { this.examYear = examYear; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
