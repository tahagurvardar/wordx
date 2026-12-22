// Original WordX wordmark: set "WORD" plus an X built from two offset strokes, lime
// over violet, with a coral notch where they cross.
export function WordmarkX({ size = 30 }: { size?: number }) {
  return (
    <svg className="wordmark-x" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="30" height="30" rx="8" className="wordmark-x-tile" />
      <path d="M9.5 8.5 22.5 23.5" className="wordmark-x-violet" />
      <path d="M22.5 8.5 9.5 23.5" className="wordmark-x-lime" />
      <circle cx="16" cy="16" r="2.1" className="wordmark-x-notch" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark-lockup">
      <span className="wordmark-word">WORD</span>
      <WordmarkX />
    </span>
  );
}
