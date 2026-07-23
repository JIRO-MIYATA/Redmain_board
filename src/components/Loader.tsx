import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoaderProps {
  message?: string;
}

export default function Loader({ message = 'データを読み込み中...' }: LoaderProps) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '350px',
      gap: '16px',
      color: 'var(--text-secondary)'
    }}>
      <Loader2 style={{
        color: 'var(--color-primary)',
        animation: 'spin 1.2s linear infinite',
        width: '48px',
        height: '48px'
      }} />
      <p style={{ fontSize: '15px', fontWeight: 500 }}>{message}</p>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
