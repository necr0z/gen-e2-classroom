import * as vscode from 'vscode';

export const PEER_SCHEME = 'workshop-peer';

export class PeerDocumentProvider implements vscode.TextDocumentContentProvider {
  // userId → { content, activeFile }
  private _states = new Map<string, { content: string; activeFile: string }>();

  private _onDidChange = new vscode.EventEmitter<vscode.Uri>();
  readonly onDidChange = this._onDidChange.event;

  updatePeer(userId: string, content: string, activeFile: string) {
    this._states.set(userId, { content, activeFile });
    // Fire change so any open tab for this user refreshes
    this._onDidChange.fire(uriForUser(userId));
  }

  provideTextDocumentContent(uri: vscode.Uri): string {
    const userId = uri.authority;
    return this._states.get(userId)?.content ?? '// Waiting for content...';
  }

  getActiveFile(userId: string): string {
    return this._states.get(userId)?.activeFile ?? '';
  }
}

export function uriForUser(userId: string): vscode.Uri {
  return vscode.Uri.parse(`${PEER_SCHEME}://${userId}`);
}

export async function openPeerTab(userId: string, displayName: string): Promise<void> {
  const uri = uriForUser(userId);
  const doc = await vscode.workspace.openTextDocument(uri);
  await vscode.window.showTextDocument(doc, {
    preview: false,
    viewColumn: vscode.ViewColumn.Beside,
    preserveFocus: true,
  });
}
