/**
 * test-client.js — smoke test for the workshop-collab server
 *
 * Usage:
 *   1. Start the server:  cd server && npm install && node index.js
 *   2. Install root deps: npm install  (for socket.io-client)
 *   3. Run this script:   node test-client.js
 *
 * Expected output:
 *   - Both clients connect and join the same room
 *   - room_update fires as each participant joins
 *   - client2 receives the state_update emitted by client1
 *   - Both clients disconnect cleanly
 */

const { io } = require('socket.io-client');

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
const ROOM_CODE = 'TEST1';

const client1 = io(SERVER_URL);
const client2 = io(SERVER_URL);

// --- client1: Glen, teacher (AI trainer) ---
client1.on('connect', () => {
  console.log('[client1] connected:', client1.id);
  client1.emit('join_room', {
    roomCode: ROOM_CODE,
    userId: 'glen',
    displayName: 'Glen (Trainer)',
    role: 'teacher'
  });
});

client1.on('room_update', ({ participants }) => {
  console.log('[client1] room_update →', participants.map(p => p.displayName));
});

// --- client2: Maya, student (workshop participant) ---
client2.on('connect', () => {
  console.log('[client2] connected:', client2.id);
  client2.emit('join_room', {
    roomCode: ROOM_CODE,
    userId: 'maya',
    displayName: 'Maya (Participant)',
    role: 'student'
  });
});

client2.on('room_update', ({ participants }) => {
  console.log('[client2] room_update →', participants.map(p => p.displayName));
});

client2.on('peer_state', (state) => {
  console.log(`[client2] peer_state from "${state.displayName}" | file: ${state.activeFile} | line: ${state.cursorLine}`);
});

// --- After 1s: client1 broadcasts a state update ---
setTimeout(() => {
  console.log('\n[client1] emitting state_update...');
  client1.emit('state_update', {
    userId: 'glen',
    displayName: 'Glen (Trainer)',
    role: 'teacher',
    activeFile: 'src/App.js',
    fileContent: 'console.log("hello Gen-E2 workshop!");',
    cursorLine: 1,
    timestamp: Date.now()
  });
}, 1000);

// --- After 2s: clean disconnect ---
setTimeout(() => {
  console.log('\n[test] disconnecting both clients...');
  client1.disconnect();
  client2.disconnect();
  process.exit(0);
}, 2000);
