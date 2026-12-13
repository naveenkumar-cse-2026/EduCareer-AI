-- ============================================================================
-- EduCareer AI - Storage Buckets & Verified Knowledge Seed (Migration 003)
-- ============================================================================

-- Create private storage bucket for student PDF resumes
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  5242880, -- 5 MB
  array['application/pdf']
)
on conflict (id) do nothing;

-- Storage RLS: upsert requires SELECT + INSERT + UPDATE
create policy "resumes_bucket_select"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'resumes'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or app_private.current_user_role() in ('faculty', 'admin')
    )
  );

create policy "resumes_bucket_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "resumes_bucket_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "resumes_bucket_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'resumes'
    and (
      (storage.foldername(name))[1] = (select auth.uid()::text)
      or app_private.current_user_role() = 'admin'
    )
  );

-- ============================================================================
-- Verified Career Catalog Seed
-- ============================================================================
insert into public.careers (title, category, description, required_skills, preferred_subjects, avg_salary_range, growth_outlook)
values
  (
    'Full-Stack Software Engineer',
    'Software Engineering',
    'Designs and builds end-to-end web applications, REST/GraphQL APIs, and scalable cloud databases.',
    array['JavaScript', 'TypeScript', 'React', 'Node.js', 'SQL', 'Git', 'REST APIs', 'Docker'],
    array['Data Structures', 'Database Management Systems', 'Web Technologies', 'Operating Systems'],
    'INR 6 - 18 LPA',
    'High (22% projected growth)'
  ),
  (
    'AI / Machine Learning Engineer',
    'Artificial Intelligence',
    'Develops predictive models, NLP/LLM pipelines, and production ML services.',
    array['Python', 'scikit-learn', 'TensorFlow', 'PyTorch', 'SQL', 'Statistics', 'Data Preprocessing', 'APIs'],
    array['Machine Learning', 'Linear Algebra', 'Probability & Statistics', 'Artificial Intelligence'],
    'INR 8 - 24 LPA',
    'Very High (35% projected growth)'
  ),
  (
    'Data Analyst & BI Specialist',
    'Data Analytics',
    'Transforms academic, operational, and business datasets into actionable dashboards and insights.',
    array['SQL', 'Python', 'Excel', 'Power BI', 'Tableau', 'Statistics', 'Data Visualization'],
    array['Database Management Systems', 'Probability & Statistics', 'Data Mining'],
    'INR 5 - 12 LPA',
    'High (20% projected growth)'
  ),
  (
    'Cloud & DevOps Engineer',
    'Cloud Infrastructure',
    'Automates CI/CD pipelines, container orchestration, monitoring, and cloud security.',
    array['Linux', 'Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Terraform', 'Networking', 'Bash'],
    array['Computer Networks', 'Operating Systems', 'Cloud Computing', 'Distributed Systems'],
    'INR 7 - 20 LPA',
    'High (25% projected growth)'
  ),
  (
    'Cybersecurity Analyst',
    'Security',
    'Protects enterprise networks, applications, and cloud infrastructure through threat analysis and audits.',
    array['Network Security', 'Linux', 'Python', 'OWASP', 'SIEM', 'Penetration Testing', 'Cryptography'],
    array['Computer Networks', 'Cryptography', 'Information Security', 'Operating Systems'],
    'INR 6 - 16 LPA',
    'Very High (30% projected growth)'
  )
on conflict (title) do nothing;

