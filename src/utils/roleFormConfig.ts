export interface RoleFormConfig {
  namePlaceholder: string;
  emailPlaceholder: string;
  qualificationLabel: string;
  qualificationPlaceholder: string;
  qualificationOptions: string[];
  credentialLabel: string;
  credentialPlaceholder: string;
  credentialRequired: boolean;
  credentialHelpText: string;
  experienceLabel: string;
  experiencePlaceholder: string;
  employerLabel: string;
  employerPlaceholder: string;
  skillsSectionLabel: string;
  suggestedSkills: string[];
  expectedSalaryPlaceholder: string;
  notesLabel: string;
  notesPlaceholder: string;
}

export const roleConfigs: Record<string, RoleFormConfig> = {
  'Treating Physiotherapist': {
    namePlaceholder: 'e.g. Dr. Aditi Kulkarni (PT)',
    emailPlaceholder: 'aditi.physio@example.com',
    qualificationLabel: 'Highest Physiotherapy Qualification *',
    qualificationPlaceholder: 'e.g. BPT / MPT (Musculoskeletal / Sports)',
    qualificationOptions: [
      'BPT (Bachelor of Physiotherapy)',
      'MPT (Musculoskeletal & Sports)',
      'MPT (Neurosciences)',
      'MPT (Cardiorespiratory)',
      'MPT (Orthopaedics)',
      'Other Physiotherapy Degree'
    ],
    credentialLabel: 'OTPT Council / State Council Registration No. *',
    credentialPlaceholder: 'e.g. 2021/04/OTPT/1234 or State Paramedical Council No.',
    credentialRequired: true,
    credentialHelpText: 'Mandatory OTPT / Maharashtra State Council registration for clinical practice',
    experienceLabel: 'Total Clinical Physiotherapy Experience (Years)',
    experiencePlaceholder: 'e.g. 2.5',
    employerLabel: 'Current / Last Clinic or Hospital',
    employerPlaceholder: 'Hospital, spine clinic or private physiotherapy center',
    skillsSectionLabel: 'Clinical Specializations & Treatment Skills',
    suggestedSkills: [
      'Spine Rehab',
      'Manual Therapy',
      'Chiropractic Decompression',
      'Dry Needling',
      'Kinesio Taping',
      'Sports Injury Rehab',
      'Electrotherapy',
      'Cupping Therapy',
      'Post-op Rehab'
    ],
    expectedSalaryPlaceholder: 'e.g. 35000',
    notesLabel: 'Clinical Focus & Treatment Specializations (Optional)',
    notesPlaceholder: 'Describe your primary clinical focus (e.g. non-surgical spinal decompression, manual adjustments, dry needling, postural correction)...'
  },

  'Senior Treating Physiotherapist': {
    namePlaceholder: 'e.g. Dr. Rohan Deshmukh (PT)',
    emailPlaceholder: 'rohan.pt@example.com',
    qualificationLabel: 'Highest Post-Graduate / Clinical Qualification *',
    qualificationPlaceholder: 'e.g. MPT (Orthopaedics / Sports) / Fellowship',
    qualificationOptions: [
      'MPT (Musculoskeletal & Sports)',
      'MPT (Orthopaedics)',
      'MPT (Neurosciences)',
      'BPT with 5+ Years Clinical Experience',
      'Fellowship in Spine / Sports Rehabilitation',
      'Other Specialist Degree'
    ],
    credentialLabel: 'OTPT Council / State Council Registration No. *',
    credentialPlaceholder: 'e.g. 2018/06/OTPT/5678',
    credentialRequired: true,
    credentialHelpText: 'Active Maharashtra OTPT Council or State Council clinical license',
    experienceLabel: 'Total Senior Clinical Experience (Years)',
    experiencePlaceholder: 'e.g. 5',
    employerLabel: 'Current / Last Clinic, Hospital or Chain',
    employerPlaceholder: 'Hospital or Specialized Spine & Pain Clinic',
    skillsSectionLabel: 'Senior Clinical Competencies & Specialties',
    suggestedSkills: [
      'Advanced Spine Rehab',
      'Spinal Manipulation',
      'Team Mentorship',
      'Complex Case Assessment',
      'Dry Needling',
      'Patient Recovery TAT',
      'Clinical Audit',
      'Protocol Formulation'
    ],
    expectedSalaryPlaceholder: 'e.g. 55000',
    notesLabel: 'Senior Clinical Highlights & Leadership Experience (Optional)',
    notesPlaceholder: 'Describe complex cases managed, clinical protocol leadership, junior PT mentoring, and patient outcomes...'
  },

  'Consulting Doctor': {
    namePlaceholder: 'e.g. Dr. Rajesh Sharma',
    emailPlaceholder: 'dr.sharma@example.com',
    qualificationLabel: 'Medical Qualification (Graduation / PG) *',
    qualificationPlaceholder: 'e.g. MBBS / MD / MS / DNB (Orthopaedics / PMR / Anaesthesia)',
    qualificationOptions: [
      'MBBS',
      'MD (Physical Medicine & Rehabilitation / PMR)',
      'MS / DNB (Orthopaedics)',
      'MD (Anaesthesiology & Pain)',
      'Fellowship in Pain Management (FIPM)',
      'Other Medical Post-Graduate'
    ],
    credentialLabel: 'Medical Council Registration No. (MMC / NMC) *',
    credentialPlaceholder: 'e.g. MMC-2016-04-1234 / NMC-78901',
    credentialRequired: true,
    credentialHelpText: 'Valid State Medical Council or National Medical Commission registration',
    experienceLabel: 'Years of Clinical Practice (Post-MBBS)',
    experiencePlaceholder: 'e.g. 4',
    employerLabel: 'Current / Last Hospital or Clinic',
    employerPlaceholder: 'Hospital, medical center or pain clinic',
    skillsSectionLabel: 'Medical Specializations & Clinical Procedures',
    suggestedSkills: [
      'Interventional Pain Management',
      'Spine Assessment',
      'Joint Injections',
      'USG-Guided Procedures',
      'Regenerative Medicine (PRP)',
      'Pharmacotherapy & Protocol',
      'EMG / NCV Interpretation'
    ],
    expectedSalaryPlaceholder: 'e.g. 90000',
    notesLabel: 'Medical Practice Highlights & Procedures Handled (Optional)',
    notesPlaceholder: 'Describe your diagnostic approaches, pain interventions, spine injection procedures, and patient volume handled...'
  },

  'Senior Consulting Doctor': {
    namePlaceholder: 'e.g. Dr. Vikram Malhotra',
    emailPlaceholder: 'dr.malhotra@example.com',
    qualificationLabel: 'Highest Medical Qualification & Fellowship *',
    qualificationPlaceholder: 'e.g. MD / MS with Fellowship in Interventional Pain',
    qualificationOptions: [
      'MD / MS with Fellowship in Pain Medicine (FIPM / FIPP)',
      'DNB (PMR / Orthopaedics / Anaesthesia)',
      'MD (Internal Medicine / Rheumatology)',
      'International Pain Fellowship (FIPP / CIPS)',
      'Other Super-Specialist Degree'
    ],
    credentialLabel: 'Medical Council Registration No. (MMC / NMC) *',
    credentialPlaceholder: 'e.g. MMC-2010-02-5432',
    credentialRequired: true,
    credentialHelpText: 'Permanent MMC or NMC registration number',
    experienceLabel: 'Total Years of Specialist Medical Practice',
    experiencePlaceholder: 'e.g. 10',
    employerLabel: 'Current / Last Super-Specialty Hospital or Clinic',
    employerPlaceholder: 'Super-specialty hospital or tertiary pain management center',
    skillsSectionLabel: 'Advanced Interventional & Clinical Procedures',
    suggestedSkills: [
      'Advanced Spine Interventions',
      'Epidural & Facet Injections',
      'Radiofrequency Ablation (RFA)',
      'Clinical Governance',
      'Complex Pain Differential Diagnosis',
      'Multidisciplinary Protocol',
      'Regenerative Medicine'
    ],
    expectedSalaryPlaceholder: 'e.g. 150000',
    notesLabel: 'Senior Clinical Practice & Key Procedures (Optional)',
    notesPlaceholder: 'Describe your interventional pain expertise, hospital affiliations, patient case mix, and advanced pain procedures...'
  },

  'Clinical Director': {
    namePlaceholder: 'e.g. Dr. Sunita Nair',
    emailPlaceholder: 'dr.nair@example.com',
    qualificationLabel: 'Medical / Clinical Leadership Qualification *',
    qualificationPlaceholder: 'e.g. MD / MS / MBBS + MHA / MPT (Clinical Lead)',
    qualificationOptions: [
      'MD / MS / DNB with Clinical Leadership',
      'MBBS + MHA / MBA Healthcare',
      'MPT with 10+ Years Clinical Management',
      'Other Clinical Leadership Degree'
    ],
    credentialLabel: 'Medical / Paramedical Council Registration No. *',
    credentialPlaceholder: 'e.g. MMC / OTPT Registration Number',
    credentialRequired: true,
    credentialHelpText: 'Council registration verifying clinical standing',
    experienceLabel: 'Total Healthcare & Clinical Leadership Experience (Years)',
    experiencePlaceholder: 'e.g. 12',
    employerLabel: 'Current / Last Healthcare Organization',
    employerPlaceholder: 'Healthcare network, hospital group or multi-clinic chain',
    skillsSectionLabel: 'Clinical Governance & Strategic Leadership',
    suggestedSkills: [
      'Clinical Protocol Design',
      'Doctor & Physio Governance',
      'NABH Quality Compliance',
      'Clinic Unit P&L',
      'Patient Recovery Outcomes',
      'Multi-center Standardization',
      'Clinical Audit'
    ],
    expectedSalaryPlaceholder: 'e.g. 180000',
    notesLabel: 'Leadership Background & Clinic Operations Overview (Optional)',
    notesPlaceholder: 'Describe your clinical governance experience, team leadership size, quality metrics, and multi-center clinic scaling achievements...'
  },

  'Floor Manager': {
    namePlaceholder: 'e.g. Karan Mehta',
    emailPlaceholder: 'karan.mehta@example.com',
    qualificationLabel: 'Highest Educational Qualification *',
    qualificationPlaceholder: 'e.g. BHA / MHA / MBA (Healthcare) / Graduate',
    qualificationOptions: [
      'Bachelor in Hospital Administration (BHA)',
      'Master in Hospital Administration (MHA)',
      'MBA (Healthcare / Operations Management)',
      'Graduate in any discipline',
      'Other Management Degree'
    ],
    credentialLabel: 'Hospital / Healthcare Certifications (NABH, QMS)',
    credentialPlaceholder: 'e.g. NABH Internal Auditor, Six Sigma, BLS / ACLS',
    credentialRequired: false,
    credentialHelpText: 'Quality, NABH, or healthcare management certifications (if applicable)',
    experienceLabel: 'Total Floor & Clinic Operations Experience (Years)',
    experiencePlaceholder: 'e.g. 4',
    employerLabel: 'Current / Last Clinic, Hospital or Diagnostic Center',
    employerPlaceholder: 'Hospital, daycare clinic or diagnostic center',
    skillsSectionLabel: 'Floor Operations & Administration Skills',
    suggestedSkills: [
      'Patient Flow (TAT) Management',
      'Doctor-Patient Coordination',
      'Staff Duty Rostering',
      'Escalation Resolution',
      'Clinic Infrastructure Maintenance',
      'Consumables & Inventory',
      'NABH Standard Operating Protocols',
      'Patient Satisfaction (CSAT)'
    ],
    expectedSalaryPlaceholder: 'e.g. 45000',
    notesLabel: 'Floor Management & Operations Highlights (Optional)',
    notesPlaceholder: 'Describe patient footfall managed, duty rostering, wait-time reductions, and clinic operational highlights...'
  },

  'Front Desk Executive': {
    namePlaceholder: 'e.g. Sneha Patil',
    emailPlaceholder: 'sneha.patil@example.com',
    qualificationLabel: 'Highest Educational Qualification *',
    qualificationPlaceholder: 'e.g. B.Com / BBA / BA / Diploma in Hospital Admin',
    qualificationOptions: [
      'Any Graduate (BA / B.Com / B.Sc / BBA / BMS)',
      'Diploma in Hospital / Healthcare Administration',
      'Higher Secondary (12th Passed)',
      'Post-Graduate (MBA / M.Com / MA)',
      'Other Degree'
    ],
    credentialLabel: 'Languages Known & Communication Fluency',
    credentialPlaceholder: 'e.g. Fluent English, Hindi, Marathi, Gujarati',
    credentialRequired: false,
    credentialHelpText: 'Languages spoken fluently for patient reception & communication',
    experienceLabel: 'Total Front Desk / Hospital Reception Experience (Years)',
    experiencePlaceholder: 'e.g. 2',
    employerLabel: 'Current / Last Employer (Clinic, Hospital, Hospitality)',
    employerPlaceholder: 'Clinic, hospital, dental center or hospitality reception',
    skillsSectionLabel: 'Front Desk & Patient Handling Competencies',
    suggestedSkills: [
      'Patient Greeting & Check-in',
      'Appointment Scheduling (EMR)',
      'Billing & Cash Handling',
      'Inbound Patient Calls',
      'Insurance Desk Coordination',
      'Patient Query Resolution',
      'WhatsApp Patient Reminders',
      'Patient Feedback Collection'
    ],
    expectedSalaryPlaceholder: 'e.g. 22000',
    notesLabel: 'Patient Handling & Front Office Experience (Optional)',
    notesPlaceholder: 'Describe your reception handling, appointment management software used, and patient coordination experience...'
  },

  'Sales Executive': {
    namePlaceholder: 'e.g. Amit Verma',
    emailPlaceholder: 'amit.verma@example.com',
    qualificationLabel: 'Highest Educational Qualification *',
    qualificationPlaceholder: 'e.g. BBA / BMS / B.Com / MBA in Marketing',
    qualificationOptions: [
      'Any Graduate (BBA / BMS / B.Com / B.Sc / BA)',
      'MBA / PGDM (Marketing / Sales)',
      'Diploma in Sales & Business Development',
      'Other Degree'
    ],
    credentialLabel: 'Sales Domain & Corporate / Doctor Network Experience',
    credentialPlaceholder: 'e.g. Healthcare B2B, Corporate Wellness, Doctor Tie-ups, Insurance',
    credentialRequired: false,
    credentialHelpText: 'Key industries, corporate tie-ups, or doctor referral networks handled',
    experienceLabel: 'Total Sales & Business Development Experience (Years)',
    experiencePlaceholder: 'e.g. 3',
    employerLabel: 'Current / Last Employer',
    employerPlaceholder: 'Healthcare provider, corporate wellness, insurance or pharma',
    skillsSectionLabel: 'Sales & Business Development Competencies',
    suggestedSkills: [
      'Corporate Wellness Tie-ups',
      'Doctor Referral Networking',
      'Treatment Package Sales',
      'Lead Conversion & Follow-up',
      'Revenue Target Achievement',
      'Cold Calling & Field Visits',
      'Client Relationship Management',
      'CRM Pipeline Tracking'
    ],
    expectedSalaryPlaceholder: 'e.g. 35000',
    notesLabel: 'Sales Track Record & Key Accounts Handled (Optional)',
    notesPlaceholder: 'Describe your average monthly sales closures, corporate accounts cracked, or doctor referral networks built...'
  },

  'Marketing Manager': {
    namePlaceholder: 'e.g. Neha Kapoor',
    emailPlaceholder: 'neha.kapoor@example.com',
    qualificationLabel: 'Highest Marketing / Educational Qualification *',
    qualificationPlaceholder: 'e.g. MBA (Marketing) / BMM / Digital Marketing Certified',
    qualificationOptions: [
      'MBA / PGDM in Marketing',
      'Bachelor in Mass Media (BMM) / Media Studies',
      'Any Graduate with Digital Marketing Certification',
      'Post-Graduate in Communications / PR',
      'Other Degree'
    ],
    credentialLabel: 'Marketing Tools & Ad Platforms Expertise',
    credentialPlaceholder: 'e.g. Meta Ads Manager, Google Ads, Local SEO, Canva, HubSpot, WordPress',
    credentialRequired: false,
    credentialHelpText: 'Key advertising platforms, analytics software, or CRM tools utilized',
    experienceLabel: 'Total Marketing & Growth Experience (Years)',
    experiencePlaceholder: 'e.g. 4',
    employerLabel: 'Current / Last Agency, Clinic or Company',
    employerPlaceholder: 'Digital agency, healthcare brand or consumer organization',
    skillsSectionLabel: 'Marketing & Digital Growth Competencies',
    suggestedSkills: [
      'Local Clinic SEO (Google Maps)',
      'Patient Lead Generation Ads',
      'Social Media & Doctor Reels',
      'Patient Testimonial Campaigns',
      'Community Health Camps',
      'Meta & Google Ads Optimization',
      'Brand Identity & Copywriting',
      'WhatsApp Automation Funnels'
    ],
    expectedSalaryPlaceholder: 'e.g. 60000',
    notesLabel: 'Marketing Campaigns & Patient Lead Generation Highlights (Optional)',
    notesPlaceholder: 'Describe your best-performing patient acquisition campaigns, monthly ad budgets managed, or local SEO rankings achieved...'
  },

  'Accountant': {
    namePlaceholder: 'e.g. Suresh Iyer',
    emailPlaceholder: 'suresh.accounts@example.com',
    qualificationLabel: 'Highest Accounting / Commerce Qualification *',
    qualificationPlaceholder: 'e.g. B.Com / M.Com / CA Inter / MBA Finance',
    qualificationOptions: [
      'B.Com (Bachelor of Commerce)',
      'M.Com (Master of Commerce)',
      'CA Inter / Chartered Accountant',
      'MBA (Finance) / PGDM Finance',
      'Other Commerce Degree'
    ],
    credentialLabel: 'Accounting Software & Taxation Certifications',
    credentialPlaceholder: 'e.g. Tally Prime, Zoho Books, Busy, GST Practitioner, Advanced Excel',
    credentialRequired: false,
    credentialHelpText: 'Accounting software, ERP platforms, or tax certifications',
    experienceLabel: 'Total Accounting & Bookkeeping Experience (Years)',
    experiencePlaceholder: 'e.g. 3.5',
    employerLabel: 'Current / Last Company, Hospital or CA Firm',
    employerPlaceholder: 'Healthcare provider, CA firm or corporate entity',
    skillsSectionLabel: 'Accounting & Financial Systems Proficiencies',
    suggestedSkills: [
      'Daily Cash & Collection Reconciliation',
      'GST Return Filing (GSTR-1, 3B)',
      'TDS Deduction & Returns',
      'Staff Payroll Processing',
      'Bank Reconciliation Statement (BRS)',
      'Vendor Invoicing & Payments',
      'Petty Cash Management',
      'Clinic Daily MIS Reports'
    ],
    expectedSalaryPlaceholder: 'e.g. 32000',
    notesLabel: 'Accounting Responsibilities & Compliance Highlights (Optional)',
    notesPlaceholder: 'Describe your daily accounting routine (Tally reconciliation, billing software, GST/TDS returns, payroll)...'
  },

  'Wellness Therapist': {
    namePlaceholder: 'e.g. Kavita Nair',
    emailPlaceholder: 'kavita.wellness@example.com',
    qualificationLabel: 'Highest Wellness / Therapy Qualification *',
    qualificationPlaceholder: 'e.g. BNYS / DNYS / Diploma in Naturopathy & Yoga',
    qualificationOptions: [
      'BNYS (Bachelor of Naturopathy & Yogic Sciences)',
      'Diploma in Naturopathy & Yogic Sciences (DNYS)',
      'Certified Ayurvedic Massage & Panchakarma Therapist',
      'Diploma in Acupuncture / Acupressure',
      'Other Wellness Certification'
    ],
    credentialLabel: 'Therapist Certification / Board Registration',
    credentialPlaceholder: 'e.g. Board of Naturopathy / Ayush Council / Certified Institute',
    credentialRequired: false,
    credentialHelpText: 'Board registration or recognized wellness institute certificate',
    experienceLabel: 'Total Wellness & Therapy Experience (Years)',
    experiencePlaceholder: 'e.g. 3',
    employerLabel: 'Current / Last Wellness Center, Spa or Clinic',
    employerPlaceholder: 'Wellness center, holistic clinic or integrative therapy spa',
    skillsSectionLabel: 'Therapeutic Modalities & Treatment Skills',
    suggestedSkills: [
      'Deep Tissue Therapy',
      'Therapeutic Massage',
      'Cupping Therapy',
      'Myofascial Trigger Point Release',
      'Acupressure Protocols',
      'Relaxation & Stress Relief',
      'Ergonomic Posture Guidance',
      'Thermal Therapy / Hot Stone'
    ],
    expectedSalaryPlaceholder: 'e.g. 28000',
    notesLabel: 'Therapy Modalities & Patient Care Highlights (Optional)',
    notesPlaceholder: 'Describe your therapeutic massage modalities, client handling, pain relief protocols, and wellness certifications...'
  },

  'Pilates Instructor': {
    namePlaceholder: 'e.g. Ananya Rao',
    emailPlaceholder: 'ananya.pilates@example.com',
    qualificationLabel: 'Highest Pilates / Movement Qualification *',
    qualificationPlaceholder: 'e.g. Certified Mat & Reformer Pilates / Stott / Balanced Body',
    qualificationOptions: [
      'Certified Mat & Reformer Pilates Instructor',
      'Stott Pilates Certified Instructor',
      'Polestar Pilates / Balanced Body Certified',
      'BPT with Clinical Pilates Certification',
      'Other Movement / Fitness Certification'
    ],
    credentialLabel: 'Pilates Certifying Body & Apparatus Certification',
    credentialPlaceholder: 'e.g. Stott Pilates (Reformer Level 1 & 2), Balanced Body, PMA / NPCP',
    credentialRequired: false,
    credentialHelpText: 'Certifying academy and apparatus proficiencies (Reformer, Cadillac, Chair)',
    experienceLabel: 'Total Pilates Teaching & Clinical Experience (Years)',
    experiencePlaceholder: 'e.g. 2.5',
    employerLabel: 'Current / Last Pilates Studio, Sports Center or Clinic',
    employerPlaceholder: 'Pilates studio, rehab center or fitness facility',
    skillsSectionLabel: 'Pilates Disciplines & Apparatus Proficiencies',
    suggestedSkills: [
      'Reformer Pilates',
      'Clinical Rehab Pilates',
      'Spine & Core Strengthening',
      'Postural Alignment',
      'Pre & Post-Natal Pilates',
      'Mat Pilates',
      'One-on-One Patient Sessions',
      'Cadillac / Chair Exercises'
    ],
    expectedSalaryPlaceholder: 'e.g. 40000',
    notesLabel: 'Pilates Teaching & Clinical Rehab Highlights (Optional)',
    notesPlaceholder: 'Describe your apparatus proficiency (Reformer, Cadillac, Ladder Barrel), experience with spine rehab patients, and session formats...'
  },

  'Other': {
    namePlaceholder: 'e.g. Candidate full name',
    emailPlaceholder: 'name@example.com',
    qualificationLabel: 'Highest Qualification *',
    qualificationPlaceholder: 'e.g. Graduate / Post-Graduate / Diploma / Professional Certificate',
    qualificationOptions: [
      'Graduate (Bachelor Degree)',
      'Post-Graduate (Master Degree)',
      'Professional Diploma',
      '12th Standard / Higher Secondary',
      'Other'
    ],
    credentialLabel: 'Professional License / Registration / Certification',
    credentialPlaceholder: 'Relevant certifications, license number, or council accreditation',
    credentialRequired: false,
    credentialHelpText: 'Professional certification or registration if applicable',
    experienceLabel: 'Total Relevant Work Experience (Years)',
    experiencePlaceholder: 'e.g. 2',
    employerLabel: 'Current / Last Employer',
    employerPlaceholder: 'Company, organization or clinic name',
    skillsSectionLabel: 'Key Skills & Competencies',
    suggestedSkills: [
      'Communication',
      'Patient Coordination',
      'Computer & MS Office',
      'Problem Solving',
      'Team Leadership',
      'Time Management'
    ],
    expectedSalaryPlaceholder: 'e.g. 30000',
    notesLabel: 'Professional Highlights & Background (Optional)',
    notesPlaceholder: 'Describe your core responsibilities, achievements, and key skills...'
  }
};

