const PATHS = {
  calendar: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6z',
  score: 'M4 5h16v14H4zM12 5v14M7 10h2M15 10h2',
  up: 'M12 19V5M6 11l6-6 6 6',
};

export default function Icon({ name }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
