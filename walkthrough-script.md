# Flowlet - walkthrough video script

**For:** Siva, recording the video himself, this evening (28 Nov 2026).
**How to use it:** read the **SAY** lines out loud, do the **DO** step while you say them.
Your screen will look like the pictures, but your flow id, run ids, secret
and times will be different from mine - that is fine, nothing here depends
on my values. 491 words of talking - about 3½ minutes of speaking, about
4 minutes with the clicks and pauses.

## Before you press record

1. In a terminal, from the repo root:
   ```bash
   cp .env.example .env   # only if .env does not exist yet
   docker compose up -d   # MongoDB and PostgreSQL
   bun install
   bun run migrate
   bun run dev            # backend on http://localhost:4000, web on http://localhost:3000
   ```
   Check it is up: `curl localhost:4000/health` answers
   `{"status":"ok","service":"flowlet","version":"0.1.0"}`, and
   `curl localhost:4000/health/db` answers
   `{"status":"ok","postgres":"ok","mongo":"ok"}`.
2. Open a second terminal for the curl commands below.
3. Open the browser at `http://localhost:3000/flows` - it starts empty.
4. Open your editor at `backend/src/routes/hooks.ts`,
   `backend/src/engine.ts`, `backend/src/db/flows.ts`,
   `backend/src/db/runs.ts`.
5. Keep this script open on your phone or a second screen.

---

## Beat 1 - Intro (about 20 seconds)

**On screen:** the empty flows list.

![Flows list - empty to start](preview/flows-desktop.png)

**DO:** show the empty `/flows` page.

**SAY:**
> Hi, I'm Sivasai Boggu. This is Flowlet, a small webhook automation
> service I built for the Octaviaflow take-home. You make a flow, another
> system sends an event to its webhook URL, Flowlet checks it's genuine,
> runs the steps in order, and records the run. Let me show you.

---

## Beat 2 - Create the flow (about 30 seconds)

**On screen:** the new-flow form, then the flow page.

![New flow form](preview/flows-new.png)

**DO:** click **New flow**. Type the name `High value orders`.
Add three steps: (1) filter, field `order.amount`, operator
`greater than (gt)`, value `1000`; (2) transform, mapping
`orderId` to `order.id`, `total` to `order.amount`, `email` to
`order.customer.email`; (3) http_request, POST to
`http://localhost:4000/api/mock/receiver`. Click **Create flow**.

**SAY:**
> This is the demo flow: high value orders. Step one keeps orders over a
> thousand. Step two reshapes the order into three fields - order id,
> total, email. Step three posts them to another system.

**On screen:** the flow page, with the webhook URL and the secret.

![Flow page - webhook URL, hidden secret, summary, run history](preview/flow-detail.png)

**DO:** point at the webhook URL, then at the secret. Do **not** click
Show - the secret stays hidden on screen, and that is the point.

**SAY:**
> The flow got its webhook URL, and the server generated this secret.
> I never type it - the page hides it until I ask.

---

## Beat 3 - Send the event (about 25 seconds)

**On screen:** the terminal.

**DO:** in the second terminal, run the curl example from the flow page
(Copy curl example, paste, run). The order amount is 4999.

```bash
BODY='{"event":"order.created","order":{"id":"ORD-1042","amount":4999,"currency":"INR","customer":{"name":"Asha Rao","email":"asha@example.com"}}}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$SECRET" | awk '{print $NF}')
curl -i -X POST "http://localhost:4000/api/hooks/$FLOW_ID" \
  -H "Content-Type: application/json" \
  -H "X-Flowlet-Signature: sha256=$SIG" \
  -d "$BODY"
```

**SAY:**
> The signature is HMAC-SHA256 of the raw body, keyed by the secret.
> That is how Flowlet knows the event is genuine. The answer is 200,
> with a run id and a status of success.

**DO:** back in the browser, refresh the flow page. The run is in the
history now and the summary reads 1 total, 1 success. Click the run.

**SAY:**
> And there it is - one run, success. Same event, amount 500 - filtered.
> Watch what that means on the timeline.

**DO:** send the same event once more with the amount changed to 500.
Refresh the flow page: a second run appears, filtered.

