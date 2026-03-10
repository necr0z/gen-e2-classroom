import * as vscode from 'vscode';

let lockDisposable: vscode.Disposable | undefined;

export async function lockAll(): Promise<void> {
  if (lockDisposable) return;
  // Save open files first so undo doesn't wipe pre-lock work
  await vscode.workspace.saveAll(false);
  lockDisposable = vscode.workspace.onDidChangeTextDocument(async (e) => {
    if (e.document.uri.scheme === 'file' && e.contentChanges.length > 0) {
      await vscode.commands.executeCommand('undo');
    }
  });
}

export function unlockAll(): void {
  lockDisposable?.dispose();
  lockDisposable = undefined;
}

export function isLocked(): boolean {
  return lockDisposable !== undefined;
}
