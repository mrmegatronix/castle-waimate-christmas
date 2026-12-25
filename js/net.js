// Dual-transport Phone-to-TV pairing (PeerJS WebRTC + BroadcastChannel local mode)
// Multi-phone ready: Host tracks connected controllers in a Map keyed by peerId.

const ROOM_PREFIX = 'castle-waimate-';

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export class HostNetwork {
  constructor(roomCode, { onControllerJoin, onControllerLeave, onCommand, onStatus }) {
    this.roomCode = roomCode;
    this.onControllerJoin = onControllerJoin;
    this.onControllerLeave = onControllerLeave;
    this.onCommand = onCommand;
    this.onStatus = onStatus;
    this.conns = new Map();
    this.peer = null;
    this.bc = null;
    this.lastState = null;
  }

  start() {
    // Always open BroadcastChannel for instant local dual-tab testing
    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(ROOM_PREFIX + this.roomCode);
      this.bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg) return;
        if (msg.type === 'hello') {
          this.onControllerJoin?.('local-tab', msg.name || 'Local Controller');
          if (this.lastState) {
            const p = typeof this.lastState === 'function' ? this.lastState('local-tab') : this.lastState;
            this.bc.postMessage({ type: 'state', payload: p });
          }
        } else if (msg.type === 'cmd') {
          this.onCommand?.('local-tab', msg.payload);
        }
      };
    }

    if (typeof window.Peer === 'undefined') {
      this.onStatus?.('Local Mode (PeerJS offline)');
      return;
    }

    const peerId = ROOM_PREFIX + this.roomCode;
    this.peer = new window.Peer(peerId, { debug: 1 });

    this.peer.on('open', () => {
      this.onStatus?.('Ready — Scan QR on Android');
    });

    this.peer.on('connection', (conn) => {
      conn.on('open', () => {
        this.conns.set(conn.peer, conn);
        this.onControllerJoin?.(conn.peer, 'Android Controller');
        if (this.lastState) {
          const p = typeof this.lastState === 'function' ? this.lastState(conn.peer) : this.lastState;
          conn.send({ type: 'state', payload: p });
        }
      });
      conn.on('data', (msg) => {
        if (msg?.type === 'cmd') this.onCommand?.(conn.peer, msg.payload);
      });
      conn.on('close', () => {
        this.conns.delete(conn.peer);
        this.onControllerLeave?.(conn.peer);
      });
      conn.on('error', () => {
        this.conns.delete(conn.peer);
        this.onControllerLeave?.(conn.peer);
      });
    });

    this.peer.on('error', (err) => {
      this.onStatus?.(`Net: ${err.type || 'retrying'}`);
    });
  }

  broadcastState(stateOrBuilder) {
    const getPayload = (peerId) =>
      typeof stateOrBuilder === 'function' ? stateOrBuilder(peerId) : stateOrBuilder;
    this.lastState = getPayload;
    for (const [peerId, conn] of this.conns.entries()) {
      if (conn.open) conn.send({ type: 'state', payload: getPayload(peerId) });
    }
    if (this.bc) this.bc.postMessage({ type: 'state', payload: getPayload('local-tab') });
  }
}

export class ControllerNetwork {
  constructor(roomCode, { localMode, onState, onStatus }) {
    this.roomCode = roomCode.toUpperCase();
    this.localMode = localMode;
    this.onState = onState;
    this.onStatus = onStatus;
    this.peer = null;
    this.conn = null;
    this.bc = null;
  }

  connect() {
    if (this.localMode && typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(ROOM_PREFIX + this.roomCode);
      this.bc.onmessage = (ev) => {
        if (ev.data?.type === 'state') this.onState?.(ev.data.payload);
      };
      this.bc.postMessage({ type: 'hello', name: 'Local Tab' });
      this.onStatus?.('Connected (Local)', true);
      return;
    }

    if (typeof window.Peer === 'undefined') {
      this.onStatus?.('PeerJS failed to load', false);
      return;
    }

    this.onStatus?.('Connecting to TV...', false);
    this.peer = new window.Peer({ debug: 1 });
    this.peer.on('open', () => {
      this.openConnection();
    });
    this.peer.on('error', () => {
      this.onStatus?.('Connection error — retrying...', false);
      setTimeout(() => this.openConnection(), 2500);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && (!this.conn || !this.conn.open)) {
        this.openConnection();
      }
    });
  }

  openConnection() {
    if (!this.peer || this.peer.destroyed) return;
    const hostId = ROOM_PREFIX + this.roomCode;
    this.conn = this.peer.connect(hostId, { reliable: true });
    this.conn.on('open', () => {
      this.onStatus?.('Connected to TV!', true);
    });
    this.conn.on('data', (msg) => {
      if (msg?.type === 'state') this.onState?.(msg.payload);
    });
    this.conn.on('close', () => {
      this.onStatus?.('Disconnected — tap Reconnect', false);
    });
  }

  sendCommand(payload) {
    const packet = { type: 'cmd', payload };
    if (this.conn && this.conn.open) {
      this.conn.send(packet);
    } else if (this.bc) {
      this.bc.postMessage(packet);
    }
  }
}
