# Swap & Top v2: working notes for Claude

Read `docs/HANDOFF.md` first. It holds where the work stands, how the code is
laid out, the design patterns in use and what was done most recently; its
"Where we stopped" says what comes next. The backend's phases, slices and
endpoints are in `docs/architecture/backend-plan.md` ("Where it stands").
`docs/00-SUMMARY.md` and the rest of `docs/` describe the product itself.

## Where things stand (2026-11-04)

- **Built and live on `main`:** Phases 1 to 4 (everything a user and a
  store uses, on the database), apart from real Paynow payment, which
  waits on Hillary's merchant account. Every contact number shown is real
  (`apps/api/src/contact.ts`).
- **Phase 5, the Staff console:** everything planned for Trust and
  safety is built and live. Roles are only `user` or `super_admin`; staff
  are in `staff_departments` as member or leader (the column is `lead`),
  checked with `inDepartment` (`apps/api/src/staff.ts`) and
  `useInDepartment` (`apps/web/src/lib/staff.ts`). The console at
  `/staff` (sections in `apps/web/src/app/staff/sections.tsx`, shown once
  `built: true`), in Hillary's order (2026-11-03): Overview, Reports,
  Appeals, Users, Team members, Stores, Revenue, Activity log, with
  waiting counts on Reports and Appeals. Verify stores is a tab of
  Stores (`app/staff/stores/VerifyTab.tsx`; `/staff/verify` redirects
  there): Stores shows Sales its All stores and Stores to call, and Trust
  and safety leaders Verify stores (`leadersOf` in `sections.tsx`). Who may act
  on whom, what an action does and how it is undone are in
  `apps/api/src/moderation.ts`. A banned account sees only its ban and
  appeal (`BannedGate`), and the API refuses it everything else
  (`apps/api/src/app.ts`).
- **Every decision carries a note:** Approve and Clear on a report,
  warn, suspend and ban on a user, and upholding or overturning an
  appeal, and Verify and Decline on a store asking to be verified, need
  a note saying why; the button stays off until there is one
  and the API refuses without it. The note shows in the report's sheet
  ("Why"), the user's record and the Activity log.
- **All loading and every button action is on TanStack Query**
  (`apps/web/src/lib/query.tsx`; the rule is under "Working with the
  backend").
- **Staff console review with Hillary, page by page:** done for the
  Activity log, Reports, Users, Appeals, Verify stores, Team members,
  the user's appeal page and the banned page (2026-10-30), and a design
  pass on the Store console is done too. The Staff pages share one look,
  copied from the Store console's Stock page: a toolbar (search box and
  a filter pill), a count line, one white table card under a pale blue
  heading strip, pills for states, compact one line rows below a
  laptop, and the shared page buttons (`app/staff/Pager.tsx`). Keep the
  rest the same.
