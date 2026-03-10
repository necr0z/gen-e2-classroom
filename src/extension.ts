import * as vscode from 'vscode';
import * as socketClient from './socketClient';
import { startBroadcasting, stopBroadcasting } from './broadcaster';
import { WorkshopPanelProvider } from './panel/WorkshopPanel';
import { PeerDocumentProvider, PEER_SCHEME, openPeerTab } from './peerDocument';
import { lockAll, unlockAll } from './lockManager';
import { emitTeacherCommand } from './socketClient';

let statusBarItem: vscode.StatusBarItem;
let lastParticipants: socketClient.Participant[] = [];

export function activate(context: vscode.ExtensionContext) {
  console.log('workshop-collab: extension activated');

  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.text = '$(plug) Workshop: Not connected';
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  const panelProvider = new WorkshopPanelProvider();
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(WorkshopPanelProvider.viewType, panelProvider)
  );

  const peerDocProvider = new PeerDocumentProvider();
  context.subscriptions.push(
    vscode.workspace.registerTextDocumentContentProvider(PEER_SCHEME, peerDocProvider)
  );

  panelProvider.onOpenPeer(async (userId) => {
    const peer = lastParticipants.find(p => p.userId === userId);
    await openPeerTab(userId, peer?.displayName ?? userId);
  });

  // Teacher button clicks → emit command to server (server broadcasts to all in room)
  panelProvider.onTeacherCommand((command) => {
    emitTeacherCommand(command);
  });

  const joinRoomCmd = vscode.commands.registerCommand('workshop-collab.joinRoom', async () => {
    const serverUrl = await vscode.window.showInputBox({
      prompt: 'Workshop server URL',
      value: 'http://localhost:3000',
      ignoreFocusOut: true,
    });
    if (!serverUrl) return;

    const roomCode = await vscode.window.showInputBox({
      prompt: 'Room code (e.g. XKCD42)',
      ignoreFocusOut: true,
    });
    if (!roomCode) return;

    const displayName = await vscode.window.showInputBox({
      prompt: 'Your display name',
      ignoreFocusOut: true,
    });
    if (!displayName) return;

    const role = await vscode.window.showQuickPick(['teacher', 'student'], {
      placeHolder: 'Select your role',
    }) as 'teacher' | 'student' | undefined;
    if (!role) return;

    const userId = displayName.toLowerCase().replace(/\s+/g, '-');

    statusBarItem.text = '$(sync~spin) Workshop: Connecting...';
    panelProvider.setCurrentUser(userId);

    socketClient.connect(
      { serverUrl, roomCode: roomCode.toUpperCase(), userId, displayName, role },
      {
        onConnect: () => {
          statusBarItem.text = `$(sync~spin) Workshop: Joining ${roomCode.toUpperCase()}...`;
          startBroadcasting({ userId, displayName, role });
          panelProvider.setUser(userId, displayName, role);
        },
        onRoomUpdate: ({ roomCode: code, participants }) => {
          lastParticipants = participants;
          const count = participants.length;
          statusBarItem.text = `$(broadcast) Workshop: ${code} · ${count} participant${count !== 1 ? 's' : ''}`;
          panelProvider.updateParticipants(participants);
        },
        onPeerState: (state) => {
          panelProvider.updatePeerState(state);
          peerDocProvider.updatePeer(state.userId, state.fileContent, state.activeFile);
        },
        onTeacherCommand: async (command) => {
          switch (command.command) {
            case 'lock_all':
              await lockAll();
              vscode.window.showInformationMessage('🔒 Teacher has locked all screens');
              break;
            case 'unlock_all':
              unlockAll();
              vscode.window.showInformationMessage('🔓 Screens unlocked');
              break;
            case 'spotlight_teacher':
              await openPeerTab(command.sourceUserId, command.sourceDisplayName);
              vscode.window.showInformationMessage(`👀 Focusing on ${command.sourceDisplayName}'s screen`);
              break;
            case 'spotlight_student':
              await openPeerTab(command.targetUserId, command.targetDisplayName);
              vscode.window.showInformationMessage(`👀 Focusing on ${command.targetDisplayName}'s screen`);
              break;
          }
        },
        onDisconnect: () => {
          stopBroadcasting();
          statusBarItem.text = '$(warning) Workshop: Disconnected';
        },
        onError: () => {
          stopBroadcasting();
          statusBarItem.text = '$(plug) Workshop: Not connected';
        },
      }
    );
  });

  context.subscriptions.push(joinRoomCmd);
}

export function deactivate() {
  stopBroadcasting();
  socketClient.disconnect();
}
