# KIN: groups, chat, calls, agents, plugins, tickets and sprints

## Run it
Needs Node 22. No packages to install.

    node run-all.js          # then open http://localhost:8080
    node test/e2e.js         # 25 end-to-end checks (stop run-all first)

With Docker: copy `.env.example` to `.env`, set both secrets, `docker compose up --build`.
The Docker setup has not been run yet.

## Services
| Service | Port | Job |
|---|---|---|
| gateway | 8080 | Web app, sign-in check, routing (the only public door) |
| auth | 4001 | Usernames, passwords, login tokens |
| social | 4002 | Friend requests and connections |
| chat | 4003 | Groups, channels, direct messages, live updates |
| calls | 4004 | Voice, video and screen-share setup (up to 6 people) |
| agents | 4005 | Per-group agents: answers and tracking |
| plugins | 4006 | Slash-command plugins |
| work | 4007 | Tickets, comments, subtasks, sprints |
| sample-plugin | 4100 | Example plugin: /poll and /standup |

## Agents and small models
Built-in mode needs no model: it matches a question to the examples you taught.
For a small model, run any OpenAI-compatible server (for example Ollama) and start with

    MODEL_URL=http://127.0.0.1:11434/v1 node run-all.js

Then set the agent's mode to "Small model" and enter the model name.
Teaching adds examples to the prompt. It does not change model weights. To fine-tune, use
"Copy training data" (JSONL chat format) with your fine-tuning tool.
Agents only see messages that start with @their-name. Model mode has not been tested with a real model.

## Writing a plugin
A plugin receives a POST with `{groupId, channelId, user, args, at}` and returns `{"text": "..."}`.
Verify `x-kin-signature`: HMAC-SHA256 of the raw body using the secret returned at install.
Add the plugin's host:port to `PLUGIN_ALLOWED_HOSTS`. Custom plugins are installed through
`POST /api/plugins/group/:groupId` with `{name, command, url}` (the web app only installs the two samples).

## Before real users
- Put HTTPS in front (calls need it anywhere except localhost).
- Add a TURN server, or calls will fail on many mobile and college networks.
- Replace the JSON files with a database; run one copy of each service only.
- Missing: password reset, email check, block/kick/ban, roles, file uploads, notifications,
  message edit/delete, moderation, age and privacy controls.
- Login tokens last 7 days and cannot be revoked yet.
- Android and iOS apps are not built. The gateway accepts `Authorization: Bearer <token>` for them.
- The Work Sim, Pods matching and Dossier from the prototype are not moved into these services yet.
