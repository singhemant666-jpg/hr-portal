export type UserRole = 
  | 'super_admin' 
  | 'hr_manager' 
  | 'hr_executive' 
  | 'interviewer' 
  | 'management' 
  | 'candidate';

export type Language = 'en' | 'hi';

export type CandidateStatus =
  | 'Registered'
  | 'Interview'
  | 'Salary Negotiation'
  | 'Offer Approval'
  | 'Hired'
  | 'Rejected'
  | 'On Hold'
  | 'Withdrawn';

export type MPCRole =
  | 'Treating Physiotherapist'
  | 'Senior Treating Physiotherapist'
  | 'Consulting Doctor'
  | 'Senior Consulting Doctor'
  | 'Clinical Director'
  | 'Floor Manager'
  | 'Front Desk Executive'
  | 'Sales Executive'
  | 'Marketing Manager'
  | 'Accountant'
  | 'Wellness Therapist'
  | 'Pilates Instructor'
  | 'Other';

export interface ConsentRecord {
  purpose: 'data_processing' | 'interview_recording' | 'ai_transcription';
  granted: boolean;
  timestamp: string;
  noticeVersion: string;
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone: string;
  positionApplied: MPCRole | string;
  jobId: string;
  experienceYears: number;
  expectedSalary: string | number;
  currentSalary?: string | number;
  agreedSalary?: string | number;
  noticePeriodDays?: number | string;
  earliestJoining?: string;
  joiningDate?: string;
  education: string;
  license?: string;
  employer?: string;
  city?: string;
  address?: string;
  source?: string;
  dob?: string;
  notes?: string;
  skills: string[];
  photoUrl?: string;
  resumeFileName?: string;
  resumeFileSize?: string;
  resumeUrl?: string;
  registeredAt: string;
  status: CandidateStatus;
  consents: ConsentRecord[];
  resumeScore?: number;
  interviewScore?: number;
  overallScore?: number;
  updated?: string;
  salaryRecord?: SalaryRecord;
}

export interface Vacancy {
  id: string;
  title: string;
  titleHi: string;
  department: string;
  departmentHi: string;
  location: string;
  type: 'Full-time' | 'Remote' | 'Hybrid';
  minExperienceYears: number;
  salaryRange: string;
  requiredSkills: string[];
  preferredSkills: string[];
  openPositions: number;
  status: 'Active' | 'Draft' | 'Closed';
  jobDescription?: string;
  createdDate: string;
  closingDate: string;
  weights: {
    resumeMatch: number;
    technicalKnowledge: number;
    problemSolving: number;
    communication: number;
    culturalFit: number;
  };
}

export interface ResumeParsingResult {
  candidateId: string;
  extractedName: string;
  extractedEmail: string;
  extractedPhone: string;
  extractedEducation: string[];
  extractedSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  experienceMatch: boolean;
  experienceYearsFound: number;
  breakdown: {
    skillsMatchScore: number;
    experienceScore: number;
    educationScore: number;
    projectsScore: number;
    totalScore: number;
  };
  uncertainFindings: string[];
  excerptEvidence: {
    skill: string;
    excerpt: string;
    page: number;
  }[];
  aiSummary?: string;
  aiEngine?: string;
}

export interface InterviewQuestion {
  id: string;
  competency: string;
  questionEn: string;
  questionHi: string;
  expectedStandardEn?: string;
  expectedStandardHi?: string;
  sampleFollowUpEn?: string;
  sampleFollowUpHi?: string;
}

export interface InterviewNote {
  id: string;
  timestamp: string;
  note: string;
  author: string;
}

export interface ScorecardRating {
  competency: string;
  rating: 1 | 2 | 3 | 4 | 5;
  evidenceObserved: string;
  interviewerId: string;
  aiSuggestedRating?: number;
}

export interface InterviewSession {
  id: string;
  candidateId: string;
  jobId: string;
  interviewerName: string;
  interviewerRole: string;
  date?: string;
  stage: 'HR Screening' | 'Technical / Clinical' | 'Final Interview' | 'Management Round';
  scheduledTime: string;
  durationMinutes: number;
  mode: 'Online' | 'In-person';
  meetingUrl?: string;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled';
  mediaType: 'audio-only' | 'audio-video';
  recordedMediaUrl?: string;
  recordingDurationSeconds?: number;
  transcriptEn?: string;
  transcriptHi?: string;
  aiSummary?: {
    overviewEn: string;
    overviewHi: string;
    keyStrengths: string[];
    skillGaps: string[];
    followUpRecommendations: string[];
  };
  answers?: Record<string, string>;
  ratings?: {
    Communication?: number | string;
    Knowledge?: number | string;
    Professionalism?: number | string;
    Problem?: number | string;
    Fit?: number | string;
    Personality?: number | string;
    Overall?: number | string;
  };
  strengths?: string;
  concerns?: string;
  recommendation?: 'Strongly Recommend' | 'Recommend' | 'Hold for Review' | 'Not Recommended' | string;
  nextStatus?: CandidateStatus;
  notes: InterviewNote[];
  scorecard: ScorecardRating[];
}

