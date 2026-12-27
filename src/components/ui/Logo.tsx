interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <svg
        width={compact ? 40 : 46}
        height={compact ? 22 : 25}
        viewBox="0 0 108 58"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M 13.5 51.5
             C 7.5 51.5 3.8 46.8 6.8 41.8
             L 17.5 21.0
             C 18.8 26.8 21.2 29.8 25.0 29.8
             C 30.2 29.8 31.4 6.5 38.5 6.5
             C 45.6 6.5 47.6 26.8 55.5 26.8
             C 63.4 26.8 65.4 6.5 72.5 6.5
             C 79.6 6.5 81.8 28.0 89.2 28.0
             C 94.0 28.0 98.4 26.5 103.2 22.8
             C 100.2 35.0 95.8 51.5 88.2 51.5
             C 80.4 51.5 78.6 32.5 72.5 32.5
             C 66.4 32.5 63.2 51.5 55.5 51.5
             C 47.8 51.5 44.6 32.5 38.5 32.5
             C 31.2 32.5 23.0 51.5 13.5 51.5
             Z"
          fill="var(--text-primary)"
        />
      </svg>
      <span
        className="font-semibold tracking-[-0.02em]"
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: compact ? '1.02rem' : '1.12rem',
          lineHeight: 1,
        }}
      >
        <span style={{ color: 'var(--text-primary)' }}>Signal</span>
        <span style={{ color: 'var(--accent-primary)' }}>Scope</span>
      </span>
    </span>
  );
}
