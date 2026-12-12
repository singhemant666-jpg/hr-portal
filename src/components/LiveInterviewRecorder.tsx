import React, { useState, useEffect, useRef } from 'react';
import { 
  Candidate, 
  InterviewSession, 
  ScorecardRating, 
  Language,
  Vacancy 
} from '../types';
import { questionsCommon, questionMap } from '../mockData';
import { translations } from '../i18n';
import { api } from '../api/client';
import { 
  Video, 
  Mic, 
  Play, 
  Pause, 
  Square, 
  ShieldCheck,
  Save,
  HelpCircle,
  Sparkles,
  FileText,
  CheckCircle2,
  AlertCircle,
  ThumbsUp,
  RotateCcw,
  Clock,
  User,
  Calendar,
  Check,
  RefreshCw
} from 'lucide-react';

interface LiveInterviewRecorderProps {
  candidate: Candidate;
  interviewSession?: InterviewSession | null;
  vacancy?: Vacancy;
  language: Language;
  onSaveAssessment: (
    candidateId: string, 
    assessmentData: Partial<InterviewSession>, 
    calculatedScore: number, 
    nextStatus: Candidate['status']
  ) => void;
}

export const LiveInterviewRecorder: React.FC<LiveInterviewRecorderProps> = ({
  candidate,
  interviewSession,
  vacancy,
  language,
  onSaveAssessment
}) => {
  const t = translations[language];

  // Role Questions
  const roleQuestions = [
    ...(questionMap[candidate.positionApplied] || []),
    ...questionsCommon
  ];

  const [activeTab, setActiveTab] = useState<'assessment' | 'recorder' | 'transcript'>('assessment');
  const [recordingStatus, setRecordingStatus] = useState<'idle' | 'recording' | 'paused' | 'stopped'>('idle');
  const [mediaType, setMediaType] = useState<'audio-video' | 'audio-only'>('audio-video');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Form Fields
  const [interviewer, setInterviewer] = useState(interviewSession?.interviewerName || '');
  const [interviewDate, setInterviewDate] = useState(interviewSession?.date || new Date().toISOString().slice(0, 10));
  const [interviewRound, setInterviewRound] = useState(interviewSession?.stage || 'Technical / Clinical');
  const [questionAnswers, setQuestionAnswers] = useState<Record<number, string>>(
    (interviewSession?.answers as any) || {}
  );

  // Dynamic AI Interview Questions
  const [aiQuestions, setAiQuestions] = useState<{ question: string; focusArea: string }[]>(() =>
    roleQuestions.slice(0, 5).map(q => ({ question: q, focusArea: 'Role Observation' }))
  );
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);
  const [questionsEngine, setQuestionsEngine] = useState<string>('');

  const fetchAiQuestions = async (force = false) => {
    setIsGeneratingQuestions(true);
    try {
      const res = await api.generateInterviewQuestions({
        candidateId: candidate.id,
        role: candidate.positionApplied,
        interviewRound,
        experienceYears: candidate.experienceYears,
        education: candidate.education,
        skills: candidate.skills,
        jobDescription: vacancy?.jobDescription,
        force
      });
      if (res.questions && res.questions.length > 0) {
        setAiQuestions(res.questions);
        setQuestionsEngine(res.engine || 'AI');
      }
    } catch (err) {
      console.warn('[LiveInterview] AI questions fallback:', err);
    } finally {
      setIsGeneratingQuestions(false);
    }
  };

  useEffect(() => {
    fetchAiQuestions(false);
  }, [candidate.id, candidate.positionApplied, interviewRound]);

  // Ratings 1-5 (0 = not yet rated)
  const [rateComm, setRateComm] = useState<number>(Number(interviewSession?.ratings?.Communication || 0));
  const [rateKnowledge, setRateKnowledge] = useState<number>(Number(interviewSession?.ratings?.Knowledge || 0));
  const [rateProf, setRateProf] = useState<number>(Number(interviewSession?.ratings?.Professionalism || 0));
  const [rateProblem, setRateProblem] = useState<number>(Number(interviewSession?.ratings?.Problem || 0));
  const [rateFit, setRateFit] = useState<number>(Number(interviewSession?.ratings?.Fit || 0));
  const [ratePersonality, setRatePersonality] = useState<number>(Number(interviewSession?.ratings?.Personality || 0));
  const [rateOverall, setRateOverall] = useState<number>(Number(interviewSession?.ratings?.Overall || 0));

  const [strengths, setStrengths] = useState(interviewSession?.strengths || '');
  const [concerns, setConcerns] = useState(interviewSession?.concerns || '');
  const [interviewNotes, setInterviewNotes] = useState(interviewSession?.notes?.[0]?.note || '');
  const [recommendation, setRecommendation] = useState<string>(interviewSession?.recommendation || 'Recommend');
  const [nextStatus, setNextStatus] = useState<Candidate['status']>(interviewSession?.nextStatus || 'Salary Negotiation');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const videoPreviewRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const [recordedMediaUrl, setRecordedMediaUrl] = useState<string>(interviewSession?.recordedMediaUrl || '');
  const [liveTranscript, setLiveTranscript] = useState<string>(interviewSession?.transcriptEn || '');
  const [aiEvaluation, setAiEvaluation] = useState<any>(interviewSession?.aiSummary || null);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [isMappingAnswers, setIsMappingAnswers] = useState(false);
  const [isEvaluatingAi, setIsEvaluatingAi] = useState(false);
  const [mediaStatusMsg, setMediaStatusMsg] = useState<string>('');

  // Sync saved session data when candidate changes
  useEffect(() => {
    setRecordedMediaUrl(interviewSession?.recordedMediaUrl || '');
    setLiveTranscript(interviewSession?.transcriptEn || '');
    setAiEvaluation(interviewSession?.aiSummary || null);
  }, [candidate.id, interviewSession]);

  useEffect(() => {
    let interval: any = null;
    if (recordingStatus === 'recording') {
      interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [recordingStatus]);

  // Only clean up media tracks on unmount; never auto-start camera/mic on page visit
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const formatTimer = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const runAiEvaluation = async (overrideTranscript?: string, overrideAnswers?: Record<number, string>) => {
    setIsEvaluatingAi(true);
    try {
      const res = await api.evaluateInterviewWithAi(candidate.id, {
        transcript: overrideTranscript ?? liveTranscript,
        answers: (overrideAnswers ?? questionAnswers) as any,
        questions: aiQuestions,
        ratings: {
          Communication: rateComm,
          Knowledge: rateKnowledge,
          Professionalism: rateProf,
          Problem: rateProblem,
          Fit: rateFit,
          Personality: ratePersonality,
          Overall: rateOverall
        },
        role: candidate.positionApplied,
        candidateName: candidate.name,
        strengths,
        concerns,
        interviewRound
      });
      if (res.aiSummary) {
        setAiEvaluation(res.aiSummary);
      }
    } catch (err: any) {
      console.warn('[Interview AI Evaluation] Error:', err?.message);
    } finally {
      setIsEvaluatingAi(false);
    }
  };

  const autoFillAnswersFromTranscript = async (transcriptText: string): Promise<Record<number, string>> => {
    if (!transcriptText || !transcriptText.trim()) return questionAnswers;
    setIsMappingAnswers(true);
    try {
      const res = await api.extractInterviewAnswers(candidate.id, transcriptText, aiQuestions);
      if (res.answers && typeof res.answers === 'object') {
        const merged: Record<number, string> = { ...questionAnswers };
        Object.entries(res.answers).forEach(([k, val]) => {
          const idx = Number(k);
          if (!isNaN(idx) && val && String(val).trim().length > 0) {
            merged[idx] = String(val).trim();
          }
        });
        setQuestionAnswers(merged);
        return merged;
      }
    } catch (err: any) {
      console.warn('[Auto-Fill Answers] Error:', err?.message);
    } finally {
      setIsMappingAnswers(false);
    }
    return questionAnswers;
  };

  const handleStart = async (forceAudioOnly = false) => {
    try {
      setMediaStatusMsg('');
      recordedChunksRef.current = [];

      // Stop any previous stream tracks before starting a new recording
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }

      const useVideo = !forceAudioOnly && mediaType === 'audio-video';
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: useVideo
      });
      streamRef.current = stream;
      if (videoPreviewRef.current && useVideo) {
        videoPreviewRef.current.srcObject = stream;
      }

      const mimeType = !useVideo
        ? (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '')
        : (MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '');

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || (mediaType === 'audio-only' ? 'audio/webm' : 'video/webm');
        const blob = new Blob(recordedChunksRef.current, { type: finalMime });
        if (blob.size === 0) return;

        setIsUploadingMedia(true);
        setMediaStatusMsg('Saving recording, transcribing with Groq Whisper & auto-filling Q&A answers...');
        try {
          const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
          const res = await api.uploadInterviewMedia(candidate.id, blob, `interview.${ext}`);
          setRecordedMediaUrl(res.recordedMediaUrl);
          setLiveTranscript(res.transcriptEn);
          const mapped = await autoFillAnswersFromTranscript(res.transcriptEn);
          setMediaStatusMsg(`Saved, transcribed & auto-filled answers via ${res.engine}`);
          await runAiEvaluation(res.transcriptEn, mapped);
        } catch (err: any) {
          setMediaStatusMsg(`Upload notice: ${err?.message || 'Could not upload audio'}`);
        } finally {
          setIsUploadingMedia(false);
        }
      };

      recorder.start(1000);
      setElapsedSeconds(0);
      setRecordingStatus('recording');
    } catch (err: any) {
      setMediaStatusMsg(`Microphone/Camera permission needed: ${err?.message || 'Access denied'}`);
    }
  };

  const handlePause = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
    }
    setRecordingStatus('paused');
  };

  const handleResume = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
    }
    setRecordingStatus('recording');
  };

  const handleStop = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
    setRecordingStatus('stopped');
  };

  const handleAnswerChange = (index: number, val: string) => {
    setQuestionAnswers(prev => ({ ...prev, [index]: val }));
  };

  const calculateInterviewTotal = () => {
    const ratings = [rateComm, rateKnowledge, rateProf, rateProblem, rateFit, ratePersonality, rateOverall];
    if (ratings.every(r => !r || r === 0)) return 0;

    if (vacancy?.weights) {
      const w = vacancy.weights;
      const norm = (val: number) => (val > 1 ? val / 100 : val);
      const wTech = norm(w.technicalKnowledge || 0.3);
      const wProb = norm(w.problemSolving || 0.2);
      const wComm = norm(w.communication || 0.1);
      const wCult = norm(w.culturalFit || 0.1);
      const wRest = Math.max(0.1, norm(w.resumeMatch || 0.3));

      const weightedSum =
        (rateKnowledge / 5) * wTech +
        (rateProblem / 5) * wProb +
        (rateComm / 5) * wComm +
        (rateFit / 5) * wCult +
        (((rateProf + ratePersonality + rateOverall) / 3) / 5) * wRest;

      const totalWeight = wTech + wProb + wComm + wCult + wRest;
      return Math.round((weightedSum / totalWeight) * 100 * 10) / 10;
    }

    const rated = ratings.filter(r => r > 0);
    if (rated.length === 0) return 0;
    const sum = rated.reduce((a, b) => a + b, 0);
    return Math.round((sum / (rated.length * 5)) * 100 * 10) / 10;
  };

  const handleSubmitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    const calculatedTotal = calculateInterviewTotal();

    const scorecard: ScorecardRating[] = [
      { competency: 'Communication', rating: rateComm as any, evidenceObserved: 'Rating: ' + rateComm + '/5', interviewerId: interviewer },
      { competency: 'Role Knowledge', rating: rateKnowledge as any, evidenceObserved: 'Rating: ' + rateKnowledge + '/5', interviewerId: interviewer },
      { competency: 'Professionalism', rating: rateProf as any, evidenceObserved: 'Rating: ' + rateProf + '/5', interviewerId: interviewer },
      { competency: 'Problem Solving', rating: rateProblem as any, evidenceObserved: 'Rating: ' + rateProblem + '/5', interviewerId: interviewer },
      { competency: 'Culture / Team Fit', rating: rateFit as any, evidenceObserved: 'Rating: ' + rateFit + '/5', interviewerId: interviewer },
      { competency: 'Presentability & Personality', rating: ratePersonality as any, evidenceObserved: 'Rating: ' + ratePersonality + '/5', interviewerId: interviewer },
      { competency: 'Overall Rating', rating: rateOverall as any, evidenceObserved: 'Rating: ' + rateOverall + '/5', interviewerId: interviewer }
    ];

    const assessmentData: Partial<InterviewSession> = {
      candidateId: candidate.id,
      interviewerName: interviewer,
      date: interviewDate,
      stage: interviewRound as any,
      answers: questionAnswers as any,
      ratings: {
        Communication: rateComm,
        Knowledge: rateKnowledge,
        Professionalism: rateProf,
        Problem: rateProblem,
        Fit: rateFit,
        Personality: ratePersonality,
        Overall: rateOverall
      },
      strengths,
      concerns,
      recommendation,
      nextStatus,
      scorecard,
      recordedMediaUrl: recordedMediaUrl || undefined,
      transcriptEn: liveTranscript || undefined,
      aiSummary: aiEvaluation || undefined,
      status: 'Completed',
      recordingDurationSeconds: elapsedSeconds || 1800
    };

    onSaveAssessment(candidate.id, assessmentData, calculatedTotal, nextStatus);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 4000);

    // Trigger AI judgment in background so AI Transcript & Summary reflects actual Q&A + transcript
    runAiEvaluation();
  };

  const calculatedTotal = calculateInterviewTotal();

  // Rating Pill Component
  const renderRatingPills = (val: number, setVal: (v: number) => void) => {
    return (
      <div style={{ display: 'flex', gap: '6px' }}>
        {[1, 2, 3, 4, 5].map((num) => {
          const isSelected = val === num;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setVal(num)}
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--rounded-full)',
                border: isSelected ? '2px solid var(--colors-ink)' : '1px solid var(--colors-hairline)',
                backgroundColor: isSelected ? 'var(--colors-ink)' : 'var(--colors-canvas)',
                color: isSelected ? '#ffffff' : 'var(--colors-ink)',
                fontSize: '13px',
                fontWeight: 650,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.15s ease'
              }}
            >
              {num}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* 1. Candidate Info Card */}
      <div style={{
        backgroundColor: 'var(--colors-canvas)',
        border: '1px solid var(--colors-hairline)',
        borderRadius: 'var(--rounded-md)',
        padding: '24px 28px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <img
            src={candidate.photoUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80"}
            alt={candidate.name}
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '20px',
              objectFit: 'cover',
              border: '1px solid var(--colors-hairline)'
            }}
          />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ fontSize: '24px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0, letterSpacing: '-0.02em' }}>
                {candidate.name}
              </h2>
              <span style={{
                fontSize: '12px',
                color: '#0043CE',
                backgroundColor: '#EDF5FF',
                padding: '3px 12px',
                borderRadius: 'var(--rounded-full)',
                fontWeight: 600
              }}>
                {candidate.positionApplied}
              </span>
              <span style={{
                fontSize: '11px',
                color: 'var(--colors-text-muted)',
                backgroundColor: 'var(--colors-canvas-soft)',
                padding: '3px 10px',
                borderRadius: 'var(--rounded-full)',
                fontWeight: 600
              }}>
                {candidate.id}
              </span>
            </div>
            <div style={{ fontSize: '13px', color: 'var(--colors-text-muted)', marginTop: '6px' }}>
              Expected Salary: <strong style={{ color: 'var(--colors-ink)' }}>₹{Number(candidate.expectedSalary).toLocaleString('en-IN')}/mo</strong> · Notice Period: <strong>{candidate.noticePeriodDays ? (String(candidate.noticePeriodDays).toLowerCase().includes('day') ? candidate.noticePeriodDays : `${candidate.noticePeriodDays} days`) : '30 days'}</strong>
            </div>
          </div>
        </div>

        {/* Stage Pill */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: '#EDF5FF',
          border: '1px solid #B3D4FF',
          borderRadius: 'var(--rounded-full)',
          padding: '8px 16px',
          whiteSpace: 'nowrap'
        }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#0F62FE' }} />
          <div>
            <div style={{ fontSize: '12px', fontWeight: 650, color: '#0043CE' }}>
              Stage 2 of 4 · Interview Assessment
            </div>
            <div style={{ fontSize: '11px', color: '#525252' }}>
              Status: {candidate.status}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Premium Segmented Navigation Tabs */}
      <div style={{
        display: 'inline-flex',
        backgroundColor: 'var(--colors-canvas-soft)',
        padding: '5px',
        borderRadius: 'var(--rounded-full)',
        border: '1px solid var(--colors-hairline-soft)',
        gap: '4px',
        alignSelf: 'flex-start'
      }}>
        <button
          type="button"
          onClick={() => setActiveTab('assessment')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 22px',
            borderRadius: 'var(--rounded-full)',
            border: activeTab === 'assessment' ? '1px solid var(--colors-hairline)' : 'none',
            backgroundColor: activeTab === 'assessment' ? '#ffffff' : 'transparent',
            color: activeTab === 'assessment' ? 'var(--colors-ink)' : 'var(--colors-text-muted)',
            fontWeight: activeTab === 'assessment' ? 650 : 500,
            fontSize: '13px',
            cursor: 'pointer',
            boxShadow: activeTab === 'assessment' ? '0 2px 6px rgba(0,0,0,0.05)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          <HelpCircle size={15} color={activeTab === 'assessment' ? 'var(--colors-accent)' : 'currentColor'} />
          <span>Role Question Bank & Assessment</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('recorder')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 22px',
            borderRadius: 'var(--rounded-full)',
            border: activeTab === 'recorder' ? '1px solid var(--colors-hairline)' : 'none',
            backgroundColor: activeTab === 'recorder' ? '#ffffff' : 'transparent',
            color: activeTab === 'recorder' ? 'var(--colors-ink)' : 'var(--colors-text-muted)',
            fontWeight: activeTab === 'recorder' ? 650 : 500,
            fontSize: '13px',
            cursor: 'pointer',
            boxShadow: activeTab === 'recorder' ? '0 2px 6px rgba(0,0,0,0.05)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          <Video size={15} color={activeTab === 'recorder' ? 'var(--colors-accent)' : 'currentColor'} />
          <span>Live Media Recorder & Timer</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('transcript')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 22px',
            borderRadius: 'var(--rounded-full)',
            border: activeTab === 'transcript' ? '1px solid var(--colors-hairline)' : 'none',
            backgroundColor: activeTab === 'transcript' ? '#ffffff' : 'transparent',
            color: activeTab === 'transcript' ? 'var(--colors-ink)' : 'var(--colors-text-muted)',
            fontWeight: activeTab === 'transcript' ? 650 : 500,
            fontSize: '13px',
            cursor: 'pointer',
            boxShadow: activeTab === 'transcript' ? '0 2px 6px rgba(0,0,0,0.05)' : 'none',
            transition: 'all 0.15s ease'
          }}
        >
          <Sparkles size={15} color={activeTab === 'transcript' ? 'var(--colors-accent)' : 'currentColor'} />
          <span>AI Transcript & Summary</span>
        </button>
      </div>

      {saveSuccess && (
        <div style={{
          backgroundColor: '#DEFBE6',
          border: '1px solid #A7F0BA',
          color: '#198038',
          padding: '14px 20px',
          borderRadius: '16px',
          fontSize: '14px',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: '10px'
        }}>
          <CheckCircle2 size={18} />
          <span>Interview assessment scorecard saved successfully to MySQL database!</span>
        </div>
      )}

      {/* 3. TAB 1: Role Question Bank & Assessment Form */}
      {activeTab === 'assessment' && (
        <form onSubmit={handleSubmitAssessment} style={{
          backgroundColor: 'var(--colors-canvas)',
          border: '1px solid var(--colors-hairline)',
          borderRadius: 'var(--rounded-md)',
          padding: '32px',
          display: 'flex',
          flexDirection: 'column',
          gap: '28px'
        }}>
          {/* Metadata Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', display: 'block', marginBottom: '6px' }}>
                Interviewer Name *
              </label>
              <input
                type="text"
                required
                value={interviewer}
                onChange={(e) => setInterviewer(e.target.value)}
                placeholder="Name of interviewer"
                style={{
                  width: '100%',
                  height: '42px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  backgroundColor: '#FFFFFF',
                  fontSize: '14px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', display: 'block', marginBottom: '6px' }}>
                Interview Date
              </label>
              <input
                type="date"
                value={interviewDate}
                onChange={(e) => setInterviewDate(e.target.value)}
                style={{
                  width: '100%',
                  height: '42px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  backgroundColor: '#FFFFFF',
                  fontSize: '14px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', display: 'block', marginBottom: '6px' }}>
                Interview Round
              </label>
              <select
                value={interviewRound}
                onChange={(e) => setInterviewRound(e.target.value as any)}
                style={{
                  width: '100%',
                  height: '42px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  backgroundColor: '#FFFFFF',
                  fontSize: '14px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              >
                <option>HR Screening</option>
                <option>Technical / Clinical</option>
                <option>Final Interview</option>
                <option>Management Round</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', display: 'block', marginBottom: '6px' }}>
                Calculated Score
              </label>
              <div style={{
                height: '42px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 14px',
                backgroundColor: calculatedTotal >= 75 ? '#DEFBE6' : '#EDF5FF',
                borderRadius: '8px',
                border: calculatedTotal >= 75 ? '1px solid #A7F0BA' : '1px solid #B3D4FF',
                fontFamily: 'var(--font-mono)',
                fontSize: '15px',
                fontWeight: 700,
                color: calculatedTotal >= 75 ? '#0E6027' : '#0043CE'
              }}>
                <span>{calculatedTotal}%</span>
                <span style={{ fontSize: '11px', fontWeight: 600, fontFamily: 'inherit', opacity: 0.85 }}>Total</span>
              </div>
            </div>
          </div>

          {/* Question Bank Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0 }}>
                  Interview Questions & Observations
                </h3>
                {questionsEngine && (
                  <span style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#0043CE',
                    backgroundColor: '#EDF5FF',
                    padding: '2px 10px',
                    borderRadius: 'var(--rounded-full)',
                    border: '1px solid #D0E2FF'
                  }}>
                    {questionsEngine}
                  </span>
                )}
              </div>
              <p style={{ fontSize: '13px', color: 'var(--colors-text-muted)', margin: '4px 0 0' }}>
                AI-tailored questions for <strong>{candidate.positionApplied}</strong> ({interviewRound}). Record candidate responses below.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              {recordingStatus !== 'recording' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMediaType('audio-only');
                    handleStart(true);
                  }}
                  disabled={isUploadingMedia || isMappingAnswers}
                  style={{
                    backgroundColor: '#DEFBE6',
                    border: '1px solid #A7F0BA',
                    color: '#198038',
                    borderRadius: 'var(--rounded-full)',
                    padding: '7px 14px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: (isUploadingMedia || isMappingAnswers) ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Mic size={13} />
                  <span>
                    {isUploadingMedia || isMappingAnswers
                      ? 'Transcribing & Auto-Filling...'
                      : 'Record Audio & Auto-Fill'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStop}
                  style={{
                    backgroundColor: '#DA1E28',
                    border: 'none',
                    color: '#FFFFFF',
                    borderRadius: 'var(--rounded-full)',
                    padding: '7px 14px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Square size={12} />
                  <span>Stop &amp; Auto-Fill ({formatTimer(elapsedSeconds)})</span>
                </button>
              )}

              {liveTranscript && !liveTranscript.startsWith('[Audio/Video recording saved') && (
                <button
                  type="button"
                  onClick={() => autoFillAnswersFromTranscript(liveTranscript)}
                  disabled={isMappingAnswers}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid var(--colors-hairline)',
                    color: 'var(--colors-ink)',
                    borderRadius: 'var(--rounded-full)',
                    padding: '7px 14px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: isMappingAnswers ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <FileText size={13} />
                  <span>{isMappingAnswers ? 'Auto-Filling...' : 'Auto-Fill from Transcript'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => fetchAiQuestions(true)}
                disabled={isGeneratingQuestions}
                style={{
                  backgroundColor: '#EDF5FF',
                  border: '1px solid #D0E2FF',
                  color: '#0043CE',
                  borderRadius: 'var(--rounded-full)',
                  padding: '7px 14px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: isGeneratingQuestions ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                {isGeneratingQuestions ? (
                  <>
                    <RefreshCw size={13} className="spin-animate" />
                    <span>Generating AI Questions...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={13} />
                    <span>Regenerate with AI</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {mediaStatusMsg && (
            <div style={{
              backgroundColor: '#EDF5FF',
              border: '1px solid #D0E2FF',
              color: '#0043CE',
              padding: '10px 14px',
              borderRadius: '10px',
              fontSize: '13px',
              fontWeight: 500
            }}>
              {mediaStatusMsg}
            </div>
          )}

          {/* Question Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', opacity: isGeneratingQuestions ? 0.65 : 1, transition: 'opacity 0.15s ease' }}>
            {aiQuestions.map((qItem, idx) => (
              <div
                key={idx}
                style={{
                  backgroundColor: 'var(--colors-canvas-soft)',
                  border: '1px solid var(--colors-hairline-soft)',
                  borderRadius: '16px',
                  padding: '18px 20px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '10px' }}>
                  <span style={{ fontSize: '14px', fontWeight: 650, color: 'var(--colors-ink)', lineHeight: 1.4 }}>
                    Q{idx + 1}. {qItem.question}
                  </span>
                  <span style={{
                    fontSize: '11px',
                    color: 'var(--colors-text-muted)',
                    backgroundColor: 'var(--colors-canvas)',
                    padding: '2px 8px',
                    borderRadius: 'var(--rounded-full)',
                    fontWeight: 600,
                    border: '1px solid var(--colors-hairline)',
                    whiteSpace: 'nowrap'
                  }}>
                    {qItem.focusArea}
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={questionAnswers[idx] || ''}
                  onChange={(e) => handleAnswerChange(idx, e.target.value)}
                  placeholder="Record candidate response, methodology, and observed depth of reasoning..."
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid var(--colors-hairline)',
                    backgroundColor: '#ffffff',
                    fontSize: '13px',
                    lineHeight: 1.5,
                    color: 'var(--colors-ink)',
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            ))}
          </div>

          {/* Section: Competency Ratings 1-5 */}
          <div style={{ borderTop: '1px solid var(--colors-hairline)', paddingTop: '24px' }}>
            <h4 style={{ fontSize: '16px', fontWeight: 650, color: 'var(--colors-ink)', margin: '0 0 16px' }}>
              Standard Competency Ratings (1–5)
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '24px' }}>
              {/* Communication */}
              <div style={{ backgroundColor: 'var(--colors-canvas-soft)', padding: '16px', borderRadius: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '4px' }}>
                  Communication & Empathy
                </div>
                <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)', marginBottom: '12px' }}>
                  Patient rapport, active listening
                </div>
                {renderRatingPills(rateComm, setRateComm)}
              </div>

              {/* Role Knowledge */}
              <div style={{ backgroundColor: 'var(--colors-canvas-soft)', padding: '16px', borderRadius: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '4px' }}>
                  Role & Clinical Knowledge
                </div>
                <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)', marginBottom: '12px' }}>
                  Differential diagnosis, treatment SOPs
                </div>
                {renderRatingPills(rateKnowledge, setRateKnowledge)}
              </div>

              {/* Professionalism */}
              <div style={{ backgroundColor: 'var(--colors-canvas-soft)', padding: '16px', borderRadius: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '4px' }}>
                  Professionalism & Ethics
                </div>
                <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)', marginBottom: '12px' }}>
                  Ethics, consent awareness, clinic SOP
                </div>
                {renderRatingPills(rateProf, setRateProf)}
              </div>

              {/* Problem Solving */}
              <div style={{ backgroundColor: 'var(--colors-canvas-soft)', padding: '16px', borderRadius: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '4px' }}>
                  Problem Solving & Red Flags
                </div>
                <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)', marginBottom: '12px' }}>
                  Identifying high-risk clinical cases
                </div>
                {renderRatingPills(rateProblem, setRateProblem)}
              </div>

              {/* Culture Fit */}
              <div style={{ backgroundColor: 'var(--colors-canvas-soft)', padding: '16px', borderRadius: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '4px' }}>
                  Culture & Multidisciplinary Fit
                </div>
                <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)', marginBottom: '12px' }}>
                  Cross-functional teamwork with doctors
                </div>
                {renderRatingPills(rateFit, setRateFit)}
              </div>

              {/* Presentability & Personality */}
              <div style={{ backgroundColor: 'var(--colors-canvas-soft)', padding: '16px', borderRadius: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '4px' }}>
                  Presentability & Personality
                </div>
                <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)', marginBottom: '12px' }}>
                  Grooming, confidence, posture & poise
                </div>
                {renderRatingPills(ratePersonality, setRatePersonality)}
              </div>

              {/* Overall Rating */}
              <div style={{ backgroundColor: '#EDF5FF', border: '1px solid #D0E2FF', padding: '16px', borderRadius: '16px', gridColumn: '1 / -1' }}>
                <div style={{ fontSize: '13px', fontWeight: 650, color: '#0043CE', marginBottom: '4px' }}>
                  Overall Interview Rating
                </div>
                <div style={{ fontSize: '11px', color: '#0043CE', opacity: 0.8, marginBottom: '12px' }}>
                  Comprehensive readiness assessment
                </div>
                {renderRatingPills(rateOverall, setRateOverall)}
              </div>
            </div>

            {/* Strengths & Concerns */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', display: 'block', marginBottom: '6px' }}>
                  Key Strengths
                </label>
                <textarea
                  rows={3}
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  placeholder="Clinical strengths, protocol knowledge, attitude..."
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid var(--colors-hairline)',
                    backgroundColor: 'var(--colors-field)',
                    fontSize: '13px',
                    lineHeight: 1.5,
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', display: 'block', marginBottom: '6px' }}>
                  Areas for Improvement / Concerns
                </label>
                <textarea
                  rows={3}
                  value={concerns}
                  onChange={(e) => setConcerns(e.target.value)}
                  placeholder="Gaps, missing certifications, schedule concerns..."
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid var(--colors-hairline)',
                    backgroundColor: 'var(--colors-field)',
                    fontSize: '13px',
                    lineHeight: 1.5,
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            {/* Recommendation & Status */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', display: 'block', marginBottom: '6px' }}>
                  Interviewer Recommendation *
                </label>
                <select
                  value={recommendation}
                  onChange={(e) => setRecommendation(e.target.value)}
                  style={{
                    width: '100%',
                    height: '42px',
                    padding: '0 14px',
                    borderRadius: '12px',
                    border: '1px solid var(--colors-hairline)',
                    backgroundColor: 'var(--colors-field)',
                    fontSize: '14px',
                    outline: 'none',
                    boxSizing: 'border-box',
                    fontWeight: 600
                  }}
                >
                  <option>Strongly Recommend</option>
                  <option>Recommend</option>
                  <option>Hold for Review</option>
                  <option>Not Recommended</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', display: 'block', marginBottom: '6px' }}>
                  Next Recruitment Stage
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as any)}
                  style={{
                    width: '100%',
                    height: '42px',
                    padding: '0 14px',
                    borderRadius: '12px',
                    border: '1px solid var(--colors-hairline)',
                    backgroundColor: 'var(--colors-field)',
                    fontSize: '14px',
                    outline: 'none',
                    boxSizing: 'border-box',
                    fontWeight: 600
                  }}
                >
                  <option>Salary Negotiation</option>
                  <option>Interview</option>
                  <option>Hired</option>
                  <option>On Hold</option>
                  <option>Rejected</option>
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '12px',
              paddingTop: '20px',
              borderTop: '1px solid var(--colors-hairline)'
            }}>
              <button
                type="button"
                onClick={() => {
                  setInterviewer('');
                  setQuestionAnswers({});
                  setStrengths('');
                  setConcerns('');
                  setRateComm(0);
                  setRateKnowledge(0);
                  setRateProf(0);
                  setRateProblem(0);
                  setRateFit(0);
                  setRateOverall(0);
                }}
                style={{
                  backgroundColor: 'transparent',
                  border: '1px solid var(--colors-hairline)',
                  color: 'var(--colors-ink)',
                  borderRadius: 'var(--rounded-full)',
                  height: '42px',
                  padding: '0 20px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Reset Fields
              </button>
              <button
                type="submit"
                style={{
                  backgroundColor: 'var(--colors-accent)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 'var(--rounded-full)',
                  height: '42px',
                  padding: '0 28px',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 2px 8px rgba(0, 102, 255, 0.25)'
                }}
              >
                <Save size={16} />
                <span>Save Assessment Scorecard</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 4. TAB 2: Live Media Recorder & Timer */}
      {activeTab === 'recorder' && (
        <div style={{
          backgroundColor: 'var(--colors-canvas)',
          border: '1px solid var(--colors-hairline)',
          borderRadius: 'var(--rounded-md)',
          padding: '28px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px'
        }}>
          {/* Viewport Box */}
          <div style={{
            width: '100%',
            height: '440px',
            backgroundColor: '#141414',
            borderRadius: '20px',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden'
          }}>
            {mediaType === 'audio-video' ? (
              <video
                ref={videoPreviewRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <div style={{ textAlign: 'center', color: '#FFFFFF' }}>
                <Mic size={56} color="var(--colors-accent)" style={{ marginBottom: '14px' }} />
                <div style={{ fontWeight: 650, fontSize: '16px' }}>Dedicated Audio Stream Active</div>
                <div style={{ fontSize: '13px', color: '#adadad', marginTop: '4px' }}>Noise suppression & echo reduction enabled</div>
              </div>
            )}

            {/* Top-Left Timer Pill */}
            <div style={{
              position: 'absolute',
              top: '20px',
              left: '20px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              backgroundColor: 'rgba(20, 20, 20, 0.85)',
              padding: '8px 18px',
              borderRadius: 'var(--rounded-full)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              backdropFilter: 'blur(8px)'
            }}>
              {recordingStatus === 'recording' ? (
                <>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#DA1E28', animation: 'pulse 1.5s infinite' }} />
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#FFFFFF', letterSpacing: '0.04em' }}>REC</span>
                </>
              ) : recordingStatus === 'paused' ? (
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#F1C21B' }}>PAUSED</span>
              ) : (
                <span style={{ fontSize: '12px', fontWeight: 500, color: '#ADADAD' }}>STANDBY</span>
              )}
              <span style={{ width: '1px', height: '14px', backgroundColor: 'rgba(255, 255, 255, 0.25)' }} />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '14px', fontWeight: 650, color: '#FFFFFF' }}>
                {formatTimer(elapsedSeconds)}
              </span>
            </div>
          </div>

          {/* Controls Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setMediaType('audio-video')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  height: '38px',
                  padding: '0 18px',
                  borderRadius: 'var(--rounded-full)',
                  border: mediaType === 'audio-video' ? '1px solid var(--colors-ink)' : '1px solid var(--colors-hairline)',
                  backgroundColor: mediaType === 'audio-video' ? 'var(--colors-ink)' : 'transparent',
                  color: mediaType === 'audio-video' ? '#ffffff' : 'var(--colors-ink)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Video size={15} />
                <span>Audio + Video</span>
              </button>
              <button
                type="button"
                onClick={() => setMediaType('audio-only')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  height: '38px',
                  padding: '0 18px',
                  borderRadius: 'var(--rounded-full)',
                  border: mediaType === 'audio-only' ? '1px solid var(--colors-ink)' : '1px solid var(--colors-hairline)',
                  backgroundColor: mediaType === 'audio-only' ? 'var(--colors-ink)' : 'transparent',
                  color: mediaType === 'audio-only' ? '#ffffff' : 'var(--colors-ink)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <Mic size={15} />
                <span>Audio only</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              {(recordingStatus === 'idle' || recordingStatus === 'stopped') && (
                <button
                  type="button"
                  onClick={() => handleStart(false)}
                  disabled={isUploadingMedia}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    height: '40px',
                    padding: '0 24px',
                    borderRadius: 'var(--rounded-full)',
                    backgroundColor: 'var(--colors-accent)',
                    color: '#ffffff',
                    border: 'none',
                    fontSize: '13px',
                    fontWeight: 650,
                    cursor: isUploadingMedia ? 'wait' : 'pointer'
                  }}
                >
                  <Play size={15} />
                  <span>{recordingStatus === 'stopped' ? 'Record again' : 'Start recording'}</span>
                </button>
              )}
              {recordingStatus === 'recording' && (
                <>
                  <button
                    type="button"
                    onClick={handlePause}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      height: '40px',
                      padding: '0 20px',
                      borderRadius: 'var(--rounded-full)',
                      backgroundColor: 'var(--colors-canvas-soft)',
                      color: 'var(--colors-ink)',
                      border: '1px solid var(--colors-hairline)',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Pause size={15} />
                    <span>Pause</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStop}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      height: '40px',
                      padding: '0 22px',
                      borderRadius: 'var(--rounded-full)',
                      backgroundColor: '#DA1E28',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: '13px',
                      fontWeight: 650,
                      cursor: 'pointer'
                    }}
                  >
                    <Square size={15} />
                    <span>Stop & save</span>
                  </button>
                </>
              )}
              {recordingStatus === 'paused' && (
                <>
                  <button
                    type="button"
                    onClick={handleResume}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      height: '40px',
                      padding: '0 20px',
                      borderRadius: 'var(--rounded-full)',
                      backgroundColor: 'var(--colors-accent)',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: '13px',
                      fontWeight: 650,
                      cursor: 'pointer'
                    }}
                  >
                    <Play size={15} />
                    <span>Resume</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStop}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      height: '40px',
                      padding: '0 22px',
                      borderRadius: 'var(--rounded-full)',
                      backgroundColor: '#DA1E28',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: '13px',
                      fontWeight: 650,
                      cursor: 'pointer'
                    }}
                  >
                    <Square size={15} />
                    <span>Stop & save</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {mediaStatusMsg && (
            <div style={{
              backgroundColor: '#EDF5FF',
              border: '1px solid #D0E2FF',
              color: '#0043CE',
              padding: '10px 14px',
              borderRadius: '10px',
              fontSize: '13px',
              fontWeight: 500
            }}>
              {mediaStatusMsg}
            </div>
          )}

          {recordedMediaUrl && (
            <div style={{
              backgroundColor: 'var(--colors-canvas-soft)',
              border: '1px solid var(--colors-hairline)',
              borderRadius: '12px',
              padding: '14px'
            }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '8px' }}>
                Saved Interview Recording
              </div>
              {mediaType === 'audio-only' ? (
                <audio controls src={recordedMediaUrl} style={{ width: '100%' }} />
              ) : (
                <video controls src={recordedMediaUrl} style={{ width: '100%', maxHeight: '260px', borderRadius: '8px', backgroundColor: '#000' }} />
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. TAB 3: AI Transcript & Summary */}
      {activeTab === 'transcript' && (
        <div style={{
          backgroundColor: 'var(--colors-canvas)',
          border: '1px solid var(--colors-hairline)',
          borderRadius: 'var(--rounded-md)',
          padding: '32px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px'
        }}>
          {/* Summary Box */}
          <div style={{
            backgroundColor: 'var(--colors-canvas-soft)',
            padding: '24px',
            borderRadius: '20px',
            border: '1px solid var(--colors-hairline-soft)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={18} color="var(--colors-accent)" />
                <h3 style={{ fontSize: '18px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0 }}>
                  AI Interview Judgment & Summary
                </h3>
                {aiEvaluation?.verdict && (
                  <span style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 'var(--rounded-full)',
                    backgroundColor: aiEvaluation.verdict.includes('Strong') || aiEvaluation.verdict === 'Recommended' ? '#DEFBE6' : '#FFF8E1',
                    color: aiEvaluation.verdict.includes('Strong') || aiEvaluation.verdict === 'Recommended' ? '#198038' : '#8A6100'
                  }}>
                    {aiEvaluation.verdict} {aiEvaluation.suggestedScore ? `(${aiEvaluation.suggestedScore}/100)` : ''}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => runAiEvaluation()}
                disabled={isEvaluatingAi}
                style={{
                  backgroundColor: '#0F62FE',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 'var(--rounded-full)',
                  padding: '6px 14px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: isEvaluatingAi ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                {isEvaluatingAi ? (
                  <>
                    <RefreshCw size={13} className="spin-animate" />
                    <span>Evaluating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={13} />
                    <span>Run AI Judgment</span>
                  </>
                )}
              </button>
            </div>

            {aiEvaluation ? (
              <>
                <p style={{ fontSize: '14px', lineHeight: 1.6, color: 'var(--colors-ink)', margin: '0 0 16px' }}>
                  {typeof aiEvaluation === 'string' ? aiEvaluation : aiEvaluation.summary}
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
                  <div style={{ backgroundColor: '#ffffff', padding: '16px', borderRadius: '14px', border: '1px solid var(--colors-hairline)' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#198038', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      AI-Observed Strengths
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--colors-ink)', lineHeight: 1.6 }}>
                      {(aiEvaluation.strengths || []).map((s: string, i: number) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', padding: '16px', borderRadius: '14px', border: '1px solid var(--colors-hairline)' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#B28600', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      AI Recommendations
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--colors-ink)', lineHeight: 1.6 }}>
                      {(aiEvaluation.recommendations || []).map((r: string, i: number) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            ) : (
              <p style={{ fontSize: '13px', color: 'var(--colors-text-muted)', margin: 0 }}>
                No AI interview judgment generated yet. Record the interview audio or fill in the Q&amp;A observations and click <strong>Save Assessment Scorecard</strong> or <strong>Run AI Judgment</strong>.
              </p>
            )}
          </div>

          {recordedMediaUrl && (
            <div style={{
              backgroundColor: 'var(--colors-canvas-soft)',
              border: '1px solid var(--colors-hairline)',
              borderRadius: '14px',
              padding: '16px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)' }}>
                  Recorded Interview Audio / Video
                </div>
                <a
                  href={recordedMediaUrl}
                  download
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#0F62FE',
                    textDecoration: 'none'
                  }}
                >
                  Open / Download File
                </a>
              </div>
              {mediaType === 'audio-only' ? (
                <audio controls preload="metadata" src={recordedMediaUrl} style={{ width: '100%' }} />
              ) : (
                <video controls playsInline preload="metadata" src={recordedMediaUrl} style={{ width: '100%', maxHeight: '300px', borderRadius: '8px', backgroundColor: '#000' }} />
              )}
            </div>
          )}

          {/* Raw Full Transcript Box */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ fontSize: '14px', fontWeight: 650, color: 'var(--colors-ink)' }}>
                Speech-to-Text Interview Transcript
              </div>
              <span style={{ fontSize: '11px', color: 'var(--colors-text-muted)', backgroundColor: 'var(--colors-canvas-soft)', padding: '2px 8px', borderRadius: 'var(--rounded-full)' }}>
                {aiEvaluation?.engine || 'Groq Whisper STT'}
              </span>
            </div>

            <div style={{
              backgroundColor: '#141414',
              borderRadius: '16px',
              padding: '20px',
              fontFamily: 'var(--font-mono)',
              fontSize: '13px',
              lineHeight: 1.7,
              color: '#F4F4F4',
              maxHeight: '280px',
              overflowY: 'auto',
              whiteSpace: 'pre-wrap'
            }}>
              {liveTranscript || 'No interview transcript recorded yet. Use the Live Media Recorder tab to record audio and generate a transcript.'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
