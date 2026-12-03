-- Optional local-only starter drafts. Checked against the linked English notices on 3 December 2026 (IST).
-- Not a Flyway migration. Never sets a verification or publication status; never updates a row.
-- Application deadlines are source notes, not specification effective dates.

-- 1. Combined Defence Services Examination (I), 2027
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Union Public Service Commission', 'UPSC', 'https://www.upsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Union Public Service Commission');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Combined Defence Services Examination (I)', 'CDS', 'Central Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Union Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Combined Defence Services Examination (I)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPSC 04/2027' OR official_url = 'https://www.upsc.gov.in/active-examinations/combined-defence-services-examination-i-2027/');

INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Combined Defence Services Examination (I), 2027', 2027, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Union Public Service Commission' AND e.name = 'Combined Defence Services Examination (I)'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Combined Defence Services Examination (I), 2027')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPSC 04/2027' OR official_url = 'https://www.upsc.gov.in/active-examinations/combined-defence-services-examination-i-2027/');

INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'UPSC 04/2027', 'Combined Defence Services Examination (I), 2027', 2027, '1', 'DRAFT', DATE '2026-12-02',
       'https://www.upsc.gov.in/active-examinations/combined-defence-services-examination-i-2027/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Union Public Service Commission' AND e.name = 'Combined Defence Services Examination (I)' AND r.name = 'Combined Defence Services Examination (I), 2027'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPSC 04/2027' OR official_url = 'https://www.upsc.gov.in/active-examinations/combined-defence-services-examination-i-2027/');

INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://www.upsc.gov.in/active-examinations/combined-defence-services-examination-i-2027/', 'UPSC 04/2027', 'Online application deadline: 22 December 2026, 18:00 IST.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'UPSC 04/2027' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.upsc.gov.in/active-examinations/combined-defence-services-examination-i-2027/'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- 2. National Defence Academy and Naval Academy Examination (I), 2027
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'National Defence Academy and Naval Academy Examination (I)', 'NDA/NA', 'Central Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Union Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'National Defence Academy and Naval Academy Examination (I)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPSC 03/2027' OR official_url = 'https://www.upsc.gov.in/active-examinations/national-defence-academy-and-naval-academy-examination-i-2027/');

INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'National Defence Academy and Naval Academy Examination (I), 2027', 2027, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Union Public Service Commission' AND e.name = 'National Defence Academy and Naval Academy Examination (I)'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'National Defence Academy and Naval Academy Examination (I), 2027')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPSC 03/2027' OR official_url = 'https://www.upsc.gov.in/active-examinations/national-defence-academy-and-naval-academy-examination-i-2027/');

INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'UPSC 03/2027', 'National Defence Academy and Naval Academy Examination (I), 2027', 2027, '1', 'DRAFT', DATE '2026-12-02',
       'https://www.upsc.gov.in/active-examinations/national-defence-academy-and-naval-academy-examination-i-2027/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Union Public Service Commission' AND e.name = 'National Defence Academy and Naval Academy Examination (I)' AND r.name = 'National Defence Academy and Naval Academy Examination (I), 2027'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPSC 03/2027' OR official_url = 'https://www.upsc.gov.in/active-examinations/national-defence-academy-and-naval-academy-examination-i-2027/');

INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://www.upsc.gov.in/active-examinations/national-defence-academy-and-naval-academy-examination-i-2027/', 'UPSC 03/2027', 'Online application deadline: 22 December 2026, 18:00 IST.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'UPSC 03/2027' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.upsc.gov.in/active-examinations/national-defence-academy-and-naval-academy-examination-i-2027/'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- 3. CISF Assistant Commandants (Executive) Limited Departmental Competitive Examination, 2027
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'CISF Assistant Commandants (Executive) Limited Departmental Competitive Examination', 'CISF AC(EXE) LDCE', 'Central Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Union Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'CISF Assistant Commandants (Executive) Limited Departmental Competitive Examination')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPSC CISF AC(EXE) LDCE 2027' OR official_url = 'https://www.upsc.gov.in/active-examinations/cisf-acexe-ldce-2027/');

INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'CISF Assistant Commandants (Executive) Limited Departmental Competitive Examination, 2027', 2027, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Union Public Service Commission' AND e.name = 'CISF Assistant Commandants (Executive) Limited Departmental Competitive Examination'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'CISF Assistant Commandants (Executive) Limited Departmental Competitive Examination, 2027')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPSC CISF AC(EXE) LDCE 2027' OR official_url = 'https://www.upsc.gov.in/active-examinations/cisf-acexe-ldce-2027/');

INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'UPSC CISF AC(EXE) LDCE 2027', 'CISF Assistant Commandants (Executive) Limited Departmental Competitive Examination, 2027', 2027, '1', 'DRAFT', DATE '2026-11-25',
       'https://www.upsc.gov.in/active-examinations/cisf-acexe-ldce-2027/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Union Public Service Commission' AND e.name = 'CISF Assistant Commandants (Executive) Limited Departmental Competitive Examination' AND r.name = 'CISF Assistant Commandants (Executive) Limited Departmental Competitive Examination, 2027'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPSC CISF AC(EXE) LDCE 2027' OR official_url = 'https://www.upsc.gov.in/active-examinations/cisf-acexe-ldce-2027/');

INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://www.upsc.gov.in/active-examinations/cisf-acexe-ldce-2027/', 'UPSC CISF AC(EXE) LDCE 2027', 'Limited departmental examination. Online application deadline: 15 December 2026, 18:00 IST.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'UPSC CISF AC(EXE) LDCE 2027' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.upsc.gov.in/active-examinations/cisf-acexe-ldce-2027/'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- 4. Departmental Examinations - December 2026
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Tamil Nadu Public Service Commission', 'TNPSC', 'https://www.tnpsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Tamil Nadu Public Service Commission');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Departmental Examinations', NULL, 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Tamil Nadu Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Departmental Examinations')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'TNPSC 13/2026' OR official_url = 'https://tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf');

INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Departmental Examinations - December 2026', 2026, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Tamil Nadu Public Service Commission' AND e.name = 'Departmental Examinations'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Departmental Examinations - December 2026')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'TNPSC 13/2026' OR official_url = 'https://tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf');

INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'TNPSC 13/2026', 'Departmental Examinations - December 2026', 2026, '1', 'DRAFT', DATE '2026-11-25',
       'https://tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Tamil Nadu Public Service Commission' AND e.name = 'Departmental Examinations' AND r.name = 'Departmental Examinations - December 2026'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'TNPSC 13/2026' OR official_url = 'https://tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf');

INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf', 'TNPSC 13/2026', 'Online application deadline: 15 December 2026, 23:59 IST.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'TNPSC 13/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://tnpsc.gov.in/Document/Department/English/1.%20Notification_ENGLISH_Dec26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);


-- Official notice expansion, checked 3 December 2026 (IST).
-- No publication date is inferred from an application opening or extension.

