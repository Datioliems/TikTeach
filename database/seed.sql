-- =============================================================================
-- TikTeach — Dữ liệu danh mục + kịch bản mẫu chạy hết 4 quy trình
-- Chạy sau schema.sql. Mật khẩu ở đây là chuỗi giả, ứng dụng phải băm lại.
-- =============================================================================
BEGIN;

-- ---------- Danh mục ----------
INSERT INTO subjects (name) VALUES
 ('Toán'), ('Ngữ văn'), ('Tiếng Anh'), ('Vật lý'), ('Hóa học'), ('Sinh học'), ('Tin học'), ('Tiếng Việt');

INSERT INTO grade_levels (name, sort_order) VALUES
 ('Lớp 1',1),('Lớp 2',2),('Lớp 3',3),('Lớp 4',4),('Lớp 5',5),('Lớp 6',6),('Lớp 7',7),('Lớp 8',8),
 ('Lớp 9',9),('Lớp 10',10),('Lớp 11',11),('Lớp 12',12),('Luyện thi ĐH',13);

INSERT INTO districts (name) VALUES
 ('Ba Đình'),('Hoàn Kiếm'),('Đống Đa'),('Hai Bà Trưng'),('Cầu Giấy'),('Thanh Xuân'),
 ('Hoàng Mai'),('Long Biên'),('Tây Hồ'),('Nam Từ Liêm'),('Bắc Từ Liêm'),('Hà Đông');

INSERT INTO system_configs (key, value, description) VALUES
 ('post_review_sla_hours',      '24',                     'Hạn QTV duyệt bài đăng (2.2.1)'),
 ('application_window_hours',   '72',                     'Cửa sổ ứng tuyển mở sau khi duyệt (2.2.1 HĐ12)'),
 ('max_applicants_per_post',    '5',                      'BR03: tối đa 5 ứng viên/lớp'),
 ('rank_weights',               '{"match":0.7,"reputation":0.3}', 'BR04: trọng số xếp hạng'),
 ('placement_fee_rate',         '{"min":0.30,"max":0.35,"default":0.30}', 'BR01: % học phí tháng đầu'),
 ('offer_response_hours',       '12',                     'Hạn gia sư phản hồi yêu cầu nhận lớp (2.2.3 HĐ8)'),
 ('payment_deadline_hours',     '24',                     'Hạn thanh toán phí nhận lớp (2.2.3 HĐ9)'),
 ('trial_window_days',          '14',                     'Mốc cảnh báo/hoàn tiền dạy thử (2.2.4)'),
 ('evidence_deadline_hours',    '72',                     'Hạn gửi minh chứng (2.2.4 HĐ20)'),
 ('max_upload_mb',              '5',                      'Dung lượng tệp tối đa');

-- HĐ18: 7 nhóm lý do từ chối
INSERT INTO rejection_reason_categories (code, name, involves_other_party, sort_order) VALUES
 ('expertise_mismatch', 'Không phù hợp chuyên môn',        FALSE, 1),
 ('schedule_mismatch',  'Không phù hợp lịch học',          FALSE, 2),
 ('personal_change',    'Thay đổi nhu cầu cá nhân',        FALSE, 3),
 ('other_party_fault',  'Lỗi từ bên còn lại',              TRUE,  4),
 ('attitude',           'Vấn đề thái độ',                  TRUE,  5),
 ('payment',            'Vấn đề thanh toán',               TRUE,  6),
 ('other',              'Lý do khác',                      FALSE, 7);

