import * as THREE from 'three';
import { CastleWaimateWorld } from './world.js';
import { createPerson, animatePerson, createStormy, createSkylineSleigh, createElf, createBossGoblin, createLeaderCrown } from './characters.js';
import { CHARACTERS, LEVELS, pickRandomCrackerNodes } from './levels/level1.js';
import { fetchWaimateWeather, getWaimateTime, computeSkyTheme } from './weather.js';
import { sound } from './audio.js';
import { HostNetwork, generateRoomCode } from './net.js';

const STORMY_QUOTES = ['WOOF! WOOF!', 'ARF! PARTY TIME!', 'BARK! *WAG*', 'ZOOMIES!!', 'TREATS PLS!'];
const HS_KEY = 'castle_waimate_highscores_v1';
const PROG_KEY = 'castle_waimate_progress_v1';

class CastleWaimateEngine {
  constructor() {
    this.world = new CastleWaimateWorld(document.getElementById('game-canvas'));
    this.roomCode = new URLSearchParams(location.search).get('room') || generateRoomCode();
    this.levelIndex = 0;
    this.level = LEVELS[0];
    // Phases: BOOT | PAIRING | SELECT_CHAR | SELECT_LEVEL | PLAY_FAMILY | PLAY_RINGS | PLAY_FIREPIT | PLAY_RANDOM | BOSS_SHOWDOWN | FINALE_ARRIVAL | FINALE_PARTY | TIME_UP
    this.phase = 'BOOT';

    this.selectedCharId = null;
    this.currentNodeId = 'front_gate';
    this.playerPos = new THREE.Vector3(0, 0, 14.5);
    this.playerTarget = new THREE.Vector3(0, 0, 14.5);
    this.isMoving = false;

    this.people = new Map();
    this.foundIds = new Set();
    this.ringsCollected = 0;
    this.totalRings = 10;
    this.cinematicZoom = 0;
    this.idleTime = 0;

    // Score & 5-minute countdown timer for Levels 2-10
    this.score = 0;
    this.timeLeft = 300;
    this.elves = [];
    this.bossGoblin = null;
    this.stormyHuntTarget = null;
    this.megaStormyActive = false;
    this.bossDefeatTimer = 0;

    // Finale actors
    this.skylineRig = null;
    this.nikko = null;
    this.stormy = null;
    this.finaleTime = 0;
    this.fireworkCooldown = 0;
    this.stormyAutoBark = 3.5;

    // Camera targets
    this.camPosTarget = new THREE.Vector3(0, 14, 26);
    this.camLookTarget = new THREE.Vector3(0, 1.2, 2);
    this.camLookCurrent = new THREE.Vector3(0, 1.2, 2);

    this.controllers = new Map();
    this.peerPlayers = new Map(); // peerId -> { charId, nodeId, pos, target, joy:{x,y}, jumpV:0, jumpY:0, danceTimer:0 }
    this.playerScores = new Map(); // charId -> score
    this.leaderCrown = createLeaderCrown();
    this.leaderCrown.visible = false;
    this.world.scene.add(this.leaderCrown);
    this.primaryJoy = { x: 0, y: 0 };
    this.primaryJumpV = 0;
    this.primaryJumpY = 0;
    this.primaryDanceTimer = 0;
    this.cameraMode = 'follow'; // follow | closeup | overhead
    this.speedBoostTimer = 0;
    this.maxUnlockedLevel = this._loadProgress();
    this.introTime = 0;
    this.soloMode = false;
    this.weather = { tempC: 19, icon: '🌤️', label: 'Loading...', rain: 0, clouds: 0.2 };

    this.world.buildNodePads(this.level.nodes);
    this._bindUI();
    this._initNetwork();
    this._initWeatherAndClock();

    // Animated Boot Loading Screen -> transitions cleanly to Start TV gate
    setTimeout(() => {
      document.getElementById('loading-overlay')?.classList.add('hidden');
      this.el.bootOverlay?.classList.remove('hidden');
    }, 1750);

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this._loop();
  }

