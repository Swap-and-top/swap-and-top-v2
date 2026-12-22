/**
 * The session: whether whoever is looking is signed in, and as whom.
 *
 * Sign in is a phone number and a one time code, through Supabase Auth. The
 * web app keeps this store in step with Supabase (see SessionRestore there):
 * `signedIn` once Supabase has a session, and `viewer` once the API has said
 * who that is (GET /api/me). Supabase remembers the session in the browser,
 * so a reload keeps them in.
 *
 * The server reads the sign in cookie and seeds each page with who is signed
 * in (SessionSeedContext), so it is drawn for them from the start. Without
 * a seed (a page outside the web app), everyone starts as a guest and
 * `restored` tells anything that acts on a signed out visitor (SignInGate)
 * to wait until the browser has looked.
 */

import * as React from 'react';
import { create } from 'zustand';
import type { Role, StaffMembership } from '../types/user';

/** The signed in person, as the API returns them. */
export interface Viewer {
  id: string;
  /** Empty for a new person until they give their name. */
  displayName: string;
  /** Their full name as they gave it, for them alone to change. */
  firstName?: string;
  surname?: string;
  /** "Avondale, Harare", once they have said where they are. */
  location?: string;
  /** Their profile photo's address; missing: their initials show. */
  photo?: string;
  phone?: string;
  phoneVerified: boolean;
  /** May post, make offers and add photos: a verified phone, or a verified
      email until SMS is set up (the API decides). */
  mayAct: boolean;
  role: Exclude<Role, 'guest'>;
  /** The departments of our own team they are in; empty for everyone else. */
  staff: StaffMembership[];
  standing: 'good' | 'warned' | 'limited' | 'suspended' | 'banned';
  /** While banned: the ban, to see it and appeal. */
  banActionId?: string;
  /** The stores they own or work for. */
  stores: {
    id: string;
    slug: string;
    name: string;
    role: 'owner' | 'staff';
    /** "10 Nov", while a store pass runs; missing for a free store. */
    paidUntil?: string;
    /** The store's own number, for its owner; missing when it uses theirs. */
    phone?: string;
    /** Verified store, and whether a request for it is waiting. */
    verified?: boolean;
    verifyPending?: boolean;
    /** Its logo's address; missing: its initials show instead. */
    logo?: string;
    /** "Avondale, Harare": where it is. */
    location?: string;
  }[];
}

interface SessionState {
  signedIn: boolean;
  /** Who is signed in, once the API has answered. */
  viewer: Viewer | null;
  /** The API could not say who is signed in (the last time it was asked). */
  viewerFailed: boolean;
  /**
   * When they last signed out, if they did. A page for account holders tells
   * a visitor who has just signed out (sent home) from one who arrived signed
   * out (sent to sign in).
   */
  signedOutAt: number | null;
  /** Whether the browser has looked for a remembered sign in yet. */
  restored: boolean;
  /** Ends the session. The web app connects this to Supabase. */
  signOut: () => void;
}

const sessionStore = create<SessionState>()((set) => ({
  signedIn: false,
  viewer: null,
  viewerFailed: false,
  signedOutAt: null,
  restored: false,
  signOut: () => set({ signedIn: false, viewer: null, signedOutAt: Date.now() }),
}));

/**
 * Who the server found signed in for this request (the web app's layout
 * reads the sign in cookie), so a page is drawn for them from the start,
 * never as a guest first. Given through React, one request at a time: the
 * store itself is shared by every request on the server and is never set
 * there, so one person's details cannot reach another's page.
 */
export type SessionSeed = Pick<SessionState, 'signedIn' | 'viewer' | 'restored'>;
// Only made where React has contexts: server only code (pages built on the
// server, the API) also loads this package and never reads it.
export const SessionSeedContext =
  typeof React.createContext === 'function' ? React.createContext<SessionSeed | null>(null) : null;

/** Whether the browser's store has taken the server's seed (seedSession). */
let seeded = false;

/**
 * In the browser, before any part of the page is drawn: the store starts
 * from the seed, so every part, however late it appears, reads the same.
 * Once only; the store keeps it up to date from then on.
 */
export function seedSession(seed: SessionSeed): void {
  if (seeded) return;
  seeded = true;
  sessionStore.setState(seed);
}

const whole = (state: SessionState) => state;

/**
 * The session, read in a component as any zustand store is. Drawing on the
 * server, and as the browser first takes over that drawing, it answers from
 * the seed the server gave for this request (on the server the store
 * itself is shared, and stays a guest's); after that, from the store.
 */
