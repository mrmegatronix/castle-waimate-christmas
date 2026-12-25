import * as THREE from 'three';

function makePortraitSprite(name, photoUrl, ringColorHex = '#facc15') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const drawBadge = (img) => {
    ctx.clearRect(0, 0, 256, 300);
    // Outer glow ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 120, 102, 0, Math.PI * 2);
    ctx.fillStyle = ringColorHex;
    ctx.shadowColor = ringColorHex;
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.restore();

    // Inner circular portrait clip
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 120, 92, 0, Math.PI * 2);
    ctx.clip();
    if (img) {
      ctx.drawImage(img, 36, 28, 184, 184);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(36, 28, 184, 184);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 72px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name[0].toUpperCase(), 128, 124);
    }
    ctx.restore();

    // Name pill
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(24, 232, 208, 54, 24);
    ctx.fill();
    ctx.strokeStyle = ringColorHex;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 128, 260);
    tex.needsUpdate = true;
  };

  drawBadge(null);
  if (photoUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => drawBadge(img);
    img.src = photoUrl;
  }

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.75, 2.05, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export function makeSpeechBubble(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 110;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const update = (msg) => {
    ctx.clearRect(0, 0, 320, 110);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(10, 10, 300, 74, 26);
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg, 160, 48);
    tex.needsUpdate = true;
  };
  update(text);

  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(2.5, 0.86, 1);
  sprite.renderOrder = 12;
  sprite.userData.setText = update;
  return sprite;
}

export function createPerson(def) {
  const g = new THREE.Group();
  const s = def.height || 1.0;

  const legMat = new THREE.MeshStandardMaterial({ color: def.pants || 0x1e293b, roughness: 0.7 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: def.shirt || 0x3b82f6, roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.65 });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), legMat);
  leftLeg.position.set(-0.15, 0.34, 0);
  leftLeg.castShadow = true;

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), legMat);
  rightLeg.position.set(0.15, 0.34, 0);
  rightLeg.castShadow = true;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.34), shirtMat);
  torso.position.set(0, 1.06, 0);
  torso.castShadow = true;

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.66, 0.2), shirtMat);
  leftArm.position.set(-0.44, 1.04, 0);
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.66, 0.2), shirtMat);
  rightArm.position.set(0.44, 1.04, 0);
  rightArm.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 16), skinMat);
  head.position.set(0, 1.72, 0);
  head.castShadow = true;

  // Festive Santa hat
  const hatCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.3, 0.52, 12),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
  );
  hatCone.position.set(0, 2.15, -0.02);
  hatCone.rotation.z = -0.15;
  const hatTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.29, 0.06, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
  );
  hatTrim.position.set(0, 1.94, 0);
  hatTrim.rotation.x = Math.PI / 2;
  const hatPom = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff })
  );
  hatPom.position.set(0.07, 2.42, -0.02);

  const body = new THREE.Group();
  body.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, hatCone, hatTrim, hatPom);
  body.scale.setScalar(s);
  g.add(body);

  const ringHex = '#' + new THREE.Color(def.accent || 0xfacc15).getHexString();
  const badge = makePortraitSprite(def.name, def.photo, ringHex);
  badge.position.set(0, 2.6 * s + 1.15, 0);
  g.add(badge);

  g.userData = {
    id: def.id,
    name: def.name,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    badge,
    walkPhase: Math.random() * Math.PI * 2,
    danceOffset: Math.random() * Math.PI * 2,
  };
  return g;
}

