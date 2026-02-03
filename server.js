/**
 * Real-Time Collaborative Whiteboard Server
 * 
 * This server handles real-time communication between multiple clients
 * using Socket.IO for WebSocket connections. It manages room-based
 * collaboration and broadcasts drawing events to all connected users.
 */

const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const path = require('path');

// Initialize Express app and create HTTP server
const app = express();
const httpServer = createServer(app);

// Initialize Socket.IO with CORS configuration
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Store active rooms and users
// Structure: { roomId: { users: Set([socketId1, socketId2, ...]), userColors: Map([[socketId, color]]) } }
const rooms = new Map();

// Predefined colors for user cursors
const userColors = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8',
  '#F7DC6F', '#BB8FCE', '#85C1E2', '#F8B739', '#52B788'
];

/**
 * Get a unique color for a user in a room
 */
function getUserColor(roomId, socketId) {
  if (!rooms.has(roomId)) return userColors[0];

  const room = rooms.get(roomId);
  if (!room.userColors) {
    room.userColors = new Map();
  }

  if (room.userColors.has(socketId)) {
    return room.userColors.get(socketId);
  }

  // Assign a new color based on user index
  const colorIndex = room.userColors.size % userColors.length;
  const color = userColors[colorIndex];
  room.userColors.set(socketId, color);
  return color;
}

/**
 * Socket.IO connection handler
 */
