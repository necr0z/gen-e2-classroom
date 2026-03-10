# Workshop Collab — Implementation Plan

> North star document for Claude Code sessions. Lives in the project root — no need to paste manually.

---

## What We're Building

A VS Code extension called `workshop-collab` that enables multiplayer collaborative sessions for in-person coding workshops. All participants connect to a shared room via a room code. A teacher role has elevated controls over all student screens.

---

## Constraints

- All participants use GitHub Codespaces (vscode-server in a Docker container)
- Extension connects outbound to a hosted Node.js Socket.io server
- No iframe, no separate app — everything lives inside VS Code
- Copilot and MCP continue working normally (we don't touch them)
- No Elixir/Phoenix — Node.js only

---

## Known Limitations (MVP)

- **Bandwidth**: full `fileContent` is broadcast every ~1 second — can be heavy for large files. Diffing or throttling is a future improvement.
- **No auth**: anyone with the server URL + room code can join. Acceptable for controlled workshop environments, not for public use.

---

## Architecture

```
Each Codespace (student/teacher)
  └── workshop-collab VS Code Extension
       ├── Connects to Workshop Server via Socket.io (WSS)
       ├── Broadcasts own file state every ~1 second
       ├── Receives peer states
       ├── Sidebar Webview: participant rectangle strip
       └── Listens for teacher commands

Workshop Server (Node.js, hosted on Railway/Fly.io or ngrok for testing)
  ├── Socket.io: room management, presence, command relay
  └── Yjs + y-websocket: document state sync for live previews
```

---

## Key Dependencies

| Package | Used in | Purpose |
|---|---|---|
| `socket.io` | server | Room management, event relay |
| `socket.io-client` | extension | Connect to server from VS Code |
| `yjs` | server + extension | CRDT document state |
| `y-websocket` | server | Yjs WebSocket provider |
| `@types/vscode` | extension | VS Code API types |
| `typescript` | extension | Build toolchain |
| `esbuild` | extension | Bundle extension + webview |

---

## Roles

### Teacher
- Sees all student rectangles in sidebar
- Can lock all students (forces read-only on their editors)
- Can unlock all students
- Can spotlight own screen (pushes teacher's file to all as read-only tab)
- Can spotlight a student's screen (pushes that student's file to everyone)
- Toast notifications sent to all participants on each action

### Student
- Sees all peer rectangles in sidebar
- Can click any rectangle → expands to full read-only Monaco view
- Can copy code from any peer view
- Cannot edit peer views
- Receives lock/unlock/spotlight commands from teacher

---

## Joining a Session (Jackbox/Among Us style)

1. Teacher runs server (ngrok for testing, Railway/Fly.io for real workshops)
2. Server generates a 4–6 character room code e.g. `XKCD42`
3. Teacher shares room code with students verbally or on screen
4. Each student opens VS Code, runs command: `Workshop: Join Room`
5. Extension asks: server URL, room code, display name, role
6. Everyone is now in the same room

---

## Data Shapes

### State broadcast (each client, every ~1 second)
```json
{
  "userId": "glen",
  "displayName": "Glen",
  "role": "teacher",
  "activeFile": "src/App.imba",
  "fileContent": "current file text...",
  "cursorLine": 12,
  "timestamp": 1234567890
}
```

### Teacher commands
```json
{ "command": "lock_all" }
{ "command": "unlock_all" }
{ "command": "spotlight_teacher" }
{ "command": "spotlight_student", "targetUserId": "maya" }
```

### Toast notifications (auto-generated on command receipt)
| Command | Toast |
|---|---|
| lock_all | 🔒 Teacher has locked all screens |
| unlock_all | 🔓 Screens unlocked |
| spotlight_teacher | 👀 Focusing on Teacher's screen |
| spotlight_student | 👀 Focusing on Maya's screen |

---

## File Structure

```
workshop-collab/
├── package.json
├── tsconfig.json
├── server/
│   └── index.js              ← standalone Node.js Socket.io + Yjs server
├── src/
│   ├── extension.ts          ← activate(), register commands
│   ├── socketClient.ts       ← Socket.io connection, join room
│   ├── broadcaster.ts        ← watches active editor, emits state every 1s
│   ├── lockManager.ts        ← handles lock/unlock, sets editor readOnly
│   ├── spotlightManager.ts   ← opens peer file as read-only tab
│   └── panel/
│       ├── WorkshopPanel.ts  ← VS Code Webview panel registration
│       └── webview/
│           ├── index.html
│           ├── main.js       ← participant strip UI logic
│           └── style.css
```

---

## Dev Setup

### Running the extension locally
1. Open this repo in VS Code
2. Run `npm install` in root
3. Press `F5` → launches an Extension Development Host (a second VS Code window with the extension loaded)
4. Use the Command Palette (`Cmd+Shift+P`) to run `Workshop: Join Room`

### Running the server locally
```bash
cd server
node index.js
# or with nodemon for auto-reload:
npx nodemon index.js
```

### Testing with ngrok (two local windows or two Codespaces)
```bash
ngrok http 3000
# copy the https URL → use as server URL when joining room
```

---

## Build Sequence

### Session 1 — Server + Scaffold [x]
**Goal:** Node.js server runs locally. Handles `join_room`, `leave_room`, relays state broadcasts between clients. Extension project is scaffolded with `package.json`, `tsconfig.json`, and an `activate()` stub that logs to the console. Verify server works with a simple test client script.

### Session 2 — Join Room + Connection [x]
**Goal:** `Workshop: Join Room` command prompts for server URL, room code, display name, and role. Extension connects to the running server via Socket.io. Status bar shows connection status and room code.

### Session 3 — Broadcasting [x]
**Goal:** Client broadcaster watches the active editor and emits state (file content, cursor line, active file) to the server every ~1 second. Server relays to all peers in the room.

### Session 4 — Webview Panel (Participant Strip) [x]
**Goal:** Sidebar panel opens, shows participant names and roles as rectangles. Updates live when people join or leave.

### Session 5 — Live Code Previews in Rectangles [~]
**Goal:** ~~Monaco Editor~~ Dropped — plain monospace preview already built in Session 4. Code snippets update live from peer_state. Syntax highlighting deferred to expanded view.

### Session 6 — Click to Expand [x]
**Goal:** Clicking a rectangle opens a full read-only tab of that peer's current file. Stays live as they type.

### Session 7 — Teacher Commands [x]
**Goal:** Teacher panel shows command buttons. Lock/unlock, spotlight self, spotlight student all work. Toast notifications fire on all clients.

### Session 8 — Codespaces + ngrok Testing [x]
**Goal:** Package the extension as a `.vsix`. Document the full in-person workshop deployment flow with Codespaces + ngrok.

#### Key insight
Even when participants are physically in the same room, each person's Codespace runs on GitHub's cloud servers — not on their laptop. So "localhost" from inside a Codespace means GitHub's server, not the trainer's machine. The server must be publicly reachable.

#### Deployment flow (in-person workshop)

**Trainer (once, before the workshop):**
```bash
# 1. Start the server
cd server && node index.js

# 2. Expose it publicly via ngrok
ngrok http 3000
# → copy the https URL e.g. https://abc123.ngrok-free.app
```

**Participants (each person):**
1. Open their project repo in GitHub Codespaces
2. Install the extension: `Extensions panel → ⋯ → Install from VSIX → workshop-collab-0.0.1.vsix`
   - Or trainer shares the `.vsix` file directly (it's 63KB)
3. `Cmd+Shift+P` → `Workshop: Join Room`
4. Enter: server URL (`https://abc123.ngrok-free.app`), room code, display name, role

#### Packaging the extension
```bash
npm run package
# → generates workshop-collab-0.0.1.vsix (63KB)
# Share this file with participants before the workshop
```

#### Future: skip manual install with devcontainer.json
Once published to the VS Code Marketplace, add to any project's `.devcontainer/devcontainer.json`:
```json
{
  "customizations": {
    "vscode": {
      "extensions": ["palo-it.workshop-collab"]
    }
  }
}
```
Codespace spins up → extension is already there, no manual install needed.

#### For production workshops: deploy the server
```bash
# Railway (auto-detects Node.js, no config needed)
# Push the server/ folder, set PORT env var, done.
railway up
```

---

## Session Status

| Session | Title | Status |
|---|---|---|
| 1 | Server + Scaffold | [x] Done |
| 2 | Join Room + Connection | [x] Done |
| 3 | Broadcasting | [x] Done |
| 4 | Webview Panel | [x] Done |
| 5 | Live Code Previews | [~] Folded into Session 4 |
| 6 | Click to Expand | [x] Done |
| 7 | Teacher Commands | [x] Done |
| 8 | Codespaces + ngrok Testing | [x] Done |

---

## Reference Links

- GitHub Codespaces deep dive: https://docs.github.com/en/codespaces/about-codespaces/deep-dive
- VS Code Extension API (Remote/Codespaces): https://code.visualstudio.com/api/advanced-topics/remote-extensions
- Yjs docs: https://docs.yjs.dev
- y-websocket: https://github.com/yjs/y-websocket
- Socket.io docs: https://socket.io/docs/v4
- Monaco Editor: https://microsoft.github.io/monaco-editor
- VS Code Webview API: https://code.visualstudio.com/api/extension-guides/webview
