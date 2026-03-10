import { io, Socket } from 'socket.io-client';
import * as vscode from 'vscode';

let socket: Socket | null = null;

export interface JoinOptions {
  serverUrl: string;
  roomCode: string;
  userId: string;
  displayName: string;
  role: 'teacher' | 'student';
}

export interface SocketCallbacks {
  onConnect?: () => void;
  onRoomUpdate?: (data: { roomCode: string; participants: Participant[] }) => void;
  onPeerState?: (state: any) => void;
  onTeacherCommand?: (command: any) => void;
  onDisconnect?: () => void;
  onError?: (err: Error) => void;
}

export interface Participant {
  userId: string;
  displayName: string;
  role: 'teacher' | 'student';
  socketId: string;
}

export function connect(options: JoinOptions, callbacks: SocketCallbacks): void {
  if (socket) {
    socket.disconnect();
  }

  socket = io(options.serverUrl, { transports: ['websocket'] });

  socket.on('connect', () => {
    console.log(`workshop-collab: connected to ${options.serverUrl}`);
    socket!.emit('join_room', {
      roomCode: options.roomCode,
      userId: options.userId,
      displayName: options.displayName,
      role: options.role,
    });
    callbacks.onConnect?.();
  });

  socket.on('room_update', (data) => {
    callbacks.onRoomUpdate?.(data);
  });

  socket.on('peer_state', (state) => {
    callbacks.onPeerState?.(state);
  });

  socket.on('teacher_command', (command) => {
    callbacks.onTeacherCommand?.(command);
  });

  socket.on('connect_error', (err) => {
    vscode.window.showErrorMessage(`Workshop: Could not connect — ${err.message}`);
    callbacks.onError?.(err);
  });

  socket.on('disconnect', () => {
    console.log('workshop-collab: disconnected from server');
    callbacks.onDisconnect?.();
  });
}

export function emitTeacherCommand(command: object): void {
  socket?.emit('teacher_command', command);
}

export function disconnect(): void {
  socket?.disconnect();
  socket = null;
}

export function getSocket(): Socket | null {
  return socket;
}

export function isConnected(): boolean {
  return socket?.connected ?? false;
}