export function animatePerson(person, dt, mode = 'idle', time = 0) {
  const u = person.userData;
  if (mode === 'walk') {
    u.walkPhase += dt * 11;
    const sw = Math.sin(u.walkPhase) * 0.55;
    u.leftLeg.rotation.x = sw;
    u.rightLeg.rotation.x = -sw;
    u.leftArm.rotation.x = -sw * 0.8;
    u.rightArm.rotation.x = sw * 0.8;
    u.body.position.y = Math.abs(Math.sin(u.walkPhase)) * 0.1;
    u.body.rotation.z = 0;
  } else if (mode === 'dance') {
    const beat = time * 8.5 + u.danceOffset;
    u.body.position.y = Math.abs(Math.sin(beat)) * 0.36;
    u.body.rotation.z = Math.sin(beat * 0.5) * 0.16;
    u.leftArm.rotation.z = 2.2 + Math.sin(beat) * 0.55;
    u.rightArm.rotation.z = -2.2 - Math.cos(beat) * 0.55;
    u.leftLeg.rotation.x = Math.sin(beat) * 0.4;
    u.rightLeg.rotation.x = -Math.sin(beat) * 0.4;
  } else {
    u.leftLeg.rotation.x *= 0.85;
    u.rightLeg.rotation.x *= 0.85;
    u.leftArm.rotation.x *= 0.85;
    u.rightArm.rotation.x *= 0.85;
    u.leftArm.rotation.z *= 0.85;
    u.rightArm.rotation.z *= 0.85;
    u.body.position.y = Math.sin(time * 2.5 + u.danceOffset) * 0.03;
    u.body.rotation.z *= 0.85;
  }
}

export function createStormy() {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x7c5a3c, roughness: 0.8 });
  const brindleMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.85 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });

  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.86), coatMat);
  torso.position.set(0, 0.46, 0);
  torso.castShadow = true;

  // Brindle stripe & Stormy's signature white chest patch
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.36), brindleMat);
  stripe.position.set(0, 0.52, -0.05);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.12), whiteMat);
  chest.position.set(0, 0.44, 0.4);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.14), collarMat);
  collar.position.set(0, 0.62, 0.35);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.36), coatMat);
  head.position.set(0, 0.72, 0.48);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.24), brindleMat);
  snout.position.set(0, 0.66, 0.72);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  nose.position.set(0, 0.71, 0.84);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.14), new THREE.MeshStandardMaterial({ color: 0xf472b6 }));
  tongue.position.set(0, 0.58, 0.76);
  tongue.rotation.x = 0.4;

  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.14), brindleMat);
  earL.position.set(-0.2, 0.78, 0.42);
  earL.rotation.z = 0.35;
  const earR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.14), brindleMat);
  earR.position.set(0.2, 0.78, 0.42);
  earR.rotation.z = -0.35;

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.42), coatMat);
  tail.position.set(0, 0.62, -0.56);
  tail.rotation.x = 0.65;

  const paws = [
    [-0.15, 0.16, 0.28],
    [0.15, 0.16, 0.28],
    [-0.15, 0.16, -0.28],
    [0.15, 0.16, -0.28],
  ].map(([x, y, z]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.13), coatMat);
    p.position.set(x, y, z);
    p.castShadow = true;
    return p;
  });

  body.add(torso, stripe, chest, collar, head, snout, nose, tongue, earL, earR, tail, ...paws);
  g.add(body);

  const badge = makePortraitSprite('Stormy', 'assets/photos/stormy.jpg', '#f97316');
  badge.position.set(0, 2.05, 0);
  badge.scale.set(1.35, 1.58, 1);
  g.add(badge);

  const bubble = makeSpeechBubble('WOOF!');
  bubble.position.set(0, 3.15, 0);
  bubble.visible = false;
  g.add(bubble);

  g.userData = {
    body,
    tail,
    head,
    paws,
    bubble,
    bubbleTimer: 0,
    action: 'dance',
    actionTimer: 0,
    orbitAngle: 0,
  };
  return g;
}