io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  /**
   * Handle user joining a room
   */
  socket.on('join-room', (data) => {
    const roomId = data.roomId;
    const username = data.username || 'Anonymous';
    const password = data.password || '';

    console.log(`User ${socket.id} (${username}) attempting to join room: ${roomId}`);

    // Initialize room if it doesn't exist
    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        users: new Set(),
        userColors: new Map(),
        userNames: new Map(),
        password: password // Store first user's password (empty = public room)
      });
      const isProtected = password ? 'Yes' : 'No';
      console.log(`Room ${roomId} created with password protection: ${isProtected}`);
    }

    const room = rooms.get(roomId);

    // Validate password only if room has a non-empty password
    if (room.password && room.password.length > 0) {
      // Room is password protected, check if user provided correct password
      if (password !== room.password) {
        socket.emit('join-error', {
          message: 'Incorrect room password'
        });
        console.log(`User ${socket.id} failed to join ${roomId}: incorrect password`);
        return;
      }
    }
    // If room.password is empty or null, it's a public room - anyone can join

    // Join the specified room
    socket.join(roomId);

    // Add user to room
    room.users.add(socket.id);
    room.userNames.set(socket.id, username);

    // Assign color to user
    const userColor = getUserColor(roomId, socket.id);

    // Notify user of their color
    socket.emit('user-color', userColor);

    // Build user list with names
    const userList = Array.from(room.users).map(userId => ({
      id: userId,
      name: room.userNames.get(userId) || 'Anonymous',
      color: room.userColors.get(userId)
    }));

    // Notify all users in room about updated user count and list
    io.to(roomId).emit('users-update', {
      count: room.users.size,
      users: userList
    });

    console.log(`Room ${roomId} now has ${room.users.size} users`);

    // Request canvas state from other users if room has existing users
    if (room.users.size > 1) {
      socket.to(roomId).emit('request-canvas-state', {
        requesterId: socket.id
      });
    }
  });

  /**
   * Handle freehand drawing events
   */
  socket.on('draw-start', (data) => {
    // Broadcast to all other users in the same room
    socket.to(data.roomId).emit('draw-start', {
      x: data.x,
      y: data.y,
      color: data.color,
      brushSize: data.brushSize,
      userId: socket.id
    });
  });

  socket.on('draw-move', (data) => {
    socket.to(data.roomId).emit('draw-move', {
      x: data.x,
      y: data.y,
      color: data.color,
      brushSize: data.brushSize,
      userId: socket.id
    });
  });

  socket.on('draw-end', (data) => {
    socket.to(data.roomId).emit('draw-end', {
      userId: socket.id
    });
  });

  /**
   * Handle text addition
   */
  socket.on('add-text', (data) => {
    socket.to(data.roomId).emit('add-text', {
      x: data.x,
      y: data.y,
      text: data.text,
      color: data.color,
      fontSize: data.fontSize,
      userId: socket.id
    });
  });

  /**
   * Handle shape drawing
   */
  socket.on('add-shape', (data) => {
    socket.to(data.roomId).emit('add-shape', {
      type: data.type, // 'rectangle', 'circle', 'line'
      startX: data.startX,
      startY: data.startY,
      endX: data.endX,
      endY: data.endY,
      color: data.color,
      brushSize: data.brushSize,
      filled: data.filled,
      userId: socket.id
    });
  });

  /**
   * Handle image upload
   */
  socket.on('image-upload', (data) => {
    socket.to(data.roomId).emit('image-upload', {
      imageData: data.imageData,
      x: data.x,
      y: data.y,
      width: data.width,
      height: data.height,
      userId: socket.id
    });
  });

  /**
   * Handle flood fill (fill bucket)
   */
  socket.on('flood-fill', (data) => {
    socket.to(data.roomId).emit('flood-fill', {
      x: data.x,
      y: data.y,
      color: data.color,
      userId: socket.id
    });
  });

  /**
   * Handle eraser tool
   */
  socket.on('erase', (data) => {
    socket.to(data.roomId).emit('erase', {
      x: data.x,
      y: data.y,
      brushSize: data.brushSize,
      userId: socket.id
    });
  });

  /**
   * Handle undo action
   */
  socket.on('undo', (data) => {
    socket.to(data.roomId).emit('undo', {
      userId: socket.id
    });
  });

  /**
   * Handle redo action
   */
  socket.on('redo', (data) => {
    socket.to(data.roomId).emit('redo', {
      userId: socket.id
    });
  });

  /**
   * Handle clear board action
   */
  socket.on('clear-board', (data) => {
    socket.to(data.roomId).emit('clear-board', {
      userId: socket.id
    });
  });

  /**
   * Page Management Events
   */
  socket.on('page-change', (data) => {
    socket.to(data.roomId).emit('page-change', {
      pageNumber: data.pageNumber,
      userId: socket.id
    });
  });

  socket.on('page-add', (data) => {
    socket.to(data.roomId).emit('page-add', {
      pageNumber: data.pageNumber,
      userId: socket.id
    });
  });

  socket.on('page-delete', (data) => {
    socket.to(data.roomId).emit('page-delete', {
      pageNumber: data.pageNumber,
      userId: socket.id
    });
  });

  /**
   * Handle canvas state request
   */
  socket.on('send-canvas-state', (data) => {
    // Send canvas state to the requester
    io.to(data.requesterId).emit('canvas-state', {
      canvasData: data.canvasData
    });
  });

  /**
   * Handle live cursor movement
   */
  socket.on('cursor-move', (data) => {
    if (rooms.has(data.roomId)) {
      const room = rooms.get(data.roomId);
      const userColor = getUserColor(data.roomId, socket.id);
      const username = room.userNames.get(socket.id) || 'Anonymous';

      socket.to(data.roomId).emit('cursor-move', {
        x: data.x,
        y: data.y,
        userId: socket.id,
        color: userColor,
        username: username
      });
    }
  });

  /**
   * Handle user leaving a room
   */
  socket.on('leave-room', (roomId) => {
    console.log(`User ${socket.id} leaving room: ${roomId}`);

    if (rooms.has(roomId)) {
      const room = rooms.get(roomId);
      room.users.delete(socket.id);
      room.userColors.delete(socket.id);
      room.userNames.delete(socket.id);

      // Leave the socket.io room
      socket.leave(roomId);

      // Notify remaining users
      const userList = Array.from(room.users).map(userId => ({
        id: userId,
        name: room.userNames.get(userId) || 'Anonymous',
        color: room.userColors.get(userId)
      }));

      io.to(roomId).emit('users-update', {
        count: room.users.size,
        users: userList
      });

      io.to(roomId).emit('user-left', socket.id);

      console.log(`Room ${roomId} now has ${room.users.size} users`);

      // Clean up empty rooms
      if (room.users.size === 0) {
        rooms.delete(roomId);
        console.log(`Room ${roomId} deleted (empty)`);
      }
    }
  });

  /**
   * Handle user disconnect
   */
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);

    // Remove user from all rooms
    rooms.forEach((room, roomId) => {
      if (room.users.has(socket.id)) {
        room.users.delete(socket.id);
        room.userColors.delete(socket.id);
        room.userNames.delete(socket.id);

        // Notify other users
        const userList = Array.from(room.users).map(userId => ({
          id: userId,
          name: room.userNames.get(userId) || 'Anonymous',
          color: room.userColors.get(userId)
        }));

        io.to(roomId).emit('users-update', {
          count: room.users.size,
          users: userList
        });

        io.to(roomId).emit('user-left', socket.id);

        console.log(`User removed from room ${roomId}. Remaining: ${room.users.size}`);

        // Notify about cursor removal
        io.to(roomId).emit('cursor-remove', {
          userId: socket.id
        });

        // Clean up empty rooms
        if (room.users.size === 0) {
          rooms.delete(roomId);
          console.log(`Room ${roomId} deleted (empty)`);
        }
      }
    });
  });
});

// Server configuration
const PORT = process.env.PORT || 3000;

httpServer.listen(PORT, () => {
  console.log(`\n🎨 Collaborative Whiteboard Server`);
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Ready for connections...\n`);
});
