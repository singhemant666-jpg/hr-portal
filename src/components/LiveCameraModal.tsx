import React, { useRef, useState, useEffect } from 'react';
import { Camera, RefreshCw, Check, AlertTriangle, Upload, X } from 'lucide-react';

interface LiveCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageDataUrl: string) => void;
}

export const LiveCameraModal: React.FC<LiveCameraModalProps> = ({
  isOpen,
  onClose,
  onCapture
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && !capturedImage) {
      startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const startCamera = async () => {
    setPermissionError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err: any) {
      console.warn('Camera permission access error:', err);
      setPermissionError(
        'Camera access was denied or no device was detected. You may upload a photo directly.'
      );
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
  };

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        setCapturedImage(dataUrl);
        stopCamera();
      }
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    startCamera();
  };

  const handleConfirm = () => {
    if (capturedImage) {
      onCapture(capturedImage);
      onClose();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setCapturedImage(event.target.result as string);
          setPermissionError(null);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '600px', padding: '28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '16px', marginBottom: '20px' }}>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--cds-primary)' }}>Identity verification</div>
            <h3 style={{ fontSize: '20px', fontWeight: 300, color: 'var(--cds-ink)' }}>
              Live photo capture
            </h3>
          </div>
          <button
            onClick={() => { stopCamera(); onClose(); }}
            style={{ background: 'transparent', border: 'none', color: 'var(--cds-ink-muted)', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Viewport Box */}
        <div style={{
          width: '100%',
          height: '340px',
          backgroundColor: 'var(--cds-inverse-canvas)',
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: '1px solid var(--cds-hairline)',
          marginBottom: '20px'
        }}>
          {permissionError ? (
            <div style={{ textAlign: 'center', padding: '24px', maxWidth: '400px' }}>
              <AlertTriangle size={32} color="var(--cds-semantic-warning)" style={{ margin: '0 auto 12px' }} />
              <div style={{ fontWeight: 600, color: '#FFFFFF', marginBottom: '8px', fontSize: '15px' }}>
                Camera access fallback
              </div>
              <p style={{ fontSize: '13px', color: 'var(--cds-inverse-ink-muted)', marginBottom: '16px' }}>
                {permissionError}
              </p>
              <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
                <Upload size={16} />
                <span>Upload verification photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          ) : capturedImage ? (
            <img
              src={capturedImage}
              alt="Captured candidate preview"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <div style={{
                position: 'absolute',
                width: '180px',
                height: '220px',
                border: '2px solid var(--cds-primary)',
                pointerEvents: 'none'
              }} />
            </>
          )}

          <canvas ref={canvasRef} style={{ display: 'none' }} />
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            {!permissionError && !capturedImage && (
              <label style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Upload size={14} />
                <span>Or upload file</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
              </label>
            )}
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            {capturedImage ? (
              <>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="btn btn-secondary"
                >
                  <RefreshCw size={14} />
                  <span>Retake</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="btn btn-primary"
                >
                  <Check size={14} />
                  <span>Confirm & save</span>
                </button>
              </>
            ) : (
              !permissionError && (
                <button
                  type="button"
                  onClick={handleCapture}
                  className="btn btn-primary"
                >
                  <Camera size={16} />
                  <span>Capture photo</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
