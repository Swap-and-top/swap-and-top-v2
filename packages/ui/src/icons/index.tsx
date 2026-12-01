/**
 * Icons.
 *
 * Inline stroke SVG, one component each, all in this file so the set is easy to
 * scan and extend. No icon library: these are the exact paths from the
 * wireframes, and inline SVG takes its colour from `currentColor` so a parent's
 * CSS controls it.
 *
 * Conventions:
 *  - 24×24 viewBox, rendered at `size` (default 20)
 *  - every line exactly 1.5px on screen, whatever the icon's size (the
 *    `snt-icon` class keeps strokes from scaling; see reset.css)
 *  - stroke only, never fill, unless `filled` is offered
 *  - decorative by default (`aria-hidden`); pass `title` to make one meaningful
 *
 * If an icon needs a label, prefer `aria-label` on the surrounding button.
 */

import type { SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> {
  /** Rendered width and height in px. */
  size?: number;
  /** Stroke width. Bump it for small sizes or emphasis. */
  weight?: number;
  /** Accessible name. Omit for decorative icons. */
  title?: string;
}

function Svg({
  size = 20,
  // Kept so callers need not change; every line is drawn at 1.5px now.
  weight: _weight,
  title,
  className,
  children,
  ...rest
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={['snt-icon', className ?? ''].filter(Boolean).join(' ')}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

/**
 * For the few glyphs carried over from the v1 app, which are filled shapes on
 * their own viewBox rather than 24×24 strokes. Rendered square at `size`,
 * with the artwork centred.
 */
function FilledSvg({
  size = 20,
  title,
  viewBox,
  children,
  ...rest
}: Omit<IconProps, 'weight'> & { viewBox: string; children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill="currentColor"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

/* --------------------------------------------------------- navigation --- */

/** Browse. Four squares. */
export const GridIcon = ({
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) => (
  // Filled for the active tab: the same squares, solid.
  <Svg fill={filled ? 'currentColor' : 'none'} {...props}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
  </Svg>
);

/**
 * Wanted. An open hand held out, palm up, ready to receive — someone asking
 * for a thing. The outline is after Lucide's hand-coins, without the coins
 * (ISC licence); the filled form closes the hand into one solid shape.
 */
export const ReceiveHandIcon = ({
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) => (
  <Svg {...props}>
    {/* The artwork sits low in its box; lift it to the centre and scale it up
        to match the other nav icons, keeping the stroke its usual width. */}
    <g transform="translate(12 12) scale(1.15) translate(-12.2 -16.2)">
      {filled ? (
        <>
          <path
            fill="currentColor"
            vectorEffect="non-scaling-stroke"
            d="M3 17l5.6-5.4c.3-.4.8-.6 1.4-.6h3a2 2 0 1 1 0 4l1.45-.61 4.2-3.9a2 2 0 0 1 2.75 2.91l-4.6 4.4c-.7.8-1.7 1.2-2.8 1.2h-4c-.6 0-1.1.2-1.4.6L7 21z"
          />
          {/* Knocked out of the fill, so the thumb still reads as a thumb. */}
          <path
            d="M10.5 15h2.5"
            stroke="var(--snt-bg-surface)"
            vectorEffect="non-scaling-stroke"
          />
        </>
      ) : (
        <>
          <path
            vectorEffect="non-scaling-stroke"
            d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"
          />
          <path
            vectorEffect="non-scaling-stroke"
            d="M7 21l1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"
          />
        </>
      )}
      {/* The cuff at the wrist. */}
      <path vectorEffect="non-scaling-stroke" d="M2 16l6 6" />
    </g>
  </Svg>
);

/**
 * A person: head and shoulders. The shoulders close along the bottom, so the
 * outline is one joined shape and can be filled for the active tab.
 */
export const PersonIcon = ({
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) => (
  <Svg fill={filled ? 'currentColor' : 'none'} {...props}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 19.5c0-3.4 3.1-5.5 7-5.5s7 2.1 7 5.5a.5.5 0 0 1-.5.5h-13a.5.5 0 0 1-.5-.5z" />
  </Svg>
);

/** Our team: three people, one in front in the middle and one either side
    behind, for the Staff console. Each body is a closed outline, flat at
    the foot; those behind meet the one in front (Hillary, 2026-11-06). */
export const TeamIcon = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="12" cy="8.5" r="3" />
    <path d="M6.5 19.5c0-3.1 2.5-5.2 5.5-5.2s5.5 2.1 5.5 5.2Z" />
    <circle cx="5.5" cy="9.8" r="2.2" />
    <path d="M6.6 18.2H2c0-2.4 1.5-3.9 3.6-3.9 1 0 1.8.3 2.4.8" />
    <circle cx="18.5" cy="9.8" r="2.2" />
    <path d="M17.4 18.2H22c0-2.4-1.5-3.9-3.6-3.9-1 0-1.8.3-2.4.8" />
  </Svg>
);

export const PlusIcon = (props: IconProps) => (
  <Svg weight={2.2} {...props}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const ChevronLeftIcon = (props: IconProps) => (
  <Svg weight={1.9} {...props}>
    <path d="M14.5 5.5l-7 6.5 7 6.5" />
  </Svg>
);

export const ChevronRightIcon = (props: IconProps) => (
  <Svg weight={1.9} {...props}>
    <path d="M9.5 5.5l7 6.5-7 6.5" />
  </Svg>
);

export const CloseIcon = (props: IconProps) => (
  <Svg weight={1.9} {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

/* -------------------------------------------------------------- actions --- */

export const SearchIcon = (props: IconProps) => (
  <Svg weight={1.9} {...props}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Svg>
);

export const FilterIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <path d="M4 6.5h16M7 12h10M10 17.5h4" />
  </Svg>
);

/**
 * Fold or open a sidebar: a window with its side panel drawn in. Open, the
 * panel is filled in; folded, only outlined.
 */
export const SidebarIcon = ({
  open = true,
  ...props
}: IconProps & { open?: boolean }) => (
  <Svg {...props}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
    <path d="M9.5 4.5v15" />
    {open ? (
      <path
        d="M6.5 4.5h3v15h-3a3 3 0 01-3-3v-9a3 3 0 013-3z"
        fill="currentColor"
        stroke="none"
        opacity="0.45"
      />
    ) : null}
  </Svg>
);

/** Bring a file in: an arrow rising out of a tray. */
export const UploadIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 15V4.5M7.5 9L12 4.5 16.5 9M4.5 14.5v3.5a2 2 0 002 2h11a2 2 0 002-2v-3.5" />
  </Svg>
);

/** Save a file: an arrow falling into a tray. */
export const DownloadIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 4.5V15M7.5 10.5L12 15l4.5-4.5M4.5 14.5v3.5a2 2 0 002 2h11a2 2 0 002-2v-3.5" />
  </Svg>
);

/** The swap mechanic. Two opposing arrows — the signature mark. */
export const SwapIcon = (props: IconProps) => (
  <Svg weight={2.1} {...props}>
    <path d="M3 9h13M13 6l3 3-3 3" />
    <path d="M21 15H8M11 18l-3-3 3-3" />
  </Svg>
);

export const CheckIcon = (props: IconProps) => (
  <Svg weight={2.6} {...props}>
    <path d="M4 12l5 5L20 6" />
  </Svg>
);

export const PhoneIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <path d="M5.5 4.5h4l2 5-2.5 1.5a11 11 0 0 0 4 4L14.5 12.5l5 2v4a1.5 1.5 0 0 1-1.7 1.5C10.5 19 5 13.5 4 6.2A1.5 1.5 0 0 1 5.5 4.5z" />
  </Svg>
);

/**
 * WhatsApp, drawn in the app's own outline style rather than the brand's
 * mark: a round speech bubble with a tail at the bottom left, and a handset
 * in it.
 */
/** WhatsApp, as its own mark: the speech bubble outlined, the phone solid. */
export const WhatsAppIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3.6 20.4l1.2-4.1A8.6 8.6 0 1 1 7.8 19.2z" />
    {/* The phone, solid, a little larger than drawn, about its middle. */}
    <path
      d="M9 8.4c.3-.4.8-.4 1 0l.7 1.4c.1.3 0 .6-.2.8l-.5.5a6 6 0 0 0 2.9 2.9l.5-.5c.2-.2.5-.3.8-.2l1.4.7c.4.2.4.7 0 1-.6.6-1.4 1-2.3.8A7.3 7.3 0 0 1 8.2 10.7c-.2-.9.2-1.7.8-2.3z"
      fill="currentColor"
      stroke="none"
      transform="translate(11.9 11.8) scale(1.3) translate(-11.9 -11.8)"
    />
  </Svg>
);

/** A bin, for deleting. */
export const TrashIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <path d="M4 6.5h16" />
    <path d="M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7" />
    <path d="M6 6.5l.9 12.3c.1 1 .9 1.7 1.9 1.7h6.4c1 0 1.8-.7 1.9-1.7L18 6.5" />
    <path d="M10 10.5v6M14 10.5v6" />
  </Svg>
);

/** Three lines, for the menu. */
export const MenuIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />
  </Svg>
);

/** A map pin, for an address. */
export const PinIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.4" />
  </Svg>
);

/** Signing out: a door with an arrow leaving it. */
export const SignOutIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M14 4.5H6.5a1 1 0 00-1 1v13a1 1 0 001 1H14" />
    <path d="M10.5 12h9M16.5 8.5L20 12l-3.5 3.5" />
  </Svg>
);

/** Three dots one over another, for a menu of more actions. */
export const MoreIcon = (props: IconProps) => (
  <Svg {...props}>
    <circle cx="12" cy="5.5" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="12" cy="18.5" r="1.6" fill="currentColor" stroke="none" />
  </Svg>
);

/** A pencil, for editing. */
export const PencilIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M15.5 4.5l4 4L9 19H5v-4z" />
    <path d="M13.5 6.5l4 4" />
  </Svg>
);

