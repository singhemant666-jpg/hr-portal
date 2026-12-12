import { 
  Candidate, 
  Vacancy, 
  InterviewSession, 
  ResumeParsingResult, 
  OfferLetter, 
  WhatsAppMessage, 
  AuditLogItem, 
  OnboardingRecord, 
  ResignationRecord,
  SalaryRecord,
  EmployeeBankRecord,
  UserRole
} from '../types';

const API_BASE = '/api';

class ApiClient {
  private currentRole: UserRole = 'hr_manager';
  private userName: string = 'Sunita Rao';

  public setRole(role: UserRole, name?: string) {
    this.currentRole = role;
    if (name) this.userName = name;
  }

  private getHeaders(): HeadersInit {
    return {
      'Content-Type': 'application/json',
      'X-User-Role': this.currentRole,
      'X-User-Name': encodeURIComponent(this.userName)
    };
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        ...this.getHeaders(),
        ...(options.headers || {})
      }
    });

    if (!res.ok) {
      let errorMsg = `HTTP Error ${res.status}: ${res.statusText}`;
      try {
        const errorJson = await res.json();
        if (errorJson?.error || errorJson?.message) {
          errorMsg = errorJson.error || errorJson.message;
        }
      } catch (e) {
        // Fallback to status text
      }
      throw new Error(errorMsg);
    }

    return res.json();
  }

  // Health
  public async checkHealth(): Promise<{ status: string; database: any }> {
    return this.request('/health');
  }

  // Candidates
  public async getCandidates(): Promise<Candidate[]> {
    return this.request('/candidates');
  }

  public async getCandidate(id: string): Promise<{
    candidate: Candidate;
    parsingResult?: ResumeParsingResult;
    interviewSession?: InterviewSession;
    offer?: OfferLetter;
    onboarding?: OnboardingRecord;
  }> {
    return this.request(`/candidates/${id}`);
  }

  public async registerCandidate(candidate: Partial<Candidate>): Promise<Candidate> {
    return this.request('/candidates', {
      method: 'POST',
      body: JSON.stringify(candidate)
    });
  }

  public async updateCandidate(id: string, updates: Partial<Candidate>): Promise<Candidate> {
    return this.request(`/candidates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  public async updateCandidateStatus(id: string, status: Candidate['status']): Promise<Candidate> {
    return this.request(`/candidates/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
  }

  public async updateCandidateScore(id: string, resumeScore?: number, interviewScore?: number): Promise<Candidate> {
    return this.request(`/candidates/${id}/score`, {
      method: 'PUT',
      body: JSON.stringify({ resumeScore, interviewScore })
    });
  }

  public async deleteCandidate(id: string): Promise<{ success: boolean }> {
    return this.request(`/candidates/${id}`, {
      method: 'DELETE'
    });
  }

  // Vacancies
  public async getVacancies(): Promise<Vacancy[]> {
    return this.request('/vacancies');
  }

  public async createVacancy(vacancy: Partial<Vacancy>): Promise<Vacancy> {
    return this.request('/vacancies', {
      method: 'POST',
      body: JSON.stringify(vacancy)
    });
  }

  public async generateJobDescription(params: {
    title: string;
    department?: string;
    location?: string;
    type?: string;
    minExperienceYears?: number;
    salaryRange?: string;
  }): Promise<{
    success: boolean;
    jobDescription: string;
    requiredSkills: string[];
    preferredSkills: string[];
    engine: string;
  }> {
    return this.request('/vacancies/generate-jd', {
      method: 'POST',
      body: JSON.stringify(params)
    });
  }

  public async updateVacancy(id: string, updates: Partial<Vacancy>): Promise<Vacancy> {
    return this.request(`/vacancies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  // Interviews
  public async getInterviewSessions(): Promise<Record<string, InterviewSession>> {
    return this.request('/interviews');
  }

  public async saveInterviewAssessment(candidateId: string, assessmentData: any): Promise<InterviewSession> {
    return this.request(`/interviews/${candidateId}`, {
      method: 'PUT',
      body: JSON.stringify(assessmentData)
    });
  }

  public async generateInterviewQuestions(params: {
    candidateId?: string;
    role: string;
    interviewRound?: string;
    experienceYears?: number;
    education?: string;
    skills?: string[];
    jobDescription?: string;
    force?: boolean;
  }): Promise<{
    success: boolean;
    questions: { question: string; focusArea: string }[];
    engine: string;
  }> {
    return this.request('/interviews/generate-questions', {
      method: 'POST',
      body: JSON.stringify(params)
    });
  }

  public async uploadInterviewMedia(candidateId: string, mediaBlob: Blob, filename: string): Promise<{
    success: boolean;
    recordedMediaUrl: string;
    transcriptEn: string;
    engine: string;
  }> {
    const formData = new FormData();
    formData.append('media', mediaBlob, filename);

    const res = await fetch(`${API_BASE}/interviews/${candidateId}/upload-media`, {
      method: 'POST',
      headers: {
        'X-User-Role': this.currentRole
      },
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to upload & transcribe interview recording');
    }
    return res.json();
  }

  public async evaluateInterviewWithAi(candidateId: string, payload: {
    transcript?: string;
    answers?: Record<string, string>;
    questions?: { question: string; focusArea: string }[];
    ratings?: Record<string, number>;
    role?: string;
    candidateName?: string;
    strengths?: string;
    concerns?: string;
    interviewRound?: string;
  }): Promise<{
    success: boolean;
    aiSummary: {
      summary: string;
      strengths: string[];
      recommendations: string[];
      verdict: string;
      suggestedScore: number;
      engine: string;
    };
  }> {
    return this.request(`/interviews/${candidateId}/evaluate`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  public async extractInterviewAnswers(
    candidateId: string,
    transcript: string,
    questions: { question: string; focusArea: string }[]
  ): Promise<{ success: boolean; answers: Record<string, string> }> {
    return this.request(`/interviews/${candidateId}/extract-answers`, {
      method: 'POST',
      body: JSON.stringify({ transcript, questions })
    });
  }

  // Salary Negotiation
  public async getSalaryRecord(candidateId: string): Promise<SalaryRecord | null> {
    return this.request(`/salary/${candidateId}`);
  }

  public async saveSalaryRecord(candidateId: string, salaryRecord: SalaryRecord, nextStatus?: Candidate['status']): Promise<any> {
    return this.request(`/salary/${candidateId}`, {
      method: 'POST',
      body: JSON.stringify({ salaryRecord, nextStatus })
    });
  }

  // Offers
  public async getOffers(): Promise<OfferLetter[]> {
    return this.request('/offers');
  }

  public async saveOffer(offer: Partial<OfferLetter>): Promise<OfferLetter> {
    return this.request('/offers', {
      method: 'POST',
      body: JSON.stringify(offer)
    });
  }

  public async updateOfferStatus(id: string, status: OfferLetter['status'], approvedBy?: string): Promise<OfferLetter> {
    return this.request(`/offers/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, approvedBy })
    });
  }

  // Onboarding
  public async getOnboardingRecords(): Promise<Record<string, OnboardingRecord>> {
    return this.request('/onboarding');
  }

  public async saveOnboardingRecord(record: OnboardingRecord): Promise<OnboardingRecord> {
    return this.request('/onboarding', {
      method: 'POST',
      body: JSON.stringify(record)
    });
  }

  // Resignation
  public async getResignations(): Promise<ResignationRecord[]> {
    return this.request('/resignation');
  }

  public async submitResignation(record: Partial<ResignationRecord>): Promise<ResignationRecord> {
    return this.request('/resignation', {
      method: 'POST',
      body: JSON.stringify(record)
    });
  }

  public async updateResignationStatus(id: string, status: ResignationRecord['status'], remarks?: string): Promise<ResignationRecord> {
    return this.request(`/resignation/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, remarks })
    });
  }

  // WhatsApp
  public async getWhatsAppMessages(): Promise<WhatsAppMessage[]> {
    return this.request('/whatsapp');
  }

  public async sendWhatsAppMessage(msg: Partial<WhatsAppMessage>): Promise<WhatsAppMessage> {
    return this.request('/whatsapp/send', {
      method: 'POST',
      body: JSON.stringify(msg)
    });
  }

  // Audit Logs
  public async getAuditLogs(): Promise<AuditLogItem[]> {
    return this.request('/audit');
  }

  public async logAudit(action: string, target: string, details: string): Promise<AuditLogItem> {
    return this.request('/audit', {
      method: 'POST',
      body: JSON.stringify({ action, target, details })
    });
  }

  // Analytics
  public async getAnalytics(): Promise<any> {
    return this.request('/analytics');
  }

  // File Uploads
  public async uploadResume(file: File): Promise<{ success: boolean; fileUrl: string; filename: string }> {
    const formData = new FormData();
    formData.append('resume', file);

    const res = await fetch(`${API_BASE}/upload/resume`, {
      method: 'POST',
      headers: {
        'X-User-Role': this.currentRole
      },
      body: formData
    });

    if (!res.ok) throw new Error('Failed to upload resume file');
    return res.json();
  }

  // AI Resume Screening
  public async getScreeningConfig(): Promise<{ groqActive?: boolean; groqModel?: string; geminiActive?: boolean; engine: string; model: string }> {
    return this.request('/screening/config');
  }

  public async setGroqKey(apiKey: string, model?: string): Promise<{ success: boolean; message: string; engine: string; model: string }> {
    return this.request('/screening/set-groq-key', {
      method: 'POST',
      body: JSON.stringify({ apiKey, model })
    });
  }

  public async screenCandidate(candidateId: string, vacancyId?: string): Promise<{ success: boolean; result: ResumeParsingResult; candidate: Candidate }> {
    return this.request(`/screening/screen/${candidateId}`, {
      method: 'POST',
      body: JSON.stringify({ vacancyId })
    });
  }

  public async uploadAndScreenResume(formData: FormData): Promise<{ success: boolean; filename: string; fileUrl: string; result: ResumeParsingResult; candidate?: Candidate }> {
    const res = await fetch(`${API_BASE}/screening/upload-and-screen`, {
      method: 'POST',
      headers: {
        'X-User-Role': this.currentRole,
        'X-User-Name': encodeURIComponent(this.userName)
      },
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to upload and screen resume');
    }
    return res.json();
  }

  public async parseResumeForAutoFill(file: File): Promise<{
    success: boolean;
    filename: string;
    fileUrl: string;
    size: number;
    engine: string;
    extracted: {
      name: string;
      email: string;
      phone: string;
      dob: string;
      city: string;
      address: string;
      positionApplied: string;
      qualification: string;
      license: string;
      experienceYears: number | '';
      employer: string;
      skills: string[];
      noticePeriod: string;
      currentSalary: number | '';
      expectedSalary: number | '';
      notes: string;
    };
  }> {
    const formData = new FormData();
    formData.append('resume', file);
    const res = await fetch(`${API_BASE}/screening/parse-resume-autofill`, {
      method: 'POST',
      headers: {
        'X-User-Role': this.currentRole,
        'X-User-Name': encodeURIComponent(this.userName)
      },
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to parse resume');
    }
    return res.json();
  }

  public async aiFilterCandidates(params: {
    vacancyId?: string;
    query?: string;
    minExperience?: number | '';
    maxSalary?: number | '';
    maxNoticeDays?: number | '';
    includeRejected?: boolean;
  }): Promise<{
    success: boolean;
    engine: string;
    summary: string;
    rankings: Array<{
      candidateId: string;
      aiFitScore: number;
      matchTier: 'Top Pick' | 'Strong Fit' | 'Moderate Fit' | 'Low Fit';
      matchedHighlights: string[];
      concerns: string[];
      aiVerdict: string;
    }>;
  }> {
    return this.request('/screening/ai-filter', {
      method: 'POST',
      body: JSON.stringify(params)
    });
  }

  // Employee & Alumni Talent Bank
  public async getEmployeeBankRecords(params?: Record<string, string>): Promise<EmployeeBankRecord[]> {
    let query = '';
    if (params) {
      const cleanParams: Record<string, string> = {};
      Object.entries(params).forEach(([k, v]) => {
        if (v && v !== 'All') cleanParams[k] = v;
      });
      if (Object.keys(cleanParams).length > 0) {
        query = '?' + new URLSearchParams(cleanParams).toString();
      }
    }
    return this.request(`/employee-bank${query}`);
  }

  public async createEmployeeBankRecord(rec: Partial<EmployeeBankRecord>): Promise<EmployeeBankRecord> {
    return this.request('/employee-bank', {
      method: 'POST',
      body: JSON.stringify(rec)
    });
  }

  public async updateEmployeeBankRecord(id: string, updates: Partial<EmployeeBankRecord>): Promise<EmployeeBankRecord> {
    return this.request(`/employee-bank/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  }

  public async deleteEmployeeBankRecord(id: string): Promise<{ success: boolean }> {
    return this.request(`/employee-bank/${id}`, {
      method: 'DELETE'
    });
  }

  public async reachOutEmployeeBank(id: string, channel: 'whatsapp' | 'email' | 'phone', messageNote?: string): Promise<EmployeeBankRecord> {
    return this.request(`/employee-bank/${id}/reach-out`, {
      method: 'POST',
      body: JSON.stringify({ channel, messageNote })
    });
  }

  public async syncResignationToEmployeeBank(resignationId: string): Promise<EmployeeBankRecord> {
    return this.request(`/employee-bank/sync-resignation/${resignationId}`, {
      method: 'POST'
    });
  }

  public async bulkImportEmployeeBank(records: Partial<EmployeeBankRecord>[]): Promise<{
    success: boolean;
    importedCount: number;
    records: EmployeeBankRecord[];
  }> {
    return this.request('/employee-bank/bulk-import', {
      method: 'POST',
      body: JSON.stringify({ records })
    });
  }

  public async bulkUploadEmployeeBankResumes(files: File[], recordType = 'External Database'): Promise<{
    success: boolean;
    importedCount: number;
    records: EmployeeBankRecord[];
  }> {
    const fd = new FormData();
    files.forEach(f => fd.append('resumes', f));
    fd.append('recordType', recordType);
    const res = await fetch(`${API_BASE}/employee-bank/bulk-upload-resumes`, {
      method: 'POST',
      headers: {
        'X-User-Role': this.currentRole,
        'X-User-Name': encodeURIComponent(this.userName)
      },
      body: fd
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to bulk upload resumes');
    }
    return res.json();
  }

  public async uploadMultiPageEmployeeResume(files: File[], recordType = 'External Database'): Promise<{
    success: boolean;
    pagesCount: number;
    engine: string;
    record: EmployeeBankRecord;
  }> {
    const fd = new FormData();
    files.forEach(f => fd.append('resumes', f));
    fd.append('recordType', recordType);
    const res = await fetch(`${API_BASE}/employee-bank/upload-multipage-resume`, {
      method: 'POST',
      headers: {
        'X-User-Role': this.currentRole,
        'X-User-Name': encodeURIComponent(this.userName)
      },
      body: fd
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to upload multi-page resume');
    }
    return res.json();
  }

  public async aiMatchEmployeeBank(params: {
    targetPosition?: string;
    query?: string;
    candidateIds?: string[];
  }): Promise<{
    success: boolean;
    engine: string;
    totalEvaluated: number;
    summary: string;
    matches: Array<{
      id: string;
      fitScore: number;
      shortSummary: string;
      matchReason: string;
    }>;
  }> {
    return this.request('/employee-bank/ai-match', {
      method: 'POST',
      body: JSON.stringify(params)
    });
  }
}

export const api = new ApiClient();

