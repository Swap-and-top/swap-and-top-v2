'use client';

/**
 * An action our team took on the signed in person (GET /api/me/actions/{id}),
 * reached from its notification: what was decided and why, and a box to
 * appeal it once, in their own words (POST /api/me/actions/{id}/appeal).
 * Once appealed it shows where the appeal stands, and the outcome.
 *
 * For a banned account it is the only page there is (BannedGate), with
 * Sign out in place of Back to notifications. `waiting` while the API has
 * not yet said which ban it is. Loaded and sent through TanStack Query.
 */

import { BackButton } from '@/components/BackButton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { REPORT_REASON_LABELS, useSessionStore, type ReportReason } from '@snt/core';
import {
  AppHeader,
  Badge,
  Bone,
  Button,
  Panel,
  Screen,
  ScreenBody,
  SignInGate,
  Stack,
  type BadgeTone,
  TitleIcon,
} from '@snt/ui';
import { ApiError, apiGet, apiSend, QueryProblem } from '@/lib/query';
import styles from './page.module.css';
import { ReportIcon } from '@snt/ui/icons';

interface MyAction {
  kind: 'warning' | 'removal' | 'suspension' | 'ban';
  reason: ReportReason;
  dateLabel: string;
  listingTitle?: string;
  untilLabel?: string;
  reversed: boolean;
  appeal: { state: 'waiting' | 'upheld' | 'overturned'; statement: string; reason?: string } | null;
}

function decided(action: MyAction): string {
  switch (action.kind) {
    case 'warning':
      return 'A warning on your account';
    case 'removal':
      return `Your listing ${action.listingTitle ?? ''} was removed`;
    case 'suspension':
      return `Your account was suspended until ${action.untilLabel ?? ''}`;
    case 'ban':
      return 'Your account was banned';
  }
}

/** What was decided, as a pill, in the tones the staff's Appeals page uses. */
const KIND: Record<MyAction['kind'], { label: string; tone: BadgeTone }> = {
  warning: { label: 'Warning', tone: 'warning' },
  removal: { label: 'Listing removed', tone: 'warning' },
  suspension: { label: 'Suspended', tone: 'danger' },
  ban: { label: 'Banned', tone: 'dark' },
};

/** Where their appeal stands, as a pill. */
const STATE: Record<NonNullable<MyAction['appeal']>['state'], { label: string; tone: BadgeTone }> = {
  waiting: { label: 'Waiting', tone: 'accent' },
  upheld: { label: 'Stands', tone: 'neutral' },
  overturned: { label: 'Overturned', tone: 'success' },
};

/** Fewest characters an appeal may have, as the API asks. */
const SHORTEST = 10;