INSERT INTO rejection_reasons (category_code, applies_to, label) VALUES
 ('expertise_mismatch','parent','Phương pháp truyền đạt chưa phù hợp với học sinh'),
 ('schedule_mismatch', NULL,    'Lịch học không thể sắp xếp như đã trao đổi'),
 ('personal_change',   'parent','Gia đình thay đổi kế hoạch học tập'),
 ('personal_change',   'tutor', 'Lịch sinh hoạt cá nhân thay đổi'),
 ('personal_change',   'tutor', 'Khoảng cách di chuyển thực tế không phù hợp'),
 ('other_party_fault', 'parent','Gia sư không đến đúng giờ dạy thử'),
 ('other_party_fault', 'parent','Gia sư dạy không đúng thông tin hồ sơ đã cam kết'),
 ('other_party_fault', 'tutor', 'Không liên hệ được phụ huynh để dạy thử'),
 ('attitude',          NULL,    'Thái độ thiếu tôn trọng trong buổi học'),
 ('payment',           'tutor', 'Phụ huynh thay đổi học phí hoặc yêu cầu ngoài thỏa thuận'),
 ('other',             NULL,    'Lý do khác (ghi rõ)');

-- HĐ7 (2.2.1): từ điển quét tự động
INSERT INTO moderation_keywords (pattern, is_regex, category, severity) VALUES
 ('(0|\+84)[ .-]?\d{2,3}[ .-]?\d{3}[ .-]?\d{3,4}', TRUE, 'contact_leak', 2),
 ('zalo',              FALSE, 'contact_leak', 2),
 ('facebook.com',      FALSE, 'contact_leak', 2),
 ('@gmail.com',        FALSE, 'contact_leak', 2),
 ('kiếm tiền online',  FALSE, 'spam',         3),
 ('chuyển khoản trước',FALSE, 'scam',         3),
 ('đặt cọc ngoài',     FALSE, 'scam',         3),
 ('cá độ',             FALSE, 'sensitive',    3);

-- ---------- Người dùng mẫu ----------
INSERT INTO users (id, role, full_name, email, phone, password_hash, email_verified) VALUES
 ('00000000-0000-0000-0000-0000000000a1','admin', 'Quản trị viên TikTeach','admin@tikteach.test',  NULL,         'CHANGE_ME', TRUE),
 ('00000000-0000-0000-0000-0000000000b1','parent','Nguyễn Thị Lan Anh',    'phuhuynh1@tikteach.test','0900000001','CHANGE_ME', TRUE),
 ('00000000-0000-0000-0000-0000000000c1','tutor', 'Trần Minh Khôi',        'giasu1@tikteach.test', '0900000002', 'CHANGE_ME', TRUE),
 ('00000000-0000-0000-0000-0000000000c2','tutor', 'Lê Hoàng Yến',          'giasu2@tikteach.test', '0900000003', 'CHANGE_ME', TRUE);

INSERT INTO students (id, parent_id, full_name, grade_id)
VALUES ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000b1','Nguyễn Minh An',
        (SELECT id FROM grade_levels WHERE name='Lớp 10'));

-- ---------- 2.2.2: hồ sơ gia sư → OCR khớp → QTV duyệt ----------
INSERT INTO tutor_profiles (user_id, education_level, university, major, study_year, experience_years, expected_fee,
                            home_district_id, verification_status, submission_no)
SELECT u.id, 'Sinh viên', 'ĐH Sư phạm Hà Nội', 'Sư phạm Toán', 'Năm 4', 2, 250000,
       (SELECT id FROM districts WHERE name='Cầu Giấy'), 'submitted', 1
  FROM users u WHERE u.role='tutor';

INSERT INTO tutor_teaching_scopes
SELECT tp.user_id, s.id, g.id FROM tutor_profiles tp, subjects s, grade_levels g
 WHERE s.name IN ('Toán','Vật lý') AND g.name IN ('Lớp 9','Lớp 10','Lớp 11');

INSERT INTO tutor_documents (id, tutor_id, submission_no, doc_type, storage_key, mime_type, size_bytes, sha256) VALUES
 ('00000000-0000-0000-0000-0000000001f1','00000000-0000-0000-0000-0000000000c1',1,'cccd_front','kyc/c1/front.jpg','image/jpeg',350000,repeat('a',64)),
 ('00000000-0000-0000-0000-0000000001f2','00000000-0000-0000-0000-0000000000c1',1,'degree','kyc/c1/the-sv.pdf','application/pdf',500000,repeat('b',64)),
 ('00000000-0000-0000-0000-0000000002f1','00000000-0000-0000-0000-0000000000c2',1,'cccd_front','kyc/c2/front.jpg','image/jpeg',350000,repeat('c',64));

