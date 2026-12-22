/**
 * Settings is on My profile now, under the profile (Hillary, 2026-12-22):
 * its old address goes there.
 */

import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/me');
}