export function createSkylineSleigh() {
  const rig = new THREE.Group();

  // White Pearl 2005 Nissan Skyline (V35) with Dark Tinted Windows
  const car = new THREE.Group();
  const whitePaint = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    metalness: 0.25,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    sheen: 1.0,
    sheenColor: new THREE.Color(0xdbeafe),
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x04070d,
    metalness: 0.92,
    roughness: 0.06,
    clearcoat: 1.0,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.16 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.64, 4.78), whitePaint);
  chassis.position.set(0, 0.64, 0);
  chassis.castShadow = true;

  // Sleek 2005 V35 coupe greenhouse with dark tinted glass
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.54, 2.35), glassMat);
  cabin.position.set(0, 1.2, -0.22);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.08, 1.85), whitePaint);
  roof.position.set(0, 1.49, -0.25);

  // Subtle 2005 V35 rear lip spoiler
  const wingTop = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.09, 0.28), whitePaint);
  wingTop.position.set(0, 1.02, -2.24);
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.22), whitePaint);
  wingL.position.set(-0.78, 0.96, -2.24);
  const wingR = wingL.clone();
  wingR.position.x = 0.78;

  // Glowing Twin Headlights (+Z front)
  const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [-0.7, 0.7].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), headLightMat);
    hl.position.set(x, 0.74, 2.36);
    car.add(hl);
  });

  // Iconic 4 Round Glowing Red Skyline Taillights (-Z rear)
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  [-0.74, -0.44, 0.44, 0.74].forEach((x) => {
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), tailMat);
    tl.rotation.x = Math.PI / 2;
    tl.position.set(x, 0.76, -2.36);
    car.add(tl);
  });

  // 4 Wheels
  [
    [-1.08, 0.38, 1.4],
    [1.08, 0.38, 1.4],
    [-1.08, 0.38, -1.4],
    [1.08, 0.38, -1.4],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(x, y, z);
    car.add(w, rim);
  });

  // Festive red bonnet ribbon
  const ribbon = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.05, 4.74),
    new THREE.MeshStandardMaterial({ color: 0xdc2626 })
  );
  ribbon.position.set(0, 1.02, 0);

  car.add(chassis, cabin, roof, wingTop, wingL, wingR, ribbon);
  rig.add(car);

  // 4 Flying Reindeer pulling the Skyline (+Z ahead of car)
  const reindeerList = [];
  const furMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.85 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.7 });
  const reinMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  const positions = [
    [-0.95, 0.4, 4.6, false],
    [0.95, 0.4, 4.6, false],
    [-0.95, 0.65, 7.2, false],
    [0.95, 0.65, 7.2, true], // Lead Rudolph!
  ];

  positions.forEach(([x, y, z, isLead]) => {
    const deer = new THREE.Group();
    const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 1.15), furMat);
    dBody.position.set(0, 0.72, 0);
    const dNeck = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.26), furMat);
    dNeck.position.set(0, 1.06, 0.46);
    dNeck.rotation.x = 0.25;
    const dHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.42), furMat);
    dHead.position.set(0, 1.28, 0.65);

    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      isLead ? new THREE.MeshBasicMaterial({ color: 0xff1e1e }) : new THREE.MeshStandardMaterial({ color: 0x111827 })
    );
    nose.position.set(0, 1.28, 0.88);

    // Antlers
    [-0.14, 0.14].forEach((ax) => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 6), antlerMat);
      ant.position.set(ax, 1.56, 0.56);
      ant.rotation.z = ax < 0 ? 0.35 : -0.35;
      deer.add(ant);
    });

    // 4 legs
    [
      [-0.14, 0.28, 0.38],
      [0.14, 0.28, 0.38],
      [-0.14, 0.28, -0.38],
      [0.14, 0.28, -0.38],
    ].forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.54, 0.1), furMat);
      leg.position.set(lx, ly, lz);
      deer.add(leg);
    });

    deer.add(dBody, dNeck, dHead, nose);
    deer.position.set(x, y, z);
    deer.userData.baseY = y;
    deer.userData.phase = z * 0.7 + x;
    rig.add(deer);
    reindeerList.push(deer);
  });

  // Glowing golden reins connecting car front to reindeer
  [-0.95, 0.95].forEach((x) => {
    const rein = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 5.4), reinMat);
    rein.position.set(x * 0.85, 1.05, 4.8);
    rig.add(rein);
  });

  rig.userData = { car, reindeerList };
  return rig;
}