/** An eye, for seeing something as others do. */
export const EyeIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);

/** A triangle pointing on, for resuming. */
export const PlayIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M7.5 5.2v13.6a.8.8 0 001.2.7l10.6-6.8a.8.8 0 000-1.4L8.7 4.5a.8.8 0 00-1.2.7z" />
  </Svg>
);

/** Send: a solid arrow head pointing right, notched at its back, as the
    send button in chat apps. */
export const SendIcon = (props: IconProps) => (
  <Svg fill="currentColor" stroke="none" {...props}>
    <path d="M3.4 20.4 20.85 12.92a1 1 0 0 0 0-1.84L3.4 3.6a1 1 0 0 0-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z" />
  </Svg>
);

/** Two upright bars, for pausing. */
export const PauseIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <rect x="6" y="4.5" width="4" height="15" rx="1.2" />
    <rect x="14" y="4.5" width="4" height="15" rx="1.2" />
  </Svg>
);

/** An envelope, for email. */
export const MailIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <path d="M3.5 7l8.5 6 8.5-6" />
  </Svg>
);

/**
 * Messenger, in the app's outline style: a round speech bubble with its
 * tail at the bottom left, and the zigzag bolt across it.
 */
export const MessengerIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <path d="M12 3.5c-4.8 0-8.5 3.5-8.5 8 0 2.5 1.1 4.6 3 6v3l2.9-1.6c.8.2 1.7.3 2.6.3 4.8 0 8.5-3.5 8.5-7.9S16.8 3.5 12 3.5z" />
    <path d="M7.5 13.5l3-3.2 2.2 2 3.8-2.8-3 3.2-2.2-2z" />
  </Svg>
);

