'use client';

// Route-level error boundary: a render error shows a recovery card instead of
// blanking the app. The in-progress board lives in localStorage, so retrying
// (or a reload) picks the game back up where it left off.

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function Error({ reset }: ErrorProps) {
  return (
    <div
      role="alert"
      style={{
        maxWidth: 420,
        margin: '18vh auto 0',
        padding: 24,
        borderRadius: 16,
        background: 'rgba(10, 14, 30, 0.72)',
        border: '1px solid rgba(110, 168, 255, 0.25)',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <h1 style={{ fontSize: 22 }}>Something went wrong</h1>
      <p style={{ opacity: 0.8, lineHeight: 1.5 }}>
        The board hit an unexpected error. Your game is saved — try again to
        pick it back up.
      </p>
      <button
        type="button"
        onClick={reset}
        style={{
          alignSelf: 'center',
          padding: '10px 22px',
          borderRadius: 999,
          border: '1px solid rgba(110, 168, 255, 0.4)',
          background: 'rgba(110, 168, 255, 0.15)',
          color: '#e8ebf5',
          font: 'inherit',
          cursor: 'pointer',
        }}
      >
        Try again
      </button>
    </div>
  );
}