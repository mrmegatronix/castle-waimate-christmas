import * as THREE from 'three';

function makeProceduralTexture(kind) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (kind === 'grass') {
    ctx.fillStyle = '#2d6e33';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(74, 222, 128, 0.16)' : 'rgba(20, 83, 45, 0.22)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 7);
    }
  } else if (kind === 'weatherboard') {
    ctx.fillStyle = '#f7f2e4';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 24) {
      ctx.fillStyle = 'rgba(120, 113, 108, 0.22)';
      ctx.fillRect(0, y, 256, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(0, y + 3, 256, 2);
    }
  } else if (kind === 'asphalt') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.fillRect(32, 124, 96, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CastleWaimateWorld {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1120);
    this.scene.fog = new THREE.FogExp2(0x0b1120, 0.022);

    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 260);
    this.camera.position.set(0, 14, 26);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.resize();

    this.fireFlames = [];
    this.bbqSmoke = [];
    this.fairyBulbs = [];
    this.clouds = [];
    this.gardenLanterns = [];
    this.swingPivot = null;
    this.swingBoost = 0;
    this.soccerBall = null;
    this.ballVel = new THREE.Vector3();
    this.falconCar = null;
    this.bluebirdCar = null;
    this.revTimers = { falcon: 0, bluebird: 0 };
    this.compassArrow = null;
    this.powerupMeshes = new Map();
    this.fireworks = [];
    this.thrownCrackers = [];
    this.rainPoints = null;
    this.starsPoints = null;
    this.motesPoints = null;
    this.crackerMeshes = new Map();
    this.nodePads = new Map();
    this.fogShrouds = new Map();
    this.revealedNodes = new Set();

    this._setupLights();
    this._setupSkyAndWeather();
    this._buildProperty();

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const stage = this.canvas.parentElement;
    const w = stage ? stage.clientWidth : 1920;
    const h = stage ? stage.clientHeight : 1080;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _setupLights() {
    this.ambient = new THREE.HemisphereLight(0xf1f5f9, 0x1e3a24, 1.0);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xfff7ed, 1.3);
    this.sun.position.set(22, 34, 18);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -28;
    this.sun.shadow.camera.right = 28;
    this.sun.shadow.camera.top = 28;
    this.sun.shadow.camera.bottom = -28;
    this.scene.add(this.sun);

    // Cinematic warm accent lights
    this.fireLight = new THREE.PointLight(0xff7a18, 4.2, 20);
    this.fireLight.position.set(0.5, 1.8, -17.5);
    this.scene.add(this.fireLight);

    this.kitchenLight = new THREE.PointLight(0xfef08a, 2.8, 14);
    this.kitchenLight.position.set(-1.0, 2.8, -1.2);
    this.scene.add(this.kitchenLight);

    this.porchLight = new THREE.PointLight(0xfde68a, 2.0, 12);
    this.porchLight.position.set(-1.5, 2.9, 5.2);
    this.scene.add(this.porchLight);

    this.garageLight = new THREE.PointLight(0xe0f2fe, 2.4, 13);
    this.garageLight.position.set(10.5, 2.9, 1.2);
    this.scene.add(this.garageLight);
  }

  _setupSkyAndWeather() {
    // 3D Gradient Sky Dome
    const skyGeo = new THREE.SphereGeometry(165, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x0b1120) },
        bottomColor: { value: new THREE.Color(0x1e2959) },
      },
      vertexShader: `varying vec3 vWorldPos; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 vWorldPos; void main() { float h = normalize(vWorldPos).y; gl_FragColor = vec4(mix(bottomColor, topColor, clamp(h * 1.4, 0.0, 1.0)), 1.0); }`,
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat));

    // Waimate Hunter Hills distant horizon silhouette
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x162436, roughness: 0.98 });
    [
      [-70, 9, -110, 48, 22], [-18, 12, -118, 56, 28], [42, 10, -112, 52, 24], [95, 8, -104, 44, 20],
    ].forEach(([hx, hy, hz, hr, hh]) => {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 7), hillMat);
      hill.position.set(hx, hy, hz);
      hill.scale.set(1.5, 1, 0.7);
      this.scene.add(hill);
    });

    // Drifting 3D Clouds
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.95, transparent: true, opacity: 0.72 });
    this.cloudMat = cloudMat;
    for (let i = 0; i < 10; i++) {
      const cl = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(3.5 + j * 0.9, 1), cloudMat);
        puff.position.set((j - 1) * 3.4, (j % 2) * 0.9, (j === 1 ? -1.2 : 0.6));
        puff.scale.set(1.3, 0.55, 1.0);
        cl.add(puff);
      }
      cl.position.set((Math.random() - 0.5) * 130, 26 + Math.random() * 14, -75 + Math.random() * 90);
      cl.userData.speed = 0.6 + Math.random() * 0.9;
      this.scene.add(cl);
      this.clouds.push(cl);
    }

    // Objective 3D Compass Arrow
    const arrowGrp = new THREE.Group();
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.85, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    cone.rotation.x = Math.PI / 2;
    arrowGrp.add(cone);
    arrowGrp.visible = false;
    this.compassArrow = arrowGrp;
    this.scene.add(arrowGrp);

    // Twinkling stars
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 180;
      starPos[i * 3 + 1] = 20 + Math.random() * 55;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starsMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.5, transparent: true, opacity: 0.65 });
    this.starsPoints = new THREE.Points(starGeo, this.starsMat);
    this.scene.add(this.starsPoints);

    // Cinematic floating golden Christmas fireflies / dust motes
    const moteGeo = new THREE.BufferGeometry();
    const motePos = new Float32Array(120 * 3);
    for (let i = 0; i < 120; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 38;
      motePos[i * 3 + 1] = 0.8 + Math.random() * 6.5;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 42 - 4;
    }
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.motesMat = new THREE.PointsMaterial({ color: 0xfef08a, size: 0.24, transparent: true, opacity: 0.65 });
    this.motesPoints = new THREE.Points(moteGeo, this.motesMat);
    this.scene.add(this.motesPoints);

    // Rain particles
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 52;
      rainPos[i * 3 + 1] = Math.random() * 24;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 52;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainMat = new THREE.PointsMaterial({ color: 0x93c5fd, size: 0.2, transparent: true, opacity: 0 });
    this.rainPoints = new THREE.Points(rainGeo, this.rainMat);
    this.scene.add(this.rainPoints);

    // Wind-blown leaves (speed scales with Waimate live windKmh)
    const leafGeo = new THREE.BufferGeometry();
    const leafPos = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i++) {
      leafPos[i * 3] = (Math.random() - 0.5) * 54;
      leafPos[i * 3 + 1] = 0.6 + Math.random() * 7;
      leafPos[i * 3 + 2] = (Math.random() - 0.5) * 54;
    }
    leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
    this.leafMat = new THREE.PointsMaterial({ color: 0x86efac, size: 0.26, transparent: true, opacity: 0.65 });
    this.leafPoints = new THREE.Points(leafGeo, this.leafMat);
    this.windSpeed = 1.2;
    this.scene.add(this.leafPoints);

    // Rain puddles (visible when raining in Waimate)
    this.puddles = [];
    const pudMat = new THREE.MeshPhysicalMaterial({ color: 0x60a5fa, metalness: 0.7, roughness: 0.08, transparent: true, opacity: 0 });
    this.pudMat = pudMat;
    [[-3, 10], [8.5, 11], [-2, -7], [4, -14]].forEach(([px, pz]) => {
      const pd = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16), pudMat);
      pd.rotation.x = -Math.PI / 2;
      pd.position.set(px, 0.035, pz);
      this.scene.add(pd);
      this.puddles.push(pd);
    });
  }

  applyWeatherTheme(theme, weather) {
    this.scene.background = new THREE.Color(theme.skyTop);
    if (this.skyMat) {
      this.skyMat.uniforms.topColor.value.setHex(theme.skyTop);
      this.skyMat.uniforms.bottomColor.value.setHex(theme.skyBottom || theme.fog);
    }
    if (this.cloudMat) {
      this.cloudMat.opacity = 0.25 + (weather.clouds || 0.3) * 0.6;
    }
    const nightBoost = theme.stars > 0.2 ? 1.4 : 0.45;
    this.gardenLanterns.forEach((l) => { l.intensity = nightBoost; });
    this.scene.fog.color = new THREE.Color(theme.fog);
    this.ambient.color.setHex(theme.ambient);
    this.ambient.intensity = theme.ambientIntensity;
    this.sun.color.setHex(theme.sunColor);
    this.sun.intensity = theme.sunIntensity;
    this.starsMat.opacity = theme.stars;
    this.rainMat.opacity = weather.rain > 0 ? Math.min(0.75, weather.rain * 0.85) : 0;
    if (this.pudMat) this.pudMat.opacity = weather.rain > 0 ? 0.55 : 0;
    this.windSpeed = Math.max(0.6, (weather.windKmh || 10) / 10);
  }

  setFinaleFogClear(clear) {
    this.scene.fog.density = clear ? 0.008 : 0.022;
    if (clear) {
      for (const id of this.fogShrouds.keys()) this.revealedNodes.add(id);
    }
  }

  _buildProperty() {
    const grassTex = makeProceduralTexture('grass');
    grassTex.repeat.set(16, 16);
    const roadTex = makeProceduralTexture('asphalt');
    roadTex.repeat.set(22, 1);

    // Expanded Castle Waimate Lawn with procedural grass texture
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(78, 84),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0, -8);
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    // Waimate Sports Reserve / Cricket Oval behind property
    const oval = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 90),
      new THREE.MeshStandardMaterial({ map: grassTex, color: 0xbef2c4, roughness: 0.95 })
    );
    oval.rotation.x = -Math.PI / 2;
    oval.position.set(0, -0.04, -84);
    this.scene.add(oval);
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 18),
      new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.9 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.set(16, -0.02, -56);
    this.scene.add(pitch);

    // Road asphalt + kerb + footpath (wider boundaries)
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 11),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.02, 21.5);
    this.scene.add(road);

    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.03, 15.4);
    this.scene.add(path);

    // Driveway & stepping stones
    const driveway = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 17.0),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86 })
    );
    driveway.rotation.x = -Math.PI / 2;
    driveway.position.set(9.0, 0.03, 8.2);
    driveway.receiveShadow = true;
    this.scene.add(driveway);

    // Stepping stones from gate to front porch
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb0a99f, roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.06, 8), stoneMat);
      st.position.set(-0.2 - i * 0.22, 0.03, 13.0 - i * 1.35);
      this.scene.add(st);
    }

    // Iconic Tall Green Front Hedge with layered leafy top
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x1e5c27, roughness: 0.95 });
    const hedgeTopMat = new THREE.MeshStandardMaterial({ color: 0x267031, roughness: 0.92 });
    [
      [-10.5, 1.15, 13.5, 16.5],
      [3.3, 1.15, 13.5, 3.8],
      [15.8, 1.15, 13.5, 7.2],
    ].forEach(([x, y, z, w]) => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, 1.25), hedgeMat);
      h.position.set(x, y, z);
      h.castShadow = true;
      h.receiveShadow = true;
      const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 0.35, 1.38), hedgeTopMat);
      top.position.set(x, y + 1.15, z);
      this.scene.add(h, top);
    });

    // Expanded timber boundary fencing (west, east & far back)
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.9 });
    const backFence = new THREE.Mesh(new THREE.BoxGeometry(64, 1.8, 0.24), fenceMat);
    backFence.position.set(0, 0.9, -34.5);
    const westFence = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 50), fenceMat);
    westFence.position.set(-31, 0.9, -9.5);
    const eastFence = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.8, 50), fenceMat);
    eastFence.position.set(31, 0.9, -9.5);
    this.scene.add(backFence, westFence, eastFence);

    // Mailbox #3
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.14), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    post.position.set(1.3, 0.55, 13.8);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.52), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    box.position.set(1.3, 1.18, 13.8);
    this.scene.add(post, box);

    // === DETAILED HOUSE: Castle Waimate (Procedural Weatherboard + Trim + Glowing Windows + Open Kitchen) ===
    const wbTex = makeProceduralTexture('weatherboard');
    wbTex.repeat.set(3, 2);
    const wallMat = new THREE.MeshStandardMaterial({ map: wbTex, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2c5e44, roughness: 0.65 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xd6c3a5, roughness: 0.8 });
    const warmWindowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const hFloor = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.28, 9.4), floorMat);
    hFloor.position.set(-1.5, 0.14, -0.4);
    hFloor.receiveShadow = true;
    this.scene.add(hFloor);

    // West wing with weatherboard horizontal trim bands & glowing windows
    const westWing = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.3, 9.0), wallMat);
    westWing.position.set(-5.0, 1.8, -0.4);
    westWing.castShadow = true;
    westWing.receiveShadow = true;
    this.scene.add(westWing);

    // Horizontal weatherboard accent strips on front facade
    for (let wy = 0.6; wy <= 3.1; wy += 0.5) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.05, 0.08), trimMat);
      strip.position.set(-5.0, wy, 4.12);
      this.scene.add(strip);
    }

    // Framed glowing bay window on front facade
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 0.18), trimMat);
    winFrame.position.set(-5.0, 1.85, 4.12);
    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.1, 0.22), warmWindowMat);
    winGlass.position.set(-5.0, 1.85, 4.13);
    const winMullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.24), trimMat);
    winMullion.position.set(-5.0, 1.85, 4.14);
    this.scene.add(winFrame, winGlass, winMullion);

    // Brick chimney on roof
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.95), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.9 }));
    chimney.position.set(-6.0, 4.6, -1.6);
    this.scene.add(chimney);

    // Kitchen cutaway walls
    const kEastWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.3, 8.8), wallMat);
    kEastWall.position.set(4.15, 1.8, -0.4);
    const kFrontL = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.3, 0.3), wallMat);
    kFrontL.position.set(-1.8, 1.8, 4.05);
    const kFrontR = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.3, 0.3), wallMat);
    kFrontR.position.set(3.2, 1.8, 4.05);
    this.scene.add(kEastWall, kFrontL, kFrontR);

    // Detailed Kitchen Interior (cabinets, oven, island, fridge, decorated Christmas tree!)
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 0.85), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
    counter.position.set(1.0, 0.65, -3.5);
    const oven = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 }));
    oven.position.set(1.0, 0.65, -3.45);
    const island = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.9, 1.05), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
    island.position.set(0.6, 0.62, -0.8);
    const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.9), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.5, roughness: 0.25 }));
    fridge.position.set(3.45, 1.28, -3.4);

    // Decorated indoor Christmas Tree
    const xmasTree = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.15, 10), new THREE.MeshStandardMaterial({ color: 0x15803d }));
    xmasTree.position.set(-2.0, 1.32, -3.2);
    const treeStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    treeStar.position.set(-2.0, 2.5, -3.2);
    this.scene.add(counter, oven, island, fridge, xmasTree, treeStar);

    // Pitched Green Roof + Translucent Kitchen Skylight
    const roofMain = new THREE.Mesh(new THREE.ConeGeometry(4.7, 2.3, 4), roofMat);
    roofMain.position.set(-5.0, 4.55, -0.4);
    roofMain.rotation.y = Math.PI / 4;
    roofMain.scale.set(0.92, 1, 1.56);
    this.scene.add(roofMain);

    const roofFrame = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.16, 9.2),
      new THREE.MeshStandardMaterial({ color: 0x2c5e44, transparent: true, opacity: 0.22 })
    );
    roofFrame.position.set(0.6, 3.55, -0.4);
    this.scene.add(roofFrame);

    // Animated Twinkling Christmas Fairy Lights along front eaves
    const bulbColors = [0xff2e2e, 0x22c55e, 0xfacc15, 0x38bdf8];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: bulbColors[i % bulbColors.length] });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mat);
      bulb.position.set(-7.1 + i * 0.76, 3.45, 4.25);
      bulb.userData.phase = i * 0.6;
      this.scene.add(bulb);
      this.fairyBulbs.push(bulb);
    }

    // Detailed Front Porch with veranda posts & steps
    const porch = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.24, 2.2), new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.85 }));
    porch.position.set(-1.5, 0.12, 5.2);
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.6), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    step.position.set(-1.5, 0.06, 6.45);
    [-3.7, 0.7].forEach((px) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.1, 0.16), trimMat);
      p.position.set(px, 1.7, 6.1);
      this.scene.add(p);
    });
    this.scene.add(porch, step);

    // === DETAILED GARAGE + Kaden's Silver Nissan Bluebird ===
    const garMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
    const garBack = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.3, 0.3), garMat);
    garBack.position.set(10.5, 1.65, -2.0);
    const garLeft = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.3, 6.9), garMat);
    garLeft.position.set(7.35, 1.65, 1.25);
    const garRight = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.3, 6.9), garMat);
    garRight.position.set(13.65, 1.65, 1.25);
    const garRoof = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.3, 7.3), roofMat);
    garRoof.position.set(10.5, 3.42, 1.25);
    // Red Mechanic Tool Chest inside garage
    const toolChest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 0.55), new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.4 }));
    toolChest.position.set(8.3, 0.6, -1.4);
    this.scene.add(garBack, garLeft, garRight, garRoof, toolChest);

    // Kaden's Detailed Silver Nissan Bluebird
    const kCar = new THREE.Group();
    const silverPaint = new THREE.MeshPhysicalMaterial({ color: 0xdbe2ea, metalness: 0.72, roughness: 0.18, clearcoat: 0.8 });
    const darkGlass = new THREE.MeshPhysicalMaterial({ color: 0x090d16, metalness: 0.9, roughness: 0.08, clearcoat: 1.0 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const alloyMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.92, roughness: 0.14 });

    const kBody = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.56, 4.25), silverPaint);
    kBody.position.set(0, 0.54, 0);
    kBody.castShadow = true;
    const kTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.48, 2.08), darkGlass);
    kTop.position.set(0, 1.02, -0.1);
    const kRoof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 1.75), silverPaint);
    kRoof.position.set(0, 1.27, -0.1);
    const kGrille = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.18, 0.06), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    kGrille.position.set(0, 0.54, 2.14);
    [-0.68, 0.68].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.06), new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
      hl.position.set(hx, 0.58, 2.14);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.14), silverPaint);
      mir.position.set(hx < 0 ? -0.98 : 0.98, 0.86, 0.55);
      kCar.add(hl, mir);
    });
    [[-0.95, 0.34, 1.28], [0.95, 0.34, 1.28], [-0.95, 0.34, -1.28], [0.95, 0.34, -1.28]].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 16), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 12), alloyMat);
      r.rotation.z = Math.PI / 2;
      r.position.set(wx, wy, wz);
      kCar.add(w, r);
    });
    kCar.add(kBody, kTop, kRoof, kGrille);
    kCar.position.set(11.3, 0, 0.85);
    this.bluebirdCar = kCar;
    this.scene.add(kCar);

    // Tony's Detailed Blue Ford Falcon with Low-Profile Tyres & "Tone's Bistro" Signage
    const tCar = new THREE.Group();
    const falconBlue = new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, metalness: 0.6, roughness: 0.18, clearcoat: 1.0 });
    const tBody = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.62, 4.8), falconBlue);
    tBody.position.set(0, 0.58, 0);
    tBody.castShadow = true;
    const tCabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.52, 2.28), darkGlass);
    tCabin.position.set(0, 1.12, -0.15);
    const tRoof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.07, 1.9), falconBlue);
    tRoof.position.set(0, 1.4, -0.15);
    const tSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.09, 0.28), falconBlue);
    tSpoiler.position.set(0, 0.96, -2.24);
    const tGrille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.08), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    tGrille.position.set(0, 0.56, 2.41);
    [-0.72, 0.72].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      hl.position.set(hx, 0.62, 2.41);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.08), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      tl.position.set(hx, 0.66, -2.41);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.16), falconBlue);
      mir.position.set(hx < 0 ? -1.08 : 1.08, 0.92, 0.62);
      tCar.add(hl, tl, mir);
    });

    // Low-profile tyres (thin tyre sidewall + big bright alloy rims + red brake hub!)
    const brakeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626 });
    [[-1.05, 0.36, 1.48], [1.05, 0.36, 1.48], [-1.05, 0.36, -1.48], [1.05, 0.36, -1.48]].forEach(([wx, wy, wz]) => {
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 18), wheelMat);
      tyre.rotation.z = Math.PI / 2;
      tyre.position.set(wx, wy, wz);
      const bigRim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.28, 16), alloyMat);
      bigRim.rotation.z = Math.PI / 2;
      bigRim.position.set(wx, wy, wz);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 10), brakeMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, wy, wz);
      tCar.add(tyre, bigRim, hub);
    });

    const bistroTex = new THREE.TextureLoader().load('assets/photos/tones-bistro.jpg');
    bistroTex.colorSpace = THREE.SRGBColorSpace;
    const bistroMat = new THREE.MeshBasicMaterial({ map: bistroTex });
    const signL = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.56), bistroMat);
    signL.position.set(-1.035, 0.62, -0.05);
    signL.rotation.y = -Math.PI / 2;
    const signR = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.56), bistroMat);
    signR.position.set(1.035, 0.62, -0.05);
    signR.rotation.y = Math.PI / 2;
    const signBonnet = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), bistroMat);
    signBonnet.position.set(0, 0.905, 1.5);
    signBonnet.rotation.x = -Math.PI / 2;

    tCar.add(tBody, tCabin, tRoof, tSpoiler, tGrille, signL, signR, signBonnet);
    tCar.position.set(6.5, 0, 9.2);
    tCar.rotation.y = 0.08;
    this.falconCar = tCar;
    this.scene.add(tCar);

    // Warm Garden Pathway Lanterns (auto-glow at dusk/night)
    const lanternPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
    const lanternBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    [[-0.8, 12.2], [-2.0, 7.6], [6.2, 4.5], [-6.8, -9.2], [5.4, -14.0]].forEach(([lx, lz]) => {
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 6), lanternPostMat);
      lp.position.set(lx, 0.45, lz);
      const lb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lanternBulbMat);
      lb.position.set(lx, 0.95, lz);
      const pt = new THREE.PointLight(0xfde68a, 1.1, 8);
      pt.position.set(lx, 1.1, lz);
      this.scene.add(lp, lb, pt);
      this.gardenLanterns.push(pt);
    });

    // SW Side Shed
    const shed = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 4.2), new THREE.MeshStandardMaterial({ color: 0x78716c }));
    shed.position.set(-14.2, 1.15, 3.2);
    shed.castShadow = true;
    this.scene.add(shed);

    // Front Yard Soccer Ball (Interactive prop!)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
    ball.position.set(-5.0, 0.36, 9.8);
    this.soccerBall = ball;
    this.scene.add(ball);

    // Backyard BBQ Patio (Tony's spot)
    const patio = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 4.6), new THREE.MeshStandardMaterial({ color: 0x78716c }));
    patio.position.set(-1.5, 0.07, -8.5);
    this.scene.add(patio);

    const bbqBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 0.78), new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.5 }));
    bbqBody.position.set(-3.3, 0.65, -8.5);
    const bbqCoals = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.55), new THREE.MeshBasicMaterial({ color: 0xff5500 }));
    bbqCoals.position.set(-3.3, 1.2, -8.5);
    this.scene.add(bbqBody, bbqCoals);

    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.22 + i * 0.04, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 })
      );
      puff.position.set(-3.3 + (Math.random() - 0.5) * 0.4, 1.4 + i * 0.45, -8.5);
      puff.userData.offset = i * 0.7;
      this.scene.add(puff);
      this.bbqSmoke.push(puff);
    }

    // Fruit Tree with Animated Swing (Stella's spot)
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.6, 4.4, 10), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
    trunk.position.set(-13.4, 2.2, -10.2);
    trunk.castShadow = true;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.6, 8), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
    branch.rotation.z = Math.PI / 2;
    branch.position.set(-11.8, 3.8, -10.2);
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(3.1, 1), new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.9 }));
    canopy.position.set(-12.6, 5.4, -10.2);
    canopy.castShadow = true;
    this.scene.add(trunk, branch, canopy);

    [
      [-11.2, 4.7, -8.6, 0xef4444],
      [-13.8, 5.1, -8.2, 0xfacc15],
      [-12.1, 6.2, -9.0, 0xef4444],
      [-10.6, 5.5, -10.8, 0xf97316],
      [-13.9, 4.5, -11.8, 0xef4444],
    ].forEach(([fx, fy, fz, col]) => {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshStandardMaterial({ color: col }));
      f.position.set(fx, fy, fz);
      this.scene.add(f);
    });

    this.swingPivot = new THREE.Group();
    this.swingPivot.position.set(-11.2, 3.8, -10.2);
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1 });
    const ropeL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.7), ropeMat);
    ropeL.position.set(-0.42, -1.35, 0);
    const ropeR = ropeL.clone();
    ropeR.position.x = 0.42;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.46), new THREE.MeshStandardMaterial({ color: 0x92400e }));
    seat.position.set(0, -2.7, 0);
    this.swingPivot.add(ropeL, ropeR, seat);
    this.scene.add(this.swingPivot);

    // Backyard Stone Fire Pit
    const fpX = 0.5;
    const fpZ = -17.5;
    const fpStoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), fpStoneMat);
      st.position.set(fpX + Math.cos(ang) * 1.45, 0.25, fpZ + Math.sin(ang) * 1.45);
      this.scene.add(st);
    }
    const ember = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.2, 12), new THREE.MeshBasicMaterial({ color: 0xb91c1c }));
    ember.position.set(fpX, 0.1, fpZ);
    this.scene.add(ember);

    [
      [0, 0.85, 0, 0.65, 1.5, 0xff6b00],
      [-0.35, 0.65, 0.25, 0.42, 1.05, 0xfacc15],
      [0.35, 0.7, -0.2, 0.45, 1.15, 0xff4500],
    ].forEach(([ox, oy, oz, r, h, col], i) => {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), new THREE.MeshBasicMaterial({ color: col }));
      fl.position.set(fpX + ox, oy, fpZ + oz);
      fl.userData = { baseY: oy, phase: i * 1.9 };
      this.scene.add(fl);
      this.fireFlames.push(fl);
    });

    const fpRing = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 3.65, 36),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
    );
    fpRing.rotation.x = -Math.PI / 2;
    fpRing.position.set(fpX, 0.04, fpZ);
    this.scene.add(fpRing);

    // Expanded Boundary Trees around spacious Castle Waimate property
    [
      [-28, -22], [-27, -31], [-14, -33], [14, -33], [27, -30], [28, -16], [28, -2], [28, 10], [-28, 8],
    ].forEach(([tx, tz]) => {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.58, 3.8, 7), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
      tr.position.set(tx, 1.9, tz);
      const cn = new THREE.Mesh(new THREE.ConeGeometry(2.8, 6.0, 8), new THREE.MeshStandardMaterial({ color: 0x14532d }));
      cn.position.set(tx, 5.5, tz);
      this.scene.add(tr, cn);
    });
  }

  buildNodePads(nodes) {
    Object.values(nodes).forEach((n) => {
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.92, 24),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(n.pos[0], 0.05, n.pos[2]);
      this.scene.add(pad);
      this.nodePads.set(n.id, pad);

      // Fog-of-War shroud cloud covering unvisited areas
      const shroud = new THREE.Group();
      const cloudMat = new THREE.MeshBasicMaterial({
        color: 0x0b1224,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      });
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(4.4 + i * 0.8, 12, 10), cloudMat);
        puff.position.set((i - 1) * 2.2, 2.2 + (i % 2) * 0.9, (i === 1 ? -1.4 : 1.0));
        puff.scale.set(1.25, 0.72, 1.25);
        shroud.add(puff);
      }
      shroud.position.set(n.pos[0], 0, n.pos[2]);
      shroud.userData.mat = cloudMat;
      this.scene.add(shroud);
      this.fogShrouds.set(n.id, shroud);
    });
  }

  resetFogOfWar(startNodeId, nodes) {
    this.revealedNodes.clear();
    this.revealNode(startNodeId, nodes);
  }

  revealNode(nodeId, nodes) {
    this.revealedNodes.add(nodeId);
    // Also softly peek immediate neighbors
    const links = nodes?.[nodeId]?.links || {};
    Object.values(links).forEach((adj) => {
      const s = this.fogShrouds.get(adj);
      if (s && !this.revealedNodes.has(adj)) {
        s.userData.peek = true;
      }
    });
  }

  isNodeRevealed(nodeId) {
    return this.revealedNodes.has(nodeId);
  }

  highlightCurrentNode(nodeId) {
    for (const [id, pad] of this.nodePads.entries()) {
      pad.material.color.setHex(id === nodeId ? 0xfacc15 : 0x38bdf8);
      pad.material.opacity = id === nodeId ? 0.88 : 0.28;
    }
  }

  // 3D Spinning Christmas Crackers!
  spawnCrackers(nodeIds, nodes) {
    this.clearCrackers();
    nodeIds.forEach((nodeId, idx) => this.spawnSingleCracker(nodeId, nodes, idx));
  }

  spawnSingleCracker(nodeId, nodes, idx = Math.floor(Math.random() * 2)) {
    const n = nodes[nodeId];
    if (!n || this.crackerMeshes.has(nodeId)) return;
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.5, metalness: 0.85, roughness: 0.15 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x14532d, emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.25 });

    const cracker = new THREE.Group();
    const bodyMat = idx % 2 === 0 ? redMat : greenMat;

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.86, 14), bodyMat);
    barrel.rotation.z = Math.PI / 2;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.22, 14), goldMat);
    band.rotation.z = Math.PI / 2;

    [-1, 1].forEach((side) => {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 12), goldMat);
      tie.rotation.y = Math.PI / 2;
      tie.position.x = side * 0.48;
      const flare = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 12), bodyMat);
      flare.rotation.z = side * (Math.PI / 2);
      flare.position.x = side * 0.68;
      cracker.add(tie, flare);
    });

    cracker.add(barrel, band);
    cracker.rotation.z = 0.28;
    cracker.position.set(n.pos[0], 1.55, n.pos[2]);
    this.scene.add(cracker);
    this.crackerMeshes.set(nodeId, cracker);
  }

  collectCracker(nodeId) {
    const mesh = this.crackerMeshes.get(nodeId);
    if (!mesh) return false;
    this.scene.remove(mesh);
    this.crackerMeshes.delete(nodeId);
    return true;
  }

  clearCrackers() {
    for (const m of this.crackerMeshes.values()) this.scene.remove(m);
    this.crackerMeshes.clear();
  }

  // Interactive prop triggers
  kickSoccerBall() {
    if (!this.soccerBall) return;
    this.ballVel.set((Math.random() - 0.5) * 9, 6.5, (Math.random() - 0.5) * 8);
  }

  pushSwing() {
    this.swingBoost = 1.0;
  }

  revCar(which) {
    this.revTimers[which] = 0.9;
  }

  // Power-Up pickups (Speed Boots & Stormy Mega-Treat)
  spawnPowerup(nodeId, type, nodes) {
    const n = nodes[nodeId];
    if (!n || this.powerupMeshes.has(nodeId)) return;
    const color = type === 'speed' ? 0x38bdf8 : 0xf97316;
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.2 })
    );
    mesh.position.set(n.pos[0] + 0.9, 1.35, n.pos[2] - 0.6);
    mesh.userData = { type };
    this.scene.add(mesh);
    this.powerupMeshes.set(nodeId, mesh);
  }

  collectPowerup(nodeId) {
    const m = this.powerupMeshes.get(nodeId);
    if (!m) return null;
    const type = m.userData.type;
    this.scene.remove(m);
    this.powerupMeshes.delete(nodeId);
    return type;
  }

  clearPowerups() {
    for (const m of this.powerupMeshes.values()) this.scene.remove(m);
    this.powerupMeshes.clear();
  }

  // Lightweight AABB collision bounds for Free-Roam Analog Joystick mode
  clampFreeRoamPos(pos, allowOval = false) {
    pos.x = Math.max(-29, Math.min(29, pos.x));
    pos.z = Math.max(allowOval ? -58 : -33, Math.min(18, pos.z));
    // Keep player out of solid enclosed west wing & Tony's parked Falcon
    const boxes = [
      { minX: -7.5, maxX: -2.6, minZ: -5.1, maxZ: 4.3 }, // House West Wing
      { minX: 5.2, maxX: 7.8, minZ: 6.6, maxZ: 11.8 },   // Tony's Falcon
      { minX: 10.2, maxX: 12.5, minZ: -1.4, maxZ: 3.1 }, // Kaden's Bluebird
    ];
    for (const b of boxes) {
      if (pos.x > b.minX && pos.x < b.maxX && pos.z > b.minZ && pos.z < b.maxZ) {
        const dl = Math.abs(pos.x - b.minX);
        const dr = Math.abs(b.maxX - pos.x);
        const dt = Math.abs(pos.z - b.minZ);
        const db = Math.abs(b.maxZ - pos.z);
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) pos.x = b.minX;
        else if (m === dr) pos.x = b.maxX;
        else if (m === dt) pos.z = b.minZ;
        else pos.z = b.maxZ;
      }
    }
    return pos;
  }

  pointCompass(fromPos, targetPos) {
    if (!this.compassArrow) return;
    if (!targetPos) {
      this.compassArrow.visible = false;
      return;
    }
    this.compassArrow.visible = true;
    const dir = new THREE.Vector3(targetPos[0] - fromPos.x, 0, targetPos[2] - fromPos.z);
    if (dir.length() < 1.2) {
      this.compassArrow.visible = false;
      return;
    }
    dir.normalize();
    this.compassArrow.position.set(fromPos.x + dir.x * 1.45, 0.95, fromPos.z + dir.z * 1.45);
    this.compassArrow.lookAt(targetPos[0], 0.95, targetPos[2]);
  }

  throwCrackerToFire(startVec, fireVec, idx = 0) {
    const redMat = new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xdc2626 : 0x16a34a, emissive: 0x991b1b, emissiveIntensity: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.5 });
    const c = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.65, 10), redMat);
    barrel.rotation.z = Math.PI / 2;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 10), goldMat);
    band.rotation.z = Math.PI / 2;
    c.add(barrel, band);
    c.position.copy(startVec);
    this.scene.add(c);
    this.thrownCrackers.push({ mesh: c, start: startVec.clone(), end: fireVec.clone(), t: 0 });
  }

  launchFirework(x = (Math.random() - 0.5) * 26, y = 11 + Math.random() * 8, z = -18 + (Math.random() - 0.5) * 14) {
    const count = 76;
    const pos = new Float32Array(count * 3);
    const vel = [];
    const palette = [0xff2e63, 0xfacc15, 0x38bdf8, 0x4ade80, 0xc084fc, 0xfb923c];
    const color = palette[Math.floor(Math.random() * palette.length)];

    for (let i = 0; i < count; i++) {
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 4.5 + Math.random() * 6.5;
      vel.push([
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd + 1.5,
        Math.sin(phi) * Math.sin(theta) * spd,
      ]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color, size: 1.0, transparent: true, opacity: 1 });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.fireworks.push({ pts, vel, age: 0, life: 2.2 });
  }

  update(dt, time) {
    // Animate fire pit flames
    this.fireFlames.forEach((fl) => {
      const s = 0.85 + Math.sin(time * 11 + fl.userData.phase) * 0.24;
      fl.scale.set(1, s, 1);
      fl.rotation.y = time * 2.2;
    });
    this.fireLight.intensity = 3.6 + Math.sin(time * 13) * 0.8;

    // Twinkle house fairy lights
    this.fairyBulbs.forEach((b) => {
      const s = 0.78 + Math.sin(time * 5 + b.userData.phase) * 0.3;
      b.scale.setScalar(s);
    });

    // Drift golden firefly motes
    if (this.motesPoints) {
      this.motesPoints.rotation.y = time * 0.04;
      this.motesPoints.position.y = Math.sin(time * 0.8) * 0.35;
    }

    // Smoothly fade Fog-of-War shrouds as areas are discovered
    for (const [id, shroud] of this.fogShrouds.entries()) {
      const targetOp = this.revealedNodes.has(id) ? 0 : shroud.userData.peek ? 0.42 : 0.84;
      shroud.userData.mat.opacity += (targetOp - shroud.userData.mat.opacity) * Math.min(1, dt * 3.5);
      shroud.visible = shroud.userData.mat.opacity > 0.02;
      shroud.rotation.y = time * 0.08;
    }

    // BBQ smoke
    this.bbqSmoke.forEach((p) => {
      const cycle = ((time * 0.75 + p.userData.offset) % 3) / 3;
      p.position.y = 1.35 + cycle * 2.4;
      p.scale.setScalar(0.6 + cycle * 1.1);
      p.material.opacity = (1 - cycle) * 0.42;
    });

    // Drift 3D clouds
    this.clouds.forEach((cl) => {
      cl.position.x += dt * cl.userData.speed;
      if (cl.position.x > 75) cl.position.x = -75;
    });

    // Interactive Soccer Ball bounce physics
    if (this.soccerBall && this.ballVel.lengthSq() > 0.01) {
      this.soccerBall.position.addScaledVector(this.ballVel, dt);
      this.ballVel.y -= dt * 15;
      if (this.soccerBall.position.y < 0.36) {
        this.soccerBall.position.y = 0.36;
        this.ballVel.y *= -0.55;
        this.ballVel.x *= 0.8;
        this.ballVel.z *= 0.8;
        if (Math.abs(this.ballVel.y) < 0.4) this.ballVel.y = 0;
      }
      // Keep ball inside front yard
      this.soccerBall.position.x = Math.max(-11, Math.min(2, this.soccerBall.position.x));
      this.soccerBall.position.z = Math.max(6, Math.min(12, this.soccerBall.position.z));
    }

    // Car rev rumble vibration
    if (this.revTimers.falcon > 0 && this.falconCar) {
      this.revTimers.falcon -= dt;
      this.falconCar.position.y = Math.abs(Math.sin(time * 55)) * 0.06;
    } else if (this.falconCar) {
      this.falconCar.position.y = 0;
    }
    if (this.revTimers.bluebird > 0 && this.bluebirdCar) {
      this.revTimers.bluebird -= dt;
      this.bluebirdCar.position.y = Math.abs(Math.sin(time * 65)) * 0.06;
    } else if (this.bluebirdCar) {
      this.bluebirdCar.position.y = 0;
    }

    // Spin Power-Ups
    for (const pm of this.powerupMeshes.values()) {
      pm.rotation.y = time * 3.5;
      pm.position.y = 1.35 + Math.sin(time * 5) * 0.2;
    }

    // Fruit tree swing (boosted when pushed!)
    if (this.swingPivot) {
      this.swingBoost = Math.max(0, this.swingBoost - dt * 0.28);
      this.swingPivot.rotation.x = Math.sin(time * (2.4 + this.swingBoost * 1.6)) * (0.38 + this.swingBoost * 0.55);
    }

    // Spin Christmas Crackers
    for (const c of this.crackerMeshes.values()) {
      c.rotation.y = time * 2.8;
      c.position.y = 1.55 + Math.sin(time * 4 + c.position.x) * 0.22;
    }

    // Wind-blown leaves
    if (this.leafPoints) {
      const attr = this.leafPoints.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        let x = attr.getX(i) + dt * this.windSpeed * 2.1;
        let y = attr.getY(i) - dt * 0.45 + Math.sin(time * 2 + i) * dt * 0.35;
        if (x > 27) x = -27;
        if (y < 0.3) y = 7.2;
        attr.setXYZ(i, x, y, attr.getZ(i));
      }
      attr.needsUpdate = true;
    }

    // Rain
    if (this.rainMat.opacity > 0.01) {
      const attr = this.rainPoints.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - dt * 18;
        if (y < 0) y = 24;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    // Animate thrown Christmas crackers arcing into the fire pit -> fireworks burst!
    for (let i = this.thrownCrackers.length - 1; i >= 0; i--) {
      const tc = this.thrownCrackers[i];
      tc.t += dt * 1.45;
      if (tc.t >= 1) {
        this.scene.remove(tc.mesh);
        this.thrownCrackers.splice(i, 1);
        this.launchFirework(tc.end.x + (Math.random() - 0.5) * 10, 8 + Math.random() * 6, tc.end.z + (Math.random() - 0.5) * 6);
        continue;
      }
      tc.mesh.position.lerpVectors(tc.start, tc.end, tc.t);
      tc.mesh.position.y += Math.sin(tc.t * Math.PI) * 3.8;
      tc.mesh.rotation.x += dt * 10;
      tc.mesh.rotation.y += dt * 8;
    }

    // Fireworks
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      fw.age += dt;
      if (fw.age >= fw.life) {
        this.scene.remove(fw.pts);
        fw.pts.geometry.dispose();
        fw.pts.material.dispose();
        this.fireworks.splice(i, 1);
        continue;
      }
      const attr = fw.pts.geometry.attributes.position;
      for (let j = 0; j < fw.vel.length; j++) {
        fw.vel[j][1] -= dt * 5.2;
        attr.setXYZ(
          j,
          attr.getX(j) + fw.vel[j][0] * dt,
          attr.getY(j) + fw.vel[j][1] * dt,
          attr.getZ(j) + fw.vel[j][2] * dt
        );
      }
      attr.needsUpdate = true;
      fw.pts.material.opacity = 1 - fw.age / fw.life;
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
