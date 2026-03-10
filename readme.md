# Workshop Collab

A VS Code extension for live coding workshops. Teachers can view any student's active file in real time, lock/unlock editing, and spotlight a student's work — all without leaving VS Code.

> **Author**: Glen Chen
> **Status**: Local development / prototype — not yet published to the VS Code Marketplace

---

## How it works

```
[Student A VSCode] ─┐
[Student B VSCode] ─┼──► [Relay Server] ◄──► [Teacher VSCode]
[Student C VSCode] ─┘
```

Every participant connects to a shared relay server using a room code. Each person broadcasts their active file content and cursor position every second. The teacher's sidebar panel shows all connected students — click any name to open their file as a live read-only tab beside your own editor.

### Features

- Live file broadcast (updates every second)
- Teacher sidebar showing all connected participants
- Click a student's name → opens their file in a read-only side tab, updates as they type
- Lock all student editors (teacher command)
- Unlock all student editors
- Spotlight teacher or a specific student to everyone in the room
- Room codes for session isolation (e.g. `XKCD42`)
- Status bar shows room code and participant count

---

## Project structure

```
workshop-collab/
├── src/                      # Extension source (TypeScript)
│   ├── extension.ts          # Entry point, command registration
│   ├── broadcaster.ts        # Broadcasts active file every 1s via socket
│   ├── socketClient.ts       # socket.io client wrapper
│   ├── peerDocument.ts       # Virtual read-only tabs for peer files
│   ├── lockManager.ts        # Student editor lock/unlock
│   └── panel/
│       └── WorkshopPanel.ts  # Sidebar webview (participant list + controls)
├── server/                   # Relay server (Node.js + socket.io)
│   └── index.js
├── dist/                     # Compiled extension output
└── workshop-collab-0.0.1.vsix  # Packaged extension (ready to install)
```

---

## Setup

### 1. Run the relay server

The relay server must be running and reachable by all participants.

```bash
cd server
npm install
npm start
# Listening on http://localhost:3000
```

To use across machines or the internet, deploy `server/` to any Node.js host (Railway, Render, Fly.io, etc.) and use the public URL instead.

### 2. Install the extension

**From the packaged `.vsix`**
1. Open VS Code
2. Go to the Extensions panel (`Cmd+Shift+X` / `Ctrl+Shift+X`)
3. Click the `···` menu → **Install from VSIX...**
4. Select `workshop-collab-0.0.1.vsix`

**Build from source**
```bash
npm install
npm run package   # produces workshop-collab-0.0.1.vsix
```
Then install the `.vsix` as above.

---

## Usage

### Joining a session

1. Open the Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`)
2. Run **Workshop: Join Room**
3. Fill in the prompts:
   - **Server URL** — e.g. `http://localhost:3000`
   - **Room code** — a short code everyone in the session shares (e.g. `XKCD42`)
   - **Display name** — your name as shown to others
   - **Role** — `teacher` or `student`

The status bar will show the room code and participant count once connected.

### For students

- Your active file is automatically broadcast once per second
- You'll receive notifications if the teacher locks your editor or spotlights someone

### For teachers

The **Workshop** panel appears in the sidebar.

| Action | How |
|---|---|
| View a student's file | Click the student's name |
| Lock all student editors | Click **Lock All** |
| Unlock all editors | Click **Unlock All** |
| Spotlight your screen to everyone | Click **Spotlight Me** |
| Spotlight a student to everyone | Click the spotlight icon next to their name |

---

## Codespaces

Not tested on GitHub Codespaces yet. Based on the code, it should work as long as the relay server is deployed publicly — Codespaces cannot reach `localhost` on your local machine.

---

## Comparison to Live Share

Microsoft Live Share covers similar ground but is designed for pair programming. Workshop Collab is designed for the classroom:

| | Workshop Collab | Live Share |
|---|---|---|
| Teacher sees all students at once | ✅ | ❌ |
| No Microsoft/GitHub account needed | ✅ | ❌ |
| Lock student editors | ✅ | ❌ |
| Spotlight a student to the class | ✅ | ❌ |
| Shared terminal / debugging | ❌ | ✅ |
| Voice chat | ❌ | ✅ |
