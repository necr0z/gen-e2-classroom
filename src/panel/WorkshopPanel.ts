import * as vscode from 'vscode';
import { Participant } from '../socketClient';

export class WorkshopPanelProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'workshop-collab.participantPanel';

  private _view?: vscode.WebviewView;
  private _currentUserId = '';
  private _cachedUser: { userId: string; displayName: string; role: 'teacher' | 'student' } | null = null;
  private _cachedParticipants: Participant[] = [];
  private _onOpenPeer = new vscode.EventEmitter<string>();
  readonly onOpenPeer = this._onOpenPeer.event;

  private _onTeacherCommand = new vscode.EventEmitter<any>();
  readonly onTeacherCommand = this._onTeacherCommand.event;

  resolveWebviewView(webviewView: vscode.WebviewView) {
    this._view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = this._getHtml();

    webviewView.webview.onDidReceiveMessage((msg) => {
      if (msg.type === 'open_peer') { this._onOpenPeer.fire(msg.userId); }
      if (msg.type === 'teacher_command') { this._onTeacherCommand.fire(msg.command); }
      // Webview signals it's ready — replay cached state now that JS is loaded
      if (msg.type === 'ready') {
        if (this._cachedUser) {
          webviewView.webview.postMessage({ type: 'set_user', ...this._cachedUser });
        }
        if (this._cachedParticipants.length > 0) {
          const peers = this._cachedParticipants.filter(p => p.userId !== this._currentUserId);
          webviewView.webview.postMessage({ type: 'room_update', participants: peers });
        }
      }
    });
  }

  setCurrentUser(userId: string) {
    this._currentUserId = userId;
  }

  setUser(userId: string, displayName: string, role: 'teacher' | 'student') {
    this._currentUserId = userId;
    this._cachedUser = { userId, displayName, role };
    this._view?.webview.postMessage({ type: 'set_user', userId, displayName, role });
  }

  updateParticipants(participants: Participant[]) {
    this._cachedParticipants = participants;
    if (!this._view) return;
    const peers = participants.filter(p => p.userId !== this._currentUserId);
    this._view.webview.postMessage({ type: 'room_update', participants: peers });
  }

  updatePeerState(state: PeerState) {
    if (!this._view) return;
    this._view.webview.postMessage({ type: 'peer_state', state });
  }

  private _getHtml(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      background: var(--vscode-panel-background);
      color: var(--vscode-foreground);
      font-family: var(--vscode-font-family);
      font-size: 12px;
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    #empty {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: var(--vscode-descriptionForeground);
      font-style: italic;
    }

    #strip {
      display: flex;
      flex-direction: row;
      gap: 8px;
      padding: 8px;
      overflow-x: auto;
      overflow-y: hidden;
      height: 100%;
      align-items: stretch;
    }

    #strip::-webkit-scrollbar { height: 4px; }
    #strip::-webkit-scrollbar-thumb { background: var(--vscode-scrollbarSlider-background); border-radius: 2px; }

    .card {
      min-width: 160px;
      max-width: 200px;
      flex-shrink: 0;
      background: var(--vscode-editor-background);
      border: 1px solid var(--vscode-panel-border, #333);
      border-radius: 6px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      cursor: pointer;
      transition: border-color 0.15s;
    }

    .card:hover {
      border-color: var(--vscode-focusBorder, #007acc);
    }

    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 8px;
      background: var(--vscode-sideBarSectionHeader-background);
      border-bottom: 1px solid var(--vscode-panel-border, #333);
      gap: 6px;
    }

    .name {
      font-weight: 600;
      font-size: 11px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1;
    }

    .badge {
      font-size: 9px;
      padding: 1px 5px;
      border-radius: 3px;
      font-weight: 600;
      text-transform: uppercase;
      flex-shrink: 0;
    }

    .badge.teacher {
      background: var(--vscode-inputValidation-infoBorder, #007acc);
      color: #fff;
    }

    .badge.student {
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }

    .file {
      padding: 4px 8px;
      font-size: 10px;
      color: var(--vscode-descriptionForeground);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      border-bottom: 1px solid var(--vscode-panel-border, #333);
    }

    .preview {
      flex: 1;
      padding: 6px 8px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 10px;
      line-height: 1.5;
      color: var(--vscode-editor-foreground);
      overflow: hidden;
      white-space: pre;
      opacity: 0.8;
    }

    .preview.waiting {
      color: var(--vscode-descriptionForeground);
      font-style: italic;
      font-family: var(--vscode-font-family);
    }

    #teacher-bar {
      display: none;
      flex-shrink: 0;
      gap: 6px;
      padding: 6px 8px;
      background: var(--vscode-sideBarSectionHeader-background);
      border-bottom: 1px solid var(--vscode-panel-border, #333);
      flex-wrap: wrap;
    }

    .cmd-btn {
      font-size: 11px;
      padding: 3px 8px;
      border: 1px solid var(--vscode-button-border, transparent);
      border-radius: 3px;
      cursor: pointer;
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }

    .cmd-btn:hover { background: var(--vscode-button-secondaryHoverBackground); }
    .cmd-btn.primary { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
    .cmd-btn.primary:hover { background: var(--vscode-button-hoverBackground); }

    .spotlight-btn {
      font-size: 10px;
      padding: 1px 5px;
      border: none;
      border-radius: 3px;
      cursor: pointer;
      background: transparent;
      color: var(--vscode-descriptionForeground);
      flex-shrink: 0;
    }

    .spotlight-btn:hover { color: var(--vscode-foreground); background: var(--vscode-toolbar-hoverBackground); }
  </style>
</head>
<body>
  <div id="teacher-bar">
    <button class="cmd-btn primary" onclick="sendCmd({command:'lock_all'})">🔒 Lock All</button>
    <button class="cmd-btn" onclick="sendCmd({command:'unlock_all'})">🔓 Unlock All</button>
    <button class="cmd-btn" onclick="sendCmd({command:'spotlight_teacher'})">👀 Spotlight Me</button>
  </div>
  <div id="empty">Waiting for participants to join...</div>
  <div id="strip" style="display:none"></div>

  <script>
    const vscode = acquireVsCodeApi();
    const emptyEl = document.getElementById('empty');
    const stripEl = document.getElementById('strip');
    const teacherBar = document.getElementById('teacher-bar');

    let currentUser = { userId: '', displayName: '', role: 'student' };
    const cards = new Map();

    window.addEventListener('message', ({ data }) => {
      if (data.type === 'set_user') {
        currentUser = { userId: data.userId, displayName: data.displayName, role: data.role };
        teacherBar.style.display = data.role === 'teacher' ? 'flex' : 'none';
      }
      if (data.type === 'room_update') renderParticipants(data.participants);
      if (data.type === 'peer_state') updatePreview(data.state);
    });

    function sendCmd(command) {
      // Attach source info for spotlight commands so receivers know who to open
      if (command.command === 'spotlight_teacher') {
        command.sourceUserId = currentUser.userId;
        command.sourceDisplayName = currentUser.displayName;
      }
      vscode.postMessage({ type: 'teacher_command', command });
    }

    function renderParticipants(participants) {
      const incomingIds = new Set(participants.map(p => p.userId));

      // Remove cards for participants who left
      for (const [id, el] of cards) {
        if (!incomingIds.has(id)) { el.remove(); cards.delete(id); }
      }

      // Add cards for new participants
      for (const p of participants) {
        if (!cards.has(p.userId)) {
          const card = makeCard(p);
          stripEl.appendChild(card);
          cards.set(p.userId, card);
        }
      }

      const hasPeers = cards.size > 0;
      emptyEl.style.display = hasPeers ? 'none' : 'flex';
      stripEl.style.display = hasPeers ? 'flex' : 'none';
    }

    function updatePreview(state) {
      const card = cards.get(state.userId);
      if (!card) return;

      const fileEl = card.querySelector('.file');
      const previewEl = card.querySelector('.preview');

      fileEl.textContent = state.activeFile || '—';
      fileEl.title = state.activeFile || '';

      if (state.fileContent) {
        // Show first 8 lines around cursor
        const lines = state.fileContent.split('\\n');
        const cursor = Math.max(0, (state.cursorLine || 1) - 1);
        const start = Math.max(0, cursor - 2);
        const snippet = lines.slice(start, start + 8).join('\\n');
        previewEl.textContent = snippet;
        previewEl.classList.remove('waiting');
      }
    }

    function makeCard({ userId, displayName, role }) {
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.userId = userId;
      card.title = 'Click to expand';
      card.innerHTML = \`
        <div class="card-header">
          <span class="name" title="\${displayName}">\${displayName}</span>
          <span class="badge \${role}">\${role}</span>
          \${currentUser.role === 'teacher' ? '<button class="spotlight-btn" title="Spotlight this student">👁</button>' : ''}
        </div>
        <div class="file">—</div>
        <div class="preview waiting">waiting for code...</div>
      \`;
      card.querySelector('.spotlight-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        sendCmd({ command: 'spotlight_student', targetUserId: userId, targetDisplayName: displayName });
      });
      card.addEventListener('click', () => {
        vscode.postMessage({ type: 'open_peer', userId });
      });
      return card;
    }

    // Signal to the extension host that the webview JS is loaded and ready
    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>`;
  }
}

export interface PeerState {
  userId: string;
  displayName: string;
  role: string;
  activeFile: string;
  fileContent: string;
  cursorLine: number;
  timestamp: number;
}