INSERT INTO tutor_identifications (tutor_id, submission_no, front_document_id, declared_full_name, id_number_hash,
       id_number_masked, extracted_full_name, name_matched, dob_matched, id_matched, result) VALUES
 ('00000000-0000-0000-0000-0000000000c1',1,'00000000-0000-0000-0000-0000000001f1','Trần Minh Khôi',
  encode(digest('001200000001','sha256'),'hex'),'0012******01','TRAN MINH KHOI',TRUE,TRUE,TRUE,'matched'),
 ('00000000-0000-0000-0000-0000000000c2',1,'00000000-0000-0000-0000-0000000002f1','Lê Hoàng Yến',
  encode(digest('001200000002','sha256'),'hex'),'0012******02','LE HOANG YEN',TRUE,TRUE,TRUE,'matched');

UPDATE tutor_profiles SET verification_status='pending_admin';   -- HĐ4 → HĐ7

INSERT INTO tutor_profile_reviews (tutor_id, submission_no, admin_id, decision)
SELECT user_id, 1, '00000000-0000-0000-0000-0000000000a1', 'approve' FROM tutor_profiles;
UPDATE tutor_profiles SET verification_status='verified', verified_at=now(),
       verified_by='00000000-0000-0000-0000-0000000000a1';      -- HĐ9

-- ---------- 2.2.1: đăng bài → quét → yêu cầu sửa → gửi lại → duyệt ----------
INSERT INTO post_requests (id, code, parent_id, student_id, subject_id, grade_id, district_id, mode, schedule_text,
                           sessions_per_week, fee_per_session, requirements, review_deadline)
VALUES ('00000000-0000-0000-0000-0000000000e1','TT-2026-0001','00000000-0000-0000-0000-0000000000b1',
        '00000000-0000-0000-0000-0000000000d1',(SELECT id FROM subjects WHERE name='Toán'),
        (SELECT id FROM grade_levels WHERE name='Lớp 10'),(SELECT id FROM districts WHERE name='Cầu Giấy'),
        'offline','Tối T3, T5 19:00–20:30',2,250000,'Gia sư nữ, kiên nhẫn, ôn hình học',now()+interval '24 hours');

INSERT INTO post_revisions (post_id, revision_no, snapshot)
VALUES ('00000000-0000-0000-0000-0000000000e1',1,'{"requirements":"Gia sư nữ, liên hệ zalo 0900000001"}');
INSERT INTO post_auto_checks (post_id, revision_no, passed, matched_keywords)
VALUES ('00000000-0000-0000-0000-0000000000e1',1,FALSE,'[{"category":"contact_leak","excerpt":"zalo"}]');
INSERT INTO post_moderation_decisions (post_id, revision_no, admin_id, decision, reason)
VALUES ('00000000-0000-0000-0000-0000000000e1',1,'00000000-0000-0000-0000-0000000000a1','request_revision',
        'Bài đăng chứa thông tin liên hệ cá nhân, vui lòng gỡ bỏ.');
UPDATE post_requests SET moderation_status='revision_requested' WHERE id='00000000-0000-0000-0000-0000000000e1';

INSERT INTO post_revisions (post_id, revision_no, snapshot)
VALUES ('00000000-0000-0000-0000-0000000000e1',2,'{"requirements":"Gia sư nữ, kiên nhẫn, ôn hình học"}');
INSERT INTO post_auto_checks (post_id, revision_no, passed) VALUES ('00000000-0000-0000-0000-0000000000e1',2,TRUE);
INSERT INTO post_moderation_decisions (post_id, revision_no, admin_id, decision)
VALUES ('00000000-0000-0000-0000-0000000000e1',2,'00000000-0000-0000-0000-0000000000a1','approve');
UPDATE post_requests
   SET moderation_status='approved', recruit_status='open', current_revision=2, approved_at=now(),
       application_open_at=now() - interval '1 minute', application_close_at=now()+interval '72 hours'
 WHERE id='00000000-0000-0000-0000-0000000000e1';