-- Rajbhasha Adhikari (JMGS-I)
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'State Bank of India', 'SBI', 'https://sbi.bank.in/web/careers/current-openings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'State Bank of India')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/32' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/30112026_Detail_%2BADV_CRPD_SCO_2026_27_32.pdf/d805baf5-13d7-3374-429c-f72596f259b1?t=1796019459598');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Rajbhasha Adhikari (JMGS-I)', 'SBI', 'Banking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'State Bank of India'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Rajbhasha Adhikari (JMGS-I)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/32' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/30112026_Detail_%2BADV_CRPD_SCO_2026_27_32.pdf/d805baf5-13d7-3374-429c-f72596f259b1?t=1796019459598');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Rajbhasha Adhikari (JMGS-I)', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'State Bank of India' AND e.name = 'Rajbhasha Adhikari (JMGS-I)'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Rajbhasha Adhikari (JMGS-I)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/32' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/30112026_Detail_%2BADV_CRPD_SCO_2026_27_32.pdf/d805baf5-13d7-3374-429c-f72596f259b1?t=1796019459598');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'CRPD/SCO/2026-27/32', 'Rajbhasha Adhikari (JMGS-I)', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://sbi.bank.in/documents/77530/57941334/30112026_Detail_%2BADV_CRPD_SCO_2026_27_32.pdf/d805baf5-13d7-3374-429c-f72596f259b1?t=1796019459598', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'State Bank of India' AND e.name = 'Rajbhasha Adhikari (JMGS-I)' AND r.name = 'Rajbhasha Adhikari (JMGS-I)'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/32' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/30112026_Detail_%2BADV_CRPD_SCO_2026_27_32.pdf/d805baf5-13d7-3374-429c-f72596f259b1?t=1796019459598');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://sbi.bank.in/documents/77530/57941334/30112026_Detail_%2BADV_CRPD_SCO_2026_27_32.pdf/d805baf5-13d7-3374-429c-f72596f259b1?t=1796019459598', 'CRPD/SCO/2026-27/32', 'Application deadline: 20 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'CRPD/SCO/2026-27/32' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://sbi.bank.in/documents/77530/57941334/30112026_Detail_%2BADV_CRPD_SCO_2026_27_32.pdf/d805baf5-13d7-3374-429c-f72596f259b1?t=1796019459598'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Specialist Cadre Officers on Regular Basis
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'State Bank of India', 'SBI', 'https://sbi.bank.in/web/careers/current-openings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'State Bank of India')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/31' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/20112026_Final_ADV_CRPD_SCO_2026-27_31.pdf/30ed8874-9669-c1eb-17bd-e8e4dfe534bb?t=1795161793708');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Specialist Cadre Officers on Regular Basis', 'SBI', 'Banking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'State Bank of India'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Specialist Cadre Officers on Regular Basis')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/31' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/20112026_Final_ADV_CRPD_SCO_2026-27_31.pdf/30ed8874-9669-c1eb-17bd-e8e4dfe534bb?t=1795161793708');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Specialist Cadre Officers on Regular Basis', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'State Bank of India' AND e.name = 'Specialist Cadre Officers on Regular Basis'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Specialist Cadre Officers on Regular Basis')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/31' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/20112026_Final_ADV_CRPD_SCO_2026-27_31.pdf/30ed8874-9669-c1eb-17bd-e8e4dfe534bb?t=1795161793708');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'CRPD/SCO/2026-27/31', 'Specialist Cadre Officers on Regular Basis', NULL, '1', 'DRAFT', DATE '2026-11-20', 'https://sbi.bank.in/documents/77530/57941334/20112026_Final_ADV_CRPD_SCO_2026-27_31.pdf/30ed8874-9669-c1eb-17bd-e8e4dfe534bb?t=1795161793708', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'State Bank of India' AND e.name = 'Specialist Cadre Officers on Regular Basis' AND r.name = 'Specialist Cadre Officers on Regular Basis'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/31' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/20112026_Final_ADV_CRPD_SCO_2026-27_31.pdf/30ed8874-9669-c1eb-17bd-e8e4dfe534bb?t=1795161793708');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://sbi.bank.in/documents/77530/57941334/20112026_Final_ADV_CRPD_SCO_2026-27_31.pdf/30ed8874-9669-c1eb-17bd-e8e4dfe534bb?t=1795161793708', 'CRPD/SCO/2026-27/31', 'Application deadline: 10 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'CRPD/SCO/2026-27/31' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://sbi.bank.in/documents/77530/57941334/20112026_Final_ADV_CRPD_SCO_2026-27_31.pdf/30ed8874-9669-c1eb-17bd-e8e4dfe534bb?t=1795161793708'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Manager (Security) and Deputy Manager (Security)
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'State Bank of India', 'SBI', 'https://sbi.bank.in/web/careers/current-openings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'State Bank of India')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/28' OR official_url = 'https://ibpsreg.ibps.in/sbirscooct26/');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Manager (Security) and Deputy Manager (Security)', 'SBI', 'Banking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'State Bank of India'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Manager (Security) and Deputy Manager (Security)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/28' OR official_url = 'https://ibpsreg.ibps.in/sbirscooct26/');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Manager (Security) and Deputy Manager (Security)', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'State Bank of India' AND e.name = 'Manager (Security) and Deputy Manager (Security)'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Manager (Security) and Deputy Manager (Security)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/28' OR official_url = 'https://ibpsreg.ibps.in/sbirscooct26/');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'CRPD/SCO/2026-27/28', 'Manager (Security) and Deputy Manager (Security)', NULL, '1', 'DRAFT', DATE '2026-11-04', 'https://ibpsreg.ibps.in/sbirscooct26/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'State Bank of India' AND e.name = 'Manager (Security) and Deputy Manager (Security)' AND r.name = 'Manager (Security) and Deputy Manager (Security)'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/28' OR official_url = 'https://ibpsreg.ibps.in/sbirscooct26/');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://ibpsreg.ibps.in/sbirscooct26/', 'CRPD/SCO/2026-27/28', 'Application deadline: 12 Dec 2026. Extended deadline shown by SBI Careers and its linked application portal.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'CRPD/SCO/2026-27/28' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://ibpsreg.ibps.in/sbirscooct26/'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- General Manager and Head (CSTRA), fixed-term
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'State Bank of India', 'SBI', 'https://sbi.bank.in/web/careers/current-openings', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'State Bank of India')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/36' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/19112026_Detailed%2BAdv.-SCO-36.pdf/c8a2a1f1-9ee6-cd83-bac8-bdff3d856374?t=1795068909785');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'General Manager and Head (CSTRA), fixed-term', 'SBI', 'Banking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'State Bank of India'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'General Manager and Head (CSTRA), fixed-term')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/36' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/19112026_Detailed%2BAdv.-SCO-36.pdf/c8a2a1f1-9ee6-cd83-bac8-bdff3d856374?t=1795068909785');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'General Manager and Head (CSTRA), fixed-term', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'State Bank of India' AND e.name = 'General Manager and Head (CSTRA), fixed-term'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'General Manager and Head (CSTRA), fixed-term')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/36' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/19112026_Detailed%2BAdv.-SCO-36.pdf/c8a2a1f1-9ee6-cd83-bac8-bdff3d856374?t=1795068909785');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'CRPD/SCO/2026-27/36', 'General Manager and Head (CSTRA), fixed-term', NULL, '1', 'DRAFT', DATE '2026-11-19', 'https://sbi.bank.in/documents/77530/57941334/19112026_Detailed%2BAdv.-SCO-36.pdf/c8a2a1f1-9ee6-cd83-bac8-bdff3d856374?t=1795068909785', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'State Bank of India' AND e.name = 'General Manager and Head (CSTRA), fixed-term' AND r.name = 'General Manager and Head (CSTRA), fixed-term'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'CRPD/SCO/2026-27/36' OR official_url = 'https://sbi.bank.in/documents/77530/57941334/19112026_Detailed%2BAdv.-SCO-36.pdf/c8a2a1f1-9ee6-cd83-bac8-bdff3d856374?t=1795068909785');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://sbi.bank.in/documents/77530/57941334/19112026_Detailed%2BAdv.-SCO-36.pdf/c8a2a1f1-9ee6-cd83-bac8-bdff3d856374?t=1795068909785', 'CRPD/SCO/2026-27/36', 'Application deadline: 3 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'CRPD/SCO/2026-27/36' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://sbi.bank.in/documents/77530/57941334/19112026_Detailed%2BAdv.-SCO-36.pdf/c8a2a1f1-9ee6-cd83-bac8-bdff3d856374?t=1795068909785'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Lateral Recruitment of Specialist Officers in MMGS II, MMGS III and SMGS IV
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Punjab & Sind Bank', 'PSB', 'https://punjabandsind.bank.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Punjab & Sind Bank')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'PSB Lateral Specialist Officers (2026-11-30)' OR official_url = 'https://punjabandsind.bank.in/system/uploads/recruitment/7932_2026113023010497554.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Lateral Recruitment of Specialist Officers in MMGS II, MMGS III and SMGS IV', 'PSB', 'Banking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Punjab & Sind Bank'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Lateral Recruitment of Specialist Officers in MMGS II, MMGS III and SMGS IV')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'PSB Lateral Specialist Officers (2026-11-30)' OR official_url = 'https://punjabandsind.bank.in/system/uploads/recruitment/7932_2026113023010497554.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Lateral Recruitment of Specialist Officers in MMGS II, MMGS III and SMGS IV', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Punjab & Sind Bank' AND e.name = 'Lateral Recruitment of Specialist Officers in MMGS II, MMGS III and SMGS IV'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Lateral Recruitment of Specialist Officers in MMGS II, MMGS III and SMGS IV')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'PSB Lateral Specialist Officers (2026-11-30)' OR official_url = 'https://punjabandsind.bank.in/system/uploads/recruitment/7932_2026113023010497554.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'PSB Lateral Specialist Officers (2026-11-30)', 'Lateral Recruitment of Specialist Officers in MMGS II, MMGS III and SMGS IV', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://punjabandsind.bank.in/system/uploads/recruitment/7932_2026113023010497554.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Punjab & Sind Bank' AND e.name = 'Lateral Recruitment of Specialist Officers in MMGS II, MMGS III and SMGS IV' AND r.name = 'Lateral Recruitment of Specialist Officers in MMGS II, MMGS III and SMGS IV'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'PSB Lateral Specialist Officers (2026-11-30)' OR official_url = 'https://punjabandsind.bank.in/system/uploads/recruitment/7932_2026113023010497554.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://punjabandsind.bank.in/system/uploads/recruitment/7932_2026113023010497554.pdf', NULL, 'Application deadline: 15 Dec 2026. No official advertisement number recorded.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'PSB Lateral Specialist Officers (2026-11-30)' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://punjabandsind.bank.in/system/uploads/recruitment/7932_2026113023010497554.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Direct Recruitment Drive for Management Trainees and Managers
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Export-Import Bank of India', 'India Exim Bank', 'https://www.eximbankindia.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Export-Import Bank of India')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'HRM/MT/M/2026-27/05' OR official_url = 'https://www.eximbankindia.in/sites/default/files/2026-11/MT%20%20M%20Recruitment%20Advertisement%2012-11-2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Direct Recruitment Drive for Management Trainees and Managers', 'India Exim Bank', 'Banking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Export-Import Bank of India'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Direct Recruitment Drive for Management Trainees and Managers')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'HRM/MT/M/2026-27/05' OR official_url = 'https://www.eximbankindia.in/sites/default/files/2026-11/MT%20%20M%20Recruitment%20Advertisement%2012-11-2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Direct Recruitment Drive for Management Trainees and Managers', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Export-Import Bank of India' AND e.name = 'Direct Recruitment Drive for Management Trainees and Managers'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Direct Recruitment Drive for Management Trainees and Managers')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'HRM/MT/M/2026-27/05' OR official_url = 'https://www.eximbankindia.in/sites/default/files/2026-11/MT%20%20M%20Recruitment%20Advertisement%2012-11-2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'HRM/MT/M/2026-27/05', 'Direct Recruitment Drive for Management Trainees and Managers', NULL, '1', 'DRAFT', NULL, 'https://www.eximbankindia.in/sites/default/files/2026-11/MT%20%20M%20Recruitment%20Advertisement%2012-11-2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Export-Import Bank of India' AND e.name = 'Direct Recruitment Drive for Management Trainees and Managers' AND r.name = 'Direct Recruitment Drive for Management Trainees and Managers'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'HRM/MT/M/2026-27/05' OR official_url = 'https://www.eximbankindia.in/sites/default/files/2026-11/MT%20%20M%20Recruitment%20Advertisement%2012-11-2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.eximbankindia.in/sites/default/files/2026-11/MT%20%20M%20Recruitment%20Advertisement%2012-11-2026.pdf', 'HRM/MT/M/2026-27/05', 'Application deadline: 11 Dec 2026. Original publication date not established; the application window opened 27 Nov 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'HRM/MT/M/2026-27/05' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.eximbankindia.in/sites/default/files/2026-11/MT%20%20M%20Recruitment%20Advertisement%2012-11-2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Recruitment of Officers in Grade A and Grade B, General and Specialist Stream, 2026–27
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Small Industries Development Bank of India', 'SIDBI', 'https://www.sidbi.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Small Industries Development Bank of India')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'SIDBI 8/Grade A and B/2026-27' OR official_url = 'https://www.sidbi.in/en/careers/careerdetails/sidbi-invites-applications-for-recruitment-of-officers-in-grade-a-and-grade-b-general-and-specialist-stream-2026-27');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Recruitment of Officers in Grade A and Grade B, General and Specialist Stream, 2026–27', 'SIDBI', 'Banking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Small Industries Development Bank of India'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Recruitment of Officers in Grade A and Grade B, General and Specialist Stream, 2026–27')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'SIDBI 8/Grade A and B/2026-27' OR official_url = 'https://www.sidbi.in/en/careers/careerdetails/sidbi-invites-applications-for-recruitment-of-officers-in-grade-a-and-grade-b-general-and-specialist-stream-2026-27');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Recruitment of Officers in Grade A and Grade B, General and Specialist Stream, 2026–27', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Small Industries Development Bank of India' AND e.name = 'Recruitment of Officers in Grade A and Grade B, General and Specialist Stream, 2026–27'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Recruitment of Officers in Grade A and Grade B, General and Specialist Stream, 2026–27')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'SIDBI 8/Grade A and B/2026-27' OR official_url = 'https://www.sidbi.in/en/careers/careerdetails/sidbi-invites-applications-for-recruitment-of-officers-in-grade-a-and-grade-b-general-and-specialist-stream-2026-27');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'SIDBI 8/Grade A and B/2026-27', 'Recruitment of Officers in Grade A and Grade B, General and Specialist Stream, 2026–27', NULL, '1', 'DRAFT', NULL, 'https://www.sidbi.in/en/careers/careerdetails/sidbi-invites-applications-for-recruitment-of-officers-in-grade-a-and-grade-b-general-and-specialist-stream-2026-27', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Small Industries Development Bank of India' AND e.name = 'Recruitment of Officers in Grade A and Grade B, General and Specialist Stream, 2026–27' AND r.name = 'Recruitment of Officers in Grade A and Grade B, General and Specialist Stream, 2026–27'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'SIDBI 8/Grade A and B/2026-27' OR official_url = 'https://www.sidbi.in/en/careers/careerdetails/sidbi-invites-applications-for-recruitment-of-officers-in-grade-a-and-grade-b-general-and-specialist-stream-2026-27');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://www.sidbi.in/en/careers/careerdetails/sidbi-invites-applications-for-recruitment-of-officers-in-grade-a-and-grade-b-general-and-specialist-stream-2026-27', '8/Grade ‘A’ and ‘B’/2026-27', 'Application deadline: 11 Dec 2026. Application dates confirmed through the official IBPS registration page: https://ibpsreg.ibps.in/sidbimay26/index.php?stat=0', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'SIDBI 8/Grade A and B/2026-27' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.sidbi.in/en/careers/careerdetails/sidbi-invites-applications-for-recruitment-of-officers-in-grade-a-and-grade-b-general-and-specialist-stream-2026-27'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Recruitment of Specialists on Contract, 2026–27 (FSDD)
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'National Bank for Agriculture and Rural Development', 'NABARD', 'https://www.nabard.org/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'National Bank for Agriculture and Rural Development')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NABARD FSDD Specialists 2026-27' OR official_url = 'https://ibpsreg.ibps.in/nabardoct26/');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Recruitment of Specialists on Contract, 2026–27 (FSDD)', 'NABARD', 'Banking', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'National Bank for Agriculture and Rural Development'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Recruitment of Specialists on Contract, 2026–27 (FSDD)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NABARD FSDD Specialists 2026-27' OR official_url = 'https://ibpsreg.ibps.in/nabardoct26/');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Recruitment of Specialists on Contract, 2026–27 (FSDD)', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'National Bank for Agriculture and Rural Development' AND e.name = 'Recruitment of Specialists on Contract, 2026–27 (FSDD)'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Recruitment of Specialists on Contract, 2026–27 (FSDD)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NABARD FSDD Specialists 2026-27' OR official_url = 'https://ibpsreg.ibps.in/nabardoct26/');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'NABARD FSDD Specialists 2026-27', 'Recruitment of Specialists on Contract, 2026–27 (FSDD)', NULL, '1', 'DRAFT', NULL, 'https://ibpsreg.ibps.in/nabardoct26/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'National Bank for Agriculture and Rural Development' AND e.name = 'Recruitment of Specialists on Contract, 2026–27 (FSDD)' AND r.name = 'Recruitment of Specialists on Contract, 2026–27 (FSDD)'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NABARD FSDD Specialists 2026-27' OR official_url = 'https://ibpsreg.ibps.in/nabardoct26/');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://ibpsreg.ibps.in/nabardoct26/', NULL, 'Application deadline: 7 Dec 2026. Application portal linked by the recruiting authority.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'NABARD FSDD Specialists 2026-27' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://ibpsreg.ibps.in/nabardoct26/'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- U.P. Judicial Service Civil Judge (Junior Division) Examination, 2026
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Uttar Pradesh Public Service Commission', 'UPPSC', 'https://uppsc.up.nic.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Uttar Pradesh Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPPSC A-6/E-1/2026' OR official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-6%2FE-1%2F2026');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'U.P. Judicial Service Civil Judge (Junior Division) Examination, 2026', 'UPPSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Uttar Pradesh Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'U.P. Judicial Service Civil Judge (Junior Division) Examination, 2026')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPPSC A-6/E-1/2026' OR official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-6%2FE-1%2F2026');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'U.P. Judicial Service Civil Judge (Junior Division) Examination, 2026', 2026, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Uttar Pradesh Public Service Commission' AND e.name = 'U.P. Judicial Service Civil Judge (Junior Division) Examination, 2026'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'U.P. Judicial Service Civil Judge (Junior Division) Examination, 2026')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPPSC A-6/E-1/2026' OR official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-6%2FE-1%2F2026');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'UPPSC A-6/E-1/2026', 'U.P. Judicial Service Civil Judge (Junior Division) Examination, 2026', 2026, '1', 'DRAFT', DATE '2026-11-20', 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-6%2FE-1%2F2026', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Uttar Pradesh Public Service Commission' AND e.name = 'U.P. Judicial Service Civil Judge (Junior Division) Examination, 2026' AND r.name = 'U.P. Judicial Service Civil Judge (Junior Division) Examination, 2026'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPPSC A-6/E-1/2026' OR official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-6%2FE-1%2F2026');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-6%2FE-1%2F2026', 'A-6/E-1/2026', 'Application deadline: 21 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'UPPSC A-6/E-1/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-6%2FE-1%2F2026'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Miscellaneous Examination, 2026 (Assistant Architect Planner, Sports Officer and Programmer Grade 2)
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Uttar Pradesh Public Service Commission', 'UPPSC', 'https://uppsc.up.nic.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Uttar Pradesh Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPPSC A-5/E-1/2026' OR official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-5%2FE-1%2F2026');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Miscellaneous Examination, 2026 (Assistant Architect Planner, Sports Officer and Programmer Grade 2)', 'UPPSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Uttar Pradesh Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Miscellaneous Examination, 2026 (Assistant Architect Planner, Sports Officer and Programmer Grade 2)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPPSC A-5/E-1/2026' OR official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-5%2FE-1%2F2026');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Miscellaneous Examination, 2026 (Assistant Architect Planner, Sports Officer and Programmer Grade 2)', 2026, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Uttar Pradesh Public Service Commission' AND e.name = 'Miscellaneous Examination, 2026 (Assistant Architect Planner, Sports Officer and Programmer Grade 2)'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Miscellaneous Examination, 2026 (Assistant Architect Planner, Sports Officer and Programmer Grade 2)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPPSC A-5/E-1/2026' OR official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-5%2FE-1%2F2026');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'UPPSC A-5/E-1/2026', 'Miscellaneous Examination, 2026 (Assistant Architect Planner, Sports Officer and Programmer Grade 2)', 2026, '1', 'DRAFT', DATE '2026-11-04', 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-5%2FE-1%2F2026', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Uttar Pradesh Public Service Commission' AND e.name = 'Miscellaneous Examination, 2026 (Assistant Architect Planner, Sports Officer and Programmer Grade 2)' AND r.name = 'Miscellaneous Examination, 2026 (Assistant Architect Planner, Sports Officer and Programmer Grade 2)'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'UPPSC A-5/E-1/2026' OR official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-5%2FE-1%2F2026');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-5%2FE-1%2F2026', 'A-5/E-1/2026', 'Application deadline: 4 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'UPPSC A-5/E-1/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx/UPPSC#:~:text=A-5%2FE-1%2F2026'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Assistant Education Development Officer (AEDO) Recruitment
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Bihar Public Service Commission', 'BPSC', 'https://bpsc.bihar.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Bihar Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'BPSC 16/2026' OR official_url = 'https://bpsc.bihar.gov.in/wp-content/uploads/BPSC_content/Notices/AEDO-Advt-No.-16-2026_BPSC-20261126-d39c5b.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Assistant Education Development Officer (AEDO) Recruitment', 'BPSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Bihar Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Assistant Education Development Officer (AEDO) Recruitment')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'BPSC 16/2026' OR official_url = 'https://bpsc.bihar.gov.in/wp-content/uploads/BPSC_content/Notices/AEDO-Advt-No.-16-2026_BPSC-20261126-d39c5b.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Assistant Education Development Officer (AEDO) Recruitment', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Bihar Public Service Commission' AND e.name = 'Assistant Education Development Officer (AEDO) Recruitment'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Assistant Education Development Officer (AEDO) Recruitment')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'BPSC 16/2026' OR official_url = 'https://bpsc.bihar.gov.in/wp-content/uploads/BPSC_content/Notices/AEDO-Advt-No.-16-2026_BPSC-20261126-d39c5b.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'BPSC 16/2026', 'Assistant Education Development Officer (AEDO) Recruitment', NULL, '1', 'DRAFT', DATE '2026-11-26', 'https://bpsc.bihar.gov.in/wp-content/uploads/BPSC_content/Notices/AEDO-Advt-No.-16-2026_BPSC-20261126-d39c5b.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Bihar Public Service Commission' AND e.name = 'Assistant Education Development Officer (AEDO) Recruitment' AND r.name = 'Assistant Education Development Officer (AEDO) Recruitment'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'BPSC 16/2026' OR official_url = 'https://bpsc.bihar.gov.in/wp-content/uploads/BPSC_content/Notices/AEDO-Advt-No.-16-2026_BPSC-20261126-d39c5b.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://bpsc.bihar.gov.in/wp-content/uploads/BPSC_content/Notices/AEDO-Advt-No.-16-2026_BPSC-20261126-d39c5b.pdf', '16/2026', 'Application deadline: 31 Dec 2026. Fee deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'BPSC 16/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://bpsc.bihar.gov.in/wp-content/uploads/BPSC_content/Notices/AEDO-Advt-No.-16-2026_BPSC-20261126-d39c5b.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Grade C Stenographers Limited Departmental Competitive Examination, 2026
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Staff Selection Commission', 'SSC', 'https://ssc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Staff Selection Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'SSC 4/12/2026-CONF-5' OR official_url = 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_STENO-LDC_2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Grade C Stenographers Limited Departmental Competitive Examination, 2026', 'SSC', 'Central Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Staff Selection Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Grade C Stenographers Limited Departmental Competitive Examination, 2026')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'SSC 4/12/2026-CONF-5' OR official_url = 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_STENO-LDC_2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Grade C Stenographers Limited Departmental Competitive Examination, 2026', 2026, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Staff Selection Commission' AND e.name = 'Grade C Stenographers Limited Departmental Competitive Examination, 2026'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Grade C Stenographers Limited Departmental Competitive Examination, 2026')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'SSC 4/12/2026-CONF-5' OR official_url = 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_STENO-LDC_2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'SSC 4/12/2026-CONF-5', 'Grade C Stenographers Limited Departmental Competitive Examination, 2026', 2026, '1', 'DRAFT', DATE '2026-11-17', 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_STENO-LDC_2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Staff Selection Commission' AND e.name = 'Grade C Stenographers Limited Departmental Competitive Examination, 2026' AND r.name = 'Grade C Stenographers Limited Departmental Competitive Examination, 2026'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'SSC 4/12/2026-CONF-5' OR official_url = 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_STENO-LDC_2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_STENO-LDC_2026.pdf', '4/12/2026-CONF-5', 'Application deadline: 8 Dec 2026, 23:00 IST.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'SSC 4/12/2026-CONF-5' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_STENO-LDC_2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Combined Examinations, 2026: Junior Engineer (Electrical) and Multi-Tasking Staff
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Delhi Subordinate Services Selection Board', 'DSSSB', 'https://dsssb.delhi.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Delhi Subordinate Services Selection Board')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'DSSSB 06/2026' OR official_url = 'https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Combined Examinations, 2026: Junior Engineer (Electrical) and Multi-Tasking Staff', 'DSSSB', 'Other Competitive Examinations', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Delhi Subordinate Services Selection Board'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Combined Examinations, 2026: Junior Engineer (Electrical) and Multi-Tasking Staff')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'DSSSB 06/2026' OR official_url = 'https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Combined Examinations, 2026: Junior Engineer (Electrical) and Multi-Tasking Staff', 2026, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Delhi Subordinate Services Selection Board' AND e.name = 'Combined Examinations, 2026: Junior Engineer (Electrical) and Multi-Tasking Staff'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Combined Examinations, 2026: Junior Engineer (Electrical) and Multi-Tasking Staff')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'DSSSB 06/2026' OR official_url = 'https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'DSSSB 06/2026', 'Combined Examinations, 2026: Junior Engineer (Electrical) and Multi-Tasking Staff', 2026, '1', 'DRAFT', DATE '2026-11-06', 'https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Delhi Subordinate Services Selection Board' AND e.name = 'Combined Examinations, 2026: Junior Engineer (Electrical) and Multi-Tasking Staff' AND r.name = 'Combined Examinations, 2026: Junior Engineer (Electrical) and Multi-Tasking Staff'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'DSSSB 06/2026' OR official_url = 'https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts.pdf', '06/2026', 'Application deadline: 11 Dec 2026, 23:59 IST.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'DSSSB 06/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://dsssb.delhi.gov.in/sites/default/files/DSSSB/circulars-orders/final_advt_06_2026_j_e_electrical_mts.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Air Force Common Admission Test (AFCAT 01/2027)
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Indian Air Force', 'IAF', 'https://careerairforce.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Indian Air Force')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'IAF AFCAT 01/2027' OR official_url = 'https://careerairforce.gov.in/sites/default/files/2026-11/Notification-for-AFCAT-2027.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Air Force Common Admission Test (AFCAT 01/2027)', 'IAF', 'Other Competitive Examinations', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Indian Air Force'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Air Force Common Admission Test (AFCAT 01/2027)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'IAF AFCAT 01/2027' OR official_url = 'https://careerairforce.gov.in/sites/default/files/2026-11/Notification-for-AFCAT-2027.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Air Force Common Admission Test (AFCAT 01/2027)', 2027, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Indian Air Force' AND e.name = 'Air Force Common Admission Test (AFCAT 01/2027)'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Air Force Common Admission Test (AFCAT 01/2027)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'IAF AFCAT 01/2027' OR official_url = 'https://careerairforce.gov.in/sites/default/files/2026-11/Notification-for-AFCAT-2027.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'IAF AFCAT 01/2027', 'Air Force Common Admission Test (AFCAT 01/2027)', 2027, '1', 'DRAFT', DATE '2026-11-11', 'https://careerairforce.gov.in/sites/default/files/2026-11/Notification-for-AFCAT-2027.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Indian Air Force' AND e.name = 'Air Force Common Admission Test (AFCAT 01/2027)' AND r.name = 'Air Force Common Admission Test (AFCAT 01/2027)'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'IAF AFCAT 01/2027' OR official_url = 'https://careerairforce.gov.in/sites/default/files/2026-11/Notification-for-AFCAT-2027.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://careerairforce.gov.in/sites/default/files/2026-11/Notification-for-AFCAT-2027.pdf', 'AFCAT 01/2027', 'Application deadline: 11 Dec 2026, 23:30 IST. The combined notice also covers NCC Special Entry and GATE Score Entry.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'IAF AFCAT 01/2027' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://careerairforce.gov.in/sites/default/files/2026-11/Notification-for-AFCAT-2027.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Accounts Officer (Finance), on deputation
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Department of Space', 'Department of Space', 'https://www.isro.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Department of Space')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'DOS A.26012/1/2023-I (Vol. II)' OR official_url = 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/Dec/DOS_OM_dated_30112026_Extension_02122026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Accounts Officer (Finance), on deputation', 'Department of Space', 'Other Competitive Examinations', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Department of Space'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Accounts Officer (Finance), on deputation')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'DOS A.26012/1/2023-I (Vol. II)' OR official_url = 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/Dec/DOS_OM_dated_30112026_Extension_02122026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Accounts Officer (Finance), on deputation', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Department of Space' AND e.name = 'Accounts Officer (Finance), on deputation'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Accounts Officer (Finance), on deputation')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'DOS A.26012/1/2023-I (Vol. II)' OR official_url = 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/Dec/DOS_OM_dated_30112026_Extension_02122026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'DOS A.26012/1/2023-I (Vol. II)', 'Accounts Officer (Finance), on deputation', NULL, '1', 'DRAFT', DATE '2026-10-26', 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/Dec/DOS_OM_dated_30112026_Extension_02122026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Department of Space' AND e.name = 'Accounts Officer (Finance), on deputation' AND r.name = 'Accounts Officer (Finance), on deputation'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'DOS A.26012/1/2023-I (Vol. II)' OR official_url = 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/Dec/DOS_OM_dated_30112026_Extension_02122026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/Dec/DOS_OM_dated_30112026_Extension_02122026.pdf', 'A.26012/1/2023-I (Vol. II)', 'Application deadline: 15 Dec 2026. Extension notice. Original recruitment: https://www.isro.gov.in/ISRO_EN/DOSRecruitment11.html', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'DOS A.26012/1/2023-I (Vol. II)' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.isro.gov.in/media_isro/pdf/recruitmentNotice/2026/Dec/DOS_OM_dated_30112026_Extension_02122026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Common Entrance Examination for Army Cadet College, January 2027
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'National Testing Agency', 'NTA', 'https://www.nta.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'National Testing Agency')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NTA ACC CEE January 2027' OR official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/202612022037761754.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Common Entrance Examination for Army Cadet College, January 2027', 'NTA', 'Other Competitive Examinations', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'National Testing Agency'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Common Entrance Examination for Army Cadet College, January 2027')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NTA ACC CEE January 2027' OR official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/202612022037761754.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Common Entrance Examination for Army Cadet College, January 2027', 2027, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'National Testing Agency' AND e.name = 'Common Entrance Examination for Army Cadet College, January 2027'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Common Entrance Examination for Army Cadet College, January 2027')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NTA ACC CEE January 2027' OR official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/202612022037761754.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'NTA ACC CEE January 2027', 'Common Entrance Examination for Army Cadet College, January 2027', 2027, '1', 'DRAFT', DATE '2026-11-06', 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/202612022037761754.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'National Testing Agency' AND e.name = 'Common Entrance Examination for Army Cadet College, January 2027' AND r.name = 'Common Entrance Examination for Army Cadet College, January 2027'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NTA ACC CEE January 2027' OR official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/202612022037761754.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/202612022037761754.pdf', NULL, 'Application deadline: 7 Dec 2026, 23:50 IST (late fee). Without late fee: 4 Dec 2026, 21:00 IST. Original application posting: https://exams.nta.nic.in/acc-cee-jan-2027-application-form/', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'NTA ACC CEE January 2027' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/202612022037761754.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- All India Sainik Schools Entrance Examination (AISSEE), 2027
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'National Testing Agency', 'NTA', 'https://www.nta.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'National Testing Agency')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NTA AISSEE 2027' OR official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/20261202480596620.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'All India Sainik Schools Entrance Examination (AISSEE), 2027', 'NTA', 'Other Competitive Examinations', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'National Testing Agency'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'All India Sainik Schools Entrance Examination (AISSEE), 2027')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NTA AISSEE 2027' OR official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/20261202480596620.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'All India Sainik Schools Entrance Examination (AISSEE), 2027', 2027, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'National Testing Agency' AND e.name = 'All India Sainik Schools Entrance Examination (AISSEE), 2027'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'All India Sainik Schools Entrance Examination (AISSEE), 2027')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NTA AISSEE 2027' OR official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/20261202480596620.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'NTA AISSEE 2027', 'All India Sainik Schools Entrance Examination (AISSEE), 2027', 2027, '1', 'DRAFT', NULL, 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/20261202480596620.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'National Testing Agency' AND e.name = 'All India Sainik Schools Entrance Examination (AISSEE), 2027' AND r.name = 'All India Sainik Schools Entrance Examination (AISSEE), 2027'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'NTA AISSEE 2027' OR official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/20261202480596620.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/20261202480596620.pdf', NULL, 'Application deadline: 9 Dec 2026 (late fee). Without late fee: 5 Dec 2026. The date of the original notice was not established.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'NTA AISSEE 2027' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/12/20261202480596620.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (RPC)
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Karnataka Examinations Authority', 'KEA', 'https://cetonline.karnataka.gov.in/kea/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Karnataka Examinations Authority')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'KEA Group-C FDA SDA RPC 2026' OR official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdarpc2026');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (RPC)', 'KEA', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Karnataka Examinations Authority'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (RPC)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'KEA Group-C FDA SDA RPC 2026' OR official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdarpc2026');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (RPC)', 2026, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Karnataka Examinations Authority' AND e.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (RPC)'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (RPC)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'KEA Group-C FDA SDA RPC 2026' OR official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdarpc2026');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'KEA Group-C FDA SDA RPC 2026', 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (RPC)', 2026, '1', 'DRAFT', DATE '2026-10-30', 'https://cetonline.karnataka.gov.in/kea/gpcfdasdarpc2026', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Karnataka Examinations Authority' AND e.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (RPC)' AND r.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (RPC)'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'KEA Group-C FDA SDA RPC 2026' OR official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdarpc2026');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://cetonline.karnataka.gov.in/kea/gpcfdasdarpc2026', NULL, 'Application deadline: 4 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'KEA Group-C FDA SDA RPC 2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdarpc2026'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (Kalyana Karnataka)
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Karnataka Examinations Authority', 'KEA', 'https://cetonline.karnataka.gov.in/kea/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Karnataka Examinations Authority')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'KEA Group-C FDA SDA KK 2026' OR official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdakk2026');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (Kalyana Karnataka)', 'KEA', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Karnataka Examinations Authority'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (Kalyana Karnataka)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'KEA Group-C FDA SDA KK 2026' OR official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdakk2026');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (Kalyana Karnataka)', 2026, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Karnataka Examinations Authority' AND e.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (Kalyana Karnataka)'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (Kalyana Karnataka)')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'KEA Group-C FDA SDA KK 2026' OR official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdakk2026');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'KEA Group-C FDA SDA KK 2026', 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (Kalyana Karnataka)', 2026, '1', 'DRAFT', DATE '2026-10-30', 'https://cetonline.karnataka.gov.in/kea/gpcfdasdakk2026', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Karnataka Examinations Authority' AND e.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (Kalyana Karnataka)' AND r.name = 'Group-C First Division Assistant, Second Division Assistant and Equivalent Posts (Kalyana Karnataka)'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'KEA Group-C FDA SDA KK 2026' OR official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdakk2026');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'OFFICIAL_PAGE', 'https://cetonline.karnataka.gov.in/kea/gpcfdasdakk2026', NULL, 'Application deadline: 4 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'KEA Group-C FDA SDA KK 2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://cetonline.karnataka.gov.in/kea/gpcfdasdakk2026'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Systems Manager – Kerala State Housing Board
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 175/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-175-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Systems Manager – Kerala State Housing Board', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Systems Manager – Kerala State Housing Board')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 175/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-175-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Systems Manager – Kerala State Housing Board', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Systems Manager – Kerala State Housing Board'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Systems Manager – Kerala State Housing Board')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 175/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-175-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 175/2026', 'Systems Manager – Kerala State Housing Board', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-175-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Systems Manager – Kerala State Housing Board' AND r.name = 'Systems Manager – Kerala State Housing Board'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 175/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-175-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-175-26.pdf', '175/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 175/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-175-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Divisional Accounts Officer (By Transfer, In-service Quota) – Kerala State Electricity Board
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 176/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-176-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Divisional Accounts Officer (By Transfer, In-service Quota) – Kerala State Electricity Board', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Divisional Accounts Officer (By Transfer, In-service Quota) – Kerala State Electricity Board')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 176/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-176-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Divisional Accounts Officer (By Transfer, In-service Quota) – Kerala State Electricity Board', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Divisional Accounts Officer (By Transfer, In-service Quota) – Kerala State Electricity Board'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Divisional Accounts Officer (By Transfer, In-service Quota) – Kerala State Electricity Board')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 176/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-176-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 176/2026', 'Divisional Accounts Officer (By Transfer, In-service Quota) – Kerala State Electricity Board', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-176-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Divisional Accounts Officer (By Transfer, In-service Quota) – Kerala State Electricity Board' AND r.name = 'Divisional Accounts Officer (By Transfer, In-service Quota) – Kerala State Electricity Board'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 176/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-176-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-176-26.pdf', '176/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 176/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-176-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Marketing Executive – Kerala Tourism Development Corporation
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 177/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-177-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Marketing Executive – Kerala Tourism Development Corporation', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Marketing Executive – Kerala Tourism Development Corporation')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 177/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-177-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Marketing Executive – Kerala Tourism Development Corporation', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Marketing Executive – Kerala Tourism Development Corporation'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Marketing Executive – Kerala Tourism Development Corporation')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 177/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-177-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 177/2026', 'Marketing Executive – Kerala Tourism Development Corporation', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-177-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Marketing Executive – Kerala Tourism Development Corporation' AND r.name = 'Marketing Executive – Kerala Tourism Development Corporation'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 177/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-177-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-177-26.pdf', '177/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 177/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-177-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Revenue Surveyor Grade II – Kerala State Housing Board
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 178/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-178-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Revenue Surveyor Grade II – Kerala State Housing Board', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Revenue Surveyor Grade II – Kerala State Housing Board')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 178/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-178-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Revenue Surveyor Grade II – Kerala State Housing Board', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Revenue Surveyor Grade II – Kerala State Housing Board'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Revenue Surveyor Grade II – Kerala State Housing Board')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 178/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-178-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 178/2026', 'Revenue Surveyor Grade II – Kerala State Housing Board', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-178-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Revenue Surveyor Grade II – Kerala State Housing Board' AND r.name = 'Revenue Surveyor Grade II – Kerala State Housing Board'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 178/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-178-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-178-26.pdf', '178/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 178/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-178-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- E.C.G. Technician Grade II – Health Services
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 179/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-179-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'E.C.G. Technician Grade II – Health Services', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'E.C.G. Technician Grade II – Health Services')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 179/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-179-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'E.C.G. Technician Grade II – Health Services', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'E.C.G. Technician Grade II – Health Services'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'E.C.G. Technician Grade II – Health Services')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 179/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-179-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 179/2026', 'E.C.G. Technician Grade II – Health Services', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-179-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'E.C.G. Technician Grade II – Health Services' AND r.name = 'E.C.G. Technician Grade II – Health Services'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 179/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-179-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-179-26.pdf', '179/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 179/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-179-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Palmgur Instructor – Kerala Khadi and Village Industries Board
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 180/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-180-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Palmgur Instructor – Kerala Khadi and Village Industries Board', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Palmgur Instructor – Kerala Khadi and Village Industries Board')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 180/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-180-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Palmgur Instructor – Kerala Khadi and Village Industries Board', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Palmgur Instructor – Kerala Khadi and Village Industries Board'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Palmgur Instructor – Kerala Khadi and Village Industries Board')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 180/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-180-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 180/2026', 'Palmgur Instructor – Kerala Khadi and Village Industries Board', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-180-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Palmgur Instructor – Kerala Khadi and Village Industries Board' AND r.name = 'Palmgur Instructor – Kerala Khadi and Village Industries Board'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 180/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-180-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-180-26.pdf', '180/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 180/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-180-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Field Supervisor Grade II – State Farming Corporation of Kerala
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 181/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-181-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Field Supervisor Grade II – State Farming Corporation of Kerala', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Field Supervisor Grade II – State Farming Corporation of Kerala')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 181/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-181-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Field Supervisor Grade II – State Farming Corporation of Kerala', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Field Supervisor Grade II – State Farming Corporation of Kerala'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Field Supervisor Grade II – State Farming Corporation of Kerala')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 181/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-181-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 181/2026', 'Field Supervisor Grade II – State Farming Corporation of Kerala', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-181-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Field Supervisor Grade II – State Farming Corporation of Kerala' AND r.name = 'Field Supervisor Grade II – State Farming Corporation of Kerala'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 181/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-181-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-181-26.pdf', '181/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 181/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-181-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- L.D. Clerk – Travancore Sugars & Chemicals
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 182/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-182-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'L.D. Clerk – Travancore Sugars & Chemicals', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'L.D. Clerk – Travancore Sugars & Chemicals')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 182/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-182-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'L.D. Clerk – Travancore Sugars & Chemicals', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'L.D. Clerk – Travancore Sugars & Chemicals'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'L.D. Clerk – Travancore Sugars & Chemicals')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 182/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-182-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 182/2026', 'L.D. Clerk – Travancore Sugars & Chemicals', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-182-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'L.D. Clerk – Travancore Sugars & Chemicals' AND r.name = 'L.D. Clerk – Travancore Sugars & Chemicals'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 182/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-182-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-182-26.pdf', '182/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 182/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-182-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Saddler (Ex-Servicemen Only) – NCC
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 183/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-183-26_0.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Saddler (Ex-Servicemen Only) – NCC', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Saddler (Ex-Servicemen Only) – NCC')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 183/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-183-26_0.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Saddler (Ex-Servicemen Only) – NCC', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Saddler (Ex-Servicemen Only) – NCC'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Saddler (Ex-Servicemen Only) – NCC')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 183/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-183-26_0.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 183/2026', 'Saddler (Ex-Servicemen Only) – NCC', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-183-26_0.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Saddler (Ex-Servicemen Only) – NCC' AND r.name = 'Saddler (Ex-Servicemen Only) – NCC'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 183/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-183-26_0.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-183-26_0.pdf', '183/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 183/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-183-26_0.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Assistant Motor Vehicle Inspector (SR for ST only) – Motor Vehicles
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 184/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-184-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Assistant Motor Vehicle Inspector (SR for ST only) – Motor Vehicles', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Assistant Motor Vehicle Inspector (SR for ST only) – Motor Vehicles')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 184/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-184-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Assistant Motor Vehicle Inspector (SR for ST only) – Motor Vehicles', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Motor Vehicle Inspector (SR for ST only) – Motor Vehicles'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Assistant Motor Vehicle Inspector (SR for ST only) – Motor Vehicles')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 184/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-184-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 184/2026', 'Assistant Motor Vehicle Inspector (SR for ST only) – Motor Vehicles', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-184-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Motor Vehicle Inspector (SR for ST only) – Motor Vehicles' AND r.name = 'Assistant Motor Vehicle Inspector (SR for ST only) – Motor Vehicles'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 184/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-184-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-184-26.pdf', '184/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 184/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-184-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Computer Assistant Grade II (SR for ST only) – Enquiry Commissioner and Special Judges Office
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 185/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-185-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Computer Assistant Grade II (SR for ST only) – Enquiry Commissioner and Special Judges Office', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Computer Assistant Grade II (SR for ST only) – Enquiry Commissioner and Special Judges Office')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 185/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-185-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Computer Assistant Grade II (SR for ST only) – Enquiry Commissioner and Special Judges Office', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Computer Assistant Grade II (SR for ST only) – Enquiry Commissioner and Special Judges Office'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Computer Assistant Grade II (SR for ST only) – Enquiry Commissioner and Special Judges Office')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 185/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-185-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 185/2026', 'Computer Assistant Grade II (SR for ST only) – Enquiry Commissioner and Special Judges Office', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-185-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Computer Assistant Grade II (SR for ST only) – Enquiry Commissioner and Special Judges Office' AND r.name = 'Computer Assistant Grade II (SR for ST only) – Enquiry Commissioner and Special Judges Office'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 185/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-185-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-185-26.pdf', '185/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 185/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-185-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Assistant Professor in Pharmacology (II NCA) – Medical Education
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 186–187/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-186%26187-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Assistant Professor in Pharmacology (II NCA) – Medical Education', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Assistant Professor in Pharmacology (II NCA) – Medical Education')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 186–187/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-186%26187-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Assistant Professor in Pharmacology (II NCA) – Medical Education', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Professor in Pharmacology (II NCA) – Medical Education'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Assistant Professor in Pharmacology (II NCA) – Medical Education')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 186–187/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-186%26187-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 186–187/2026', 'Assistant Professor in Pharmacology (II NCA) – Medical Education', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-186%26187-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Professor in Pharmacology (II NCA) – Medical Education' AND r.name = 'Assistant Professor in Pharmacology (II NCA) – Medical Education'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 186–187/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-186%26187-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-186%26187-26.pdf', '186–187/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 186–187/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-186%26187-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Motor Transport Inspector (Technical, III NCA-SC) – Police
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 188/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-188-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Motor Transport Inspector (Technical, III NCA-SC) – Police', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Motor Transport Inspector (Technical, III NCA-SC) – Police')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 188/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-188-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Motor Transport Inspector (Technical, III NCA-SC) – Police', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Motor Transport Inspector (Technical, III NCA-SC) – Police'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Motor Transport Inspector (Technical, III NCA-SC) – Police')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 188/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-188-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 188/2026', 'Motor Transport Inspector (Technical, III NCA-SC) – Police', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-188-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Motor Transport Inspector (Technical, III NCA-SC) – Police' AND r.name = 'Motor Transport Inspector (Technical, III NCA-SC) – Police'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 188/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-188-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-188-26.pdf', '188/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 188/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-188-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Blood Bank Technician (II NCA-E/B/T) – Health Services
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 189/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-189-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Blood Bank Technician (II NCA-E/B/T) – Health Services', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Blood Bank Technician (II NCA-E/B/T) – Health Services')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 189/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-189-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Blood Bank Technician (II NCA-E/B/T) – Health Services', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Blood Bank Technician (II NCA-E/B/T) – Health Services'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Blood Bank Technician (II NCA-E/B/T) – Health Services')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 189/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-189-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 189/2026', 'Blood Bank Technician (II NCA-E/B/T) – Health Services', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-189-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Blood Bank Technician (II NCA-E/B/T) – Health Services' AND r.name = 'Blood Bank Technician (II NCA-E/B/T) – Health Services'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 189/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-189-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-189-26.pdf', '189/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 189/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-189-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Mortuary Technician Grade II (II NCA-Muslim) – Health Services
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 190/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-190-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Mortuary Technician Grade II (II NCA-Muslim) – Health Services', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Mortuary Technician Grade II (II NCA-Muslim) – Health Services')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 190/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-190-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Mortuary Technician Grade II (II NCA-Muslim) – Health Services', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Mortuary Technician Grade II (II NCA-Muslim) – Health Services'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Mortuary Technician Grade II (II NCA-Muslim) – Health Services')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 190/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-190-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 190/2026', 'Mortuary Technician Grade II (II NCA-Muslim) – Health Services', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-190-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Mortuary Technician Grade II (II NCA-Muslim) – Health Services' AND r.name = 'Mortuary Technician Grade II (II NCA-Muslim) – Health Services'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 190/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-190-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-190-26.pdf', '190/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 190/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-190-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Police Constable Driver/Woman Police Constable Driver (I NCA-SC) – Kerala Police
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 191/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-191-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Police Constable Driver/Woman Police Constable Driver (I NCA-SC) – Kerala Police', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Police Constable Driver/Woman Police Constable Driver (I NCA-SC) – Kerala Police')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 191/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-191-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Police Constable Driver/Woman Police Constable Driver (I NCA-SC) – Kerala Police', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Police Constable Driver/Woman Police Constable Driver (I NCA-SC) – Kerala Police'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Police Constable Driver/Woman Police Constable Driver (I NCA-SC) – Kerala Police')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 191/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-191-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 191/2026', 'Police Constable Driver/Woman Police Constable Driver (I NCA-SC) – Kerala Police', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-191-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Police Constable Driver/Woman Police Constable Driver (I NCA-SC) – Kerala Police' AND r.name = 'Police Constable Driver/Woman Police Constable Driver (I NCA-SC) – Kerala Police'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 191/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-191-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-191-26.pdf', '191/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 191/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-191-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Electrician (III NCA-E/B/T) – Kerala State Film Development Corporation
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 192/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-192-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Electrician (III NCA-E/B/T) – Kerala State Film Development Corporation', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Electrician (III NCA-E/B/T) – Kerala State Film Development Corporation')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 192/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-192-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Electrician (III NCA-E/B/T) – Kerala State Film Development Corporation', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Electrician (III NCA-E/B/T) – Kerala State Film Development Corporation'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Electrician (III NCA-E/B/T) – Kerala State Film Development Corporation')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 192/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-192-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 192/2026', 'Electrician (III NCA-E/B/T) – Kerala State Film Development Corporation', NULL, '1', 'DRAFT', DATE '2026-11-16', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-192-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Electrician (III NCA-E/B/T) – Kerala State Film Development Corporation' AND r.name = 'Electrician (III NCA-E/B/T) – Kerala State Film Development Corporation'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 192/2026' OR official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-192-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-192-26.pdf', '192/2026', 'Application deadline: 16 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 192/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://www.keralapsc.gov.in/sites/default/files/2026-11/noti-192-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Assistant Professor in General Surgery – Medical Education
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 193/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-193-2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Assistant Professor in General Surgery – Medical Education', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Assistant Professor in General Surgery – Medical Education')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 193/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-193-2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Assistant Professor in General Surgery – Medical Education', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Professor in General Surgery – Medical Education'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Assistant Professor in General Surgery – Medical Education')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 193/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-193-2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 193/2026', 'Assistant Professor in General Surgery – Medical Education', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-193-2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Professor in General Surgery – Medical Education' AND r.name = 'Assistant Professor in General Surgery – Medical Education'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 193/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-193-2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-193-2026.pdf', '193/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 193/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-193-2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Assistant Professor in Orthopaedics – Medical Education
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 194/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-194-2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Assistant Professor in Orthopaedics – Medical Education', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Assistant Professor in Orthopaedics – Medical Education')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 194/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-194-2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Assistant Professor in Orthopaedics – Medical Education', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Professor in Orthopaedics – Medical Education'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Assistant Professor in Orthopaedics – Medical Education')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 194/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-194-2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 194/2026', 'Assistant Professor in Orthopaedics – Medical Education', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-194-2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Professor in Orthopaedics – Medical Education' AND r.name = 'Assistant Professor in Orthopaedics – Medical Education'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 194/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-194-2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-194-2026.pdf', '194/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 194/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-194-2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Public Prosecutor – Kerala State Legal Advisers (Vigilance and Anti-Corruption Bureau) Service
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 195/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-195-2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Public Prosecutor – Kerala State Legal Advisers (Vigilance and Anti-Corruption Bureau) Service', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Public Prosecutor – Kerala State Legal Advisers (Vigilance and Anti-Corruption Bureau) Service')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 195/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-195-2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Public Prosecutor – Kerala State Legal Advisers (Vigilance and Anti-Corruption Bureau) Service', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Public Prosecutor – Kerala State Legal Advisers (Vigilance and Anti-Corruption Bureau) Service'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Public Prosecutor – Kerala State Legal Advisers (Vigilance and Anti-Corruption Bureau) Service')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 195/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-195-2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 195/2026', 'Public Prosecutor – Kerala State Legal Advisers (Vigilance and Anti-Corruption Bureau) Service', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-195-2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Public Prosecutor – Kerala State Legal Advisers (Vigilance and Anti-Corruption Bureau) Service' AND r.name = 'Public Prosecutor – Kerala State Legal Advisers (Vigilance and Anti-Corruption Bureau) Service'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 195/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-195-2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-195-2026.pdf', '195/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 195/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-195-2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Fire and Rescue Officer (Driver) (Trainee) – Fire and Rescue Services
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 196/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-196-2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Fire and Rescue Officer (Driver) (Trainee) – Fire and Rescue Services', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Fire and Rescue Officer (Driver) (Trainee) – Fire and Rescue Services')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 196/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-196-2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Fire and Rescue Officer (Driver) (Trainee) – Fire and Rescue Services', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Fire and Rescue Officer (Driver) (Trainee) – Fire and Rescue Services'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Fire and Rescue Officer (Driver) (Trainee) – Fire and Rescue Services')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 196/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-196-2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 196/2026', 'Fire and Rescue Officer (Driver) (Trainee) – Fire and Rescue Services', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-196-2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Fire and Rescue Officer (Driver) (Trainee) – Fire and Rescue Services' AND r.name = 'Fire and Rescue Officer (Driver) (Trainee) – Fire and Rescue Services'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 196/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-196-2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-196-2026.pdf', '196/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 196/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-196-2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Fitter Grade II – Kerala State Water Transport
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 197/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-197-2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Fitter Grade II – Kerala State Water Transport', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Fitter Grade II – Kerala State Water Transport')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 197/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-197-2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Fitter Grade II – Kerala State Water Transport', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Fitter Grade II – Kerala State Water Transport'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Fitter Grade II – Kerala State Water Transport')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 197/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-197-2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 197/2026', 'Fitter Grade II – Kerala State Water Transport', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-197-2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Fitter Grade II – Kerala State Water Transport' AND r.name = 'Fitter Grade II – Kerala State Water Transport'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 197/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-197-2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-197-2026.pdf', '197/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 197/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-197-2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Dredger Cleaner – Irrigation
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 198/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-198-2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Dredger Cleaner – Irrigation', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Dredger Cleaner – Irrigation')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 198/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-198-2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Dredger Cleaner – Irrigation', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Dredger Cleaner – Irrigation'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Dredger Cleaner – Irrigation')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 198/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-198-2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 198/2026', 'Dredger Cleaner – Irrigation', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-198-2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Dredger Cleaner – Irrigation' AND r.name = 'Dredger Cleaner – Irrigation'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 198/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-198-2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-198-2026.pdf', '198/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 198/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-198-2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Fitter (SKB) – Travancore Sugars & Chemicals
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 199/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-199-2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Fitter (SKB) – Travancore Sugars & Chemicals', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Fitter (SKB) – Travancore Sugars & Chemicals')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 199/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-199-2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Fitter (SKB) – Travancore Sugars & Chemicals', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Fitter (SKB) – Travancore Sugars & Chemicals'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Fitter (SKB) – Travancore Sugars & Chemicals')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 199/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-199-2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 199/2026', 'Fitter (SKB) – Travancore Sugars & Chemicals', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-199-2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Fitter (SKB) – Travancore Sugars & Chemicals' AND r.name = 'Fitter (SKB) – Travancore Sugars & Chemicals'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 199/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-199-2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-199-2026.pdf', '199/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 199/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-199-2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Welder – Travancore Sugars & Chemicals
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 200/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-200-2026.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Welder – Travancore Sugars & Chemicals', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Welder – Travancore Sugars & Chemicals')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 200/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-200-2026.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Welder – Travancore Sugars & Chemicals', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Welder – Travancore Sugars & Chemicals'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Welder – Travancore Sugars & Chemicals')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 200/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-200-2026.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 200/2026', 'Welder – Travancore Sugars & Chemicals', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-200-2026.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Welder – Travancore Sugars & Chemicals' AND r.name = 'Welder – Travancore Sugars & Chemicals'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 200/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-200-2026.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-200-2026.pdf', '200/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 200/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-200-2026.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Electrician Grade II – Kerala Ceramics
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 201/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-201-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Electrician Grade II – Kerala Ceramics', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Electrician Grade II – Kerala Ceramics')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 201/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-201-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Electrician Grade II – Kerala Ceramics', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Electrician Grade II – Kerala Ceramics'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Electrician Grade II – Kerala Ceramics')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 201/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-201-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 201/2026', 'Electrician Grade II – Kerala Ceramics', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-201-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Electrician Grade II – Kerala Ceramics' AND r.name = 'Electrician Grade II – Kerala Ceramics'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 201/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-201-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-201-26.pdf', '201/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 201/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-201-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Assistant Professor in Arabic (I NCA-SC) – Kerala Collegiate Education
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 202/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-202-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Assistant Professor in Arabic (I NCA-SC) – Kerala Collegiate Education', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Assistant Professor in Arabic (I NCA-SC) – Kerala Collegiate Education')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 202/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-202-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Assistant Professor in Arabic (I NCA-SC) – Kerala Collegiate Education', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Professor in Arabic (I NCA-SC) – Kerala Collegiate Education'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Assistant Professor in Arabic (I NCA-SC) – Kerala Collegiate Education')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 202/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-202-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 202/2026', 'Assistant Professor in Arabic (I NCA-SC) – Kerala Collegiate Education', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-202-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Assistant Professor in Arabic (I NCA-SC) – Kerala Collegiate Education' AND r.name = 'Assistant Professor in Arabic (I NCA-SC) – Kerala Collegiate Education'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 202/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-202-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-202-26.pdf', '202/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 202/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-202-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Veterinary Surgeon Grade II (I NCA-SCCC) – Animal Husbandry
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 203/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-203-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Veterinary Surgeon Grade II (I NCA-SCCC) – Animal Husbandry', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Veterinary Surgeon Grade II (I NCA-SCCC) – Animal Husbandry')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 203/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-203-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Veterinary Surgeon Grade II (I NCA-SCCC) – Animal Husbandry', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Veterinary Surgeon Grade II (I NCA-SCCC) – Animal Husbandry'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Veterinary Surgeon Grade II (I NCA-SCCC) – Animal Husbandry')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 203/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-203-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 203/2026', 'Veterinary Surgeon Grade II (I NCA-SCCC) – Animal Husbandry', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-203-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Veterinary Surgeon Grade II (I NCA-SCCC) – Animal Husbandry' AND r.name = 'Veterinary Surgeon Grade II (I NCA-SCCC) – Animal Husbandry'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 203/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-203-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-203-26.pdf', '203/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 203/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-203-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Caretaker (Male) (I NCA-LC/AI) – Women and Child Development
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 204/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-204-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Caretaker (Male) (I NCA-LC/AI) – Women and Child Development', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Caretaker (Male) (I NCA-LC/AI) – Women and Child Development')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 204/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-204-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Caretaker (Male) (I NCA-LC/AI) – Women and Child Development', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Caretaker (Male) (I NCA-LC/AI) – Women and Child Development'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Caretaker (Male) (I NCA-LC/AI) – Women and Child Development')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 204/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-204-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 204/2026', 'Caretaker (Male) (I NCA-LC/AI) – Women and Child Development', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-204-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Caretaker (Male) (I NCA-LC/AI) – Women and Child Development' AND r.name = 'Caretaker (Male) (I NCA-LC/AI) – Women and Child Development'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 204/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-204-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-204-26.pdf', '204/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 204/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-204-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Peon/Watchman (II NCA) – Kerala State Financial Enterprises
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 205–211/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-205-211-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Peon/Watchman (II NCA) – Kerala State Financial Enterprises', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Peon/Watchman (II NCA) – Kerala State Financial Enterprises')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 205–211/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-205-211-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Peon/Watchman (II NCA) – Kerala State Financial Enterprises', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Peon/Watchman (II NCA) – Kerala State Financial Enterprises'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Peon/Watchman (II NCA) – Kerala State Financial Enterprises')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 205–211/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-205-211-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 205–211/2026', 'Peon/Watchman (II NCA) – Kerala State Financial Enterprises', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-205-211-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Peon/Watchman (II NCA) – Kerala State Financial Enterprises' AND r.name = 'Peon/Watchman (II NCA) – Kerala State Financial Enterprises'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 205–211/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-205-211-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-205-211-26.pdf', '205–211/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 205–211/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-205-211-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Pharmacist Grade II (Homoeo, IV NCA-ST) – Homoeopathy
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 212/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-212-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Pharmacist Grade II (Homoeo, IV NCA-ST) – Homoeopathy', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Pharmacist Grade II (Homoeo, IV NCA-ST) – Homoeopathy')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 212/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-212-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Pharmacist Grade II (Homoeo, IV NCA-ST) – Homoeopathy', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Pharmacist Grade II (Homoeo, IV NCA-ST) – Homoeopathy'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Pharmacist Grade II (Homoeo, IV NCA-ST) – Homoeopathy')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 212/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-212-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 212/2026', 'Pharmacist Grade II (Homoeo, IV NCA-ST) – Homoeopathy', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-212-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Pharmacist Grade II (Homoeo, IV NCA-ST) – Homoeopathy' AND r.name = 'Pharmacist Grade II (Homoeo, IV NCA-ST) – Homoeopathy'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 212/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-212-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-212-26.pdf', '212/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 212/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-212-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Pharmacist Grade II (Ayurveda, I NCA) – ISM/IMS/Ayurveda Colleges
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 213–214/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-213%26214-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Pharmacist Grade II (Ayurveda, I NCA) – ISM/IMS/Ayurveda Colleges', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Pharmacist Grade II (Ayurveda, I NCA) – ISM/IMS/Ayurveda Colleges')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 213–214/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-213%26214-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Pharmacist Grade II (Ayurveda, I NCA) – ISM/IMS/Ayurveda Colleges', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Pharmacist Grade II (Ayurveda, I NCA) – ISM/IMS/Ayurveda Colleges'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Pharmacist Grade II (Ayurveda, I NCA) – ISM/IMS/Ayurveda Colleges')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 213–214/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-213%26214-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 213–214/2026', 'Pharmacist Grade II (Ayurveda, I NCA) – ISM/IMS/Ayurveda Colleges', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-213%26214-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Pharmacist Grade II (Ayurveda, I NCA) – ISM/IMS/Ayurveda Colleges' AND r.name = 'Pharmacist Grade II (Ayurveda, I NCA) – ISM/IMS/Ayurveda Colleges'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 213–214/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-213%26214-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-213%26214-26.pdf', '213–214/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 213–214/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-213%26214-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);