export default function AppealPage({
  id,
  banned = false,
  waiting = false,
}: {
  id?: string;
  banned?: boolean;
  waiting?: boolean;
}) {
  const signOut = useSessionStore((state) => state.signOut);
  const signedIn = useSessionStore((state) => state.signedIn);
  const [statement, setStatement] = useState('');
  const queryClient = useQueryClient();
  const key = ['me', 'action', id] as const;
  const loaded = useQuery({
    queryKey: key,
    queryFn: () => apiGet<MyAction>(`/me/actions/${encodeURIComponent(id!)}`),
    enabled: Boolean(id) && signedIn,
  });
  const action = loaded.data;
  /** Not theirs, or no such decision; or no ban to show a banned account. */
  const missing = (!id && !waiting) || (loaded.error instanceof ApiError && loaded.error.status === 404);

  const send = useMutation({
    mutationFn: () =>
      apiSend<MyAction>(`/me/actions/${encodeURIComponent(id!)}/appeal`, 'POST', { statement: statement.trim() }),
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      toast.success('Appeal sent.');
    },
    onError: (error) => toast.error(error.message),
  });

  const bottomButton = banned ? (
    <Button variant="secondary" block onClick={signOut}>
      Sign out
    </Button>
  ) : (
    <BackButton href="/notifications">Back to notifications</BackButton>
  );

  return (
    <Screen>
      <AppHeader />
      <ScreenBody>
        <SignInGate>
          <Stack gap={6}>
            <h1 className={styles.title}>
              <TitleIcon>
                <ReportIcon size={18} />
              </TitleIcon>
              {banned ? 'Your account is banned' : 'Our decision'}
            </h1>
            {missing ? (
              <>
                <Panel padded>
                  <p className={styles.lead}>
                    {banned ? 'You cannot use Swap & Top with this account.' : 'This decision is not on your account.'}
                  </p>
                </Panel>
                {banned ? (
                  <Button variant="secondary" block onClick={signOut}>
                    Sign out
                  </Button>
                ) : null}
              </>
            ) : loaded.isError ? (
              <QueryProblem error={loaded.error} onRetry={() => void loaded.refetch()} />
            ) : !action ? (
              // The same shapes as the decision and the appeal box, so
              // nothing moves when they arrive.
              <>
                <Panel padded>
                  <Stack gap={5}>
                    <Bone width={220} height={20} />
                    {/* Date and Reason. */}
                    <div className={styles.boneLines}>
                      <Bone width={120} height={12} />
                      <Bone width={200} height={12} />
                    </div>
                  </Stack>
                </Panel>
                <Panel padded>
                  <Stack gap={5}>
                    <Bone width={200} height={20} />
                    {/* "You can appeal once…", two lines on a phone. */}
                    <div className={styles.boneLines}>
                      <Bone width="80%" height={12} />
                      <Bone width="45%" height={12} className={styles.phoneOnly} />
                    </div>
                    <div className={styles.field}>
                      <Bone width={120} height={16} style={{ marginLeft: 'var(--snt-space-8)' }} />
                      <Bone height={95} shape="block" style={{ borderRadius: 22 }} />
                    </div>
                    <Bone height={36} shape="pill" />
                  </Stack>
                </Panel>
                {bottomButton}
              </>
            ) : (
              <>
                <Panel padded>
                  <Stack gap={5}>
                    <div className={styles.headingRow}>
                      <h2 className={styles.heading}>{decided(action)}</h2>
                      <Badge tone={action.reversed ? 'success' : KIND[action.kind].tone}>
                        {action.reversed ? 'Overturned' : KIND[action.kind].label}
                      </Badge>
                    </div>
                    <dl className={styles.facts}>
                      <dt>Date</dt>
                      <dd>{action.dateLabel}</dd>
                      <dt>Reason</dt>
                      <dd>{REPORT_REASON_LABELS[action.reason]}</dd>
                    </dl>
                  </Stack>
                </Panel>

                {action.appeal ? (
                  <Panel padded>
                    <Stack gap={4}>
                      <div className={styles.headingRow}>
                        <h2 className={styles.heading}>
                          {action.appeal.state === 'waiting'
                            ? 'Your appeal is with our team'
                            : action.appeal.state === 'overturned'
                              ? 'Your appeal was successful'
                              : 'The decision stands'}
                        </h2>
                        <Badge tone={STATE[action.appeal.state].tone}>{STATE[action.appeal.state].label}</Badge>
                      </div>
                      {action.appeal.reason ? <p className={styles.lead}>{action.appeal.reason}</p> : null}
                      <p className={styles.quote}>{action.appeal.statement}</p>
                      {action.appeal.state === 'waiting' ? (
                        <p className={styles.lead}>
                          Someone on our team who did not make this decision will check it within 24 to 48
                          hours. We will tell you here and by email.
                        </p>
                      ) : null}
                    </Stack>
                  </Panel>
                ) : action.reversed ? null : (
                  <Panel padded>
                    <Stack gap={5}>
                      <h2 className={styles.heading}>Think this was wrong?</h2>
                      <p className={styles.lead}>
                        You can appeal once. Someone on our team who did not make this decision looks at it.
                      </p>
                      <label className={styles.field}>
                        <span className={styles.label}>Why it was wrong</span>
                        <textarea
                          className={styles.textarea}
                          rows={4}
                          maxLength={1000}
                          placeholder="e.g. The phone is mine, and I have the receipt."
                          value={statement}
                          onChange={(event) => setStatement(event.target.value)}
                        />
                        {/* Why Send appeal is still off, until it is not. */}
                        {statement.trim().length < SHORTEST ? (
                          <span className={styles.hint}>At least {SHORTEST} characters</span>
                        ) : null}
                      </label>
                      <Button
                        size="lg"
                        block
                        loading={send.isPending}
                        onClick={() =>
                          statement.trim().length < SHORTEST
                            ? toast.error(`Write at least ${SHORTEST} characters.`)
                            : send.mutate()
                        }
                      >
                        Send appeal
                      </Button>
                    </Stack>
                  </Panel>
                )}
                {bottomButton}
              </>
            )}
          </Stack>
        </SignInGate>
      </ScreenBody>
    </Screen>
  );
}
