/**
 * @snt/ui — the web component library.
 *
 * Web-only: these use DOM elements and CSS Modules, neither of which React
 * Native can consume. Anything a future native app also needs — types, stores,
 * tokens, mock data — lives in `@snt/core`.
 *
 * ── How this is organised ──────────────────────────────────────────────────
 *  primitives/  the small pieces: buttons, chips, badges, fields, panels
 *  cards/       the four listing cards plus their compact forms
 *  layout/      screen scaffolding, headers, navigation, the console shell
 *  icons/       inline SVG icons, one per glyph
 *  styles/      tokens.css and reset.css, imported once by the app
 *
 * Every component keeps its CSS next to it as a `.module.css` file, so a change
 * to one screen cannot leak into another.
 */

/* --- primitives ---------------------------------------------------------- */
export { Badge, CountBadge, StatusBadge } from './primitives/Badge';
export type { BadgeProps, BadgeTone } from './primitives/Badge';

export { Button, ButtonLink } from './primitives/Button';
export type {
  ButtonProps,
  ButtonLinkProps,
  ButtonSize,
  ButtonVariant,
} from './primitives/Button';

export { Chip, ChipRow, ChipWrap } from './primitives/Chip';
export type { ChipProps, ChipTone } from './primitives/Chip';

export {
  CheckboxField,
  Field,
  FieldRow,
  Segmented,
} from './primitives/Field';
export type { FieldProps, SegmentedOption } from './primitives/Field';

export { ConsoleEntryRow, ListGroup, ListRow } from './primitives/ListRow';

export {
  ImageCarousel,
  PhotoGallery,
  PhotoThumb,
} from './primitives/PhotoGallery';
export type { PhotoTone } from './primitives/PhotoGallery';

export {
  Avatar,
  ImagePlaceholder,
  StoreMark,
  firstPhoto,
  listingPhoto,
} from './primitives/Placeholder';
export type { ImagePlaceholderProps } from './primitives/Placeholder';

export {
  SpecGrid,
  specParts,
  specRowsFor,
  specFieldsFor,
  withUnit,
  type SpecField,
  specSummary,
} from './primitives/SpecGrid';
export type { SpecRow } from './primitives/SpecGrid';

export { StatStrip, StatStripSkeleton } from './primitives/StatStrip';
export type { Stat } from './primitives/StatStrip';

export { Divider, Panel, Section, Stack } from './primitives/Surface';
export type { StackGap } from './primitives/Surface';

export {
  Body,
  Caption,
  CashAmount,
  Eyebrow,
  ItemName,
  Meta,
  Note,
  PageHeading,
  Price,
  ScreenTitle,
  TitleIcon,
} from './primitives/Text';

export {
  ConfirmedDealsBadge,
  VerifiedStoreBadge,
} from './primitives/Trust';
export type { TrustSize } from './primitives/Trust';

/* --- cards --------------------------------------------------------------- */
export {
  CompactListingRow,
  CompactListingRowSkeleton,
  GridCard,
  GridCardList,
  GridCardListSkeleton,
} from './cards/CompactCards';
export { PosterRow, StoreRow } from './cards/IdentityRow';
export {
  LeadCard,
  LeadLabel,
  LeadTradeIn,
  leadAlertLine,
  leadFacts,
} from './cards/LeadCard';
export { CardActions } from './cards/CardActions';
export { SellerIcon } from './cards/SellerIcon';
export { ListingCard } from './cards/ListingCard';
export { CardBand } from './cards/CardBand';
export { useWishlist } from './cards/useWishlist';
export {
  FacebookMark,
  GoogleMark,
  SignInGate,
  SignInHost,
} from './auth/SignIn';
export { GOOGLE_CHANNEL, startGoogleSignIn, type GoogleResult } from './auth/google';
export { EyeClosed, EyeOpen } from './primitives/PasswordEye';
export { Sheet, useCloseSheet } from './primitives/Sheet';
export { NotificationBell } from './layout/NotificationBell';
export { NotificationList, useMarkAllRead } from './layout/NotificationList';
export { MessagesPreviewContext } from './layout/MessagesMenu';
export { MessagesButton } from './layout/MessagesButton';
export { AppToaster } from './primitives/AppToaster';
export { Img, type ImgProps } from './primitives/Img';
export { Spinner } from './primitives/Spinner';
export { shareLink } from './primitives/shareLink';
export { ActionMenu, type MenuAction } from './primitives/ActionMenu';
export { PAGE_LOAD_START, startPageLoad } from './pageLoad';
export {
  Bone,
  SaleCardSkeleton,
  SwapCardSkeleton,
  WantedCardSkeleton,
} from './primitives/Skeleton';
export { Dropdown, type DropdownOption } from './primitives/Dropdown';
export { TickTile } from './primitives/TickTile';
export { POST_STEPS, StepBar, type Step } from './layout/StepBar';
export {
  ContactWayList,
  ContactWayRow,
  WAY_META,
  WAY_ORDER,
  waysOffered,
} from './contact/ContactWays';
export { Footer } from './layout/Footer';
export { OfferButton } from './offers/OfferButton';
export { OfferCard, OfferCardSkeleton } from './offers/OfferCard';
export { cashLine, OFFER_STATE_LABELS } from './offers/offerWords';
export { OffersMade, OffersReceived } from './offers/OfferLists';
export { SaleCard } from './cards/SaleCard';
export type { SaleCardProps } from './cards/SaleCard';
export { SwapCard, SwapTiles } from './cards/SwapCard';
export type { SwapSide } from './cards/SwapCard';
export { WantedCard } from './cards/WantedCard';

/* --- layout -------------------------------------------------------------- */
export { BottomNav } from './layout/BottomNav';
export { ConsoleLeadCountContext, ConsoleTargetContext, useConsoleTarget } from './layout/ConsoleTarget';
export { StaffHomeContext, useStaffHomeHref } from './layout/StaffHome';
export { HeaderSearchContext } from './layout/HeaderSearch';
export { ConsoleShell } from './layout/ConsoleShell';
export { StaffShell, type StaffSection } from './layout/StaffShell';
export {
  AppHeader,
  HeaderIconButton,
  ScreenHeader,
  StepHeader,
} from './layout/Headers';
export { Logo } from './layout/Logo';
export {
  Band,
  EmptyState,
  Screen,
  ScreenBody,
  ListingActions,
  ScreenFooter,
} from './layout/Screen';
export { Tabs, TabsSkeleton } from './layout/Tabs';
export type { TabItem } from './layout/Tabs';

/* --- helpers ------------------------------------------------------------- */
export { monthYear, replyLabel, replyShort, swapTerms } from './format';
export type { SwapTerms } from './format';
export { useSignInToPost } from './layout/PostButton';