-- Beat Forest Officer (I NCA) – Forest and Wildlife
INSERT INTO exam_authority (name, short_name, website_url, created_at, updated_at)
SELECT 'Kerala Public Service Commission', 'Kerala PSC', 'https://keralapsc.gov.in/', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM exam_authority WHERE name = 'Kerala Public Service Commission')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 215–220/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-215-220-26.pdf');
INSERT INTO examination (authority_id, name, code, category, created_at, updated_at)
SELECT a.id, 'Beat Forest Officer (I NCA) – Forest and Wildlife', 'Kerala PSC', 'State Government', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM exam_authority a WHERE a.name = 'Kerala Public Service Commission'
AND NOT EXISTS (SELECT 1 FROM examination e WHERE e.authority_id = a.id AND e.name = 'Beat Forest Officer (I NCA) – Forest and Wildlife')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 215–220/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-215-220-26.pdf');
INSERT INTO recruitment (examination_id, name, exam_year, created_at, updated_at)
SELECT e.id, 'Beat Forest Officer (I NCA) – Forest and Wildlife', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM examination e JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Beat Forest Officer (I NCA) – Forest and Wildlife'
AND NOT EXISTS (SELECT 1 FROM recruitment r WHERE r.examination_id = e.id AND r.name = 'Beat Forest Officer (I NCA) – Forest and Wildlife')
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 215–220/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-215-220-26.pdf');
INSERT INTO notification (recruitment_id, identifier, title, exam_year, version, status, publication_date,
                          official_url, created_at, updated_at)