export const MessageIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <path d="M4 18.5V7a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 7v6.5a2.5 2.5 0 0 1-2.5 2.5H8z" />
  </Svg>
);

/**
 * Share. The v1 app's glyph — three joined dots, drawn as a filled shape —
 * carried over so the icon people already know stays the same.
 */
export const ShareIcon = ({ size = 20, title, ...rest }: IconProps) => (
  <FilledSvg size={size} title={title} viewBox="0 0 60.74 66.83" {...rest}>
    <path d="M50.63,47.28h0c-2.45,0-4.81.93-6.61,2.59l-24.02-13.95c.19-.77.29-1.56.31-2.36-.02-.79-.12-1.58-.3-2.35l23.74-13.81c4.05,3.79,10.42,3.61,14.24-.41,1.78-1.88,2.76-4.37,2.74-6.95,0-5.55-4.52-10.04-10.11-10.04s-10.11,4.5-10.11,10.04c.02.79.12,1.58.3,2.35l-23.75,13.81c-4.09-3.81-10.51-3.6-14.34.47-3.83,4.07-3.62,10.45.47,14.25,3.9,3.63,9.97,3.63,13.87,0l23.99,13.98c-.17.72-.27,1.45-.27,2.19.02,5.4,4.44,9.76,9.88,9.74s9.82-4.42,9.8-9.81c-.02-5.38-4.42-9.74-9.84-9.74ZM50.72,5.79c2.42,0,4.38,1.96,4.38,4.38s-1.96,4.38-4.38,4.38-4.38-1.96-4.38-4.38,1.96-4.38,4.38-4.38ZM10.1,37.93c-2.42,0-4.38-1.96-4.38-4.38s1.96-4.38,4.38-4.38,4.38,1.96,4.38,4.38-1.96,4.38-4.38,4.38ZM50.72,61.31c-2.42,0-4.38-1.96-4.38-4.38s1.96-4.38,4.38-4.38,4.38,1.96,4.38,4.38-1.96,4.38-4.38,4.38Z" />
  </FilledSvg>
);