-- ============================================================================
-- Verified Institutional Admission Documents (English & Tamil)
-- ============================================================================
insert into public.admission_documents (title, category, language, content, verified)
values
  (
    'Undergraduate B.E. / B.Tech Programs & Intake',
    'courses',
    'en',
    'EduCareer Institute of Technology offers 4-year B.E./B.Tech programs in Computer Science and Engineering (CSE - 180 seats), Artificial Intelligence & Data Science (AI&DS - 120 seats), Electronics & Communication Engineering (ECE - 120 seats), Information Technology (IT - 120 seats), and Mechanical Engineering (MECH - 60 seats). All programs follow outcome-based education with industry internships in Semester 7 and 8.',
    true
  ),
  (
    'Admission Eligibility Criteria (2026-27)',
    'eligibility',
    'en',
    'Candidates must have passed 10+2 (Higher Secondary) with Physics, Chemistry, and Mathematics as compulsory subjects. Minimum aggregate: 50% for General category, 45% for BC/MBC, and 40% for SC/ST candidates. Lateral entry into 2nd year requires a 3-year Engineering Diploma with at least 50% aggregate. Admissions are conducted via state counselling (TNEA) and institutional merit quota.',
    true
  ),
  (
    'Mandatory Admission Document Checklist',
    'checklist',
    'en',
    'Required original documents and 2 self-attested copies: 1) 10th & 12th Mark Sheets, 2) Transfer Certificate (TC), 3) Community Certificate (if applicable), 4) Nativity / Domicile Certificate, 5) First Graduate Certificate (if applicable), 6) Aadhaar Card & 4 Passport-size Photos, 7) Counselling Allotment Order, 8) Medical Fitness Certificate.',
    true
  ),
  (
    'Scholarships, Hostel & Fee FAQs',
    'faq',
    'en',
    'Q: Are scholarships available? A: Yes, First Graduate tuition waiver, SC/ST Post-Matric scholarship, and Merit Scholarships (up to 50% tuition waiver for >90% PCM) are available. Q: Is hostel mandatory? A: No, hostel is optional with separate AC/Non-AC blocks for men and women, Wi-Fi, and 24/7 security. Q: When do classes start? A: Orientation begins in the first week of August.',
    true
  ),
  (
    'இளங்கலை B.E. / B.Tech பாடப்பிரிவுகள் மற்றும் இடங்கள்',
    'courses',
    'ta',
    'எடுகேரியர் தொழில்நுட்பக் கல்லூரியில் 4 ஆண்டு B.E./B.Tech பட்டப்படிப்புகள் வழங்கப்படுகின்றன: கணினி அறிவியல் மற்றும் பொறியியல் (CSE - 180 இடங்கள்), செயற்கை நுண்ணறிவு மற்றும் தரவு அறிவியல் (AI&DS - 120 இடங்கள்), மின்னணு மற்றும் தொடர்பு பொறியியல் (ECE - 120 இடங்கள்), தகவல் தொழில்நுட்பம் (IT - 120 இடங்கள்), இயந்திரப் பொறியியல் (MECH - 60 இடங்கள்).',
    true
  ),
  (
    'சேர்க்கை தகுதி வரம்புகள் (2026-27)',
    'eligibility',
    'ta',
    'விண்ணப்பதாரர்கள் 12-ஆம் வகுப்பில் இயற்பியல், வேதியியல் மற்றும் கணிதம் ஆகிய பாடங்களில் தேர்ச்சி பெற்றிருக்க வேண்டும். குறைந்தபட்ச மதிப்பெண்: பொதுப் பிரிவினருக்கு 50%, BC/MBC பிரிவினருக்கு 45%, SC/ST பிரிவினருக்கு 40%. நேரடி இரண்டாம் ஆண்டு சேர்க்கைக்கு (Lateral Entry) 3 ஆண்டு டிப்ளமோ படிப்பில் குறைந்தபட்சம் 50% மதிப்பெண் தேவை.',
    true
  ),
  (
    'சேர்க்கைக்குத் தேவையான ஆவணங்கள் பட்டியல்',
    'checklist',
    'ta',
    'சேர்க்கையின் போது கொண்டு வர வேண்டிய அசல் ஆவணங்கள்: 1) 10-ஆம் மற்றும் 12-ஆம் வகுப்பு மதிப்பெண் சான்றிதழ்கள், 2) மாற்றுச் சான்றிதழ் (TC), 3) சாதிச் சான்றிதழ், 4) இருப்பிடச் சான்றிதழ், 5) முதல் பட்டதாரி சான்றிதழ் (பொருந்தினால்), 6) ஆதார் அட்டை மற்றும் 4 பாஸ்போர்ட் அளவு புகைப்படங்கள், 7) கலந்தாய்வு ஒதுக்கீட்டு ஆணை, 8) மருத்துவ தகுதிச் சான்றிதழ்.',
    true
  ),
  (
    'உதவித்தொகை மற்றும் விடுதி வசதிகள் (FAQ)',
    'faq',
    'ta',
    'கேள்வி: கல்வி உதவித்தொகை உள்ளதா? பதில்: ஆம், முதல் பட்டதாரி சலுகை, SC/ST கல்வி உதவித்தொகை மற்றும் 90% மேல் மதிப்பெண் பெற்றவர்களுக்கு 50% கட்டணச் சலுகை வழங்கப்படுகிறது. கேள்வி: விடுதி வசதி உள்ளதா? பதில்: மாணவர் மற்றும் மாணவியருக்கு தனித்தனி பாதுகாப்பான விடுதி, வைஃபை மற்றும் உணவு வசதி உள்ளது.',
    true
  );
