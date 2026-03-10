import * as vscode from 'vscode';
import { getSocket } from './socketClient';
import { JoinOptions } from './socketClient';

let intervalId: NodeJS.Timeout | null = null;

export function startBroadcasting(options: Pick<JoinOptions, 'userId' | 'displayName' | 'role'>): void {
  stopBroadcasting();

  intervalId = setInterval(() => {
    const socket = getSocket();
    if (!socket?.connected) return;

    const editor = vscode.window.activeTextEditor;
    if (!editor) return;

    const state = {
      userId: options.userId,
      displayName: options.displayName,
      role: options.role,
      activeFile: vscode.workspace.asRelativePath(editor.document.uri),
      fileContent: editor.document.getText(),
      cursorLine: editor.selection.active.line + 1, // 1-indexed
      timestamp: Date.now(),
    };

    socket.emit('state_update', state);
  }, 1000);
}

export function stopBroadcasting(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}