---

## Beat 4 - The run timeline (about 30 seconds)

**On screen:** the run page for the success run.

![Run timeline - the 4999 order, step by step](preview/run-timeline.png)

**DO:** scroll slowly through the three steps.

**SAY:**
> Step one: 4999 is more than 1000, so matched is true. Step two: the
> order becomes three fields - order id, total, email. Step three: those
> fields go to the mock receiver, 200 back. Fifty milliseconds, start to
> finish.

**DO:** go back to the flow page and open the filtered run.

**SAY:**
> The 500 order fails the filter - the run stops as filtered, the rest
> are skipped, nothing is posted.

---

## Beat 5 - The code (about 45 seconds)

**On screen:** your editor. No screenshot here - you are showing the
files live.

**DO:** open `backend/src/routes/hooks.ts`.

**SAY:**
> A webhook lands here. Checks in order: flow exists, or 404. Signature,
> or 401 - no run recorded. Valid JSON, or 400. Flow enabled, or 409. Then
> the steps run.

**DO:** open `backend/src/engine.ts`, first `verifySignature`, then
`runSteps`.

**SAY:**
> The signature is HMAC-SHA256 over the raw bytes, compared timing-safe.
> Steps run in order, in the request - no queue. A failed filter stops the
> run as filtered. Only transform changes the data. The http request times
> out after five seconds.

**DO:** open `backend/src/db/flows.ts`, `backend/src/db/runs.ts`, and
`backend/migrations/0001_init.sql`.

**SAY:**
> Flows live in MongoDB - a flow is a document with a variable shape.
> Runs live in PostgreSQL - one run, many step rows, stats from one SQL
> query. The flow list never returns the steps or the secret.

---

## Beat 6 - The five questions (about 45 seconds)

**On screen:** stay in the editor, on `backend/migrations/0001_init.sql`
for the first two, then back to the flow page.

**SAY:**
> Five questions from the brief. One: flows fit MongoDB, runs fit
> PostgreSQL - I wouldn't choose differently. Two: MongoDB indexes
> createdAt descending, for the newest-first list; PostgreSQL indexes flow
> id plus started time, for the run list, and run id plus position, for one
> run's steps. Three: the same event twice runs twice - no dedup, that
> extra wasn't built. Four: deleting a flow keeps the runs - they're the
> audit trail, and each run snapshots the flow name. Five: at a hundred
> events a second, the request path breaks first - steps run in the
> request, so I'd move execution to a worker queue.

---

## Beat 7 - Tests (about 15 seconds)

**On screen:** the terminal.

**DO:** run `bun test` and let the output scroll.

**SAY:**
> Forty-three tests, all passing - filter operators, transform mapping,
> signature checks, and API tests that call the real endpoints, including
> this exact order, end to end.

---

## Beat 8 - Outro (about 15 seconds)

**On screen:** the flows list.

![Flows list on a phone](preview/flows-mobile.png)

**SAY:**
> That's Flowlet. The code is at github.com/sivasaiboggu/flowlet - about
> five and three-quarter hours of work, and the README has the full
> write-up, including what I didn't build. Thanks for watching.

**DO:** stop recording. Send the video to hr@octaviaflow.com in the same
email thread as your 28 November message.

---

## Timing

| Beat | What | Approx. |
|---|---|---|
| 1 | Intro | 20 s |
| 2 | Create the flow | 30 s |
| 3 | Send the event | 25 s |
| 4 | Run timeline | 30 s |
| 5 | Code walkthrough | 45 s |
| 6 | Five questions | 45 s |
| 7 | Tests | 15 s |
| 8 | Outro | 15 s |
| | **Total speaking** | **about 3½ minutes (~4 min with clicks/pauses)** |

## What is not in the video (say it only if asked)

- No duplicate-event handling: the same event twice makes two runs.
- No retries on a failed http_request step.
- No live run list: new runs appear after a refresh (sending a test
  event from the flow page refreshes the summary and history at once).
- No deployed public URL: the app runs locally for this recording
  (backend 4000, web 3000). The deployed version is an optional extra
  in the brief, not part of this video.