/**
 * Smart lookup function that matches standard roles or custom vacancy titles
 */
export function getRoleFormConfig(roleName: string): RoleFormConfig {
  if (!roleName) return roleConfigs['Other'];

  // Direct match
  if (roleConfigs[roleName]) {
    return roleConfigs[roleName];
  }

  const normalized = roleName.toLowerCase();

  if (normalized.includes('senior treating physio') || normalized.includes('senior physio')) {
    return roleConfigs['Senior Treating Physiotherapist'];
  }
  if (normalized.includes('physio') || normalized.includes('physical therap')) {
    return roleConfigs['Treating Physiotherapist'];
  }
  if (normalized.includes('senior consulting doctor') || normalized.includes('senior doctor') || normalized.includes('specialist doctor')) {
    return roleConfigs['Senior Consulting Doctor'];
  }
  if (normalized.includes('doctor') || normalized.includes('physician') || normalized.includes('consultant')) {
    return roleConfigs['Consulting Doctor'];
  }
  if (normalized.includes('clinical director') || normalized.includes('medical director')) {
    return roleConfigs['Clinical Director'];
  }
  if (normalized.includes('account') || normalized.includes('finance') || normalized.includes('billing')) {
    return roleConfigs['Accountant'];
  }
  if (normalized.includes('front desk') || normalized.includes('reception') || normalized.includes('admin') || normalized.includes('coordinator')) {
    return roleConfigs['Front Desk Executive'];
  }
  if (normalized.includes('sales') || normalized.includes('business dev') || normalized.includes('bd')) {
    return roleConfigs['Sales Executive'];
  }
  if (normalized.includes('market') || normalized.includes('digital') || normalized.includes('growth') || normalized.includes('social media')) {
    return roleConfigs['Marketing Manager'];
  }
  if (normalized.includes('floor') || normalized.includes('operations manager') || normalized.includes('facility')) {
    return roleConfigs['Floor Manager'];
  }
  if (normalized.includes('pilates')) {
    return roleConfigs['Pilates Instructor'];
  }
  if (normalized.includes('wellness') || normalized.includes('massage') || normalized.includes('naturopath') || normalized.includes('ayur')) {
    return roleConfigs['Wellness Therapist'];
  }

  return roleConfigs['Other'];
}