SELECT r.id, 'Kerala PSC 215–220/2026', 'Beat Forest Officer (I NCA) – Forest and Wildlife', NULL, '1', 'DRAFT', DATE '2026-11-30', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-215-220-26.pdf', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM recruitment r JOIN examination e ON e.id = r.examination_id
JOIN exam_authority a ON a.id = e.authority_id
WHERE a.name = 'Kerala Public Service Commission' AND e.name = 'Beat Forest Officer (I NCA) – Forest and Wildlife' AND r.name = 'Beat Forest Officer (I NCA) – Forest and Wildlife'
AND NOT EXISTS (SELECT 1 FROM notification WHERE identifier = 'Kerala PSC 215–220/2026' OR official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-215-220-26.pdf');
INSERT INTO official_source (notification_id, source_type, url, document_reference, notes, created_at)
SELECT n.id, 'NOTIFICATION_PDF', 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-215-220-26.pdf', '215–220/2026', 'Application deadline: 30 Dec 2026.', CURRENT_TIMESTAMP
FROM notification n
WHERE n.identifier = 'Kerala PSC 215–220/2026' AND n.version = '1' AND n.status = 'DRAFT' AND n.official_url = 'https://keralapsc.gov.in/sites/default/files/2026-11/noti-215-220-26.pdf'
AND NOT EXISTS (SELECT 1 FROM official_source s WHERE s.notification_id = n.id);
