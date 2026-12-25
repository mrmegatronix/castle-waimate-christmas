import * as THREE from 'three';
import { CastleWaimateWorld } from './world.js';
import { createPerson, animatePerson, createStormy, createSkylineSleigh } from './characters.js';
import { CHARACTERS, LEVELS } from './levels/level1.js';
import { fetchWaimateWeather, getWaimateTime, computeSkyTheme } from './weather.js';
import { sound } from './audio.js';
import { HostNetwork, generateRoomCode } from './net.js';

const STORMY_QUOTES = ['WOOF! WOOF!', 'ARF! MERRY XMAS!', 'BARK! *WAG*', 'ZOOMIES!!', 'TREATS PLS!'];

class CastleWaimateEngine {
  constructor() {
    this.world = new CastleWaimateWorld(document.getElementById('game-canvas'));
    this.roomCode = new URLSearchParams(location.search).get('room') || generateRoomCode();
    this.level = LEVELS[0];
    this.phase = 'BOOT'; // BOOT | PAIRING | SELECT_CHAR | SELECT_LEVEL | PLAY_FAMILY | PLAY_RINGS | PLAY_FIREPIT | FINALE_ARRIVAL | FINALE_PARTY

    this.selectedCharId = null;
    this.currentNodeId = 'front_gate';
    this.playerPos = new THREE.Vector3(0, 0, 14.5);
    this.playerTarget = new THREE.Vector3(0, 0, 14.5);
    this.isMoving = false;

    this.people = new Map();
    this.foundIds = new Set();
    this.ringsCollected = 0;
    this.totalRings = this.level.crackerNodes.length;
    this.cinematicZoom = 0;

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
    this.soloMode = false;
    this.weather = { tempC: 19, icon: '🌤️', label: 'Loading...', rain: 0, clouds: 0.2 };

    this.world.buildNodePads(this.level.nodes);
    this._bindUI();
    this._initNetwork();
    this._initWeatherAndClock();

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this._loop();
  }

