const { Server } = require('socket.io');
const http = require('http');

const PORT = process.env.PORT || 3000;

const httpServer = http.createServer();
const io = new Server(httpServer, {
  cors: { origin: '*' }
});

// rooms: Map<roomCode, Map<socketId, participantData>>
const rooms = new Map();

io.on('connection', (socket) => {
  console.log(`[+] connected:  ${socket.id}`);

  let currentRoom = null;
  let currentUser = null;

  // --- join_room ---
  // Payload: { roomCode, userId, displayName, role }
  socket.on('join_room', ({ roomCode, userId, displayName, role }) => {
    currentRoom = roomCode.toUpperCase();
    currentUser = { userId, displayName, role, socketId: socket.id };

    if (!rooms.has(currentRoom)) {
      rooms.set(currentRoom, new Map());
    }
    rooms.get(currentRoom).set(socket.id, currentUser);
    socket.join(currentRoom);

    console.log(`[room:${currentRoom}] ${displayName} (${role}) joined`);
    broadcastRoomUpdate(currentRoom);
  });

  // --- state_update ---
  // Payload: { userId, displayName, role, activeFile, fileContent, cursorLine, timestamp }
  // Relayed to all OTHER peers in the room (not the sender)
  socket.on('state_update', (state) => {
    if (!currentRoom) return;
    socket.to(currentRoom).emit('peer_state', state);
  });

  // --- teacher_command ---
  // Payload: { command, targetUserId? }
  // Relayed to everyone in the room including the teacher (so they get their own toast)
  socket.on('teacher_command', (command) => {
    if (!currentRoom) return;
    console.log(`[room:${currentRoom}] teacher_command: ${command.command}`);
    io.to(currentRoom).emit('teacher_command', command);
  });

  // --- disconnect ---
  socket.on('disconnect', () => {
    console.log(`[-] disconnected: ${socket.id}`);
    if (!currentRoom || !rooms.has(currentRoom)) return;

    rooms.get(currentRoom).delete(socket.id);

    if (rooms.get(currentRoom).size === 0) {
      rooms.delete(currentRoom);
      console.log(`[room:${currentRoom}] closed (empty)`);
    } else {
      broadcastRoomUpdate(currentRoom);
    }
  });
});

function broadcastRoomUpdate(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;
  const participants = Array.from(room.values());
  io.to(roomCode).emit('room_update', { roomCode, participants });
  console.log(`[room:${roomCode}] participants: ${participants.map(p => p.displayName).join(', ')}`);
}

httpServer.listen(PORT, () => {
  console.log(`workshop-collab server listening on port ${PORT}`);
});