/**
 * View. The v1 app's page with lines on it, for a listing's details, drawn
 * as a filled shape like the save star and share beside it on a feed card.
 */
export const ViewPageIcon = ({ size = 20, title, ...rest }: IconProps) => (
  <FilledSvg size={size} title={title} viewBox="0 0 50.44 66.83" {...rest}>
    <path d="M42.65,5c1.53,0,2.78,1.25,2.78,2.78V59.05c0,1.53-1.25,2.78-2.78,2.78H7.78c-1.53,0-2.78-1.25-2.78-2.78V7.78c0-1.53,1.25-2.78,2.78-2.78H42.65m0-5H7.78C3.48,0,0,3.48,0,7.78V59.05c0,4.3,3.48,7.78,7.78,7.78H42.65c4.3,0,7.78-3.48,7.78-7.78V7.78c0-4.3-3.48-7.78-7.78-7.78h0Z" />
    <rect x="10.3" y="28.11" width="14.96" height="4.64" rx="2.32" ry="2.32" />
    <rect x="10.3" y="38.89" width="27.96" height="4.64" rx="2.32" ry="2.32" />
    <rect x="10.3" y="49.66" width="27.96" height="4.64" rx="2.32" ry="2.32" />
  </FilledSvg>
);

/* ---------------------------------------------------------- categories --- */

/** Laptops. An open lid over a base. */
export const LaptopIcon = (props: IconProps) => (
  <Svg {...props}>
    <rect x="4.5" y="5" width="15" height="10" rx="1.5" />
    <path d="M2.5 18.5h19" />
  </Svg>
);

/** Phones. A handset seen from the front — not the call glyph. */
export const MobileIcon = (props: IconProps) => (
  <Svg {...props}>
    <rect x="7" y="3" width="10" height="18" rx="2" />
    <path d="M11 17.5h2" />
  </Svg>
);

/** Desktops. A monitor on a stand. */
export const DesktopIcon = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3.5" y="4" width="17" height="11.5" rx="1.5" />
    <path d="M9 20h6M12 15.5V20" />
  </Svg>
);

/** Consoles. A controller. */
export const ConsoleIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M7 7.5h10a4.5 4.5 0 0 1 4.3 5.8l-1 3.4a2.3 2.3 0 0 1-3.9.9L14.5 15.5h-5l-1.9 2.1a2.3 2.3 0 0 1-3.9-.9l-1-3.4A4.5 4.5 0 0 1 7 7.5z" />
    <path d="M8 10.5v3M6.5 12h3M15.5 11h.01M17.5 13h.01" />
  </Svg>
);

/** Parts. A chip with pins. */
export const PartIcon = (props: IconProps) => (
  <Svg {...props}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" />
    <path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3" />
  </Svg>
);

/** Accessories. Headphones. */
export const AccessoryIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4.5 16v-3.5a7.5 7.5 0 0 1 15 0V16" />
    <rect x="3.5" y="14" width="4" height="6" rx="1.5" />
    <rect x="16.5" y="14" width="4" height="6" rx="1.5" />
  </Svg>
);

