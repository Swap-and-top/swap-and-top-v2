/**
 * The mark for someone not signed in: an outlined person in an outlined
 * circle. White on the header's gradient (see AccountButton); large and in
 * the menu's blue above its welcome on a phone (see AppMenu). Coloured by
 * the text colour.
 */

export function GuestMark({
  size,
  strokeWidth = 1.5,
  className,
}: {
  size: number;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <svg
      className={['snt-icon', className ?? ''].filter(Boolean).join(' ')}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {/* Solar: User Circle, its lines the width asked for. */}
      <circle cx="12" cy="9" r="3" />
      <circle cx="12" cy="12" r="10" />
      <path d="M17.9692 20C17.8101 17.1085 16.9248 15 12 15C7.07527 15 6.18997 17.1085 6.03082 20" />
    </svg>
  );
}
