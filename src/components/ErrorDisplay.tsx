import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorDisplayProps {
  message: string;
  onRetry: () => void;
  retryCountdown?: number | null;
}

export default function ErrorDisplay({ message, onRetry, retryCountdown = null }: ErrorDisplayProps) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '350px',
      padding: '32px 24px',
      margin: '40px auto',
      maxWidth: '520px',
      backgroundColor: 'rgba(239, 68, 68, 0.04)',
      border: '1px solid rgba(239, 68, 68, 0.15)',
      borderRadius: 'var(--border-radius-lg)',
      textAlign: 'center',
      color: 'var(--text-primary)',
      boxShadow: 'var(--shadow-md)'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '64px',
        height: '64px',
        borderRadius: '50%',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        marginBottom: '20px'
      }}>
        <AlertCircle size={32} style={{ color: 'var(--color-danger)' }} />
      </div>
      <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '10px', letterSpacing: '-0.01em' }}>
        Redmine との接続に失敗しました
      </h3>
      <p style={{
        color: 'var(--text-secondary)',
        fontSize: '14px',
        lineHeight: 1.6,
        marginBottom: '28px',
        wordBreak: 'break-all'
      }}>
        {message}
      </p>
      
      <button
        onClick={onRetry}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 20px',
          backgroundColor: 'var(--color-danger)',
          color: 'white',
          border: 'none',
          borderRadius: 'var(--border-radius-sm)',
          fontSize: '14px',
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all var(--transition-fast)',
          boxShadow: '0 2px 4px rgba(239, 68, 68, 0.2)'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = '#dc2626';
          e.currentTarget.style.transform = 'translateY(-1px)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = 'var(--color-danger)';
          e.currentTarget.style.transform = 'translateY(0)';
        }}
      >
        <RefreshCw size={15} />
        今すぐ再試行する
      </button>

      {retryCountdown !== null && retryCountdown > 0 && (
        <p style={{ marginTop: '20px', fontSize: '13px', color: 'var(--text-muted)' }}>
          {retryCountdown} 秒後に自動で再試行します...
        </p>
      )}
    </div>
  );
}
