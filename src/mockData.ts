import { 
  Candidate, 
  Vacancy, 
  ResumeParsingResult, 
  InterviewSession, 
  InterviewQuestion, 
  OfferLetter, 
  WhatsAppMessage, 
  AuditLogItem,
  MPCRole,
  OnboardingRecord,
  ResignationRecord
} from './types';

export const mpcRoles: MPCRole[] = [
  'Treating Physiotherapist',
  'Senior Treating Physiotherapist',
  'Consulting Doctor',
  'Senior Consulting Doctor',
  'Clinical Director',
  'Floor Manager',
  'Front Desk Executive',
  'Sales Executive',
  'Marketing Manager',
  'Accountant',
  'Wellness Therapist',
  'Pilates Instructor',
  'Other'
];

export const onboardingTasks: [string, string][] = [
  ['Resume', 'Collect and verify latest CV'],
  ['Degree Certificate', 'Verify qualification certificate'],
  ['Professional Licence', 'Verify professional registration, if applicable'],
  ['Bank Details', 'Collect through approved secure process'],
  ['Aadhaar Card', 'Verify identity; avoid unnecessary copies'],
  ['PAN Card', 'Verify tax details'],
  ['Previous Company – All Relevant Documents', 'Experience / relieving / service documents, as applicable'],
  ['Offer Email', 'Offer sent and accepted'],
  ['Appointment Letter', 'Issued and acknowledged'],
  ['Agreement', 'Executed, if applicable'],
  ['Locker Allocation', 'Record locker number, if applicable'],
  ['Biometric Registration', 'Register attendance access'],
  ['ID Credentials', 'Issue employee ID / approved system access'],
  ['Tablet Allocation', 'Record device / asset ID, if applicable'],
  ['Scrubs (Uniform)', 'Record sizes, quantity and issue date']
];

export const policies: [string, string][] = [
  ['Employment Duration', 'The stated employment term is 12 months, followed by a 2-month notice period. Confirm that this wording is appropriate for the role and compliant with applicable law.'],
  ['Working Days and Hours', '6 working days per week, with 9-hour shifts inclusive of the lunch break.'],
  ['Shift Timings', 'Employees should be comfortable working any of the following shifts: 9:00 AM–6:00 PM; 11:30 AM–8:30 PM; 12:00 PM–9:00 PM.'],
  ['First-Month Salary Hold', 'Supplied policy states that 15 days’ salary from the first month will be held as a security deposit and released at full and final settlement. This clause requires legal/payroll review before use.'],
  ['Dress Code', 'Employees must follow the prescribed dress code or uniform policy.'],
  ['Leave Entitlement', '12 leaves per year (6 calendar leaves and 6 paid leaves). Clarify categories and confirm statutory compliance before issuing.'],
  ['Unplanned Leave', 'Employees must follow the clinic’s unplanned leave policy.'],
  ['Planned Leave', 'Planned leave requests must be submitted at least 7 days in advance for approval.'],
  ['Leave During Notice Period', 'Supplied policy states leave is not permitted during notice period and leave taken extends the notice period by corresponding days. Review for applicable legal requirements and exceptions.'],
  ['Half-Day Policy', 'A minimum of 5 working hours is required for a half-day.'],
  ['Full and Final Settlement', 'Supplied policy states FNF settlement will be completed within 30–60 days after the last working day. Confirm applicable statutory deadlines before use.']
];

export const questionsCommon = [
  'Tell us about yourself and your relevant experience.',
  'Why do you want to join MPC?',
  'How do you handle a difficult patient, customer or colleague?',
  'What are your salary expectations and joining availability?'
];