const CATEGORY_ICONS = {
  laptops: LaptopIcon,
  phones: MobileIcon,
  desktops: DesktopIcon,
  consoles: ConsoleIcon,
  parts: PartIcon,
  accessories: AccessoryIcon,
  // Anything else: a box. (Wrapped, as the box is drawn further down.)
  other: (props: IconProps) => <BoxIcon {...props} />,
} as const;

/** The icon for a listing category. */
export const CategoryIcon = ({
  category,
  ...props
}: IconProps & { category: keyof typeof CATEGORY_ICONS }) => {
  const Icon = CATEGORY_ICONS[category];
  return <Icon {...props} />;
};

/* ---------------------------------------------------------------- misc --- */

export const BellIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
    <path d="M10 19a2 2 0 0 0 4 0" />
  </Svg>
);

/** Stock. An open box. */
export const BoxIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3.5 8l8.5-4 8.5 4v8l-8.5 4-8.5-4z" />
    <path d="M3.5 8l8.5 4 8.5-4M12 12v8" />
  </Svg>
);

export const ChartIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3.5 20h17M7 20v-6M12 20V7M17 20v-9" />
  </Svg>
);

/** Stats: a line rising to an arrow. */
export const TrendIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3.5 17.5l5.5-5.5 4 4 7.5-7.5" />
    <path d="M15 8.5h5.5V14" />
  </Svg>
);

export const StoreIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 9.5h16v10.5H4z" />
    <path d="M4 9.5L6 4h12l2 5.5" />
  </Svg>
);

/**
 * Report a listing: a speech bubble with an exclamation mark, as the first
 * app drew it — "something is wrong with this one".
 */
export const ReportIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 18.5V7a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 7v6.5a2.5 2.5 0 0 1-2.5 2.5H8z" />
    <path d="M12 7.5v4" />
    <path d="M12 13.6v.1" />
  </Svg>
);

/**
 * Wanted, as a listing type: binoculars — someone on the lookout for a
 * thing. The outline is Lucide's binoculars (ISC licence).
 */