  _bindUI() {
    this.el = {
      bootOverlay: document.getElementById('boot-overlay'),
      startBtn: document.getElementById('btn-start-tv'),
      pairOverlay: document.getElementById('pair-overlay'),
      qrContainer: document.getElementById('qr-container'),
      roomCodeText: document.getElementById('room-code-text'),
      netStatus: document.getElementById('net-status'),
      soloBtn: document.getElementById('btn-solo-mode'),
      muteBtn: document.getElementById('btn-mute'),
      scoresBtn: document.getElementById('btn-scores'),
      scoresOverlay: document.getElementById('scores-overlay'),
      scoresList: document.getElementById('scores-list'),
      scoresClose: document.getElementById('btn-close-scores'),
      clockHH: document.getElementById('clock-hh'),
      clockMM: document.getElementById('clock-mm'),
      weatherBadge: document.getElementById('weather-badge'),
      locationBadge: document.getElementById('location-badge'),
      objectiveText: document.getElementById('objective-text'),
      statFamily: document.getElementById('stat-family'),
      statRings: document.getElementById('stat-rings'),
      statScore: document.getElementById('stat-score'),
      statTimer: document.getElementById('stat-timer'),
      toast: document.getElementById('story-toast'),
      finaleBanner: document.getElementById('finale-banner'),
      soloPad: document.getElementById('solo-pad'),
      soloSelect: document.getElementById('solo-select'),
      soloParty: document.getElementById('solo-party'),
      soloSicBtn: document.getElementById('solo-sic-stormy'),
      minimap: document.getElementById('minimap'),
      cinemaBars: document.getElementById('cinema-bars'),
      cinemaCaption: document.getElementById('cinema-caption'),
    };

    this.el.roomCodeText.textContent = this.roomCode;

    this.el.startBtn.addEventListener('click', async () => {
      sound.unlock();
      if ('wakeLock' in navigator) {
        try { await navigator.wakeLock.request('screen'); } catch {}
      }
      if (document.documentElement.requestFullscreen) {
        try { await document.documentElement.requestFullscreen(); } catch {}
      }
      if (screen.orientation?.lock) {
        try { await screen.orientation.lock('landscape'); } catch {}
      }
      this.el.bootOverlay.classList.add('hidden');
      this.phase = 'PAIRING';
      this.el.pairOverlay.classList.remove('hidden');
      this._renderQR();
      this._broadcast();
    });

    this.el.soloBtn.addEventListener('click', () => {
      this.soloMode = true;
      this.el.pairOverlay.classList.add('hidden');
      this.phase = 'SELECT_CHAR';
      this._renderSoloCharPicker();
      this._broadcast();
    });

    this.el.muteBtn.addEventListener('click', () => {
      sound.setMuted(!sound.muted);
      this.el.muteBtn.textContent = sound.muted ? '🔇 Muted' : '🔊 Audio';
    });

    this.el.scoresBtn.addEventListener('click', () => this.toggleScoreboard(true));
    this.el.scoresClose.addEventListener('click', () => this.toggleScoreboard(false));

    // Cast to TV button (Google Cast SDK -> W3C Presentation API -> Smart View / Cast Guide fallback)
    window.__onGCastApiAvailable = (isAvailable) => {
      if (isAvailable && window.cast?.framework) {
        try {
          window.cast.framework.CastContext.getInstance().setOptions({
            receiverApplicationId: window.chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
            autoJoinPolicy: window.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
          });
        } catch {}
      }
    };
    const triggerCast = async () => {
      if (window.cast?.framework) {
        try {
          await window.cast.framework.CastContext.getInstance().requestSession();
          return;
        } catch {}
      }
      if (typeof window.PresentationRequest === 'function') {
        try {
          const req = new window.PresentationRequest([window.location.href]);
          await req.start();
          return;
        } catch {}
      }
      document.getElementById('cast-overlay')?.classList.remove('hidden');
    };
    document.getElementById('btn-cast-boot')?.addEventListener('click', triggerCast);
    document.getElementById('btn-cast-hud')?.addEventListener('click', triggerCast);
    document.getElementById('btn-close-cast')?.addEventListener('click', () => {
      document.getElementById('cast-overlay')?.classList.add('hidden');
    });

    document.querySelectorAll('[data-dir]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleCommand('solo', { action: 'move', dir: btn.dataset.dir }));
    });
    document.getElementById('solo-interact')?.addEventListener('click', () => {
      this.handleCommand('solo', { action: 'interact' });
    });
    this.el.soloSicBtn?.addEventListener('click', () => {
      this.handleCommand('solo', { action: 'sicStormy' });
    });
    document.querySelectorAll('[data-party]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleCommand('solo', { action: btn.dataset.party }));
    });
  }

  _loadProgress() {
    try {
      const v = parseInt(localStorage.getItem(PROG_KEY) || '1', 10);
      return Number.isFinite(v) && v >= 1 ? Math.min(10, v) : 1;
    } catch {
      return 1;
    }
  }

  _unlockLevel(num) {
    if (num > this.maxUnlockedLevel && num <= 10) {
      this.maxUnlockedLevel = num;
      try { localStorage.setItem(PROG_KEY, String(num)); } catch {}
    }
  }

  _loadHighScores() {
    try {
      return JSON.parse(localStorage.getItem(HS_KEY) || '[]');
    } catch {
      return [];
    }
  }

  _saveHighScore(reason = '') {
    if (!this.selectedCharId || this.score <= 0) return;
    const ch = CHARACTERS.find((c) => c.id === this.selectedCharId);
    const list = this._loadHighScores();
    list.push({
      name: ch ? ch.name : 'Player',
      photo: ch ? ch.photo : '',
      score: Math.round(this.score),
      level: this.level.levelNumber || 1,
      note: reason,
      date: new Date().toLocaleDateString('en-NZ'),
    });
    list.sort((a, b) => b.score - a.score);
    localStorage.setItem(HS_KEY, JSON.stringify(list.slice(0, 8)));
  }

  toggleScoreboard(show) {
    if (show) {
      const list = this._loadHighScores();
      this.el.scoresList.innerHTML = list.length
        ? list.map((s, i) => `
            <div class="score-row">
              <span class="s-rank">#${i + 1}</span>
              ${s.photo ? `<img src="${s.photo}" class="s-img" />` : ''}
              <span class="s-name">${s.name}</span>
              <span class="s-lvl">Lvl ${s.level}</span>
              <span class="s-pts">${s.score} pts</span>
            </div>`).join('')
        : '<p class="hint-line">No high scores yet — play to set the record!</p>';
    }
    this.el.scoresOverlay.classList.toggle('hidden', !show);
  }

  _renderQR() {
    const base = new URL('controller.html', window.location.href).href;
    const isLocal = new URLSearchParams(location.search).get('local') === '1';
    const url = `${base}?room=${encodeURIComponent(this.roomCode)}${isLocal ? '&local=1' : ''}`;
    const box = this.el.qrContainer;
    if (!box) return;
    box.innerHTML = '';
    if (typeof window.QRCode === 'function') {
      try {
        new window.QRCode(box, {
          text: url,
          width: 280,
          height: 280,
          colorDark: '#0f172a',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel.M,
        });
        return;
      } catch {}
    }
    // Guaranteed fallback QR image
    const img = document.createElement('img');
    img.width = 280;
    img.height = 280;
    img.alt = 'Controller QR Code';
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=10&data=${encodeURIComponent(url)}`;
    box.appendChild(img);
  }

  _initNetwork() {
    this.net = new HostNetwork(this.roomCode, {
      onControllerJoin: (peerId, name) => {
        this.controllers.set(peerId, { name });
        this.el.netStatus.textContent = `Connected: ${this.controllers.size} phone(s)`;
        if (this.phase === 'PAIRING') {
          this.el.pairOverlay.classList.add('hidden');
          this.phase = 'SELECT_CHAR';
          this.showToast('Phone Connected! Pick your character on the controller.', 5000);
        }
        this._broadcast();
      },
      onControllerLeave: (peerId) => {
        this.controllers.delete(peerId);
        this.el.netStatus.textContent = this.controllers.size
          ? `Connected: ${this.controllers.size} phone(s)`
          : 'Waiting for controller...';
      },
      onCommand: (peerId, cmd) => this.handleCommand(peerId, cmd),
      onStatus: (txt) => {
        if (this.el.netStatus) this.el.netStatus.textContent = txt;
      },
    });
    this.net.start();
  }

  async _initWeatherAndClock() {
    const updateClock = () => {
      const t = getWaimateTime();
      this.el.clockHH.textContent = t.hh;
      this.el.clockMM.textContent = t.mm;
      const theme = computeSkyTheme(t.decimalHour, this.weather);
      this.world.applyWeatherTheme(theme, this.weather);
    };
    updateClock();
    setInterval(updateClock, 10000);

    this.weather = await fetchWaimateWeather();
    this.el.weatherBadge.textContent = `${this.weather.icon} Waimate ${this.weather.tempC}°C · ${this.weather.label}`;
    updateClock();
  }

  showToast(msg, ms = 3600) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.el.toast.classList.add('hidden'), ms);
  }

  _renderSoloCharPicker() {
    const box = this.el.soloSelect;
    box.innerHTML = `<div class="solo-title">Choose Your Character</div><div class="solo-grid">${CHARACTERS.map(
      (c) => `<button class="solo-char-btn" data-char="${c.id}"><img src="${c.photo}" alt="${c.name}"><span>${c.name}</span></button>`
    ).join('')}</div>`;
    box.classList.remove('hidden');
    box.querySelectorAll('[data-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.handleCommand('solo', { action: 'selectChar', charId: btn.dataset.char });
        this._renderSoloLevelPicker();
      });
    });
  }

  _renderSoloLevelPicker() {
    const box = this.el.soloSelect;
    box.innerHTML = `<div class="solo-title">Choose Level (Unlock Sequentially)</div><div class="solo-grid">${LEVELS.map(
      (l) => {
        const unlocked = (l.levelNumber || 1) <= this.maxUnlockedLevel;
        return `<button class="solo-char-btn" data-lvl="${l.id}" ${unlocked ? '' : 'disabled style="opacity:0.35;cursor:not-allowed;"'}><span>${unlocked ? `Lvl ${l.levelNumber}` : `🔒 Lvl ${l.levelNumber}`}</span><span style="font-size:12px;color:#cbd5e1">${unlocked ? (l.levelNumber === 10 ? '👹 BOSS' : l.levelNumber > 1 ? '😈 Elves' : '✨ Story') : `Beat Lvl ${l.levelNumber - 1}`}</span></button>`;
      }
    ).join('')}</div>`;
    box.classList.remove('hidden');
    box.querySelectorAll('[data-lvl]:not([disabled])').forEach((btn) => {
      btn.addEventListener('click', () => {
        box.classList.add('hidden');
        this.handleCommand('solo', { action: 'selectLevel', levelId: btn.dataset.lvl });
      });
    });
  }

  handleCommand(peerId, cmd) {
    if (!cmd) return;
    sound.unlock();

    if (cmd.action === 'selectChar') {
      const ch = CHARACTERS.find((c) => c.id === cmd.charId);
      if (!ch) return;
      // Multi-phone Co-Op: if game is already running, let new phone join with an untaken character!
      if (['PLAY_FAMILY', 'PLAY_RINGS', 'PLAY_FIREPIT', 'PLAY_RANDOM', 'BOSS_SHOWDOWN'].includes(this.phase)) {
        const startPos = this.level.nodes[ch.startNode].pos;
        this.peerPlayers.set(peerId, {
          charId: ch.id,
          nodeId: ch.startNode,
          pos: new THREE.Vector3(startPos[0], 0, startPos[2]),
          target: new THREE.Vector3(startPos[0], 0, startPos[2]),
        });
        this.foundIds.add(ch.id);
        this.world.revealNode(ch.startNode, this.level.nodes);
        this._syncFogVisibility();
        this.showToast(`🎮 ${ch.name} joined Co-Op on another phone!`, 3200);
        this._broadcast();
        return;
      }
      this.selectedCharId = ch.id;
      this.peerPlayers.set(peerId, { charId: ch.id, nodeId: ch.startNode, pos: this.playerPos, target: this.playerTarget });
      this.score = 0;
      this.phase = 'SELECT_LEVEL';
      this.showToast(`${ch.name} selected! Choose a level on the controller.`, 3000);
      this._broadcast();
      return;
    }

    if (cmd.action === 'selectLevel') {
      const idx = LEVELS.findIndex((l) => l.id === cmd.levelId);
      if (idx >= 0 && this.selectedCharId && (LEVELS[idx].levelNumber || 1) <= this.maxUnlockedLevel) {
        this.startLevel(idx);
      }
      return;
    }

    if (cmd.action === 'nextLevel') {
      const nextIdx = Math.min(LEVELS.length - 1, this.levelIndex + 1);
      if ((LEVELS[nextIdx].levelNumber || 1) <= this.maxUnlockedLevel) {
        this.startLevel(nextIdx);
      }
      return;
    }

    if (cmd.action === 'joy' && ['PLAY_FAMILY', 'PLAY_RINGS', 'PLAY_FIREPIT', 'PLAY_RANDOM', 'BOSS_SHOWDOWN', 'BONUS_PLAY'].includes(this.phase)) {
      const coop = this.peerPlayers.get(peerId);
      if (coop && coop.charId !== this.selectedCharId) {
        coop.joy = { x: Number(cmd.dx) || 0, y: Number(cmd.dy) || 0 };
      } else {
        this.primaryJoy = { x: Number(cmd.dx) || 0, y: Number(cmd.dy) || 0 };
      }
      return;
    }

    if (cmd.action === 'jump') {
      const coop = this.peerPlayers.get(peerId);
      if (coop && coop.charId !== this.selectedCharId) {
        if ((coop.jumpY || 0) <= 0.05) { coop.jumpV = 6.8; sound.playJump(); }
      } else if (this.primaryJumpY <= 0.05) {
        this.primaryJumpV = 6.8;
        sound.playJump();
      }
      return;
    }

    if (cmd.action === 'emoteDance') {
      const coop = this.peerPlayers.get(peerId);
      if (coop && coop.charId !== this.selectedCharId) coop.danceTimer = 2.6;
      else this.primaryDanceTimer = 2.6;
      sound.playFound();
      return;
    }

    if (cmd.action === 'cycleCamera') {
      const modes = ['follow', 'closeup', 'overhead'];
      this.cameraMode = modes[(modes.indexOf(this.cameraMode) + 1) % modes.length];
      this.showToast(`🎥 Camera: ${this.cameraMode.toUpperCase()}`, 1800);
      return;
    }

    if (cmd.action === 'move' && ['PLAY_FAMILY', 'PLAY_RINGS', 'PLAY_FIREPIT', 'PLAY_RANDOM', 'BOSS_SHOWDOWN', 'BONUS_PLAY'].includes(this.phase)) {
      const coop = this.peerPlayers.get(peerId);
      if (coop && coop.charId !== this.selectedCharId) {
        const nextId = this.level.nodes[coop.nodeId]?.links?.[cmd.dir];
        if (nextId && this.level.nodes[nextId]) {
          coop.nodeId = nextId;
          const np = this.level.nodes[nextId].pos;
          coop.target.set(np[0], 0, np[2]);
          sound.playStep();
          this.world.revealNode(nextId, this.level.nodes);
          this._syncFogVisibility();
          this._checkNodePickup(nextId, false);
          this._broadcast();
        }
        return;
      }
      const node = this.level.nodes[this.currentNodeId];
      const nextId = node?.links?.[cmd.dir];
      if (nextId && this.level.nodes[nextId]) {
        this.moveToNode(nextId);
      }
      return;
    }

    if (cmd.action === 'interact') {
      const coop = this.peerPlayers.get(peerId);
      const activeNode = coop && coop.charId !== this.selectedCharId ? coop.nodeId : this.currentNodeId;
      this._interactProp(activeNode);
      this._checkNodePickup(activeNode, true);
      return;
    }

    if (cmd.action === 'sicStormy' && ['PLAY_RANDOM', 'BOSS_SHOWDOWN'].includes(this.phase)) {
      this.commandStormyAttack();
      return;
    }

    if (this.phase === 'FINALE_PARTY') {
      if (cmd.action === 'bark') this.triggerStormyAntic('bark');
      if (cmd.action === 'zoomies') this.triggerStormyAntic('zoomies');
      if (cmd.action === 'spin') this.triggerStormyAntic('spin');
      if (cmd.action === 'firework') {
        this.world.launchFirework();
        this.world.launchFirework();
        sound.playFirework();
      }
    }
  }

  _clearDynamicActors() {
    for (const p of this.people.values()) this.world.scene.remove(p);
    this.people.clear();
    this.elves.forEach((e) => this.world.scene.remove(e));
    this.elves = [];
    if (this.bossGoblin) { this.world.scene.remove(this.bossGoblin); this.bossGoblin = null; }
    if (this.skylineRig) { this.world.scene.remove(this.skylineRig); this.skylineRig = null; }
    if (this.nikko) { this.world.scene.remove(this.nikko); this.nikko = null; }
    if (this.stormy) { this.world.scene.remove(this.stormy); this.stormy = null; }
    this.world.clearCrackers();
    this.world.clearPowerups();
    this.world.pointCompass(this.playerPos, null);
    this.speedBoostTimer = 0;
    this.el.minimap?.classList.add('hidden');
    this.el.finaleBanner.classList.add('hidden');
    this.el.soloParty.classList.add('hidden');
    this.el.scoresOverlay.classList.add('hidden');
    this.megaStormyActive = false;
    this.stormyHuntTarget = null;
  }

  startLevel(idx) {
    this._clearDynamicActors();
    this.levelIndex = idx;
    this.level = LEVELS[idx];
    this.foundIds.clear();
    this.ringsCollected = 0;

    // Spawn family members
    CHARACTERS.forEach((def) => {
      const person = createPerson(def);
      const n = this.level.nodes[def.startNode];
      person.position.set(n.pos[0], 0, n.pos[2]);
      person.userData.startNode = def.startNode;
      this.world.scene.add(person);
      this.people.set(def.id, person);
    });

    const playerDef = CHARACTERS.find((c) => c.id === this.selectedCharId);
    this.currentNodeId = playerDef.startNode;
    const startPos = this.level.nodes[this.currentNodeId].pos;
    this.playerPos.set(startPos[0], 0, startPos[2]);
    this.playerTarget.copy(this.playerPos);
    this.foundIds.add(this.selectedCharId);

    // Start cheerful Christmas Jingle music during gameplay!
    sound.startJingle();

    if (idx === 0) {
      // Level 1: Play Cinematic Story Opening first, then start exploration!
      this.totalRings = this.level.crackerNodes.length;
      this.phase = 'STORY_INTRO';
      this.introTime = 0;
      this.el.statTimer.classList.add('hidden');
      this.el.soloSicBtn?.classList.add('hidden');
      this.el.minimap?.classList.add('hidden');
      this.el.cinemaBars?.classList.remove('hidden');
      this.world.setFinaleFogClear(false);
      this.world.resetFogOfWar(this.currentNodeId, this.level.nodes);
      this._syncFogVisibility();
    } else if (this.level.mode === 'CARSHOW') {
      this.phase = 'BONUS_PLAY';
      this.totalRings = 0;
      this.el.statTimer.classList.add('hidden');
      this.el.soloSicBtn?.classList.add('hidden');
      CHARACTERS.forEach((c) => this.foundIds.add(c.id));
      this.world.setFinaleFogClear(true);
      this._syncFogVisibility();
      // Park Nikko's White Pearl 2005 Skyline on the front lawn for the Car Show!
      this.skylineRig = createSkylineSleigh();
      this.skylineRig.position.set(1.5, 0, 10.5);
      this.skylineRig.rotation.y = 0.2;
      this.world.scene.add(this.skylineRig);
      this.moveToNode('driveway_south');
      this.showToast('🚗 CAR SHOW! Tap Interact / Prop to rev Tony\'s Falcon, Kaden\'s Bluebird & Nikko\'s Skyline!', 5000);
    } else if (this.level.mode === 'OVAL') {
      this.phase = 'BONUS_PLAY';
      this.timeLeft = this.level.timeLimitSec || 120;
      this.totalRings = 10;
      this.el.statTimer.classList.remove('hidden');
      CHARACTERS.forEach((c) => this.foundIds.add(c.id));
      this.world.setFinaleFogClear(true);
      this._syncFogVisibility();
      this.world.spawnCrackers(pickRandomCrackerNodes(10), this.level.nodes);
      this.showToast('⚽ WAIMATE OVAL KICK-ABOUT! Use Free-Roam Joystick or Waypoints to grab 10 crackers in 2:00!', 5000);
    } else {
      // Levels 2–10: Random Generator + 5:00 Timer + Naughty Elves + Stormy Ally + Level 10 Boss Goblin!
      this.timeLeft = this.level.timeLimitSec || 300;
      this.totalRings = 10;
      this.phase = this.level.mode === 'BOSS' ? 'BOSS_SHOWDOWN' : 'PLAY_RANDOM';
      this.el.statTimer.classList.remove('hidden');
      if (this.soloMode) this.el.soloSicBtn?.classList.remove('hidden');

      // Everyone is already together, Fog of War starts fresh
      CHARACTERS.forEach((c) => this.foundIds.add(c.id));
      this.world.setFinaleFogClear(false);
      this.world.resetFogOfWar(this.currentNodeId, this.level.nodes);
      this._syncFogVisibility();

      // Spawn 10 randomly placed Christmas Crackers + Power-Ups (Speed Boots & Stormy Treat!)
      const randomNodes = pickRandomCrackerNodes(10);
      this.world.spawnCrackers(randomNodes, this.level.nodes);
      this.world.spawnPowerup('front_yard', 'speed', this.level.nodes);
      this.world.spawnPowerup('bbq', 'treat', this.level.nodes);

      // Spawn Stormy beside the player to chase/eat Naughty Elves!
      this.stormy = createStormy();
      this.stormy.position.set(startPos[0] + 1.4, 0, startPos[2] + 1.0);
      this.world.scene.add(this.stormy);

      // Spawn Naughty Elves
      const nodeIds = Object.keys(this.level.nodes);
      for (let i = 0; i < (this.level.elfCount || 2); i++) {
        const elf = createElf(i);
        const rNode = nodeIds[(i * 3 + 4) % nodeIds.length];
        const pos = this.level.nodes[rNode].pos;
        elf.position.set(pos[0], 0, pos[2]);
        elf.userData.nodeId = rNode;
        elf.userData.targetNodeId = rNode;
        this.world.scene.add(elf);
        this.elves.push(elf);
      }

      if (this.phase === 'BOSS_SHOWDOWN') {
        this.bossGoblin = createBossGoblin();
        const fp = this.level.nodes.firepit.pos;
        this.bossGoblin.position.set(fp[0], 0, fp[2]);
        this.bossGoblin.userData.nodeId = 'firepit';
        this.world.scene.add(this.bossGoblin);
        this.world.setFinaleFogClear(true);
        this.showToast('👹 LEVEL 10 BOSS GOBLIN! Collect 10 crackers & unleash MEGA STORMY!', 5500);
      } else {
        this.showToast(`Level ${this.level.levelNumber}: Grab 10 crackers in 5:00! Tap Sic Stormy to eat Naughty Elves!`, 5200);
      }
    }

    this.el.minimap?.classList.remove('hidden');
    this.world.highlightCurrentNode(this.currentNodeId);
    this._updateHUD();
    this._updateSoloControls();
    this._broadcast();
  }

  _interactProp(nodeId) {
    if (this.level.mode === 'CARSHOW') {
      this.world.revCar('falcon');
      this.world.revCar('bluebird');
      sound.playCarRev('v8');
      setTimeout(() => sound.playCarRev('turbo'), 350);
      setTimeout(() => sound.playHorn(), 750);
      this.world.launchFirework(6.5, 9, 9.2);
      this.score += 50;
      this.showToast('🚗 REV BATTLE! Blue Falcon V8 + Silver Bluebird + White Pearl Skyline! (+50)', 2600);
      return;
    }
    if (nodeId === 'front_yard') {
      this.world.kickSoccerBall();
      sound.playStep();
      this.showToast('⚽ GOAL! Addison kicked the soccer ball across the front yard!', 2200);
    } else if (nodeId === 'swing') {
      this.world.pushSwing();
      sound.playRing();
      this.showToast('🌳 Whoosh! Pushed Stella\'s fruit tree swing sky-high!', 2200);
    } else if (nodeId === 'bbq') {
      sound.playSizzle();
      this.showToast('🌭 SIZZLE! Flipped the snags on Tony\'s BBQ!', 2200);
    } else if (nodeId === 'driveway_south') {
      this.world.revCar('falcon');
      sound.playCarRev('v8');
      this.showToast('🚗 VROOOM! Revved Tony\'s Blue Ford Falcon (Tone\'s Bistro)!', 2400);
    } else if (nodeId === 'garage') {
      this.world.revCar('bluebird');
      sound.playCarRev('turbo');
      this.showToast('🏎️ BRAAAP! Revved Kaden\'s Silver Nissan Bluebird!', 2400);
    }
  }

  _syncFogVisibility() {
    CHARACTERS.forEach((def) => {
      const p = this.people.get(def.id);
      if (!p) return;
      const revealed = this.foundIds.has(def.id) || this.world.isNodeRevealed(def.startNode);
      p.visible = revealed;
    });
  }

  moveToNode(nodeId) {
    this.currentNodeId = nodeId;
    const n = this.level.nodes[nodeId];
    this.playerTarget.set(n.pos[0], 0, n.pos[2]);
    this.isMoving = true;
    sound.playStep();
    this.world.revealNode(nodeId, this.level.nodes);
    this._syncFogVisibility();
    this.world.highlightCurrentNode(nodeId);
    this._checkCurrentNodeEvents(false);
    this._updateHUD();
    this._updateSoloControls();
    this._broadcast();
  }

  commandStormyAttack() {
    if (!this.stormy) return;

    // Level 10 Boss Showdown: When ready (or crackers collected), MEGA STORMY grows huge & eats the Boss Goblin!
    if (this.phase === 'BOSS_SHOWDOWN' && this.bossGoblin && this.bossGoblin.userData.alive) {
      if (this.ringsCollected >= this.totalRings) {
        this.triggerMegaStormyBossEat();
        return;
      }
      // If crackers not all collected yet, Stormy still chases elves first!
    }

    // Find closest living Naughty Elf
    let best = null;
    let bestDist = Infinity;
    for (const elf of this.elves) {
      if (!elf.userData.alive) continue;
      const d = this.stormy.position.distanceTo(elf.position);
      if (d < bestDist) {
        bestDist = d;
        best = elf;
      }
    }
    if (best) {
      this.stormyHuntTarget = best;
      this.stormy.userData.bubble.userData.setText('GRRR! GET ELF!');
      this.stormy.userData.bubble.visible = true;
      this.stormy.userData.bubbleTimer = 2.0;
      sound.playBark(2);
      this.showToast('🐶 Stormy is chasing a Naughty Elf!', 2200);
    } else if (this.phase === 'BOSS_SHOWDOWN' && this.bossGoblin?.userData.alive) {
      this.showToast(`Collect ${this.totalRings - this.ringsCollected} more crackers to power up MEGA STORMY!`, 2600);
    } else {
      this.triggerStormyAntic('bark');
    }
  }

  triggerMegaStormyBossEat() {
    if (this.megaStormyActive) return;
    this.megaStormyActive = true;
    this.bossDefeatTimer = 0;
    sound.playPowerup();
    sound.playBark(2);
    this.stormy.userData.bubble.userData.setText('⚡ MEGA STORMY!! ⚡');
    this.stormy.userData.bubble.visible = true;
    this.stormy.userData.bubbleTimer = 5.0;
    this.showToast('⚡ STORMY GOT SUPERPOWERS AND GREW MASSIVE!! CHOMP THAT BOSS GOBLIN! 🐶👹', 5000);
  }

  _checkCurrentNodeEvents(manual) {
    this._checkNodePickup(this.currentNodeId, manual);
  }

  _checkNodePickup(nodeId, manual) {
    // Check Power-Up pickups
    const pType = this.world.collectPowerup(nodeId);
    if (pType === 'speed') {
      this.speedBoostTimer = 15;
      sound.playPowerup();
      this.showToast('⚡ SPEED BOOTS! 2x Walk Speed for 15 seconds!', 2600);
    } else if (pType === 'treat') {
      this.score += 200;
      sound.playPowerup();
      this.commandStormyAttack();
      this.showToast('🦴 STORMY MEGA-TREAT! +200 pts & Stormy charges the Elves!', 2800);
    }

    if (this.phase === 'PLAY_FAMILY') {
      let newlyFound = false;
      CHARACTERS.forEach((def) => {
        if (!this.foundIds.has(def.id) && def.startNode === nodeId) {
          this.foundIds.add(def.id);
          newlyFound = true;
          this.score += 100;
          this.cinematicZoom = 1.6;
          sound.playFound();
          this.showToast(`${def.foundQuote} (+100)`, 4200);
        }
      });
      this._syncFogVisibility();

      if (newlyFound && this.foundIds.size === CHARACTERS.length) {
        this.phase = 'PLAY_RINGS';
        this.world.spawnCrackers(this.level.crackerNodes, this.level.nodes);
        setTimeout(() => {
          this.showToast('All family found! Now collect all 10 Christmas Crackers around Castle Waimate!', 5000);
          this._updateHUD();
          this._broadcast();
        }, 1600);
      }
    } else if (this.phase === 'PLAY_RINGS') {
      if (this.world.collectCracker(nodeId)) {
        this.ringsCollected++;
        this.score += 100;
        this.cinematicZoom = 0.8;
        sound.playRing();
        this.showToast(`Christmas Cracker ${this.ringsCollected} / ${this.totalRings}! (+100) 🧨`, 2200);
        if (this.ringsCollected >= this.totalRings) {
          this.phase = 'PLAY_FIREPIT';
          this.showToast('All 10 Christmas Crackers found! Gather at the Backyard Fire Pit!', 5500);
        }
      } else if (manual && !['front_yard', 'swing', 'bbq', 'driveway_south', 'garage'].includes(nodeId)) {
        this.showToast('Look for spinning Christmas Crackers around Castle Waimate!', 2200);
      }
    } else if (this.phase === 'PLAY_FIREPIT') {
      if (nodeId === this.level.firepitNode) {
        this._unlockLevel(2);
        this._saveHighScore('Level 1 Cleared');
        this.startFinale();
      }
    } else if (this.phase === 'PLAY_RANDOM' || this.phase === 'BOSS_SHOWDOWN' || this.phase === 'BONUS_PLAY') {
      if (this.world.collectCracker(nodeId)) {
        this.ringsCollected++;
        this.score += 100;
        this.cinematicZoom = 0.75;
        sound.playRing();
        this.showToast(`Cracker ${this.ringsCollected}/${this.totalRings} grabbed! (+100) 🧨`, 2000);

        if (this.ringsCollected >= this.totalRings && this.totalRings > 0) {
          const timeBonus = Math.round(this.timeLeft);
          this.score += timeBonus;
          if (this.phase === 'BOSS_SHOWDOWN') {
            this.triggerMegaStormyBossEat();
          } else if (this.phase === 'BONUS_PLAY') {
            this._saveHighScore('Waimate Oval Bonus Cleared');
            this.showToast(`🏆 WAIMATE OVAL COMPLETE! +${timeBonus} Time Bonus!`, 4500);
            sound.playFound();
            this.world.launchFirework();
          } else {
            this._unlockLevel((this.level.levelNumber || 2) + 1);
            this._saveHighScore(`Level ${this.level.levelNumber} Cleared`);
            this.showToast(`🎉 Level ${this.level.levelNumber} Complete! +${timeBonus} Time Bonus! Loading Level ${this.level.levelNumber + 1}...`, 4200);
            sound.playFound();
            setTimeout(() => this.startLevel(this.levelIndex + 1), 3600);
          }
        }
      }
    }
    this._updateHUD();
    this._broadcast();
  }

  startFinale() {
    this.phase = 'FINALE_CRACKERS';
    this.finaleTime = 0;
    this.crackerThrowTimer = 0;
    this.crackersThrownCount = 0;
    this.el.soloPad.classList.add('hidden');
    this.el.soloSicBtn?.classList.add('hidden');
    this.el.statTimer.classList.add('hidden');
    this.world.setFinaleFogClear(true);
    for (const p of this.people.values()) p.visible = true;

    const fp = this.level.nodes.firepit.pos;
    CHARACTERS.forEach((def, i) => {
      const p = this.people.get(def.id);
      const ang = (i / 5) * Math.PI * 2 + 0.4;
      p.userData.circlePos = new THREE.Vector3(fp[0] + Math.cos(ang) * 3.5, 0, fp[2] + Math.sin(ang) * 3.5);
    });

    this.showToast('🧨 Everyone throws all 10 Christmas Crackers onto the Fire Pit! BOOM!! 🎆', 4000);
    sound.playFound();
    this._updateHUD();
    this._broadcast();
  }

  _beginSkylineArrival() {
    this.phase = 'FINALE_ARRIVAL';
    this.finaleTime = 0;
    this.skylineRig = createSkylineSleigh();
    this.skylineRig.position.set(28, 22, -38);
    this.skylineRig.rotation.y = -0.75;
    this.world.scene.add(this.skylineRig);

    this.showToast('🎆 The Fireworks summoned Uncle Nikko! Look up — White Pearl 2005 Skyline & Reindeer!!', 4500);
    sound.playFound();
    this._updateHUD();
    this._broadcast();
  }

  _spawnNikkoAndStormy() {
    const fp = this.level.nodes.firepit.pos;
    this.nikko = createPerson({
      id: 'nikko',
      name: 'Uncle Nikko',
      photo: 'assets/photos/nikko.jpg',
      shirt: 0xdc2626,
      pants: 0x0f172a,
      accent: 0xfacc15,
      height: 1.12,
    });
    this.nikko.position.set(fp[0] + 6.8, 0, fp[2] - 1.0);
    this.nikko.userData.circlePos = new THREE.Vector3(fp[0] + 2.4, 0, fp[2] + 2.5);
    this.world.scene.add(this.nikko);

    if (!this.stormy) {
      this.stormy = createStormy();
      this.world.scene.add(this.stormy);
    }
    this.stormy.scale.setScalar(1.0);
    this.stormy.position.set(fp[0] + 5.8, 0, fp[2] + 0.8);

    this.phase = 'FINALE_PARTY';
    clearTimeout(this._toastTimer);
    this.el.toast.classList.add('hidden');
    this.el.finaleBanner.classList.remove('hidden');
    if (this.soloMode) this.el.soloParty.classList.remove('hidden');

    this.el.minimap?.classList.add('hidden');
    this.world.pointCompass(this.playerPos, null);
    sound.playOptionalVoice('assets/audio/nikko.mp3');
    sound.startTechno();
    this.triggerStormyAntic('bark');
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        this.world.launchFirework();
        sound.playFirework();
      }, i * 320);
    }
    this._updateHUD();
    this._broadcast();
  }

  triggerStormyAntic(type) {
    if (!this.stormy) return;
    const u = this.stormy.userData;
    u.action = type;
    u.actionTimer = type === 'zoomies' ? 3.2 : 1.8;
    const quote = type === 'zoomies'
      ? 'ZOOMIES!! 🐾'
      : type === 'spin'
        ? 'SPINNING! 🌀'
        : STORMY_QUOTES[Math.floor(Math.random() * STORMY_QUOTES.length)];
    u.bubble.userData.setText(quote);
    u.bubble.visible = true;
    u.bubbleTimer = 2.2;
    sound.playBark(type === 'zoomies' ? 2 : type === 'spin' ? 1 : 0);
  }

  _updateHUD() {
    const node = this.level.nodes[this.currentNodeId];
    this.el.locationBadge.textContent = `📍 ${node ? node.label : 'Castle Waimate'}`;
    const othersFound = Math.max(0, this.foundIds.size - 1);
    this.el.statFamily.textContent = `👨‍👩‍👧‍👦 Family ${othersFound}/4`;
    this.el.statRings.textContent = `🧨 Crackers ${this.ringsCollected}/${this.totalRings}`;
    this.el.statScore.textContent = `⭐ ${Math.round(this.score)}`;

    if (['PLAY_RANDOM', 'BOSS_SHOWDOWN'].includes(this.phase)) {
      const m = String(Math.floor(this.timeLeft / 60)).padStart(2, '0');
      const s = String(Math.floor(this.timeLeft % 60)).padStart(2, '0');
      this.el.statTimer.innerHTML = `⏱️ ${m}<span class="blink-colon">:</span>${s}`;
    }

    const objMap = {
      BOOT: 'Tap Start to wake TV & Audio',
      PAIRING: 'Scan QR Code with Android Controller',
      SELECT_CHAR: 'Pick Your Character on Phone',
      SELECT_LEVEL: 'Choose a Level (1–10) to Begin',
      PLAY_FAMILY: `Level 1 · Find all family members (${othersFound}/4)`,
      PLAY_RINGS: `Level 1 · Collect 10 Christmas Crackers (${this.ringsCollected}/10)`,
      PLAY_FIREPIT: 'Level 1 · Gather at the Backyard Fire Pit!',
      PLAY_RANDOM: `Level ${this.level.levelNumber} · Grab 10 Crackers before time runs out! Sic Stormy on Elves!`,
      BOSS_SHOWDOWN: `LEVEL 10 BOSS GOBLIN · Grab 10 Crackers & Unleash MEGA STORMY!`,
      FINALE_CRACKERS: '🧨 Throwing all 10 Christmas Crackers on the Fire Pit -> Fireworks Show!',
      FINALE_ARRIVAL: 'Look up! Uncle Nikko arrives in the White Pearl 2005 Skyline!',
      FINALE_PARTY: 'Techno Party, Fireworks & Stormy! (Tap Next Level for Elf Hunt!)',
      TIME_UP: 'Time Up! Tap Next Level or Restart on Controller!',
    };
    this.el.objectiveText.textContent = objMap[this.phase] || '';
  }

  _updateSoloControls() {
    if (!this.soloMode) return;
    const inPlay = ['PLAY_FAMILY', 'PLAY_RINGS', 'PLAY_FIREPIT', 'PLAY_RANDOM', 'BOSS_SHOWDOWN'].includes(this.phase);
    this.el.soloPad.classList.toggle('hidden', !inPlay);
    if (!inPlay) return;
    const links = this.level.nodes[this.currentNodeId]?.links || {};
    document.querySelectorAll('[data-dir]').forEach((btn) => {
      const dest = links[btn.dataset.dir];
      btn.disabled = !dest;
      btn.querySelector('.dir-dest').textContent = dest ? this.level.nodes[dest].label : '—';
    });
  }

  _broadcast() {
    const takenChars = [...new Set([this.selectedCharId, ...Array.from(this.peerPlayers.values()).map((p) => p.charId)].filter(Boolean))];
    this.net.broadcastState((peerId) => {
      const coop = this.peerPlayers.get(peerId);
      const activeNodeId = coop && coop.charId !== this.selectedCharId ? coop.nodeId : this.currentNodeId;
      const node = this.level.nodes[activeNodeId];
      const dirs = {};
      ['forward', 'back', 'left', 'right'].forEach((d) => {
        const targetId = node?.links?.[d];
        dirs[d] = targetId ? this.level.nodes[targetId].label : null;
      });
      return {
        phase: this.phase,
        levelNumber: this.level.levelNumber || 1,
        selectedCharId: this.selectedCharId,
        myCharId: coop ? coop.charId : (peerId === 'local-tab' ? this.selectedCharId : null),
        takenChars,
        locationLabel: node?.label || 'Castle Waimate',
        dirs,
        score: Math.round(this.score),
        timeLeft: Math.ceil(this.timeLeft),
        hasTimer: ['PLAY_RANDOM', 'BOSS_SHOWDOWN'].includes(this.phase) || this.level.mode === 'OVAL',
        familyFound: Math.max(0, this.foundIds.size - 1),
        ringsCollected: this.ringsCollected,
        totalRings: this.totalRings,
        characters: CHARACTERS.map((c) => ({ id: c.id, name: c.name, role: c.role, photo: c.photo })),
        levels: LEVELS.map((l) => ({
          id: l.id,
          name: l.name,
          subtitle: (l.levelNumber || 1) <= this.maxUnlockedLevel ? l.subtitle : `🔒 Complete Level ${(l.levelNumber || 2) - 1} to unlock!`,
          unlocked: (l.levelNumber || 1) <= this.maxUnlockedLevel,
        })),
      };
    });
  }

  _updateCompass() {
    let target = null;
    if (this.phase === 'PLAY_FAMILY') {
      const missing = CHARACTERS.find((c) => !this.foundIds.has(c.id));
      if (missing) target = this.level.nodes[missing.startNode]?.pos;
    } else if (['PLAY_RINGS', 'PLAY_RANDOM', 'BOSS_SHOWDOWN'].includes(this.phase)) {
      const firstId = this.world.crackerMeshes.keys().next().value;
      if (firstId) target = this.level.nodes[firstId]?.pos;
    } else if (this.phase === 'PLAY_FIREPIT') {
      target = this.level.nodes.firepit?.pos;
    }
    this.world.pointCompass(this.playerPos, target);
  }

  _renderMinimap() {
    const cv = this.el.minimap;
    if (!cv || cv.classList.contains('hidden')) return;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    const toXY = (x, z) => [84 + x * 4.2, 84 + (z + 2) * 3.8];

    // Draw nodes
    Object.values(this.level.nodes).forEach((n) => {
      const [mx, my] = toXY(n.pos[0], n.pos[2]);
      ctx.beginPath();
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = this.world.isNodeRevealed(n.id) ? '#38bdf8' : '#334155';
      ctx.fill();
    });

    // Draw Christmas Crackers (gold dots)
    for (const id of this.world.crackerMeshes.keys()) {
      const n = this.level.nodes[id];
      if (!n) continue;
      const [mx, my] = toXY(n.pos[0], n.pos[2]);
      ctx.beginPath();
      ctx.arc(mx, my, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.fill();
    }

    // Draw Naughty Elves (red blips)
    this.elves.forEach((e) => {
      if (!e.userData.alive) return;
      const [mx, my] = toXY(e.position.x, e.position.z);
      ctx.beginPath();
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
    });

    // Draw Fire Pit (orange)
    const fp = this.level.nodes.firepit.pos;
    const [fx, fy] = toXY(fp[0], fp[2]);
    ctx.beginPath();
    ctx.arc(fx, fy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();

    // Draw primary player (bright green pulse)
    const [px, py] = toXY(this.playerPos.x, this.playerPos.z);
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#4ade80';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  _updateElvesAndStormy(dt) {
    const allNodeIds = Object.keys(this.level.nodes);

    // 5-minute countdown timer
    if (!this.megaStormyActive) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      this._updateHUD();
      if (this.timeLeft <= 0) {
        this.phase = 'TIME_UP';
        this._saveHighScore(`Time Up (Lvl ${this.level.levelNumber})`);
        this.toggleScoreboard(true);
        this._broadcast();
        return;
      }
    }

    // Move Naughty Elves & steal/regenerate crackers at different spots!
    this.elves.forEach((elf) => {
      const u = elf.userData;
      if (!u.alive) return;
      const targetPos = this.level.nodes[u.targetNodeId].pos;
      const tv = new THREE.Vector3(targetPos[0], 0, targetPos[2]);
      const d = elf.position.distanceTo(tv);
      if (d > 0.25) {
        const v = tv.clone().sub(elf.position).normalize();
        elf.position.addScaledVector(v, Math.min(d, dt * (2.6 + (this.level.levelNumber || 2) * 0.22)));
        elf.rotation.y = Math.atan2(v.x, v.z);
        elf.position.y = Math.abs(Math.sin(this.elapsed * 12)) * 0.16;
      } else {
        u.nodeId = u.targetNodeId;
        // Steal uncollected cracker at this node & regenerate it at a DIFFERENT node!
        if (this.world.crackerMeshes.has(u.nodeId)) {
          this.world.collectCracker(u.nodeId);
          const candidates = allNodeIds.filter((id) => id !== u.nodeId && !this.world.crackerMeshes.has(id));
          if (candidates.length > 0) {
            const newSpot = candidates[Math.floor(Math.random() * candidates.length)];
            this.world.spawnSingleCracker(newSpot, this.level.nodes);
            sound.playElfLaugh();
            this.showToast(`😈 Naughty Elf stole a cracker! It respawned at ${this.level.nodes[newSpot].label}!`, 2600);
          }
        }
        u.moveTimer -= dt;
        if (u.moveTimer <= 0) {
          u.moveTimer = 1.8 + Math.random() * 1.8;
          const links = Object.values(this.level.nodes[u.nodeId].links || {});
          u.targetNodeId = links.length ? links[Math.floor(Math.random() * links.length)] : allNodeIds[0];
        }
      }
    });

    // Animate Level 10 Boss Goblin
    if (this.bossGoblin && this.bossGoblin.userData.alive) {
      const bu = this.bossGoblin.userData;
      bu.armL.rotation.x = Math.sin(this.elapsed * 5) * 0.6;
      bu.armR.rotation.x = -Math.sin(this.elapsed * 5) * 0.6;
      this.bossGoblin.position.y = Math.abs(Math.sin(this.elapsed * 4)) * 0.22;
    }

    // Animate Stormy Ally / Elf Hunter / MEGA STORMY Boss Eater!
    if (this.stormy) {
      const su = this.stormy.userData;
      su.tail.rotation.y = Math.sin(this.elapsed * 20) * 0.55;
      if (su.bubbleTimer > 0) {
        su.bubbleTimer -= dt;
        if (su.bubbleTimer <= 0) su.bubble.visible = false;
      }

      if (this.megaStormyActive && this.bossGoblin) {
        this.bossDefeatTimer += dt;
        // Grow Stormy MASSIVE (3.6x!) and charge the Boss Goblin!
        const targetScale = Math.min(3.6, 1.0 + this.bossDefeatTimer * 1.6);
        this.stormy.scale.setScalar(targetScale);
        const dir = this.bossGoblin.position.clone().sub(this.stormy.position);
        if (dir.length() > 1.4 && this.bossGoblin.userData.alive) {
          dir.normalize();
          this.stormy.position.addScaledVector(dir, dt * 11);
          this.stormy.rotation.y = Math.atan2(dir.x, dir.z);
        } else if (this.bossGoblin.userData.alive) {
          // CHOMP! Mega Stormy eats the Boss Goblin up!!
          this.bossGoblin.userData.alive = false;
          this.world.scene.remove(this.bossGoblin);
          this.score += 1000;
          sound.playChomp();
          sound.playFirework();
          this.world.launchFirework(0.5, 8, -17.5);
          su.bubble.userData.setText('BURP! DELICIOUS! 🐶');
          su.bubble.visible = true;
          su.bubbleTimer = 4.0;
          this._saveHighScore('Level 10 BOSS DEFEATED!');
          this.showToast('🏆 MEGA STORMY ATE THE BOSS GOBLIN UP!! +1000 PTS! CHRISTMAS SAVED!!', 5000);
          setTimeout(() => this.startFinale(), 2800);
        }
      } else if (this.stormyHuntTarget && this.stormyHuntTarget.userData.alive) {
        const dir = this.stormyHuntTarget.position.clone().sub(this.stormy.position);
        if (dir.length() > 0.8) {
          dir.normalize();
          this.stormy.position.addScaledVector(dir, dt * 12.5);
          this.stormy.rotation.y = Math.atan2(dir.x, dir.z);
          su.body.position.y = Math.abs(Math.sin(this.elapsed * 20)) * 0.25;
        } else {
          // CHOMP! Stormy eats the Naughty Elf!
          const elf = this.stormyHuntTarget;
          elf.userData.alive = false;
          elf.visible = false;
          this.stormyHuntTarget = null;
          this.score += 150;
          sound.playChomp();
          su.bubble.userData.setText('CHOMP! YUM! +150');
          su.bubble.visible = true;
          su.bubbleTimer = 2.2;
          this.showToast('🐶 CHOMP! Stormy ate a Naughty Elf! (+150 pts)', 2600);
          // Respawn elf after 18s to keep the chase fun
          setTimeout(() => {
            if (['PLAY_RANDOM', 'BOSS_SHOWDOWN'].includes(this.phase)) {
              elf.userData.alive = true;
              elf.visible = true;
            }
          }, 18000);
          this._updateHUD();
        }
      } else {
        // Follow player happily
        const target = this.playerPos.clone().add(new THREE.Vector3(1.5, 0, 1.2));
        const d = this.stormy.position.distanceTo(target);
        if (d > 0.3) {
          const v = target.clone().sub(this.stormy.position).normalize();
          this.stormy.position.addScaledVector(v, Math.min(d, dt * 7.8));
          this.stormy.rotation.y = Math.atan2(v.x, v.z);
        }
      }
    }
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    this.world.update(dt, this.elapsed);

    if (this.phase === 'STORY_INTRO') {
      this.introTime += dt;
      const t = this.introTime;
      const lines = [
        'Evening settles over Castle Waimate...',
        'A mysterious mist has swept across the yard — the family is scattered!',
        'Find everyone, collect 10 festive crackers & gather at the backyard fire pit!',
      ];
      const idx = Math.min(2, Math.floor(t / 2.5));
      if (this.el.cinemaCaption) this.el.cinemaCaption.textContent = lines[idx];
      // Sweeping aerial cinematic intro pan across Castle Waimate
      const ang = -0.6 + t * 0.18;
      this.camPosTarget.set(Math.sin(ang) * 24, 15.5 - t * 0.65, Math.cos(ang) * 20 + 4);
      this.camLookTarget.set(0, 1.5, -2);
      if (t >= 7.5) {
        this.el.cinemaBars?.classList.add('hidden');
        this.phase = 'PLAY_FAMILY';
        this.el.minimap?.classList.remove('hidden');
        this._updateHUD();
        this._updateSoloControls();
        this.showToast('Explore the mist around Castle Waimate & find the family!', 4200);
        this._broadcast();
      }
    } else if (['PLAY_FAMILY', 'PLAY_RINGS', 'PLAY_FIREPIT', 'PLAY_RANDOM', 'BOSS_SHOWDOWN', 'BONUS_PLAY'].includes(this.phase) && this.selectedCharId) {
      if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
      if (this.primaryDanceTimer > 0) this.primaryDanceTimer = Math.max(0, this.primaryDanceTimer - dt);
      const walkSpeed = this.speedBoostTimer > 0 ? 15.5 : 8.5;
      const player = this.people.get(this.selectedCharId);

      // Jump physics
      if (this.primaryJumpY > 0 || this.primaryJumpV > 0) {
        this.primaryJumpY += this.primaryJumpV * dt;
        this.primaryJumpV -= 18 * dt;
        if (this.primaryJumpY <= 0) { this.primaryJumpY = 0; this.primaryJumpV = 0; }
      }

      // Free-Roam Analog Joystick OR Waypoint movement
      const joyMag = Math.hypot(this.primaryJoy.x, this.primaryJoy.y);
      if (joyMag > 0.12) {
        this.isMoving = true;
        this.playerPos.x += this.primaryJoy.x * walkSpeed * dt;
        this.playerPos.z += this.primaryJoy.y * walkSpeed * dt;
        this.world.clampFreeRoamPos(this.playerPos, this.level.mode === 'OVAL');
        this.playerTarget.copy(this.playerPos);
        player.rotation.y = Math.atan2(this.primaryJoy.x, this.primaryJoy.y);
        animatePerson(player, dt, 'walk', this.elapsed);

        // Auto-detect nearest property node for Fog of War & pickups!
        for (const n of Object.values(this.level.nodes)) {
          const nd = Math.hypot(this.playerPos.x - n.pos[0], this.playerPos.z - n.pos[2]);
          if (nd < 2.6 && n.id !== this.currentNodeId) {
            this.currentNodeId = n.id;
            this.world.revealNode(n.id, this.level.nodes);
            this._syncFogVisibility();
            this.world.highlightCurrentNode(n.id);
            this._checkNodePickup(n.id, false);
            break;
          }
        }
      } else {
        const dist = this.playerPos.distanceTo(this.playerTarget);
        if (dist > 0.08) {
          const dir = this.playerTarget.clone().sub(this.playerPos).normalize();
          const step = Math.min(dist, dt * walkSpeed);
          this.playerPos.addScaledVector(dir, step);
          player.rotation.y = Math.atan2(dir.x, dir.z);
          animatePerson(player, dt, 'walk', this.elapsed);
        } else {
          this.isMoving = false;
          animatePerson(player, dt, this.primaryDanceTimer > 0 ? 'dance' : 'idle', this.elapsed);
        }
      }
      player.position.set(this.playerPos.x, this.primaryJumpY, this.playerPos.z);

      // Float Co-Op Leader Crown above primary/leading player when Co-Op active
      if (this.peerPlayers.size > 1) {
        this.leaderCrown.visible = true;
        this.leaderCrown.position.set(player.position.x, player.position.y + 3.0, player.position.z);
        this.leaderCrown.rotation.y = this.elapsed * 2.2;
      } else {
        this.leaderCrown.visible = false;
      }

      // Update Co-Op players (supporting both Waypoint & Free-Roam Joystick!)
      const coopChars = new Set();
      for (const coop of this.peerPlayers.values()) {
        if (coop.charId === this.selectedCharId) continue;
        coopChars.add(coop.charId);
        const cp = this.people.get(coop.charId);
        if (!cp) continue;
        if (coop.danceTimer > 0) coop.danceTimer = Math.max(0, coop.danceTimer - dt);
        if ((coop.jumpY || 0) > 0 || (coop.jumpV || 0) > 0) {
          coop.jumpY = (coop.jumpY || 0) + (coop.jumpV || 0) * dt;
          coop.jumpV = (coop.jumpV || 0) - 18 * dt;
          if (coop.jumpY <= 0) { coop.jumpY = 0; coop.jumpV = 0; }
        }
        const cj = coop.joy || { x: 0, y: 0 };
        if (Math.hypot(cj.x, cj.y) > 0.12) {
          coop.pos.x += cj.x * walkSpeed * dt;
          coop.pos.z += cj.y * walkSpeed * dt;
          this.world.clampFreeRoamPos(coop.pos, this.level.mode === 'OVAL');
          coop.target.copy(coop.pos);
          cp.rotation.y = Math.atan2(cj.x, cj.y);
          animatePerson(cp, dt, 'walk', this.elapsed);
          for (const n of Object.values(this.level.nodes)) {
            if (Math.hypot(coop.pos.x - n.pos[0], coop.pos.z - n.pos[2]) < 2.6 && n.id !== coop.nodeId) {
              coop.nodeId = n.id;
              this.world.revealNode(n.id, this.level.nodes);
              this._syncFogVisibility();
              this._checkNodePickup(n.id, false);
              break;
            }
          }
        } else {
          const cd = coop.pos.distanceTo(coop.target);
          if (cd > 0.08) {
            const v = coop.target.clone().sub(coop.pos).normalize();
            coop.pos.addScaledVector(v, Math.min(cd, dt * walkSpeed));
            cp.rotation.y = Math.atan2(v.x, v.z);
            animatePerson(cp, dt, 'walk', this.elapsed);
          } else {
            animatePerson(cp, dt, coop.danceTimer > 0 ? 'dance' : 'idle', this.elapsed);
          }
        }
        cp.position.set(coop.pos.x, coop.jumpY || 0, coop.pos.z);
      }

      let followIdx = 1;
      CHARACTERS.forEach((def) => {
        const p = this.people.get(def.id);
        if (!p || def.id === this.selectedCharId || coopChars.has(def.id)) return;
        if (this.foundIds.has(def.id)) {
          const offset = new THREE.Vector3(Math.sin(followIdx * 1.4) * 1.6, 0, 1.4 + followIdx * 1.15);
          const target = this.playerPos.clone().add(offset);
          const d = p.position.distanceTo(target);
          if (d > 0.2) {
            const v = target.clone().sub(p.position).normalize();
            p.position.addScaledVector(v, Math.min(d, dt * 7.2));
            p.rotation.y = Math.atan2(v.x, v.z);
            animatePerson(p, dt, 'walk', this.elapsed);
          } else {
            animatePerson(p, dt, 'idle', this.elapsed);
          }
          followIdx++;
        } else {
          animatePerson(p, dt, 'idle', this.elapsed);
        }
      });

      if (this.phase === 'PLAY_RANDOM' || this.phase === 'BOSS_SHOWDOWN') {
        this._updateElvesAndStormy(dt);
      }
      this._updateCompass();
      this._renderMinimap();

      if (this.cinematicZoom > 0) this.cinematicZoom = Math.max(0, this.cinematicZoom - dt * 1.4);
      if (this.isMoving) {
        this.idleTime = 0;
      } else {
        this.idleTime += dt;
      }

      if (this.cameraMode === 'overhead') {
        this.camPosTarget.set(this.playerPos.x * 0.5, 29, this.playerPos.z + 4);
        this.camLookTarget.set(this.playerPos.x * 0.5, 0, this.playerPos.z - 2);
      } else if (this.cameraMode === 'closeup') {
        this.camPosTarget.set(this.playerPos.x, 4.4, this.playerPos.z + 6.4);
        this.camLookTarget.set(this.playerPos.x, 1.5, this.playerPos.z);
      } else if (this.idleTime > 1.2) {
        // Cinematic zoom-in & slow hero orbit when character stops
        const blend = Math.min(1, (this.idleTime - 1.2) / 2.2);
        const orbitAng = (this.idleTime - 1.2) * 0.42;
        const radius = 13.2 - blend * 5.8;
        const height = 10.6 - blend * 5.0;
        this.camPosTarget.set(
          this.playerPos.x + Math.sin(orbitAng) * radius,
          height,
          this.playerPos.z + Math.cos(orbitAng) * radius
        );
        this.camLookTarget.set(this.playerPos.x, 1.55, this.playerPos.z);
      } else {
        const zoomPull = this.cinematicZoom * 2.8;
        this.camPosTarget.set(this.playerPos.x * 0.78, 10.6 - zoomPull * 0.45, this.playerPos.z + 13.2 - zoomPull);
        this.camLookTarget.set(this.playerPos.x * 0.88, 1.5, this.playerPos.z - 1.8);
      }
    } else if (this.phase === 'FINALE_CRACKERS' || this.phase === 'FINALE_ARRIVAL' || this.phase === 'FINALE_PARTY') {
      const fp = new THREE.Vector3(0.5, 0, -17.5);
      CHARACTERS.forEach((def) => {
        const p = this.people.get(def.id);
        if (!p?.userData.circlePos) return;
        p.position.lerp(p.userData.circlePos, dt * 2.5);
        p.lookAt(fp.x, 0, fp.z);
        animatePerson(p, dt, this.phase === 'FINALE_PARTY' ? 'dance' : 'idle', this.elapsed);
      });

      if (this.phase === 'FINALE_CRACKERS') {
        this.crackerThrowTimer += dt;
        // Throw all 10 crackers sequentially from the family circle into the fire pit!
        if (this.crackersThrownCount < 10 && this.crackerThrowTimer >= 0.28) {
          this.crackerThrowTimer = 0;
          const thrower = this.people.get(CHARACTERS[this.crackersThrownCount % CHARACTERS.length].id);
          const startPos = thrower
            ? thrower.position.clone().add(new THREE.Vector3(0, 1.4, 0))
            : fp.clone().add(new THREE.Vector3(3, 1.4, 0));
          this.world.throwCrackerToFire(startPos, fp.clone().add(new THREE.Vector3(0, 0.8, 0)), this.crackersThrownCount);
          sound.playRing();
          if (this.crackersThrownCount % 2 === 1) sound.playFirework();
          this.crackersThrownCount++;
        }
        this.finaleTime += dt;
        if (this.finaleTime >= 4.2) {
          this._beginSkylineArrival();
        }
      }

      if (this.skylineRig) {
        this.finaleTime += dt;
        const t = Math.min(1, this.finaleTime / 4.8);
        const ease = 1 - Math.pow(1 - t, 3);
        const landingPos = new THREE.Vector3(8.5, 0.05, -17.5);
        const startPos = new THREE.Vector3(26, 20, -36);
        this.skylineRig.position.lerpVectors(startPos, landingPos, ease);
        this.skylineRig.position.y += Math.sin(t * Math.PI) * 3.5;

        this.skylineRig.userData.reindeerList.forEach((deer) => {
          const amp = t < 1 ? 0.35 : 0.1;
          deer.position.y = deer.userData.baseY + Math.sin(this.elapsed * 9 + deer.userData.phase) * amp;
        });

        if (this.phase === 'FINALE_ARRIVAL' && t >= 1) {
          this._spawnNikkoAndStormy();
        }
      }

      if (this.phase === 'FINALE_PARTY') {
        if (this.nikko) {
          this.nikko.position.lerp(this.nikko.userData.circlePos, dt * 2.4);
          this.nikko.lookAt(fp.x, 0, fp.z);
          animatePerson(this.nikko, dt, 'dance', this.elapsed);
        }

        if (this.stormy) {
          const su = this.stormy.userData;
          su.tail.rotation.y = Math.sin(this.elapsed * 22) * 0.55;
          if (su.bubbleTimer > 0) {
            su.bubbleTimer -= dt;
            if (su.bubbleTimer <= 0) su.bubble.visible = false;
          }
          if (su.actionTimer > 0) {
            su.actionTimer -= dt;
            if (su.action === 'zoomies') {
              su.orbitAngle += dt * 4.8;
              this.stormy.position.set(fp.x + Math.cos(su.orbitAngle) * 2.3, Math.abs(Math.sin(this.elapsed * 18)) * 0.35, fp.z + Math.sin(su.orbitAngle) * 2.3);
              this.stormy.rotation.y = -su.orbitAngle;
            } else if (su.action === 'spin') {
              this.stormy.rotation.y += dt * 14;
              su.body.position.y = Math.abs(Math.sin(this.elapsed * 14)) * 0.45;
            } else {
              su.body.position.y = Math.abs(Math.sin(this.elapsed * 16)) * 0.42;
            }
          } else {
            su.orbitAngle += dt * 1.1;
            this.stormy.position.lerp(new THREE.Vector3(fp.x + Math.cos(su.orbitAngle) * 2.2, 0, fp.z + Math.sin(su.orbitAngle) * 2.2), dt * 3);
            this.stormy.rotation.y = -su.orbitAngle;
            su.body.position.y = Math.abs(Math.sin(this.elapsed * 8.5)) * 0.16;
          }

          this.stormyAutoBark -= dt;
          if (this.stormyAutoBark <= 0) {
            this.stormyAutoBark = 5.5 + Math.random() * 4.5;
            this.triggerStormyAntic(Math.random() > 0.72 ? 'zoomies' : 'bark');
          }
        }

        this.fireworkCooldown -= dt;
        if (this.fireworkCooldown <= 0) {
          this.fireworkCooldown = 1.1 + Math.random() * 1.2;
          this.world.launchFirework();
          sound.playFirework();
        }
      }

      if (this.phase === 'FINALE_ARRIVAL' && this.skylineRig) {
        this.camPosTarget.set(fp.x - 6.5, 4.6, fp.z + 12.5);
        this.camLookTarget.copy(this.skylineRig.position).lerp(fp, 0.35);
      } else {
        const camAng = Math.sin(this.elapsed * 0.32) * 0.62;
        this.camPosTarget.set(fp.x + Math.sin(camAng) * 13.5 + 1.8, 6.4 + Math.sin(this.elapsed * 0.45) * 0.8, fp.z + Math.cos(camAng) * 12.2);
        this.camLookTarget.set(fp.x + 1.8, 1.8, fp.z);
      }
    } else {
      const a = this.elapsed * 0.14;
      this.camPosTarget.set(Math.sin(a) * 22, 14.5, Math.cos(a) * 22 + 2);
      this.camLookTarget.set(0, 1.2, -3);
    }

    this.world.camera.position.lerp(this.camPosTarget, dt * 3.2);
    this.camLookCurrent.lerp(this.camLookTarget, dt * 4.0);
    this.world.camera.lookAt(this.camLookCurrent);
    this.world.render();
  }
}

window.__game = new CastleWaimateEngine();