export interface SalaryRecord {
  date: string;
  currentSalary?: string | number;
  expectedSalary?: string | number;
  proposedSalary?: string | number;
  agreedSalary?: string | number;
  offerStatus: 'Not Started' | 'Negotiation in Progress' | 'Pending Approval' | 'Offer Sent' | 'Accepted' | 'Declined' | 'Revised Offer Required';
  joiningDate?: string;
  approver?: string;
  notes?: string;
  updated?: string;
}

export interface OnboardingTask {
  id: number;
  title: string;
  subtitle: string;
  status: 'Pending' | 'Completed' | 'Awaiting Employee' | 'Not Applicable';
  remarks?: string;
}

export interface OnboardingRecord {
  candidateId: string;
  tasks: Record<number, { status: string; remarks: string }>;
  joiningDate: string;
  acceptedSalary: string | number;
  hr: string;
  policyAcknowledged: boolean;
  employeeSignName: string;
  employeeSignature?: string;
  hrSignature?: string;
  remarks?: string;
  completed: boolean;
  completedAt?: string;
  updated: string;
}

export interface OfferLetter {
  id: string;
  candidateId: string;
  jobId: string;
  roleTitle: string;
  department: string;
  annualCompensation: string;
  joiningDate: string;
  location: string;
  reportingManager: string;
  status: 'Draft' | 'Pending HR Approval' | 'Approved' | 'Sent' | 'Accepted' | 'Declined';
  approvedBy?: string;
  generatedAt: string;
  whatsappSentAt?: string;
}

export interface WhatsAppMessage {
  id: string;
  candidateId: string;
  candidateName: string;
  candidatePhone: string;
  type: 'Registration Confirmation' | 'Interview Reminder' | 'Status Update' | 'Offer Notification';
  templateName: string;
  content: string;
  sentAt: string;
  deliveryStatus: 'Sent' | 'Delivered' | 'Read' | 'Failed';
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: UserRole;
  action: string;
  target: string;
  details: string;
}

export interface ResignationRecord {
  id: string;
  candidateId: string;
  employeeName: string;
  employeeEmail: string;
  employeePhone: string;
  position: string;
  department: string;
  clinicBranch: string;
  dateOfJoining: string;
  submissionDate: string;
  contractualNoticeDays: number;
  requestedLastWorkingDay: string;
  approvedLastWorkingDay?: string;
  reasonCategory:
    | 'Better Career Opportunity'
    | 'Higher Education / Research'
    | 'Relocation / Family Reason'
    | 'Health / Medical Reasons'
    | 'Compensation & Growth'
    | 'Personal Circumstances'
    | 'Work Schedule / Commute'
    | 'Other';
  detailedReason: string;
  designatedHandoverPerson: string;
  handoverPlanSummary: string;
  patientRecordsHandoverCompleted: boolean;
  assetsReturnConfirmed: boolean;
  policyAcknowledged: boolean;
  employeeSignature?: string;
  status: 'Pending HR Review' | 'Notice Period Serving' | 'Approved' | 'Clearance In Progress' | 'Exit Completed' | 'Withdrawn';
  hrRemarks?: string;
  fnfTargetDate?: string;
  updatedAt: string;
}

export interface EmployeeBankRecord {
  id: string; // e.g. EB-2026-001
  employeeId?: string; // e.g. EMP-102
  name: string;
  phone: string;
  email: string;
  position: string;
  department: string;
  clinicBranch: string;
  recordType: 'Old Employee' | 'Past Candidate' | 'External Database' | 'Contractual' | string;
  dateOfJoining?: string;
  lastWorkingDay?: string;
  yearsOfExperience?: number;
  lastDrawnSalary?: string | number;
  reasonForLeaving?: string;
  previousCompany?: string;
  performanceRating?: number; // 1 to 5 stars
  rehireEligible: 'Eligible' | 'Recommended' | 'Under Review' | 'Do Not Rehire';
  skills: string[];
  notes?: string;
  resumeFileName?: string;
  resumeUrl?: string;
  resumeFileSize?: string;
  lastContactedDate?: string;
  contactCount?: number;
  createdAt: string;
  updatedAt: string;
}