export const BinocularsIcon = ({
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) => {
  // Filled: the two barrels and their eyepieces go solid, and the band across
  // them is knocked out in the card's white so they still read as binoculars.
  const solid = filled ? 'currentColor' : 'none';
  return (
    <Svg {...props}>
      <path d="M10 10h4" />
      <path fill={solid} d="M19 7V4a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3" />
      <path
        fill={solid}
        d="M20 21a2 2 0 0 0 2-2v-3.851c0-1.39-2-2.962-2-4.829V8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v11a2 2 0 0 0 2 2z"
      />
      <path
        fill={solid}
        d="M4 21a2 2 0 0 1-2-2v-3.851c0-1.39 2-2.962 2-4.829V8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2z"
      />
      <path fill={solid} d="M9 7V4a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v3" />
      <path
        d="M22 16H2"
        stroke={filled ? 'var(--snt-bg-card)' : undefined}
      />
    </Svg>
  );
};

/**
 * Making an offer: a hand held out, holding up a banknote — offering cash.
 * Filled, like the binoculars on a Wanted label. The hand is the one from
 * ReceiveHandIcon (after Lucide's hand-coins, ISC licence), with a note in
 * place of the coins; the note's middle and the line of the thumb are
 * knocked out in the card's white so both still read.
 */
export const CashHandIcon = ({
  filled = true,
  ...props
}: IconProps & { filled?: boolean }) =>
  filled ? (
    <Svg {...props}>
      {/* The note, held up clear of the hand. */}
      <rect x="9.5" y="2" width="12" height="6.5" rx="1.25" fill="currentColor" />
      <circle cx="15.5" cy="5.25" r="1.5" fill="var(--snt-bg-card)" stroke="none" />
      {/* The hand, palm up, under it. */}
      <path
        fill="currentColor"
        d="M3 17l5.6-5.4c.3-.4.8-.6 1.4-.6h3a2 2 0 1 1 0 4l1.45-.61 4.2-3.9a2 2 0 0 1 2.75 2.91l-4.6 4.4c-.7.8-1.7 1.2-2.8 1.2h-4c-.6 0-1.1.2-1.4.6L7 21z"
      />
      <path d="M10.5 15h2.5" stroke="var(--snt-bg-card)" />
      {/* The cuff at the wrist. */}
      <path d="M2 16l6 6" />
    </Svg>
  ) : (
    // Outlined: the same note and hand, drawn in line only.
    <Svg {...props}>
      <rect x="9.5" y="2" width="12" height="6.5" rx="1.25" />
      <circle cx="15.5" cy="5.25" r="1.2" />
      <path d="M3 17l5.6-5.4c.3-.4.8-.6 1.4-.6h3a2 2 0 1 1 0 4l1.45-.61 4.2-3.9a2 2 0 0 1 2.75 2.91l-4.6 4.4c-.7.8-1.7 1.2-2.8 1.2h-4c-.6 0-1.1.2-1.4.6L7 21z" />
      <path d="M10.5 15h2.5" />
      <path d="M2 16l6 6" />
    </Svg>
  );

/**
 * For sale: a price tag, with the hole its string goes through. Filled for
 * the active tab, the hole knocked out of the fill.
 */
export const TagIcon = ({
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) => (
  <Svg {...props}>
    <path
      fill={filled ? 'currentColor' : 'none'}
      d="M3.5 12.1V5A1.5 1.5 0 0 1 5 3.5h7.1a1.5 1.5 0 0 1 1.06.44l7.4 7.4a1.5 1.5 0 0 1 0 2.12l-7.1 7.1a1.5 1.5 0 0 1-2.12 0l-7.4-7.4a1.5 1.5 0 0 1-.44-1.06z"
    />
    <circle
      cx="8.2"
      cy="8.2"
      r="1.2"
      stroke={filled ? 'var(--snt-bg-surface)' : 'currentColor'}
      fill={filled ? 'var(--snt-bg-surface)' : 'none'}
    />
  </Svg>
);

/** Our team's work: a briefcase, for the Staff console. */
export const BriefcaseIcon = (props: IconProps) => (
  <Svg {...props}>
    <rect x="3" y="7.5" width="18" height="12" rx="2" />
    <path d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2" />
    <path d="M3 12.5h18" />
  </Svg>
);

/**
 * A storefront, as marketplaces draw one: a scalloped awning over a store
 * with a door. Marks a seller as a store rather than a person.
 */
export const StorefrontIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3 9l1.6-5h14.8L21 9" />
    <path d="M3 9a3 3 0 0 0 6 0a3 3 0 0 0 6 0a3 3 0 0 0 6 0" />
    <path d="M5 12.5V20h14v-7.5" />
    <path d="M10 20v-4.5h4V20" />
  </Svg>
);

/** A page with lines on it: rules and terms, written down. */
export const DocumentIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M7 3.5h7l4 4v13H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1z" />
    <path d="M14 3.5v4h4" />
    <path d="M9 12.5h6M9 16h6" />
  </Svg>
);

/** Promote and sponsored: a megaphone, calling out to buyers. */
export const MegaphoneIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 10v4a1 1 0 001 1h2.5l7.5 4.5v-15L7.5 9H5a1 1 0 00-1 1z" />
    <path d="M7.5 15l1.2 4.2a1 1 0 001 .8h1.1a.8.8 0 00.8-1l-1-3.5" />
    <path d="M18.5 9.5a3.5 3.5 0 010 5" />
  </Svg>
);

export const StarIcon = (props: IconProps) => (
  <Svg weight={1.9} {...props}>
    <path d="M12 4l2.3 4.9 5.2.7-3.8 3.6 1 5.3-4.7-2.6-4.7 2.6 1-5.3-3.8-3.6 5.2-.7z" />
  </Svg>
);

/**
 * Save. The v1 app's star — an outline when not saved, solid when saved —
 * carried over so saving looks the way it always has.
 */