- **Safeguards built (2026-10-30):** the staff password (the Staff
  console asks for the account's password once a day on each device,
  giving a 12 hour pass every staff request must carry;
  `apps/api/src/staffPass.ts`) and the sealed second super admin
  (`people.sealed`). Making a super admin is **database only**, never in
  the app (Hillary's decision): steps in `docs/product/staff-console.md`.
- **Stores (2026-10-30):** a listing posted as a store is the store's,
  managed only by its current owner and staff, and not in the poster's
  My listings. Me has one "My stores" row; a free store has its own page
  (`/me/stores/{id}`). Each store's lead settings are saved per store
  and decide its Leads list (`store_lead_settings`).
- **Data requests (2026-10-30):** on a user's page, leaders can download
  their data or delete their account (`apps/api/src/routes/dataRequests.ts`).
- **Phase 6 started (live 2026-11-03):** Stores at `/staff/stores`
  (Sales; All stores and Stores to call; `apps/api/src/routes/sales.ts`)
  and Revenue at `/staff/revenue` (Finance; hand drawn SVG charts in
  `app/staff/revenue/charts.tsx`, Day to Year, compare with any period;
  `apps/api/src/routes/revenue.ts`). 2,075 test payments on "Test
  Revenue Store" are left in on purpose (removal steps in the handoff).
  The account menu shows a small staff pill that opens the console, and
  every staff table runs the top loading bar while new rows come
  (`useLoadingBar` in `apps/web/src/lib/loadingBar.ts`).
- **The Overview (live 2026-11-03):** every team member's
  first page, `/staff/overview`: a tab for each part of the team (the
  business, Trust and safety, Sales, Finance, Marketing, DevOps), each
  person getting their departments' tabs and the super admin all, each
  tab whole, and first **My overview**, the cards each person chose and
  ordered behind its gear, kept in `staff_overview_cards`
  (`apps/api/src/routes/overview.ts`; the skeleton's shape in
  `app/staff/overview/shape.ts` keeps the same lists). Phase 6 is built.
- **Phase 7, Growth (live 2026-11-03):** the Marketing section
  at `/staff/growth` (`apps/api/src/routes/growth.ts`). Visits come from
  Umami (`apps/api/src/umami.ts`), which is **not set up yet**, so they
  are sample figures and the page says so; the settings to fill later are
  in the handoff's "Waiting on the owner". We record ourselves where each
  new user came from (`people.signup_source`), searches (`search_counts`,
  by day for two months and by month for good) and, for DevOps, errors
  and slow requests on the live site (`request_issues`, two months, and
  `request_issue_months`, for good). Migration `0013` is applied.
- **Phase 7, Health (live 2026-11-03):** the DevOps section at
  `/staff/health` (`apps/api/src/routes/devops.ts`): the database's answer
  time, connections and size, the store pass check, the deploy running,
  and the last 30 days of errors and slow requests. Phase 7 is built.
- **Next** (details in the handoff's "Where we stopped"): Hillary looks
  at Growth and Health and says what to change, then picks what comes
  next (offered: a Stores export for Sales leaders, a "do not call" mark
  on stores, a payments by day chart; waiting on her: Umami with the
  final hosting, Paynow, real email and SMS).
  Business definitions are in `docs/product/staff-console.md`.
- **Dokploy (prepared 2026-11-06):** a root `Dockerfile` (one container,
  site and API, port 3000) for moving off Vercel; `APP_ENV=production`
  replaces `VERCEL_ENV` for the live check. Steps and the R2 photo plan
  are in the handoff's "Hosting on Dokploy".
- **Photos on R2 (built 2026-11-06, not committed):** listing photos and
  store logos, shrunk in the browser and checked by the API before R2
  (`apps/api/src/r2.ts`, `routes/uploads.ts`, `components/PhotoPicker.tsx`);
  the database keeps keys. Migration `0014` (stores' `logo`) is applied.
  The five `R2_...` settings must be in Vercel and Dokploy before this is
  deployed. Details in the handoff's "Photos on R2".
- **Johannesburg server (2026-11-16):** an Oracle server (the partner's
  account, 4 cores, 24 GB) with its own Dokploy at
  `sntdokploy.gretaworksdigital.com`. The project there has a `staging`
  environment (app on the `staging` branch at
  `sntstaging.gretaworksdigital.com`, with its own Postgres 17 on the
  same server) and an empty `production` one. Each environment has its
  own database: dev is the Supabase one (still shared with the live
  Vercel site until production moves), staging and production are on
  the server. Details in the handoff's "Our own server, databases and
  sign in".
- **Our own sign in (built 2026-11-16, not committed):** Better Auth in
  the API (`apps/api/src/accounts.ts`, endpoints under `/api/auth`,
  tables `auth_...`, migration `0015` applied to dev), replacing
  Supabase Auth. A sign in is a cookie the page cannot read; the browser
  side is `apps/web/src/lib/account.ts`. Settings each environment
  needs: `AUTH_SECRET`, `APP_URL` (and `RESEND_API_KEY`, `EMAIL_FROM`
  once email is set up). Real email must be set up before production.
- **Test data left in on purpose:** reports REP 2026 0014 to 0016 (0014
  and 0015 cleared by Hillary, 0016 open) and Farai D.'s ban and removed
  listing, and three test stores asking to be verified (Test Mbare
  Phones and Test Borrowdale Gadgets waiting, Test Chitungwiza
  Electronics declined; ids in the handoff). Leave them until Hillary
  says. Two test users for trying offers on localhost (2026-12-14):
  "Test Tendai" (`test.tendai@example.com`, 077 000 0201) and "Test Rudo"
  (`test.rudo@example.com`, 077 000 0202), signing in by email with the
  test password `testpass123`, each with one pending offer on every live
  listing of Hillary's (items named "Test …"). Delete them, their offers
  and their `auth_` rows when Hillary says. Never run `db:seed-activity`
  while they matter: it empties every offer.
- **Real accounts:** Hillary (super admin), Patrick and Ray are on their
  real phone numbers. Never run `db:seed` (it would put them back on test
  numbers). On the live site test numbers (077 000 0xxx) carry no staff
  powers. For scripted staff tests use Tafadzwa (0006, Trust and safety
  leader) and Rumbi (0005, member); both sign in (Tafadzwa again since
  2026-10-30). The Staff console also asks for the account's password
  once a day on each device (the staff pass, `apps/api/src/staffPass.ts`);
  Rumbi's and Tafadzwa's test password is `testpass123`. Opening a user's record as either logs a look in the
  Activity log: delete the test rows after (`staff_log` with `actor_id`
  `'u-rumbi'` or `'u-tafadzwa'`).
- **Verification documents come later** (Hillary, 2026-10-30): owners
  will upload photos of their certificate or licence and ID with the
  request; today our team calls to see them. Details in the handoff.

## Standing rules from the product owner (Hillary)

These came from repeated feedback. Follow them without being asked.

1. **Never commit or push unless asked.** The site deploys live from `main`.
   Make changes, verify them, report them as uncommitted, and wait.
2. **Never create or delete a git branch without consent.** Work on
   `dev` unless told otherwise. Three branches, each fast forwarded from
   the one before (Hillary, 2026-11-16): `dev` (all work, tested on
   localhost), then `staging` (the staging app on Dokploy, tested there),
   then `main` (production). Never commit on `staging` or `main`
   directly, and move each only when asked. **Every change goes to
   staging first and stops there until Hillary has tested it on
   staging** (2026-11-18): "push it" means up to staging, never further.
   `main` moves only when she says so after testing staging. Staging and
   production are the same environment; production is never ahead of
   staging.
3. **One dev server.** Before previewing, check port 3000
   (`lsof -iTCP:3000 -sTCP:LISTEN`). If something listens, use
   http://localhost:3000. A second `next dev` shares `apps/web/.next` and
   corrupts it. Killing or restarting the user's server needs consent.
4. **No dashes in visible text.** No em or en dashes, and no hyphenated
   words ("sign in", "signed in", not "sign-in"), in UI copy, toasts, labels,
   aria labels or mock data. Keep replies to the user dash free too.
5. **Say swap, never trade.** No "trade", "trade in" or "trading" in UI,
   hints, comments or docs: "Accept swaps", "Offer a swap", "Swap offers",
   "Swaps welcome". Code names like `tradeIn` or `/console/trade-ins` stay.
6. **Plain button labels.** Literal words ("View as a buyer", "View this
   listing"), never clever or figurative ones.
7. **Buttons, not text links.** Cancel, Back to…, Not yet and similar are
   real buttons (`variant="secondary"`, blue outline), never underlined links.
   The one exception the owner asked for: the small line at the foot of the
   sign in and sign up cards ("Don't have an account? Sign up").
8. **Forms.** Text boxes start empty with a faded "e.g." placeholder; every
   choice starts on its first option; one pale pill text box style; half
   width boxes side by side where they fit; hover states very subtle and only
   under `@media (hover: hover)`.
9. **Listings are listings.** Call posts "listings" in UI copy.
10. **Keep it simple, with as few taps as possible.** Every change to the
    interface or the system should be simple and easy to find your way
    through. Prefer one control over several, a toggle over a set of
    choices, and fewer steps to finish an action. Do only what was asked:
    no extra options, settings or rules beyond the request. When a choice is
    needed, offer the fewest options that work and start on the common one.
    If a request seems to need something complex, say so and suggest the
    simple version before building it.
11. **Leaders, not leads; users, not people.** A department's head is a
    "leader" or "departmental leader" on screen (in a pill, shortened to
    "Dpt. leader") ("Leads" means the Store
    console's customer leads). The accounts the console looks after are
    "users" (a user account and a store account are different things),
    never "people" or "person": the section is Users at `/staff/users`.
    Code names stay (`lead` in `staff_departments`, the `people` table,
    `person.view` in the log).
12. **One skeleton, then the page.** Whenever you build a skeleton or
    check how a page loads, check two things in the browser: the skeleton
    looks like the content it stands for (same parts, same sizes, so
    nothing shifts), and it shows once and then the real page replaces it
    all at once, never pieces of skeleton giving way one by one. A page
    shows its whole skeleton (its `loading.tsx`, also returned by the page
    while its main queries load) until its major parts have come; only
    small things, like a count in a tab, may fill in after. Hillary,
    2026-10-30, after Stock and Leads loaded in stages.

13. **Short words, not sentences.** Labels, headings, choices, buttons
    and hints use the fewest words that still make sense, never whole
    sentences or phrases ("Your offer", not "What you are offering";
    "From my listings", not "One of my listings"; "Contact", not "They
    can reach you on"). Hillary, 2026-12-17.

14. **Tell the user, don't grey out.** A button that sends or moves on
    (Sign in, Next, Save, Send) stays on when something is missing or
    wrong; pressed, it shows a short toast saying what to fix ("Enter
    your email and password.", "Enter the 6 digit code."). Never leave
    the user tapping a dead button with no reason. Greyed out is only
    for when nothing is wrong: nothing to save yet (Edit profile's Save
    until something changes), or while it is already working. The one
    exception kept on purpose: staff decisions stay off until there is a
    note. Hillary, 2026-12-22.

## Working with the backend

- **The database is shared** by localhost and the live site. Name test data
  "Test …", delete it when done (listings with their items and details,
  stores with their members), and run `pnpm --filter @snt/api
  db:seed-activity` after changing offers, deal checks, saved listings or
  notifications. Never run `db:seed` (it empties every table) without
  asking.
- **Secrets stay put.** The root `.env` and `apps/web/.env.local` are git
  ignored; the owner fills them. Never print or paste their values. Vercel
  has them for Production only, and Preview builds are turned off
  (Hillary, 2026-10-30), so only a push to `main` builds and deploys;
  check it with `npx vercel ls`. `turbo.json` must list any new setting,
  or the build will not see it.
- **Mock codes:** until real email and SMS are set up
  (`apps/api/src/messages.ts`) the code is 123456: for any email, to
  verify it and nothing else, and for the test phone numbers
  (077 000 0001 to 0999) only. A real number cannot sign in by code
  until SMS is set up. Off the live site a password reset link is
  written to the server's log instead of being emailed.
- **Connections:** Supabase's session pooler allows 15. One-off scripts use
  the transaction pooler (port 6543); the API keeps one pool across hot
  reloads and one connection per build worker.
- **Speed:** the database is in Ireland (eu-west-1). On Vercel the API and
  pages run in Dublin: the project's Function Region is set to Dublin
  (dub1) in Vercel's settings (the code's `preferredRegion = 'dub1'` alone
  was ignored on this plan). Live, signed in requests take about 0.6 s.
  From the owner's laptop each trip is about half a second, so local pages
  are slower than live. Keep trips few and in parallel: the
  person for a sign in is kept for 15 seconds (`personFor`), "last seen"
  is not waited for, and `loadListings` reads everything in one batch.
- **Load data with TanStack Query, never `useEffect`** (the owner's
  rule, 2026-10-29). A page reads with `useQuery` and `apiGet` (or
  `publicGet` for public data), changes with `useMutation` and `apiSend`
  (`apps/web/src/lib/query.tsx`), and shows a failure with
  `QueryProblem` (Try again) or, for a query shared by several screens,
  `meta: { toast: true }`. After a change, update the cache or refresh
  the queries it touched. Effects are only for things that are not
  loading (a listener, a timer, the browser's storage).
- **A new endpoint** goes in `apps/api/src/routes/<area>.ts` with a
  `createRoute` (so it shows in Swagger at `/api/docs`), is registered in
  `apps/api/src/app.ts`, and is called from the web app with `apiAsViewer`
  (`apps/web/src/lib/account.ts`). Pages built on the server read the API's
  own functions (`apps/web/src/lib/listings.ts`, `stores.ts`), not HTTP.
- **Migrations:** `db:generate` writes one; `db:migrate` changes the dev
  database (shared with the live Vercel site until production moves),
  so ask the owner before running it, every time. On Dokploy the site
  applies them itself as it starts (`apps/api/src/db/migrate.ts`), so
  staging's tables change on "push to staging" and production's on "go
  live".
- **Payments are test ones** until a Paynow account is set up: store passes
  and boosts record a `payments` row with provider `test`, paid at once.
  Hillary will open the Paynow merchant account later; what then needs
  doing is under "Waiting on the owner" in the handoff.
- **The Store console** opens for the store in `useConsoleTarget()`
  (`@snt/ui`), not the mock `currentStore`; its endpoints answer 402 with
  `code: 'pass'` when no pass covers now. Pages use the signed in person
  from `useSessionStore`, never the mock `currentUser`.
- **Test what you build** against the API and in the browser, then put
  the data back. For curl: sign in a test number
  (`POST /api/auth/phone-number/send-otp`, then `/phone-number/verify`
  with the code, both with an `Origin` header and a cookie jar), then
  send the cookie jar, or the `token` it answers with as a Bearer token.
  Delete the `auth_sessions` rows after.

## How the user works

Hillary dictates by voice, so messages can be cut off or misheard
("office" means "offers", "cheapo N" is "Chipo N."). When a message is
ambiguous, pick the most likely reading, do it, and say how you read it.
They review visually on a laptop and on a real phone, and will say when
something should be undone.

Show progress the way Hillary asked: a short one line status before each
step, and a checklist of the steps (`- [x]` done, `- [ ]` to do) at the
start of a job and in the final reply. Use a task list tool for it when
the session has one.

## Formatting

There is no Prettier config: never run `prettier --write` (its defaults
rewrite whole files in double quotes). Match the file by hand: single
quotes, two spaces.

## Commit flow (only when asked)

1. Check the branch (`dev`).
2. `pnpm -s typecheck`.
3. Production build in a throwaway worktree in the scratchpad, so the
   running dev server's `.next` is untouched:
   `git worktree add --detach <dir> HEAD`, rsync the working tree in
   with `--delete` (so files moved or deleted since the last commit go
   too), excluding `node_modules`, `.next`, `.git`, `.turbo`,
   `pnpm install --frozen-lockfile --prefer-offline`, `pnpm build`, then
   `git worktree remove --force <dir>`.
   The build reads the database (feed, listing and store pages are built
   ahead), so rsync the settings files in too; a build with none still
   passes, on the mock data, with warnings.
4. `git add -A` (check no `.env` file is listed), commit with a plain
   sentence subject and a short body, ending with the attribution line the
   session asks for.
5. Push `dev`. That is all, unless asked for more.
6. "Push to staging": `git checkout staging && git merge --ff-only dev`,
   push `staging`, check out `dev` again. Dokploy rebuilds the staging
   app; check it answers before saying it is there.
7. "Go live", only after Hillary has tested staging and asks for it: check
   `git merge-base --is-ancestor origin/main staging`;
   `git checkout main && git merge --ff-only staging`; push `main`;
   check out `dev` again. Dokploy rebuilds production (about five
   minutes); check https://sntprod.gretaworksdigital.com
   answers the new pages or endpoints before saying it is live.
