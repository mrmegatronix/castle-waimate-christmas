import * as THREE from 'three';

export class CastleWaimateWorld {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1120);
    this.scene.fog = new THREE.FogExp2(0x0b1120, 0.011);

    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 260);
    this.camera.position.set(0, 14, 26);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.fireFlames = [];
    this.bbqSmoke = [];
    this.swingPivot = null;
    this.fireworks = [];
    this.rainPoints = null;
    this.starsPoints = null;
    this.ringMeshes = new Map();
    this.nodePads = new Map();

    this._setupLights();
    this._setupSkyAndWeather();
    this._buildProperty();

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _setupLights() {
    this.ambient = new THREE.HemisphereLight(0xbae6fd, 0x1e3a1e, 0.65);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xfff7ed, 1.05);
    this.sun.position.set(22, 34, 18);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -28;
    this.sun.shadow.camera.right = 28;
    this.sun.shadow.camera.top = 28;
    this.sun.shadow.camera.bottom = -28;
    this.scene.add(this.sun);

    this.fireLight = new THREE.PointLight(0xff7a18, 3.2, 18);
    this.fireLight.position.set(0.5, 1.6, -17.5);
    this.scene.add(this.fireLight);

    this.kitchenLight = new THREE.PointLight(0xfef08a, 2.2, 12);
    this.kitchenLight.position.set(-1.5, 2.8, -1.2);
    this.scene.add(this.kitchenLight);
  }

  _setupSkyAndWeather() {
    // Stars
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(450 * 3);
    for (let i = 0; i < 450; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 180;
      starPos[i * 3 + 1] = 22 + Math.random() * 55;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starsMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, opacity: 0.6 });
    this.starsPoints = new THREE.Points(starGeo, this.starsMat);
    this.scene.add(this.starsPoints);

    // Rain particle field (visibility driven by live Waimate weather)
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
  }

  applyWeatherTheme(theme, weather) {
    this.scene.background = new THREE.Color(theme.skyTop);
    this.scene.fog.color = new THREE.Color(theme.fog);
    this.ambient.color.setHex(theme.ambient);
    this.ambient.intensity = theme.ambientIntensity;
    this.sun.color.setHex(theme.sunColor);
    this.sun.intensity = theme.sunIntensity;
    this.starsMat.opacity = theme.stars;
    this.rainMat.opacity = weather.rain > 0 ? Math.min(0.75, weather.rain * 0.85) : 0;
  }

  _buildProperty() {
    // Ground lawn (3 Hughes Street)
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 52),
      new THREE.MeshStandardMaterial({ color: 0x2d6a32, roughness: 0.92 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0, -2);
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    // Waimate Sports Reserve / Cricket Oval behind the back fence (from satellite map!)
    const oval = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 60),
      new THREE.MeshStandardMaterial({ color: 0x3a7d3b, roughness: 0.95 })
    );
    oval.rotation.x = -Math.PI / 2;
    oval.position.set(0, -0.04, -56);
    this.scene.add(oval);
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 16),
      new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.9 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.set(14, -0.02, -42);
    this.scene.add(pitch);

    // Hughes Street asphalt + footpath (South frontage)
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 9),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.02, 20.5);
    this.scene.add(road);

    const path = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.03, 15.2);
    this.scene.add(path);

    // Driveway leading to Garage (East side)
    const driveway = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 16.5),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 })
    );
    driveway.rotation.x = -Math.PI / 2;
    driveway.position.set(9.2, 0.03, 8.2);
    driveway.receiveShadow = true;
    this.scene.add(driveway);

    // Iconic Tall Green Front Hedge along Hughes Street (with gate + driveway gaps)
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x1f5c28, roughness: 0.95 });
    [
      [-10.5, 1.15, 13.5, 16.5],
      [3.6, 1.15, 13.5, 4.2],
      [15.8, 1.15, 13.5, 7.2],
    ].forEach(([x, y, z, w]) => {
      const h = new THREE.Mesh(new THREE.BoxGeometry(w, 2.3, 1.25), hedgeMat);
      h.position.set(x, y, z);
      h.castShadow = true;
      h.receiveShadow = true;
      this.scene.add(h);
    });

    // Mailbox #3
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.14), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    post.position.set(1.5, 0.55, 13.8);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.52), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    box.position.set(1.5, 1.18, 13.8);
    this.scene.add(post, box);

    // === HOUSE: 3 Hughes Street (Cream Weatherboard + Green Roof + Open Kitchen View) ===
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf5f0e1, roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2f5d46, roughness: 0.7 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xd6c3a5, roughness: 0.8 });

    // House floor slab
    const hFloor = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.25, 9.2), floorMat);
    hFloor.position.set(-1.5, 0.12, -0.4);
    hFloor.receiveShadow = true;
    this.scene.add(hFloor);

    // Left/West wing (enclosed)
    const westWing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 9.0), wallMat);
    westWing.position.set(-5.0, 1.75, -0.4);
    westWing.castShadow = true;
    westWing.receiveShadow = true;
    this.scene.add(westWing);

    // Kitchen side walls (open top/front archway so Melissa is clearly visible inside!)
    const kEastWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 8.8), wallMat);
    kEastWall.position.set(4.15, 1.75, -0.4);
    const kFrontL = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.2, 0.3), wallMat);
    kFrontL.position.set(-1.8, 1.75, 4.05);
    const kFrontR = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.2, 0.3), wallMat);
    kFrontR.position.set(3.2, 1.75, 4.05);
    this.scene.add(kEastWall, kFrontL, kFrontR);

    // Kitchen Island, Counter, Fridge & Mini Christmas Tree
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.95, 0.8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
    counter.position.set(1.1, 0.65, -3.5);
    const island = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.0), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
    island.position.set(0.6, 0.62, -0.8);
    const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.9), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.4, roughness: 0.3 }));
    fridge.position.set(3.45, 1.25, -3.4);
    const xmasTree = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.0, 8), new THREE.MeshStandardMaterial({ color: 0x15803d }));
    xmasTree.position.set(-2.0, 1.25, -3.2);
    const treeStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    treeStar.position.set(-2.0, 2.35, -3.2);
    this.scene.add(counter, island, fridge, xmasTree, treeStar);

    // House Roof (pitched green roof over west wing + translucent skylight over kitchen so TV sees inside!)
    const roofMain = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.2, 4), roofMat);
    roofMain.position.set(-5.0, 4.4, -0.4);
    roofMain.rotation.y = Math.PI / 4;
    roofMain.scale.set(0.9, 1, 1.55);
    this.scene.add(roofMain);

    const roofFrame = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.16, 9.2),
      new THREE.MeshStandardMaterial({ color: 0x2f5d46, transparent: true, opacity: 0.25 })
    );
    roofFrame.position.set(0.6, 3.45, -0.4);
    this.scene.add(roofFrame);

    // Christmas Fairy Lights along house front eaves
    const bulbColors = [0xff2e2e, 0x22c55e, 0xfacc15, 0x38bdf8];
    for (let i = 0; i < 14; i++) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: bulbColors[i % bulbColors.length] })
      );
      bulb.position.set(-7.0 + i * 0.86, 3.35, 4.25);
      this.scene.add(bulb);
    }

    // Front Porch deck
    const porch = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, 2.0), new THREE.MeshStandardMaterial({ color: 0x92400e }));
    porch.position.set(-1.5, 0.1, 5.1);
    this.scene.add(porch);

    // === DETACHED DOUBLE GARAGE (East side) + Kaden's Project Car ===
    const garMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
    const garBack = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.2, 0.3), garMat);
    garBack.position.set(10.5, 1.6, -2.0);
    const garLeft = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 6.8), garMat);
    garLeft.position.set(7.45, 1.6, 1.25);
    const garRight = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 6.8), garMat);
    garRight.position.set(13.55, 1.6, 1.25);
    const garRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 7.2), roofMat);
    garRoof.position.set(10.5, 3.32, 1.25);
    this.scene.add(garBack, garLeft, garRight, garRoof);

    // Kaden's Silver Nissan Bluebird inside Garage
    const kCar = new THREE.Group();
    const silverPaint = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.22 });
    const kGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.2 });
    const kBody = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.56, 4.15), silverPaint);
    kBody.position.set(0, 0.54, 0);
    kBody.castShadow = true;
    const kTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.48, 2.05), kGlass);
    kTop.position.set(0, 1.02, -0.1);
    const kRoof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 1.75), silverPaint);
    kRoof.position.set(0, 1.27, -0.1);
    const kWheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const kRimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 });
    [[-0.94, 0.34, 1.25], [0.94, 0.34, 1.25], [-0.94, 0.34, -1.25], [0.94, 0.34, -1.25]].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 14), kWheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.24, 10), kRimMat);
      r.rotation.z = Math.PI / 2;
      r.position.set(wx, wy, wz);
      kCar.add(w, r);
    });
    kCar.add(kBody, kTop, kRoof);
    kCar.position.set(11.4, 0, 0.9);
    this.scene.add(kCar);

    // Tony's Blue Ford Falcon with Low-Profile Tyres & "Tone's Bistro" Signage (parked on driveway)
    const tCar = new THREE.Group();
    const falconBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.55, roughness: 0.22 });
    const tBody = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.62, 4.75), falconBlue);
    tBody.position.set(0, 0.58, 0);
    tBody.castShadow = true;
    const tCabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.52, 2.25), kGlass);
    tCabin.position.set(0, 1.12, -0.15);
    const tRoof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.07, 1.9), falconBlue);
    tRoof.position.set(0, 1.4, -0.15);
    const tSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.26), falconBlue);
    tSpoiler.position.set(0, 0.96, -2.22);

    // Low-profile tyres (thin tyre sidewall + large alloy rims)
    const lpAlloy = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.9, roughness: 0.15 });
    [[-1.04, 0.36, 1.45], [1.04, 0.36, 1.45], [-1.04, 0.36, -1.45], [1.04, 0.36, -1.45]].forEach(([wx, wy, wz]) => {
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 18), kWheelMat);
      tyre.rotation.z = Math.PI / 2;
      tyre.position.set(wx, wy, wz);
      const bigRim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.28, 16), lpAlloy);
      bigRim.rotation.z = Math.PI / 2;
      bigRim.position.set(wx, wy, wz);
      tCar.add(tyre, bigRim);
    });

    // "Tone's Bistro" door & bonnet signage decals
    const bistroTex = new THREE.TextureLoader().load('assets/photos/tones-bistro.jpg');
    bistroTex.colorSpace = THREE.SRGBColorSpace;
    const bistroMat = new THREE.MeshBasicMaterial({ map: bistroTex });
    const signL = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.56), bistroMat);
    signL.position.set(-1.025, 0.62, -0.05);
    signL.rotation.y = -Math.PI / 2;
    const signR = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.56), bistroMat);
    signR.position.set(1.025, 0.62, -0.05);
    signR.rotation.y = Math.PI / 2;
    const signBonnet = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), bistroMat);
    signBonnet.position.set(0, 0.905, 1.5);
    signBonnet.rotation.x = -Math.PI / 2;

    tCar.add(tBody, tCabin, tRoof, tSpoiler, signL, signR, signBonnet);
    tCar.position.set(6.5, 0, 9.2);
    tCar.rotation.y = 0.08;
    this.scene.add(tCar);

    // === SW SIDE SHED ===
    const shed = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 4.2), new THREE.MeshStandardMaterial({ color: 0x78716c }));
    shed.position.set(-14.2, 1.15, 3.2);
    shed.castShadow = true;
    this.scene.add(shed);

    // === FRONT YARD PLAY BALL (Addison's spot) ===
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 14), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    ball.position.set(-5.0, 0.34, 9.8);
    this.scene.add(ball);

    // === BACKYARD BBQ PATIO (Tony's spot) ===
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

    // === FRUIT TREE WITH SWING (Stella's spot) ===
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

    // Bright fruit in the tree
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

    // Animated Swing hanging from the branch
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

    // === BACKYARD FIRE PIT (Finale Circle!) ===
    const fpX = 0.5;
    const fpZ = -17.5;
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), stoneMat);
      st.position.set(fpX + Math.cos(ang) * 1.45, 0.25, fpZ + Math.sin(ang) * 1.45);
      this.scene.add(st);
    }
    // Glowing embers + flickering flames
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

    // Subtle circle ring around fire pit
    const fpRing = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 3.65, 36),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    fpRing.rotation.x = -Math.PI / 2;
    fpRing.position.set(fpX, 0.04, fpZ);
    this.scene.add(fpRing);

    // Boundary Trees around backyard (matching Castle Waimate satellite canopy)
    const treeSpots = [
      [-18, -16], [-17, -23], [-8, -24.5], [10, -24.5], [17, -18], [18, -8], [18, 6],
    ];
    treeSpots.forEach(([tx, tz]) => {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 3.4, 7), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
      tr.position.set(tx, 1.7, tz);
      const cn = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.2, 8), new THREE.MeshStandardMaterial({ color: 0x14532d }));
      cn.position.set(tx, 4.9, tz);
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
    });
  }

  highlightCurrentNode(nodeId) {
    for (const [id, pad] of this.nodePads.entries()) {
      pad.material.color.setHex(id === nodeId ? 0xfacc15 : 0x38bdf8);
      pad.material.opacity = id === nodeId ? 0.85 : 0.28;
    }
  }

  spawnRings(ringNodeIds, nodes) {
    this.clearRings();
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.15,
    });
    ringNodeIds.forEach((nodeId) => {
      const n = nodes[nodeId];
      if (!n) return;
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.14, 12, 24), ringMat);
      mesh.position.set(n.pos[0], 1.55, n.pos[2]);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.ringMeshes.set(nodeId, mesh);
    });
  }

  collectRing(nodeId) {
    const mesh = this.ringMeshes.get(nodeId);
    if (!mesh) return false;
    this.scene.remove(mesh);
    this.ringMeshes.delete(nodeId);
    return true;
  }

  clearRings() {
    for (const m of this.ringMeshes.values()) this.scene.remove(m);
    this.ringMeshes.clear();
  }

  launchFirework(x = (Math.random() - 0.5) * 26, y = 11 + Math.random() * 8, z = -18 + (Math.random() - 0.5) * 14) {
    const count = 72;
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
    const mat = new THREE.PointsMaterial({ color, size: 0.95, transparent: true, opacity: 1 });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.fireworks.push({ pts, vel, age: 0, life: 2.1 });
  }

  update(dt, time) {
    // Animate fire pit flames
    this.fireFlames.forEach((fl) => {
      const s = 0.85 + Math.sin(time * 11 + fl.userData.phase) * 0.22;
      fl.scale.set(1, s, 1);
      fl.rotation.y = time * 2.2;
    });
    this.fireLight.intensity = 2.8 + Math.sin(time * 13) * 0.65;

    // Animate BBQ smoke
    this.bbqSmoke.forEach((p) => {
      const cycle = ((time * 0.75 + p.userData.offset) % 3) / 3;
      p.position.y = 1.35 + cycle * 2.4;
      p.scale.setScalar(0.6 + cycle * 1.1);
      p.material.opacity = (1 - cycle) * 0.42;
    });

    // Animate Stella's Fruit Tree Swing
    if (this.swingPivot) {
      this.swingPivot.rotation.x = Math.sin(time * 2.4) * 0.38;
    }

    // Spin golden rings
    for (const r of this.ringMeshes.values()) {
      r.rotation.y = time * 3.1;
      r.position.y = 1.5 + Math.sin(time * 4 + r.position.x) * 0.22;
    }

    // Animate Rain if raining in Waimate
    if (this.rainMat.opacity > 0.01) {
      const attr = this.rainPoints.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - dt * 18;
        if (y < 0) y = 24;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    // Animate Fireworks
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
