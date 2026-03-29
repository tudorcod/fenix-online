// ═══════════════════════════════════════════════
// FENIX ONLINE — Server
// This file runs on your computer and connects
// two players together so they can play remotely.
// ═══════════════════════════════════════════════

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve the game files from the "public" folder
app.use(express.static('public'));

// Store active game rooms
const rooms = {};

// Generate a random 4-letter room code
function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// Create the starting board
function makeBoard() {
  const board = [];
  for (let r = 0; r < 9; r++) {
    board[r] = [];
    for (let c = 0; c < 9; c++) {
      const d = r + c;
      if (d <= 6) board[r][c] = { color: 'black', rank: 'soldier', count: 1 };
      else if (d >= 10) board[r][c] = { color: 'red', rank: 'soldier', count: 1 };
      else board[r][c] = null;
    }
  }
  return board;
}

// When a player connects
io.on('connection', (socket) => {
  console.log('Player connected:', socket.id);

  socket.on('create-room', () => {
    let code = makeCode();
    while (rooms[code]) code = makeCode();

    rooms[code] = {
      red: socket.id,
      black: null,
      board: makeBoard(),
      phase: 'setup',
      cur: 'red',
      setup: { red: { g: 0, k: 0, t: 0 }, black: { g: 0, k: 0, t: 0 } }
    };

    socket.join(code);
    socket.roomCode = code;
    socket.playerColor = 'red';
    socket.emit('room-created', { code: code, color: 'red' });
    console.log('Room created:', code);
  });

  socket.on('join-room', (code) => {
    code = code.toUpperCase().trim();
    const room = rooms[code];

    if (!room) { socket.emit('join-error', 'Room not found. Check the code and try again.'); return; }
    if (room.black) { socket.emit('join-error', 'Room is full.'); return; }

    room.black = socket.id;
    socket.join(code);
    socket.roomCode = code;
    socket.playerColor = 'black';
    socket.emit('room-joined', { code: code, color: 'black' });

    io.to(code).emit('game-start', {
      board: room.board, phase: room.phase, cur: room.cur, setup: room.setup
    });
    console.log('Player joined room:', code);
  });

  socket.on('game-update', (data) => {
    const code = socket.roomCode;
    if (!code || !rooms[code]) return;
    rooms[code].board = data.board;
    rooms[code].phase = data.phase;
    rooms[code].cur = data.cur;
    rooms[code].setup = data.setup;
    socket.to(code).emit('game-update', data);
  });

  socket.on('disconnect', () => {
    const code = socket.roomCode;
    if (code && rooms[code]) {
      socket.to(code).emit('opponent-left');
      delete rooms[code];
      console.log('Room closed:', code);
    }
    console.log('Player disconnected:', socket.id);
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log('');
  console.log('═══════════════════════════════════════');
  console.log('  FENIX SERVER IS RUNNING!');
  console.log('  Open in your browser:');
  console.log('  http://localhost:' + PORT);
  console.log('═══════════════════════════════════════');
  console.log('');
});