function useSession(): SessionState;
function useSession<T>(selector: (state: SessionState) => T): T;
function useSession<T>(selector: (state: SessionState) => T = whole as never): T {
  const seed = SessionSeedContext ? React.useContext(SessionSeedContext) : null;
  const asDrawn = React.useMemo(
    () => (seed ? { ...sessionStore.getState(), ...seed } : null),
    [seed],
  );
  return React.useSyncExternalStore(
    sessionStore.subscribe,
    () => selector(sessionStore.getState()),
    () => selector(asDrawn ?? sessionStore.getState()),
  );
}

export const useSessionStore = Object.assign(useSession, {
  getState: sessionStore.getState,
  setState: sessionStore.setState,
  subscribe: sessionStore.subscribe,
  getInitialState: sessionStore.getInitialState,
});

/** The name to show for them; a new person has not given theirs yet. */
export const viewerName = (viewer: Viewer): string => viewer.displayName || 'New member';

/** The signed in person's id, or undefined for a guest. For use in a component. */
export function useViewerId(): string | undefined {
  return useSessionStore((state) => state.viewer?.id);
}

/**
 * Whether the signed in person runs this listing, so it shows as theirs: a
 * personal one they posted, or one posted as a store they are in now (not
 * one they posted for a store they have since left).
 */
export function useOwnsListing(listing: { ownerId: string; storeId?: string }): boolean {
  return useSessionStore((state) => {
    const viewer = state.viewer;
    if (!viewer) return false;
    return listing.storeId
      ? viewer.stores.some((store) => store.id === listing.storeId)
      : viewer.id === listing.ownerId;
  });
}

/** The same, outside a component. */
export function viewerId(): string | undefined {
  return useSessionStore.getState().viewer?.id;
}

/**
 * A request to sign in, raised from anywhere a guest tries something that
 * needs an account. The app shows one sign-in sheet for all of them (see
 * SignInHost in @snt/ui); `then` runs once they are in, so the thing they
 * were doing carries on rather than being lost.
 */
interface SignInPrompt {
  /** Why an account is needed here, in a sentence. */
  reason: string;
  then?: () => void;
}

interface SignInPromptState {
  prompt: SignInPrompt | null;
  ask: (prompt: SignInPrompt) => void;
  close: () => void;
}

export const useSignInPromptStore = create<SignInPromptState>((set) => ({
  prompt: null,
  ask: (prompt) => set({ prompt }),
  close: () => set({ prompt: null }),
}));

/**
 * Runs `action` if the visitor is signed in; otherwise asks them to sign in,
 * saying why, and runs it once they have.
 */
export function requireSignIn(reason: string, action: () => void): void {
  if (useSessionStore.getState().signedIn) {
    action();
    return;
  }
  useSignInPromptStore.getState().ask({ reason, then: action });
}

/**
 * A request to verify a phone, raised where a signed in person without a
 * verified phone tries what needs one: posting, making an offer. The web app
 * shows one sheet for all of them (VerifyPhoneHost); `then` runs once the
 * phone is verified, so what they were doing carries on.
 */
interface PhonePrompt {
  /** Why a phone is needed here, in a sentence. */
  reason: string;
  then?: () => void;
}

interface PhonePromptState {
  prompt: PhonePrompt | null;
  ask: (prompt: PhonePrompt) => void;
  close: () => void;
}

export const usePhonePromptStore = create<PhonePromptState>((set) => ({
  prompt: null,
  ask: (prompt) => set({ prompt }),
  close: () => set({ prompt: null }),
}));

/** Whether the signed in person may post and make offers. */
export function hasVerifiedPhone(): boolean {
  const { viewer } = useSessionStore.getState();
  // Still loading who they are: let it through rather than ask twice.
  return viewer ? viewer.mayAct : true;
}

/**
 * Runs `action` for someone signed in with a verified phone. A guest is
 * asked to sign in first (`signIn`); someone without a verified phone is
 * asked to verify it (`phone`). Either way the action runs once they have.
 */
export function requireVerifiedPhone(
  reasons: { signIn: string; phone: string },
  action: () => void,
): void {
  const withPhone = () => {
    if (hasVerifiedPhone()) action();
    else usePhonePromptStore.getState().ask({ reason: reasons.phone, then: action });
  };
  requireSignIn(reasons.signIn, withPhone);
}