export const SaveStarIcon = ({
  size = 20,
  title,
  filled = false,
  ...rest
}: IconProps & { filled?: boolean }) => (
  <FilledSvg size={size} title={title} viewBox="0 0 66.41 63.25" {...rest}>
    {filled ? (
      <path d="M21.66,40.55c.42-1.3-.04-2.71-1.14-3.51L4.82,25.64H24.22c1.37,0,2.57-.87,2.99-2.17l6-18.45,6,18.45c.42,1.3,1.62,2.17,2.99,2.17h19.4l-15.7,11.4c-1.1,.8-1.56,2.21-1.14,3.51l6,18.45-15.7-11.4c-.54-.39-1.18-.6-1.85-.6s-1.31,.21-1.85,.6l-15.7,11.4,6-18.45Z" />
    ) : null}
    <path d="M33.2,12.13l3.9,12.01c.72,2.21,2.76,3.69,5.08,3.69h12.63l-10.22,7.42c-1.88,1.36-2.66,3.76-1.94,5.97l3.9,12.01-10.22-7.42c-.92-.67-2-1.02-3.14-1.02s-2.22,.35-3.14,1.02l-10.22,7.42,3.9-12.01c.72-2.21-.06-4.61-1.94-5.97l-10.22-7.42h12.63c2.32,0,4.36-1.48,5.08-3.69l3.9-12.01m0-12.13c-.38,0-.75,.22-.9,.65l-7.19,22.14c-.13,.39-.49,.65-.9,.65H.94c-.91,0-1.29,1.17-.55,1.7l18.83,13.68c.33,.24,.47,.66,.34,1.05l-7.19,22.14c-.21,.66,.31,1.24,.9,1.24,.18,0,.37-.06,.55-.18l18.83-13.68c.16-.12,.36-.18,.55-.18s.39,.06,.55,.18l18.83,13.68c.18,.13,.37,.18,.55,.18,.59,0,1.11-.58,.9-1.24l-7.19-22.14c-.13-.39,.01-.81,.34-1.05l18.83-13.68c.74-.54,.36-1.7-.55-1.7h-23.28c-.41,0-.77-.26-.9-.65L34.1,.65c-.14-.43-.52-.65-.9-.65h0Z" />
  </FilledSvg>
);

export const ClockIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <circle cx="12" cy="13" r="7.5" />
    <path d="M12 10v3.5l2.5 1.5M9 3h6" />
  </Svg>
);

export const InfoIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 16v-3.5M12 8.5h.01" />
  </Svg>
);

export const ShieldIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <path d="M12 3.5l7 3v5.5c0 4-3 7-7 8.5-4-1.5-7-4.5-7-8.5V6.5z" />
  </Svg>
);

export const ShieldCheckIcon = (props: IconProps) => (
  <Svg weight={1.8} {...props}>
    <path d="M12 3.5l7 3v5.5c0 4-3 7-7 8.5-4-1.5-7-4.5-7-8.5V6.5z" />
    <path d="M9 12l2.2 2.2L15.5 10" />
  </Svg>
);

/** Settings: a gear, eight teeth round a hole. */
export const SettingsIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M10.38 4.98 L10.66 2.49 L13.34 2.49 L13.62 4.98 L15.82 5.89 L17.78 4.33 L19.67 6.22 L18.11 8.18 L19.02 10.38 L21.51 10.66 L21.51 13.34 L19.02 13.62 L18.11 15.82 L19.67 17.78 L17.78 19.67 L15.82 18.11 L13.62 19.02 L13.34 21.51 L10.66 21.51 L10.38 19.02 L8.18 18.11 L6.22 19.67 L4.33 17.78 L5.89 15.82 L4.98 13.62 L2.49 13.34 L2.49 10.66 L4.98 10.38 L5.89 8.18 L4.33 6.22 L6.22 4.33 L8.18 5.89 Z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);

export const ListIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M4 6h16M4 12h16M4 18h10" />
  </Svg>
);

/** Image placeholder. Drawn inside a grey box where a photo will go. */
export const ImageIcon = (props: IconProps) => (
  <Svg weight={1.6} strokeLinecap="butt" {...props}>
    <path d="M3.5 6h17v12h-17z" />
    <circle cx="9" cy="11" r="1.8" />
    <path d="M3.5 17l5.5-4.5 3.5 2.8 3-2 5 4" />
  </Svg>
);

/** Reduced version for small placeholder boxes. */
export const ImageSmallIcon = (props: IconProps) => (
  <Svg weight={1.6} strokeLinecap="butt" {...props}>
    <path d="M3.5 6h17v12h-17z" />
    <circle cx="9" cy="11" r="1.8" />
  </Svg>
);
