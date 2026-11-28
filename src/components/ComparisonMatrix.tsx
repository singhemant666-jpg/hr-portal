import React, { useState } from 'react';
import { Candidate, Vacancy, Language } from '../types';
import { translations } from '../i18n';
import { 
  Filter, 
  Check, 
  X, 
  Eye, 
  Clock 
} from 'lucide-react';

interface ComparisonMatrixProps {
  candidates: Candidate[];
  vacancies: Vacancy[];
  language: Language;
  onSelectCandidate: (candidate: Candidate) => void;
  onUpdateStatus: (candidateId: string, newStatus: Candidate['status']) => void;
}

export const ComparisonMatrix: React.FC<ComparisonMatrixProps> = ({
  candidates,
  vacancies,
  language,
  onSelectCandidate,
  onUpdateStatus
}) => {
  const t = translations[language];
  const [selectedJobId, setSelectedJobId] = useState<string>('ALL');
  const [selectedTier, setSelectedTier] = useState<string>('ALL');

  const filteredCandidates = candidates.filter((c) => {
    if (selectedJobId !== 'ALL' && c.jobId !== selectedJobId) return false;
    if (selectedTier === 'HIGH' && (!c.overallScore || c.overallScore < 85)) return false;
    if (selectedTier === 'SHORTLIST' && (!c.overallScore || c.overallScore < 70 || c.overallScore >= 85)) return false;
    if (selectedTier === 'REVIEW' && (!c.overallScore || c.overallScore >= 70)) return false;
    return true;
  });

  const sortedCandidates = [...filteredCandidates].sort((a, b) => {
    const scoreA = a.overallScore || 0;
    const scoreB = b.overallScore || 0;
    return scoreB - scoreA;
  });

  const getScoreBadge = (score?: number) => {
    if (score === undefined) {
      return (
        <span className="badge badge-amber">
          <Clock size={12} />
          <span>Incomplete</span>
        </span>
      );
    }
    if (score >= 85) {
      return <span className="score-chip score-high">{score.toFixed(1)}/100</span>;
    }
    if (score >= 70) {
      return <span className="score-chip score-med">{score.toFixed(1)}/100</span>;
    }
    if (score >= 50) {
      return <span className="score-chip score-warn">{score.toFixed(1)}/100</span>;
    }
    return <span className="score-chip score-low">{score.toFixed(1)}/100</span>;
  };

  const getTierBadge = (score?: number) => {
    if (score === undefined) {
      return <span className="badge badge-amber">Evaluation pending</span>;
    }
    if (score >= 85) {
      return <span className="badge badge-green">High priority (85–100)</span>;
    }
    if (score >= 70) {
      return <span className="badge badge-blue">Shortlist (70–84.9)</span>;
    }
    if (score >= 50) {
      return <span className="badge badge-amber">Further review</span>;
    }
    return <span className="badge badge-rose">Detailed review</span>;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Carbon Section Header with Light Weight Display */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '14px', color: 'var(--cds-primary)', letterSpacing: '0.16px', marginBottom: '8px' }}>
            Decision matrix
          </div>
          <h1 style={{ fontSize: '32px', fontWeight: 300, color: 'var(--cds-ink)' }}>
            {t.comparison.title}
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
            Standardized role-specific rubric ranking with formula: <strong>0.30(Resume match) + 0.70(Interview score)</strong>
          </p>
        </div>

        {/* Filters */}
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={16} color="var(--cds-ink-muted)" />
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="form-select"
              style={{ width: '210px', height: '40px' }}
            >
              <option value="ALL">All vacancies</option>
              {vacancies.map((v) => (
                <option key={v.id} value={v.id}>
                  {language === 'hi' ? v.titleHi : v.title}
                </option>
              ))}
            </select>
          </div>

          <select
            value={selectedTier}
            onChange={(e) => setSelectedTier(e.target.value)}
            className="form-select"
            style={{ width: '185px', height: '40px' }}
          >
            <option value="ALL">All priority tiers</option>
            <option value="HIGH">High priority (85+)</option>
            <option value="SHORTLIST">Shortlist (70–84.9)</option>
            <option value="REVIEW">Further review (&lt;70)</option>
          </select>
        </div>
      </div>

      {/* Carbon Table */}
      <div className="carbon-card" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', minWidth: '860px', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ padding: '14px 20px', whiteSpace: 'nowrap' }}>Rank & Candidate</th>
              <th style={{ padding: '14px 16px', whiteSpace: 'nowrap' }}>Resume match (30%)</th>
              <th style={{ padding: '14px 16px', whiteSpace: 'nowrap' }}>Interview score (70%)</th>
              <th style={{ padding: '14px 16px', whiteSpace: 'nowrap' }}>Overall score</th>
              <th style={{ padding: '14px 16px', whiteSpace: 'nowrap' }}>Priority tier</th>
              <th style={{ padding: '14px 16px', whiteSpace: 'nowrap' }}>Current status</th>
              <th style={{ padding: '14px 20px', textAlign: 'right', whiteSpace: 'nowrap' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedCandidates.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '64px 20px', color: 'var(--colors-text-muted)' }}>
                  <div style={{ fontSize: '16px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '4px' }}>
                    No Candidates Available for Comparison
                  </div>
                  <div style={{ fontSize: '13px' }}>
                    Once candidates are registered and scored against job rubrics, comparative evaluations and rankings will appear here.
                  </div>
                </td>
              </tr>
            ) : (
              sortedCandidates.map((candidate, index) => {
              const isTop = index === 0 && (candidate.overallScore || 0) >= 85;
              return (
                <tr
                  key={candidate.id}
                  style={{
                    backgroundColor: isTop ? '#F4F7FB' : 'transparent'
                  }}
                >
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '6px',
                        flexShrink: 0,
                        backgroundColor: index < 3 ? 'var(--cds-ink)' : 'var(--cds-surface-2)',
                        color: index < 3 ? '#FFFFFF' : 'var(--cds-ink)',
                        fontSize: '12px',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'var(--font-mono)'
                      }}>
                        #{index + 1}
                      </span>
                      <img
                        src={candidate.photoUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80"}
                        alt={candidate.name}
                        style={{ width: '40px', height: '40px', borderRadius: '8px', flexShrink: 0, objectFit: 'cover', border: '1px solid var(--cds-hairline)' }}
                      />
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--cds-ink)' }}>
                          {candidate.name}
                        </div>
                        <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>
                          {candidate.positionApplied}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td style={{ padding: '16px 16px' }}>
                    {candidate.resumeScore !== undefined ? (
                      <div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--cds-primary)' }}>
                          {candidate.resumeScore.toFixed(1)}/100
                        </span>
                        <div style={{ fontSize: '11px', color: 'var(--cds-ink-subtle)' }}>
                          Weighted: {(candidate.resumeScore * 0.30).toFixed(1)} pts
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--cds-ink-subtle)', fontSize: '13px' }}>Pending</span>
                    )}
                  </td>

                  <td style={{ padding: '16px 16px' }}>
                    {candidate.interviewScore !== undefined ? (
                      <div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--cds-semantic-success)' }}>
                          {candidate.interviewScore.toFixed(1)}/100
                        </span>
                        <div style={{ fontSize: '11px', color: 'var(--cds-ink-subtle)' }}>
                          Weighted: {(candidate.interviewScore * 0.70).toFixed(1)} pts
                        </div>
                      </div>
                    ) : (
                      <span className="badge badge-amber">Not yet scored</span>
                    )}
                  </td>

                  <td style={{ padding: '16px 16px' }}>
                    {getScoreBadge(candidate.overallScore)}
                  </td>

                  <td style={{ padding: '16px 16px' }}>
                    {getTierBadge(candidate.overallScore)}
                  </td>

                  <td style={{ padding: '16px 16px' }}>
                    <span className="badge badge-blue">
                      {t.status[candidate.status] || candidate.status}
                    </span>
                  </td>

                  <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'nowrap' }}>
                      <button
                        onClick={() => onSelectCandidate(candidate)}
                        className="btn btn-tertiary"
                        style={{ height: '32px', padding: '0 12px', fontSize: '12px', border: '1px solid var(--cds-hairline)', backgroundColor: '#FFFFFF', whiteSpace: 'nowrap' }}
                      >
                        <Eye size={14} />
                        <span>View</span>
                      </button>

                      {candidate.status !== 'Hired' && (
                        <button
                          onClick={() => onUpdateStatus(candidate.id, 'Hired')}
                          className="btn btn-primary"
                          style={{ height: '32px', padding: '0 10px', fontSize: '12px' }}
                        >
                          <Check size={14} />
                          <span>Hire</span>
                        </button>
                      )}

                      {candidate.status !== 'Rejected' && (
                        <button
                          onClick={() => onUpdateStatus(candidate.id, 'Rejected')}
                          className="btn btn-danger"
                          style={{ height: '32px', padding: '0 8px', fontSize: '12px' }}
                          title="Reject Application"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