  _bindUI() {
    this.el = {
      bootOverlay: document.getElementById('boot-overlay'),
      startBtn: document.getElementById('btn-start-tv'),
      pairOverlay: document.getElementById('pair-overlay'),
      qrCanvas: document.getElementById('qr-canvas'),
      roomCodeText: document.getElementById('room-code-text'),
      netStatus: document.getElementById('net-status'),
      soloBtn: document.getElementById('btn-solo-mode'),
      muteBtn: document.getElementById('btn-mute'),
      clockHH: document.getElementById('clock-hh'),
      clockMM: document.getElementById('clock-mm'),
      weatherBadge: document.getElementById('weather-badge'),
      locationBadge: document.getElementById('location-badge'),
      objectiveText: document.getElementById('objective-text'),
      statFamily: document.getElementById('stat-family'),
      statRings: document.getElementById('stat-rings'),
      toast: document.getElementById('story-toast'),
      finaleBanner: document.getElementById('finale-banner'),
      soloPad: document.getElementById('solo-pad'),
      soloSelect: document.getElementById('solo-select'),
      soloParty: document.getElementById('solo-party'),
    };

    this.el.roomCodeText.textContent = this.roomCode;

    this.el.startBtn.addEventListener('click', async () => {
      sound.unlock();
      if ('wakeLock' in navigator) {
        try { await navigator.wakeLock.request('screen'); } catch {}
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

    // Solo on-screen buttons
    document.querySelectorAll('[data-dir]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleCommand('solo', { action: 'move', dir: btn.dataset.dir }));
    });
    document.getElementById('solo-interact')?.addEventListener('click', () => {
      this.handleCommand('solo', { action: 'interact' });
    });
    document.querySelectorAll('[data-party]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleCommand('solo', { action: btn.dataset.party }));
    });
  }

  _renderQR() {
    const base = new URL('controller.html', window.location.href).href;
    const isLocal = new URLSearchParams(location.search).get('local') === '1';
    const url = `${base}?room=${encodeURIComponent(this.roomCode)}${isLocal ? '&local=1' : ''}`;
    if (window.QRCode && this.el.qrCanvas) {
      window.QRCode.toCanvas(this.el.qrCanvas, url, {
        width: 280,
        margin: 3,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
    }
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
        this.handleCommand('solo', { action: 'selectLevel', levelId: 'level1' });
        box.classList.add('hidden');
      });
    });
  }

  handleCommand(_peerId, cmd) {
    if (!cmd) return;
    sound.unlock();

    if (cmd.action === 'selectChar') {
      const ch = CHARACTERS.find((c) => c.id === cmd.charId);
      if (!ch) return;
      this.selectedCharId = ch.id;
      this.phase = 'SELECT_LEVEL';
      this.showToast(`${ch.name} selected! Choose a level on the controller.`, 3000);
      this._broadcast();
      return;
    }

    if (cmd.action === 'selectLevel') {
      if (cmd.levelId === 'level1' && this.selectedCharId) {
        this.startLevel1();
      }
      return;
    }

    if (cmd.action === 'move' && ['PLAY_FAMILY', 'PLAY_RINGS', 'PLAY_FIREPIT'].includes(this.phase)) {
      const node = this.level.nodes[this.currentNodeId];
      const nextId = node?.links?.[cmd.dir];
      if (nextId && this.level.nodes[nextId]) {
        this.moveToNode(nextId);
      }
      return;
    }

    if (cmd.action === 'interact') {
      this._checkCurrentNodeEvents(true);
      return;
    }

    // Finale Stormy & Party controls!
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

  startLevel1() {
    // Clear existing characters if restarting
    for (const p of this.people.values()) this.world.scene.remove(p);
    this.people.clear();
    this.foundIds.clear();
    this.ringsCollected = 0;

    // Spawn all 5 family members at their real 3 Hughes Street start locations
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

    this.phase = 'PLAY_FAMILY';
    this.world.setFinaleFogClear(false);
    this.world.resetFogOfWar(this.currentNodeId, this.level.nodes);
    this._syncFogVisibility();
    this.world.highlightCurrentNode(this.currentNodeId);
    this._updateHUD();
    this._updateSoloControls();
    this.showToast(`Adventure started as ${playerDef.name}! Explore the mist to find the family!`, 4800);
    this._broadcast();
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

  _checkCurrentNodeEvents(manual) {
    if (this.phase === 'PLAY_FAMILY') {
      let newlyFound = false;
      CHARACTERS.forEach((def) => {
        if (!this.foundIds.has(def.id) && def.startNode === this.currentNodeId) {
          this.foundIds.add(def.id);
          newlyFound = true;
          this.cinematicZoom = 1.6;
          sound.playFound();
          this.showToast(def.foundQuote, 4200);
        }
      });
      this._syncFogVisibility();

      if (newlyFound && this.foundIds.size === CHARACTERS.length) {
        this.phase = 'PLAY_RINGS';
        this.world.spawnCrackers(this.level.crackerNodes, this.level.nodes);
        setTimeout(() => {
          this.showToast('All family found! Now collect all 10 Christmas Crackers around 3 Hughes St!', 5000);
          this._updateHUD();
          this._broadcast();
        }, 1600);
      }
    } else if (this.phase === 'PLAY_RINGS') {
      if (this.world.collectCracker(this.currentNodeId)) {
        this.ringsCollected++;
        this.cinematicZoom = 0.8;
        sound.playRing();
        this.showToast(`Christmas Cracker ${this.ringsCollected} / ${this.totalRings} collected! 🧨`, 2200);
        if (this.ringsCollected >= this.totalRings) {
          this.phase = 'PLAY_FIREPIT';
          this.showToast('All 10 Christmas Crackers found! Gather everyone at the Backyard Fire Pit!', 5500);
        }
      } else if (manual) {
        this.showToast('Look for the spinning Christmas Crackers around 3 Hughes Street!', 2200);
      }
    } else if (this.phase === 'PLAY_FIREPIT') {
      if (this.currentNodeId === this.level.firepitNode) {
        this.startFinale();
      }
    }
    this._updateHUD();
    this._broadcast();
  }

  startFinale() {
    this.phase = 'FINALE_ARRIVAL';
    this.finaleTime = 0;
    this.el.soloPad.classList.add('hidden');
    this.world.setFinaleFogClear(true);
    for (const p of this.people.values()) p.visible = true;

    // Arrange all 5 family members in a circle around the backyard fire pit!
    const fp = this.level.nodes.firepit.pos;
    CHARACTERS.forEach((def, i) => {
      const p = this.people.get(def.id);
      const ang = (i / 5) * Math.PI * 2 + 0.4;
      p.userData.circlePos = new THREE.Vector3(fp[0] + Math.cos(ang) * 3.5, 0, fp[2] + Math.sin(ang) * 3.5);
    });

    // Spawn the White Nissan Skyline pulled by 4 Reindeer in the sky!
    this.skylineRig = createSkylineSleigh();
    this.skylineRig.position.set(28, 22, -38);
    this.skylineRig.rotation.y = -0.75;
    this.world.scene.add(this.skylineRig);

    this.showToast('Everyone is at the Fire Pit! Look up at the Waimate sky...!!', 4500);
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

    this.stormy = createStormy();
    this.stormy.position.set(fp[0] + 5.8, 0, fp[2] + 0.8);
    this.world.scene.add(this.stormy);

    this.phase = 'FINALE_PARTY';
    clearTimeout(this._toastTimer);
    this.el.toast.classList.add('hidden');
    this.el.finaleBanner.classList.remove('hidden');
    if (this.soloMode) this.el.soloParty.classList.remove('hidden');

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

    const objMap = {
      BOOT: 'Tap Start to wake TV & Audio',
      PAIRING: 'Scan QR Code with Android Controller',
      SELECT_CHAR: 'Pick Your Character on Phone',
      SELECT_LEVEL: 'Choose Level 1 to Begin',
      PLAY_FAMILY: `Find all family members (${othersFound}/4)`,
      PLAY_RINGS: `Collect 10 Christmas Crackers (${this.ringsCollected}/10)`,
      PLAY_FIREPIT: 'Gather at the Backyard Fire Pit!',
      FINALE_ARRIVAL: 'Look up! A White Pearl 2005 Skyline & Reindeer!',
      FINALE_PARTY: 'Merry Christmas! Dance, Fireworks & Stormy!',
    };
    this.el.objectiveText.textContent = objMap[this.phase] || '';
  }

  _updateSoloControls() {
    if (!this.soloMode) return;
    const inPlay = ['PLAY_FAMILY', 'PLAY_RINGS', 'PLAY_FIREPIT'].includes(this.phase);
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
    const node = this.level.nodes[this.currentNodeId];
    const dirs = {};
    ['forward', 'back', 'left', 'right'].forEach((d) => {
      const targetId = node?.links?.[d];
      dirs[d] = targetId ? this.level.nodes[targetId].label : null;
    });

    this.net.broadcastState({
      phase: this.phase,
      selectedCharId: this.selectedCharId,
      locationLabel: node?.label || 'Castle Waimate',
      dirs,
      familyFound: Math.max(0, this.foundIds.size - 1),
      ringsCollected: this.ringsCollected,
      totalRings: this.totalRings,
      characters: CHARACTERS.map((c) => ({ id: c.id, name: c.name, role: c.role, photo: c.photo })),
      levels: LEVELS.map((l) => ({ id: l.id, name: l.name, subtitle: l.subtitle, unlocked: l.unlocked })),
    });
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    this.world.update(dt, this.elapsed);

    if (['PLAY_FAMILY', 'PLAY_RINGS', 'PLAY_FIREPIT'].includes(this.phase) && this.selectedCharId) {
      const player = this.people.get(this.selectedCharId);
      const dist = this.playerPos.distanceTo(this.playerTarget);
      if (dist > 0.08) {
        const dir = this.playerTarget.clone().sub(this.playerPos).normalize();
        const step = Math.min(dist, dt * 8.5);
        this.playerPos.addScaledVector(dir, step);
        player.rotation.y = Math.atan2(dir.x, dir.z);
        animatePerson(player, dt, 'walk', this.elapsed);
      } else {
        this.isMoving = false;
        animatePerson(player, dt, 'idle', this.elapsed);
      }
      player.position.copy(this.playerPos);

      // Found family members follow behind the player in a joyful line!
      let followIdx = 1;
      CHARACTERS.forEach((def) => {
        const p = this.people.get(def.id);
        if (!p || def.id === this.selectedCharId) return;
        if (this.foundIds.has(def.id)) {
          const offset = new THREE.Vector3(
            Math.sin(followIdx * 1.4) * 1.6,
            0,
            1.4 + followIdx * 1.15
          );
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

      // Cinematic follow camera with smooth discovery dolly-in
      if (this.cinematicZoom > 0) this.cinematicZoom = Math.max(0, this.cinematicZoom - dt * 1.4);
      const zoomPull = this.cinematicZoom * 2.8;
      this.camPosTarget.set(this.playerPos.x * 0.78, 10.6 - zoomPull * 0.45, this.playerPos.z + 13.2 - zoomPull);
      this.camLookTarget.set(this.playerPos.x * 0.88, 1.5, this.playerPos.z - 1.8);
    } else if (this.phase === 'FINALE_ARRIVAL' || this.phase === 'FINALE_PARTY') {
      const fp = new THREE.Vector3(0.5, 0, -17.5);
      // Move family into circle around fire pit & dance!
      CHARACTERS.forEach((def) => {
        const p = this.people.get(def.id);
        if (!p?.userData.circlePos) return;
        p.position.lerp(p.userData.circlePos, dt * 2.5);
        p.lookAt(fp.x, 0, fp.z);
        animatePerson(p, dt, this.phase === 'FINALE_PARTY' ? 'dance' : 'idle', this.elapsed);
      });

      // Animate Skyline + Reindeer swooping down & landing in backyard
      if (this.skylineRig) {
        this.finaleTime += dt;
        const t = Math.min(1, this.finaleTime / 4.8);
        const ease = 1 - Math.pow(1 - t, 3);
        const landingPos = new THREE.Vector3(8.5, 0.05, -17.5);
        const startPos = new THREE.Vector3(26, 20, -36);
        this.skylineRig.position.lerpVectors(startPos, landingPos, ease);
        this.skylineRig.position.y += Math.sin(t * Math.PI) * 3.5;

        // Reindeer gallop / bob
        this.skylineRig.userData.reindeerList.forEach((deer) => {
          const amp = t < 1 ? 0.35 : 0.1;
          deer.position.y = deer.userData.baseY + Math.sin(this.elapsed * 9 + deer.userData.phase) * amp;
        });

        if (this.phase === 'FINALE_ARRIVAL' && t >= 1) {
          this._spawnNikkoAndStormy();
        }
      }

      if (this.phase === 'FINALE_PARTY') {
        // Uncle Nikko dances around the fire pit
        if (this.nikko) {
          this.nikko.position.lerp(this.nikko.userData.circlePos, dt * 2.4);
          this.nikko.lookAt(fp.x, 0, fp.z);
          animatePerson(this.nikko, dt, 'dance', this.elapsed);
        }

        // Stormy animations + funny autonomous barks!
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

        // Endless Fireworks Loop!
        this.fireworkCooldown -= dt;
        if (this.fireworkCooldown <= 0) {
          this.fireworkCooldown = 1.1 + Math.random() * 1.2;
          this.world.launchFirework();
          sound.playFirework();
        }
      }

      // Dramatic cinematic camera: low-angle sky tracking on arrival -> sweeping hero orbit at fire pit
      if (this.phase === 'FINALE_ARRIVAL' && this.skylineRig) {
        this.camPosTarget.set(fp.x - 6.5, 4.6, fp.z + 12.5);
        this.camLookTarget.copy(this.skylineRig.position).lerp(fp, 0.35);
      } else {
        const camAng = Math.sin(this.elapsed * 0.32) * 0.62;
        this.camPosTarget.set(fp.x + Math.sin(camAng) * 13.5 + 1.8, 6.4 + Math.sin(this.elapsed * 0.45) * 0.8, fp.z + Math.cos(camAng) * 12.2);
        this.camLookTarget.set(fp.x + 1.8, 1.8, fp.z);
      }
    } else {
      // Gentle scenic orbit over Castle Waimate before game starts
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