-- ---------- 2.2.3: ứng tuyển → xếp hạng → chọn → GS xác nhận → thanh toán ----------
INSERT INTO tutor_applications (id, post_id, tutor_id, cover_letter, proposed_fee, match_score, reputation_snapshot, rank_score) VALUES
 ('00000000-0000-0000-0000-0000000000f1','00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000c1',
  'Em có 2 năm kinh nghiệm ôn hình học lớp 10.',250000,88,80,85.6),
 ('00000000-0000-0000-0000-0000000000f2','00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000c2',
  'Em từng đạt giải Toán cấp thành phố.',230000,82,80,81.4);

INSERT INTO application_match_criteria VALUES
 ('00000000-0000-0000-0000-0000000000f1','subject_grade',35,35,'Dạy Toán lớp 10'),
 ('00000000-0000-0000-0000-0000000000f1','district',20,25,'Cùng quận Cầu Giấy'),
 ('00000000-0000-0000-0000-0000000000f1','fee',18,20,'Đề xuất bằng mức PH đưa ra'),
 ('00000000-0000-0000-0000-0000000000f1','schedule',15,20,'Trùng 2/2 khung giờ');

INSERT INTO class_offers (id, post_id, application_id, round_no, status, respond_deadline, responded_at,
                          payment_deadline, fee_rate, fee_amount)
VALUES ('00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-0000000000e1',
        '00000000-0000-0000-0000-0000000000f1',1,'accepted',now()+interval '12 hours',now(),
        now()+interval '24 hours',0.30, 0.30 * 250000 * 2 * 4);
UPDATE tutor_applications SET status='accepted' WHERE id='00000000-0000-0000-0000-0000000000f1';
UPDATE post_requests SET recruit_status='selecting' WHERE id='00000000-0000-0000-0000-0000000000e1';

INSERT INTO payment_transactions (id, receipt_code, offer_id, tutor_id, amount, method, gateway, gateway_txn_id,
                                  transfer_code, idempotency_key, status, escrow, expires_at, paid_at, reconciled_at)
VALUES ('00000000-0000-0000-0000-000000000201','HD-2026-0001','00000000-0000-0000-0000-000000000101',
        '00000000-0000-0000-0000-0000000000c1',600000,'vietqr','sandbox','SBX-0001','TTK0001',
        'offer-101-attempt-1','succeeded','held',now()+interval '15 minutes',now(),now());
INSERT INTO payment_webhook_events (gateway, event_id, transaction_id, payload, signature_valid, processed_at, process_result)
VALUES ('sandbox','evt-0001','00000000-0000-0000-0000-000000000201','{"status":"PAID"}',TRUE,now(),'applied');
UPDATE class_offers SET status='paid' WHERE id='00000000-0000-0000-0000-000000000101';

INSERT INTO class_referral_contracts (id, code, post_id, offer_id, transaction_id, parent_id, tutor_id,
                                      agreed_fee_per_session, contact_unlocked_at, trial_deadline)
VALUES ('00000000-0000-0000-0000-000000000301','LH-2026-0001','00000000-0000-0000-0000-0000000000e1',
        '00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000201',
        '00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000c1',250000,now(),now()+interval '14 days');
UPDATE post_requests SET recruit_status='matched' WHERE id='00000000-0000-0000-0000-0000000000e1';
UPDATE tutor_applications SET status='not_selected' WHERE id='00000000-0000-0000-0000-0000000000f2';