export const questionMap: Record<string, string[]> = {
  'Treating Physiotherapist': [
    'How would you assess a patient with musculoskeletal pain?',
    'How do you set measurable treatment goals and track progress?',
    'How do you explain a treatment plan and obtain informed consent?',
    'What would you do if a patient reports worsening symptoms?'
  ],
  'Senior Treating Physiotherapist': [
    'Describe a complex case you managed and the outcome.',
    'How do you mentor junior clinicians and ensure protocol compliance?',
    'How do you document progress and coordinate with doctors?'
  ],
  'Consulting Doctor': [
    'How do you approach differential diagnosis and red flags?',
    'How do you explain treatment options, benefits, risks and alternatives?',
    'How do you coordinate a multidisciplinary care plan?'
  ],
  'Senior Consulting Doctor': [
    'Describe your approach to clinical governance and quality improvement.',
    'How do you support case reviews and clinical mentoring?'
  ],
  'Clinical Director': [
    'How would you monitor clinical quality, patient safety and outcomes?',
    'How do you manage clinician performance and protocol adherence?',
    'How would you resolve a serious clinical escalation?'
  ],
  'Floor Manager': [
    'How would you manage daily patient flow and room allocation?',
    'How do you handle staff attendance issues and patient complaints?',
    'Which operational KPIs would you review each day?'
  ],
  'Front Desk Executive': [
    'How do you handle booking, billing and patient data accurately?',
    'How would you manage an upset patient waiting for an appointment?',
    'How do you protect confidential patient information?'
  ],
  'Sales Executive': [
    'How do you explain a recommended treatment plan without pressuring a patient?',
    'How would you follow up with a lead who has not booked?',
    'How do you handle price objections ethically?'
  ],
  'Marketing Manager': [
    'How would you measure lead quality and appointment conversion?',
    'Describe a campaign you planned and its results.',
    'How would you maintain brand consistency and patient privacy?'
  ],
  'Accountant': [
    'What accounting, GST, payroll or reconciliation systems have you used?',
    'How do you check billing accuracy and control discrepancies?',
    'How do you protect financial and payroll data?'
  ],
  'Wellness Therapist': [
    'How do you screen for contraindications before a wellness session?',
    'How do you maintain hygiene and equipment safety?',
    'How do you respond to a client feeling unwell during a session?'
  ],
  'Pilates Instructor': [
    'How do you screen a client before starting a Pilates programme?',
    'How do you modify exercises for limitations or discomfort?',
    'How do you track progress and communicate with the clinical team?'
  ],
  'Other': [
    'Describe a challenge in your previous role and how you overcame it.',
    'How do you organize your daily priorities under clinical or operational pressure?'
  ]
};

export const mockVacancies: Vacancy[] = [];

export const mockCandidates: Candidate[] = [];

export const mockResumeParsingResults: Record<string, ResumeParsingResult> = {};

export const mockInterviewSessions: Record<string, InterviewSession> = {};

export const mockOnboardingRecords: Record<string, OnboardingRecord> = {};

export const mockOffers: OfferLetter[] = [];

export const mockWhatsAppMessages: WhatsAppMessage[] = [];

export const mockAuditLogs: AuditLogItem[] = [];

export const mockQuestions: InterviewQuestion[] = [
  {
    id: 'Q-01',
    competency: 'Musculoskeletal Assessment',
    questionEn: 'How would you assess a patient with musculoskeletal pain?',
    questionHi: 'मस्कुलोस्केलेटल दर्द (मांसपेशियों एवं जोड़ों के दर्द) वाले मरीज की जांच आप कैसे करते हैं?',
    expectedStandardEn: 'Candidate discusses systematic subjective history, active/passive range of motion, neurological red flags, palpation, and functional goals.',
    expectedStandardHi: 'उम्मीदवार विस्तृत केस हिस्ट्री, गतिशीलता जांच, रेड फ्लैग और कार्यात्मक लक्ष्यों पर चर्चा करता है।'
  },
  {
    id: 'Q-02',
    competency: 'Goal Setting & Tracking',
    questionEn: 'How do you set measurable treatment goals and track progress?',
    questionHi: 'उपचार के मापने योग्य लक्ष्य कैसे निर्धारित करते हैं और प्रगति को कैसे ट्रैक करते हैं?',
    expectedStandardEn: 'Candidate uses standardized pain scales (VAS/NRS), patient-specific functional scales (PSFS), and re-evaluates milestones every 3 sessions.',
    expectedStandardHi: 'उम्मीदवार मानकीकृत पैमानों (VAS/NRS) और कार्यात्मक मील के पत्थरों का उपयोग करता है।'
  },
  {
    id: 'Q-03',
    competency: 'Informed Consent & Explanation',
    questionEn: 'How do you explain a treatment plan and obtain informed consent?',
    questionHi: 'उपचार योजना को मरीज को कैसे समझाते हैं और सूचित सहमति (Informed Consent) कैसे प्राप्त करते हैं?',
    expectedStandardEn: 'Explains underlying biomechanics in non-jargon language, outlines expected recovery timeline, alternatives, risks, and invites patient questions.',
    expectedStandardHi: 'सरल भाषा में बायोमैकेनिक्स, संभावित लाभ और जोखिम समझाकर सहमति प्राप्त करता है।'
  },
  {
    id: 'Q-04',
    competency: 'Emergency & Red Flags',
    questionEn: 'What would you do if a patient reports worsening symptoms?',
    questionHi: 'यदि कोई मरीज उपचार के बाद लक्षण बिगड़ने की शिकायत करता है तो आप क्या कदम उठाएंगे?',
    expectedStandardEn: 'Ceases aggravating modalities, performs quick red flag check, reassesses direction of movement, and coordinates with consulting doctor.',
    expectedStandardHi: 'कष्टप्रद व्यायाम तुरंत रोककर परामर्शदाता डॉक्टर से समन्वय करता है।'
  }
];

export const mockResignations: ResignationRecord[] = [];
