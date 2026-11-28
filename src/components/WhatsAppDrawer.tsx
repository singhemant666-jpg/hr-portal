import React, { useState } from 'react';
import { WhatsAppMessage, Candidate, Language } from '../types';
import { translations } from '../i18n';
import { 
  MessageSquare, 
  X, 
  Send, 
  Check, 
  CheckCheck, 
  AlertCircle 
} from 'lucide-react';

interface WhatsAppDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  messages: WhatsAppMessage[];
  candidates: Candidate[];
  language: Language;
  onSendMessage: (newMessage: WhatsAppMessage) => void;
}

export const WhatsAppDrawer: React.FC<WhatsAppDrawerProps> = ({
  isOpen,
  onClose,
  messages,
  candidates,
  language,
  onSendMessage
}) => {
  const t = translations[language];

  const [selectedCandidateId, setSelectedCandidateId] = useState(candidates[0]?.id || '');
  const [templateType, setTemplateType] = useState<WhatsAppMessage['type']>('Interview Reminder');
  const [customText, setCustomText] = useState('');

  if (!isOpen) return null;

  const selectedCandidate = candidates.find((c) => c.id === selectedCandidateId) || candidates[0];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidate) return;

    let defaultContent = '';
    if (templateType === 'Interview Reminder') {
      defaultContent = `Namaste ${selectedCandidate.name}! Reminder for your clinical interview at My Pain Clinic Global (Bandra Clinic). Address: Waterfield Road, Bandra West, Mumbai.`;
    } else if (templateType === 'Offer Notification') {
      defaultContent = `Congratulations ${selectedCandidate.name}! My Pain Clinic Global has issued your official appointment letter for ${selectedCandidate.positionApplied}. Review securely: https://portal.mpc.clinic/offers/${selectedCandidate.id}`;
    } else if (templateType === 'Registration Confirmation') {
      defaultContent = `Hello ${selectedCandidate.name}, your application for ${selectedCandidate.positionApplied} is received at My Pain Clinic Global. Candidate ID: ${selectedCandidate.id}.`;
    } else {
      defaultContent = customText || `Hello ${selectedCandidate.name}, your application status is updated to ${selectedCandidate.status}.`;
    }

    const newMsg: WhatsAppMessage = {
      id: `WA-MSG-${Date.now()}`,
      candidateId: selectedCandidate.id,
      candidateName: selectedCandidate.name,
      candidatePhone: selectedCandidate.phone,
      type: templateType,
      templateName: templateType.toLowerCase().replace(/ /g, '_') + '_v1',
      content: customText.trim() || defaultContent,
      sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      deliveryStatus: 'Sent'
    };

    onSendMessage(newMsg);
    setCustomText('');
  };

  const getStatusIcon = (status: WhatsAppMessage['deliveryStatus']) => {
    switch (status) {
      case 'Read':
        return (
          <span title="Read by candidate">
            <CheckCheck size={14} color="var(--cds-primary)" />
          </span>
        );
      case 'Delivered':
        return (
          <span title="Delivered to device">
            <CheckCheck size={14} color="var(--cds-ink-muted)" />
          </span>
        );
      case 'Sent':
        return (
          <span title="Sent from Cloud API">
            <Check size={14} color="var(--cds-ink-muted)" />
          </span>
        );
      default:
        return (
          <span title="Delivery Failed">
            <AlertCircle size={14} color="var(--cds-semantic-error)" />
          </span>
        );
    }
  };

  return (
    <div className="modal-overlay" style={{ justifyContent: 'flex-end', padding: 0 }}>
      <div style={{
        width: '460px',
        height: '100vh',
        backgroundColor: 'var(--cds-canvas)',
        borderLeft: '1px solid var(--cds-hairline)',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: 'none'
      }}>
        {/* Drawer Header (Carbon Utility Style) */}
        <div style={{
          padding: '20px 24px',
          backgroundColor: 'var(--cds-surface-1)',
          borderBottom: '1px solid var(--cds-hairline)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '32px',
              height: '32px',
              backgroundColor: 'var(--cds-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF'
            }}>
              <MessageSquare size={16} />
            </div>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)' }}>
                WhatsApp Cloud API
              </div>
              <div style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>
                Official Meta Cloud Gateway Connected
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--cds-ink-muted)', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Message Log */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {messages.map((msg) => (
            <div
              key={msg.id}
              style={{
                backgroundColor: 'var(--cds-surface-1)',
                padding: '14px',
                border: '1px solid var(--cds-hairline)',
                borderLeft: '3px solid var(--cds-primary)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--cds-ink)' }}>
                  {msg.candidateName}
                </div>
                <span className="badge badge-blue" style={{ fontSize: '11px' }}>
                  {msg.type}
                </span>
              </div>

              <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', lineHeight: 1.5, marginBottom: '8px' }}>
                {msg.content}
              </p>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--cds-ink-subtle)' }}>
                <span>{msg.candidatePhone}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>{msg.sentAt}</span>
                  {getStatusIcon(msg.deliveryStatus)}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={handleSend} style={{
          padding: '20px',
          backgroundColor: 'var(--cds-surface-1)',
          borderTop: '1px solid var(--cds-hairline)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)' }}>
            Send approved business template:
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>Recipient</label>
              <select
                value={selectedCandidateId}
                onChange={(e) => setSelectedCandidateId(e.target.value)}
                className="form-select"
                style={{ height: '36px', fontSize: '13px' }}
                disabled={candidates.length === 0}
              >
                {candidates.length === 0 ? (
                  <option value="">No candidates registered</option>
                ) : (
                  candidates.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} — {c.positionApplied}</option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>Template type</label>
              <select
                value={templateType}
                onChange={(e) => setTemplateType(e.target.value as any)}
                className="form-select"
                style={{ height: '36px', fontSize: '13px' }}
              >
                <option value="Interview Reminder">Interview Reminder</option>
                <option value="Offer Notification">Offer Notification</option>
                <option value="Registration Confirmation">Registration Confirmation</option>
                <option value="Status Update">Status Update</option>
              </select>
            </div>
          </div>

          <div>
            <textarea
              rows={2}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Custom notification message..."
              className="form-textarea"
              style={{ fontSize: '13px' }}
            />
          </div>

          <button
            type="submit"
            disabled={candidates.length === 0}
            className="btn btn-primary"
            style={{ width: '100%', height: '40px', opacity: candidates.length === 0 ? 0.6 : 1 }}
          >
            <Send size={14} />
            <span>Send template message</span>
          </button>
        </form>
      </div>
    </div>
  );
};