-- ---------- 2.2.4: lịch dạy thử → dạy thử → 2 bên đồng ý → chính thức ----------
INSERT INTO class_messages (contract_id, sender_id, content) VALUES
 ('00000000-0000-0000-0000-000000000301','00000000-0000-0000-0000-0000000000c1','Chào chị, em đề xuất dạy thử tối thứ 3 ạ.');

INSERT INTO trial_schedule_proposals (id, contract_id, proposed_by, proposer_role, trial_date, start_time, mode, location)
VALUES ('00000000-0000-0000-0000-000000000401','00000000-0000-0000-0000-000000000301',
        '00000000-0000-0000-0000-0000000000c1','tutor', current_date + 3, '19:00','offline','Nhà học sinh');
INSERT INTO trial_schedule_responses (proposal_id, responder_id, responder_role, agreed) VALUES
 ('00000000-0000-0000-0000-000000000401','00000000-0000-0000-0000-0000000000c1','tutor', TRUE),
 ('00000000-0000-0000-0000-000000000401','00000000-0000-0000-0000-0000000000b1','parent',TRUE);
UPDATE trial_schedule_proposals SET status='accepted' WHERE id='00000000-0000-0000-0000-000000000401';
UPDATE class_referral_contracts SET status='trial_scheduled' WHERE id='00000000-0000-0000-0000-000000000301';

INSERT INTO lesson_sessions (contract_id, type, trial_proposal_id, session_date, duration_minutes, content_taught,
                             tutor_comment, logged_by, parent_confirmation, confirmed_at)
VALUES ('00000000-0000-0000-0000-000000000301','trial','00000000-0000-0000-0000-000000000401', current_date + 3, 90,
        'Ôn hệ thức lượng trong tam giác','Học sinh nắm nhanh, cần luyện thêm bài tập',
        '00000000-0000-0000-0000-0000000000c1','confirmed',now());
UPDATE class_referral_contracts SET status='awaiting_decision' WHERE id='00000000-0000-0000-0000-000000000301';

INSERT INTO post_trial_decisions (contract_id, party, user_id, continue_class) VALUES
 ('00000000-0000-0000-0000-000000000301','parent','00000000-0000-0000-0000-0000000000b1',TRUE),
 ('00000000-0000-0000-0000-000000000301','tutor', '00000000-0000-0000-0000-0000000000c1',TRUE);
-- trigger t_after_post_trial_decision tự chuyển lớp sang 'official'

INSERT INTO official_schedules (id, contract_id, start_date, sessions_per_week, mode, location, fee_per_session,
                                proposed_by, parent_agreed_at, tutor_agreed_at, is_active)
VALUES ('00000000-0000-0000-0000-000000000501','00000000-0000-0000-0000-000000000301', current_date + 7, 2,
        'offline','Nhà học sinh',250000,'00000000-0000-0000-0000-0000000000b1',now(),now(),TRUE);
INSERT INTO official_schedule_slots (schedule_id, weekday, start_time, end_time) VALUES
 ('00000000-0000-0000-0000-000000000501',3,'19:00','20:30'),
 ('00000000-0000-0000-0000-000000000501',5,'19:00','20:30');

UPDATE payment_transactions SET escrow='released' WHERE id='00000000-0000-0000-0000-000000000201';

INSERT INTO reviews (contract_id, reviewer_id, reviewee_id, stage, rating, comment) VALUES
 ('00000000-0000-0000-0000-000000000301','00000000-0000-0000-0000-0000000000b1',
  '00000000-0000-0000-0000-0000000000c1','after_trial',5,'Gia sư nhiệt tình, đúng giờ.');
INSERT INTO reputation_events (user_id, reputation_delta, points_delta, reason_code, source_type, source_id) VALUES
 ('00000000-0000-0000-0000-0000000000c1', 2, 50,'class_official','class','00000000-0000-0000-0000-000000000301'),
 ('00000000-0000-0000-0000-0000000000b1', 1, 20,'class_official','class','00000000-0000-0000-0000-000000000301');

COMMIT;
