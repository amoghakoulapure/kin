# How to improve KIN, step by step

Do one step per pull request. A step is finished when its "Done when" line is true
and `node test/e2e.js` passes.

## Where things are
    lib/common.js      shared server, storage and service-to-service calls
    services/*.js      one file per service
    web/               the web app
    test/e2e.js        end-to-end checks
    prototype/         Work Sim, Pods and Dossier demo (open index.html in a browser)

## The loop for any feature
1. Write one sentence: who needs it and why.
2. Pick the service that owns the data.
3. Add the route. Check sign-in and group membership first.
4. Add a check to `test/e2e.js`, including one where an outsider is refused.
5. Add the screen in `web/app.js`.
6. Try it with two accounts in two browsers, and on a phone-sized window.

## Phase 1: make it safe
| Step | What to do | Done when |
|---|---|---|
| 1 | Replace `store()` with Postgres, one schema per service | Data survives restarts and two people can write at once |
| 2 | Sessions that can be revoked; logout everywhere | An old token stops working |
| 3 | Rate limits on messages and requests; use the proxy's client IP only from a trusted proxy | A flood is refused without blocking others |
| 4 | Password reset and email check | A locked-out user can get back in |
| 5 | Block, report, kick, roles | A group owner can stop abuse |
| 6 | HTTPS and a TURN server with short-lived credentials | A call works between mobile data and college Wi-Fi |

## Phase 2: join the product
| Step | What to do | Done when |
|---|---|---|
| 7 | New `sim` service: scenarios, attempts, feedback | The KIN-142 shift works for a signed-in user |
| 8 | Run student code in an isolated sandbox with time and memory limits, no network | Hidden tests run and a hostile script cannot reach the host |
| 9 | New `dossier` service: each score stores its evidence; student controls sharing | A recruiter sees only what was shared |
| 10 | Pods: skill check, matching, shared board | Three strangers can form a pod and close a ticket |

Never run submitted code inside a service process.

## Phase 3: agents
1. Collect 50 real questions from one group. Keep 10 aside for testing.
2. Teach the other 40 and count correct answers on the 10.
3. Connect a small model with `MODEL_URL` and run the same 10. Keep whichever does better.
4. Fine-tune only if examples in the prompt are not enough. Use the JSONL export, with permission from the people who wrote it.
5. Show "teach me" only to the owner, and let users see and delete what an agent logged.

## Phase 4: mobile
1. Build with Expo (React Native). Sign in with the Bearer token and keep it in secure storage.
2. Screens in order: sign in, chat list, chat, friends, tickets.
3. Add push notifications with quiet hours.
4. Add calls last. WebRTC needs a native module and a development build, not Expo Go.

## Phase 5: learn from users
Watch 5 to 10 students finish a first ticket without help. Write down where they stop.
Fix the most common stop before adding features.

## Publish on GitHub
Create an empty public repository, then inside this folder:

    git init -b main
    git add .
    git status        # confirm no .env and no data/
    git commit -m "First public version of KIN"
    git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
    git push -u origin main

Before announcing it: check the name (another app already uses "Kin"), enable private
vulnerability reporting, and check that the test run under the Actions tab is green.
