import React, { useState } from 'react';
import { AuditLogItem, Language } from '../types';
import { translations } from '../i18n';
import { ShieldCheck, Search, Download } from 'lucide-react';

interface AuditLogViewProps {
  logs: AuditLogItem[];
  language: Language;
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({ logs, language }) => {
  const t = translations[language];
  const [searchTerm, setSearchTerm] = useState('');

  const filteredLogs = logs.filter(l => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return l.action.toLowerCase().includes(q) ||
           l.userName.toLowerCase().includes(q) ||
           l.target.toLowerCase().includes(q) ||
           l.details.toLowerCase().includes(q) ||
           l.role.toLowerCase().includes(q);
  });

  const handleExportCSV = () => {
    const headers = ['Log ID', 'Timestamp', 'User', 'Role', 'Action', 'Target Entity', 'Details'];
    const rows = filteredLogs.map(l => [
      l.id,
      `"${l.timestamp}"`,
      `"${l.userName}"`,
      l.role,
      l.action,
      `"${l.target.replace(/"/g, '""')}"`,
      `"${l.details.replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MPC_Audit_Log_DPDP_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '14px', color: 'var(--cds-primary)', marginBottom: '8px' }}>
            System compliance
          </div>
          <h1 style={{ fontSize: '32px', fontWeight: 300, color: 'var(--cds-ink)' }}>
            {t.nav.audit} (DPDP Act Compliance)
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
            Append-only security audit trail recording score adjustments, consent events, and file access.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <button
            onClick={handleExportCSV}
            className="btn btn-secondary"
            style={{ height: '36px', padding: '0 14px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Download size={15} />
            <span>Export Audit Trail (CSV)</span>
          </button>
          <div className="badge badge-green" style={{ fontSize: '12px', padding: '6px 12px' }}>
            Zero unauthorized access tolerated
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ position: 'relative', width: '320px' }}>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search action, user, or target..."
            className="form-input"
            style={{ paddingLeft: '34px', height: '38px', fontSize: '13px' }}
          />
          <Search size={16} color="var(--cds-ink-subtle)" style={{ position: 'absolute', left: '10px', top: '11px', pointerEvents: 'none' }} />
        </div>
        <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>
          Showing <strong>{filteredLogs.length}</strong> event{filteredLogs.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className="carbon-card">
        <table>
          <thead>
            <tr>
              <th style={{ padding: '14px 20px' }}>Timestamp</th>
              <th style={{ padding: '14px 16px' }}>User & Role</th>
              <th style={{ padding: '14px 16px' }}>Action</th>
              <th style={{ padding: '14px 16px' }}>Target Entity</th>
              <th style={{ padding: '14px 20px' }}>Audit Summary Details</th>
            </tr>
          </thead>
          <tbody>
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '56px 20px', color: 'var(--colors-text-muted)' }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--colors-canvas-soft)',
                    margin: '0 auto 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--colors-accent)'
                  }}>
                    <ShieldCheck size={24} />
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '4px' }}>
                    No Compliance Audit Events Found
                  </div>
                  <div style={{ fontSize: '13px', maxWidth: '420px', margin: '0 auto' }}>
                    {searchTerm 
                      ? 'No events match your search query. Try clearing the filter.' 
                      : 'All candidate registrations, stage scorecards, offer letters, and policy acknowledgements will record immutable audit entries here.'}
                  </div>
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr key={log.id}>
                  <td style={{ padding: '14px 20px', fontFamily: 'var(--font-mono)', color: 'var(--cds-ink-muted)', fontSize: '13px' }}>
                    {log.timestamp}
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 600, color: 'var(--cds-ink)' }}>{log.userName}</div>
                    <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)' }}>{log.role}</div>
                  </td>
                  <td style={{ padding: '14px 16px' }}>
                    <span className="badge badge-blue">
                      {log.action}
                    </span>
                  </td>
                  <td style={{ padding: '14px 16px', color: 'var(--cds-ink)', fontWeight: 500 }}>
                    {log.target}
                  </td>
                  <td style={{ padding: '14px 20px', color: 'var(--cds-ink-muted)', lineHeight: 1.4 }}>
                    {log.details}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
