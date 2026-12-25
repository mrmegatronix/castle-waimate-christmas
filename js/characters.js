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
    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 120, 100, 0, Math.PI * 2);
    ctx.fillStyle = ringColorHex;
    ctx.shadowColor = ringColorHex;
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(128, 120, 90, 0, Math.PI * 2);
    ctx.clip();
    if (img) {
      ctx.drawImage(img, 38, 30, 180, 180);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(38, 30, 180, 180);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 72px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name[0].toUpperCase(), 128, 124);
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(24, 232, 208, 52, 24);
    ctx.fill();
    ctx.strokeStyle = ringColorHex;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 128, 259);
    tex.needsUpdate = true;
  };

  drawBadge(null);
  if (photoUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => drawBadge(img);
    img.src = photoUrl;
  }

  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(1.65, 1.94, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export function makeSpeechBubble(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const update = (msg) => {
    ctx.clearRect(0, 0, 340, 112);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(10, 10, 320, 76, 26);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg, 170, 49);
    tex.needsUpdate = true;
  };
  update(text);

  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(2.55, 0.86, 1);
  sprite.renderOrder = 12;
  sprite.userData.setText = update;
  return sprite;
}

export function createPerson(def) {
  const g = new THREE.Group();
  const s = def.height || 1.0;

  const legMat = new THREE.MeshStandardMaterial({ color: def.pants || 0x1e293b, roughness: 0.7 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: def.shirt || 0x3b82f6, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const body = new THREE.Group();

  // Articulated legs with shoes
  const makeLeg = (x) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.72, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.44, 6, 10), legMat);
    thigh.position.set(0, -0.32, 0);
    thigh.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.34), shoeMat);
    shoe.position.set(0, -0.64, 0.06);
    leg.add(thigh, shoe);
    return leg;
  };
  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);

  // Sculpted torso with belt & collar
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.78, 14), shirtMat);
  torso.position.set(0, 1.1, 0);
  torso.scale.set(1.18, 1, 0.76);
  torso.castShadow = true;

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.265, 0.265, 0.1, 14),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 })
  );
  belt.position.set(0, 0.78, 0);
  belt.scale.set(1.18, 1, 0.78);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.1, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 })
  );
  buckle.position.set(0, 0.78, 0.22);

  // Optional BBQ apron for Tony or festive dress flare for Stella
  if (def.id === 'tony') {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.64, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 })
    );
    apron.position.set(0, 0.94, 0.22);
    body.add(apron);
  } else if (def.id === 'stella') {
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.56, 14), shirtMat);
    skirt.position.set(0, 0.72, 0);
    body.add(skirt);
  }

  // Articulated arms with hands
  const makeArm = (x) => {
    const arm = new THREE.Group();
    arm.position.set(x, 1.42, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.42, 6, 10), shirtMat);
    sleeve.position.set(0, -0.26, 0);
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), skinMat);
    hand.position.set(0, -0.54, 0);
    arm.add(sleeve, hand);
    return arm;
  };
  const leftArm = makeArm(-0.41);
  const rightArm = makeArm(0.41);

  // Neck + Sculpted Head + Expressive Face
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.16, 10), skinMat);
  neck.position.set(0, 1.54, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 18), skinMat);
  head.position.set(0, 1.78, 0);
  head.castShadow = true;

  // Eyes & smile
  [-0.095, 0.095].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 1.82, 0.25);
    body.add(eye);
  });
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.015, 6, 12, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x7c2d12 })
  );
  smile.position.set(0, 1.72, 0.255);
  smile.rotation.z = Math.PI;
  body.add(smile);

  // Personalized Hair & Accessories matching the real family photos!
  if (def.id === 'addison') {
    const curlyMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.85 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 1.4 + Math.PI * 0.8;
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), curlyMat);
      curl.position.set(Math.cos(a) * 0.27, 1.72 - (i % 2) * 0.08, Math.sin(a) * 0.22 - 0.05);
      body.add(curl);
    }
    const headband = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.045, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
    );
    headband.position.set(0, 1.92, 0);
    headband.rotation.x = Math.PI / 2 - 0.15;
    body.add(headband);
  } else if (def.id === 'nikko') {
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 });
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6), spikeMat);
      spike.position.set(i * 0.08, 2.08, 0.02);
      spike.rotation.z = -i * 0.12;
      body.add(spike);
    }
  } else if (def.id === 'tony') {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x57412f, roughness: 0.8 })
    );
    hair.position.set(0, 1.82, -0.02);
    // Signature sunglasses on head!
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.09, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.8, roughness: 0.15 })
    );
    shades.position.set(0, 2.04, 0.14);
    body.add(hair, shades);
  } else if (def.id === 'stella' || def.id === 'melissa') {
    const blonde = new THREE.MeshStandardMaterial({ color: def.id === 'stella' ? 0xfde047 : 0xd4b483, roughness: 0.75 });
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), blonde);
    hair.position.set(0, 1.81, -0.03);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), blonde);
    bun.position.set(0, 1.88, -0.28);
    body.add(hair, bun);
    if (def.id === 'melissa') {
      const streak = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.16), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      streak.position.set(-0.06, 2.04, 0.12);
      body.add(streak);
    }
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.85 })
    );
    hair.position.set(0, 1.82, -0.02);
    body.add(hair);
  }

  // Festive Santa Hat perched jauntily
  const hatCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.46, 12),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
  );
  hatCone.position.set(0.06, 2.26, -0.04);
  hatCone.rotation.z = -0.28;
  const hatTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.055, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
  );
  hatTrim.position.set(0.01, 2.05, -0.02);
  hatTrim.rotation.x = Math.PI / 2;
  hatTrim.rotation.y = -0.18;
  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  hatPom.position.set(0.18, 2.48, -0.04);

  body.add(leftLeg, rightLeg, torso, belt, buckle, leftArm, rightArm, neck, head, hatCone, hatTrim, hatPom);
  body.scale.setScalar(s);
  g.add(body);

  const ringHex = '#' + new THREE.Color(def.accent || 0xfacc15).getHexString();
  const badge = makePortraitSprite(def.name, def.photo, ringHex);
  badge.position.set(0, 2.65 * s + 1.1, 0);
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
    const sw = Math.sin(u.walkPhase) * 0.58;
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
    u.leftArm.rotation.z = 2.25 + Math.sin(beat) * 0.55;
    u.rightArm.rotation.z = -2.25 - Math.cos(beat) * 0.55;
    u.leftLeg.rotation.x = Math.sin(beat) * 0.42;
    u.rightLeg.rotation.x = -Math.sin(beat) * 0.42;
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
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x8a6443, roughness: 0.78 });
  const brindleMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.85 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });

  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.52, 8, 12), coatMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.46, 0);
  torso.castShadow = true;

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.34), brindleMat);
  stripe.position.set(0, 0.54, -0.04);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), whiteMat);
  chest.position.set(0, 0.44, 0.36);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.04, 8, 14), collarMat);
  collar.position.set(0, 0.58, 0.34);
  collar.rotation.x = Math.PI / 2 - 0.35;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), coatMat);
  head.position.set(0, 0.74, 0.46);
  const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.16, 6, 10), brindleMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.68, 0.68);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 }));
  nose.position.set(0, 0.72, 0.82);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.16), new THREE.MeshStandardMaterial({ color: 0xf472b6 }));
  tongue.position.set(0, 0.59, 0.73);
  tongue.rotation.x = 0.45;

  [-0.085, 0.085].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: 0x111827 }));
    eye.position.set(ex, 0.78, 0.63);
    body.add(eye);
  });

  const earL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.14, 4, 8), brindleMat);
  earL.position.set(-0.2, 0.8, 0.42);
  earL.rotation.z = 0.48;
  const earR = earL.clone();
  earR.position.x = 0.2;
  earR.rotation.z = -0.48;

  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.34, 4, 8), coatMat);
  tail.position.set(0, 0.62, -0.52);
  tail.rotation.x = 0.7;

  const paws = [
    [-0.14, 0.17, 0.28],
    [0.14, 0.17, 0.28],
    [-0.14, 0.17, -0.28],
    [0.14, 0.17, -0.28],
  ].map(([x, y, z]) => {
    const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.22, 6, 8), coatMat);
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

  // White Pearl 2005 Nissan Skyline (V35) with Dark Tinted Windows & Cinematic Lights
  const car = new THREE.Group();
  const whitePaint = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.22,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    sheen: 1.0,
    sheenColor: new THREE.Color(0xdbeafe),
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x04070d,
    metalness: 0.94,
    roughness: 0.05,
    clearcoat: 1.0,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.14 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.95, roughness: 0.1 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.62, 4.82), whitePaint);
  chassis.position.set(0, 0.62, 0);
  chassis.castShadow = true;

  // Sculpted front nose & grille
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.44, 0.5), whitePaint);
  nose.position.set(0, 0.56, 2.45);
  nose.rotation.x = 0.18;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.08), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  grille.position.set(0, 0.56, 2.71);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), chromeMat);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(0, 0.58, 2.75);

  // Sleek 2005 V35 coupe fastback greenhouse with dark tinted windows
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.52, 2.38), glassMat);
  cabin.position.set(0, 1.16, -0.2);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.08, 1.85), whitePaint);
  roof.position.set(0, 1.44, -0.22);

  // Side mirrors
  [-1.12, 1.12].forEach((mx) => {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.16), whitePaint);
    mir.position.set(mx, 0.98, 0.65);
    car.add(mir);
  });

  // Subtle 2005 V35 rear lip spoiler + twin chrome exhausts
  const wingTop = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.09, 0.28), whitePaint);
  wingTop.position.set(0, 1.0, -2.26);
  [-0.58, 0.58].forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.3, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.34, -2.44);
    car.add(pipe);
  });

  // Glowing Twin Headlights (+Z front)
  const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  [-0.72, 0.72].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.08), headLightMat);
    hl.position.set(x, 0.68, 2.68);
    car.add(hl);
  });

  // Iconic 4 Round Glowing Red Skyline Taillights (-Z rear)
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
  [-0.74, -0.44, 0.44, 0.74].forEach((x) => {
    const tl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), tailMat);
    tl.rotation.x = Math.PI / 2;
    tl.position.set(x, 0.72, -2.42);
    car.add(tl);
  });

  // 4 Sport Wheels with Alloy Rims
  [
    [-1.08, 0.38, 1.45],
    [1.08, 0.38, 1.45],
    [-1.08, 0.38, -1.45],
    [1.08, 0.38, -1.45],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.3, 14), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(x, y, z);
    car.add(w, rim);
  });

  const ribbon = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.05, 4.9),
    new THREE.MeshStandardMaterial({ color: 0xdc2626 })
  );
  ribbon.position.set(0, 0.95, 0.05);

  // Warm headlight glow
  const carLight = new THREE.PointLight(0xfef08a, 2.4, 14);
  carLight.position.set(0, 0.9, 3.4);
  car.add(chassis, nose, grille, badge, cabin, roof, wingTop, ribbon, carLight);
  rig.add(car);

  // 4 Flying Reindeer pulling the Skyline
  const reindeerList = [];
  const furMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.82 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.7 });
  const reinMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  [
    [-0.95, 0.4, 4.8, false],
    [0.95, 0.4, 4.8, false],
    [-0.95, 0.65, 7.4, false],
    [0.95, 0.65, 7.4, true],
  ].forEach(([x, y, z, isLead]) => {
    const deer = new THREE.Group();
    const dBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 6, 10), furMat);
    dBody.rotation.x = Math.PI / 2;
    dBody.position.set(0, 0.74, 0);
    const dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.5, 8), furMat);
    dNeck.position.set(0, 1.08, 0.44);
    dNeck.rotation.x = 0.28;
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), furMat);
    dHead.scale.set(0.85, 0.8, 1.25);
    dHead.position.set(0, 1.32, 0.64);

    const noseMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 10),
      isLead ? new THREE.MeshBasicMaterial({ color: 0xff1e1e }) : new THREE.MeshStandardMaterial({ color: 0x111827 })
    );
    noseMesh.position.set(0, 1.32, 0.88);
    if (isLead) {
      const rGlow = new THREE.PointLight(0xff2222, 2.2, 6);
      rGlow.position.set(0, 1.32, 1.0);
      deer.add(rGlow);
    }

    [-0.14, 0.14].forEach((ax) => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.48, 6), antlerMat);
      ant.position.set(ax, 1.58, 0.56);
      ant.rotation.z = ax < 0 ? 0.38 : -0.38;
      deer.add(ant);
    });

    [
      [-0.14, 0.28, 0.36],
      [0.14, 0.28, 0.36],
      [-0.14, 0.28, -0.36],
      [0.14, 0.28, -0.36],
    ].forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.56, 8), furMat);
      leg.position.set(lx, ly, lz);
      deer.add(leg);
    });

    deer.add(dBody, dNeck, dHead, noseMesh);
    deer.position.set(x, y, z);
    deer.userData.baseY = y;
    deer.userData.phase = z * 0.7 + x;
    rig.add(deer);
    reindeerList.push(deer);
  });

  [-0.95, 0.95].forEach((x) => {
    const rein = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 5.5), reinMat);
    rein.position.set(x * 0.85, 1.02, 5.0);
    rig.add(rein);
  });

  rig.userData = { car, reindeerList };
  return rig;
}

export function createElf(idx = 0) {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.56, 10), greenMat);
  torso.position.set(0, 0.68, 0);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.26, 4, 8), redMat);
  legL.position.set(-0.1, 0.25, 0);
  const legR = legL.clone();
  legR.position.x = 0.1;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), skinMat);
  head.position.set(0, 1.14, 0);
  // Pointy ears
  [-0.24, 0.24].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), skinMat);
    ear.position.set(ex, 1.15, 0);
    ear.rotation.z = ex < 0 ? 1.2 : -1.2;
    g.add(ear);
  });
  // Mischievous glowing eyes
  [-0.075, 0.075].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2e2e }));
    eye.position.set(ex, 1.18, 0.2);
    g.add(eye);
  });
  // Pointy green elf hat
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 10), greenMat);
  hat.position.set(0, 1.54, -0.02);
  hat.rotation.z = 0.22;
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  bell.position.set(-0.08, 1.82, -0.02);

  g.add(torso, legL, legR, head, hat, bell);

  const tag = makeSpeechBubble('😈 Naughty Elf');
  tag.scale.set(1.65, 0.55, 1);
  tag.position.set(0, 2.3, 0);
  g.add(tag);

  g.userData = { id: `elf-${idx}`, alive: true, nodeId: 'bbq', targetNodeId: 'bbq', moveTimer: 2 + idx * 0.9 };
  return g;
}

export function createBossGoblin() {
  const g = new THREE.Group();
  const goblinMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.7 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, metalness: 0.4, roughness: 0.45 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 2.1, 14), armorMat);
  body.position.set(0, 1.7, 0);
  body.castShadow = true;

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.8, 6, 10), goblinMat);
  legL.position.set(-0.5, 0.65, 0);
  const legR = legL.clone();
  legR.position.x = 0.5;

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.15, 6, 10), goblinMat);
  armL.position.set(-1.3, 1.9, 0.2);
  armL.rotation.z = 0.35;
  const armR = armL.clone();
  armR.position.x = 1.3;
  armR.rotation.z = -0.35;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 16), goblinMat);
  head.position.set(0, 3.25, 0.15);

  // Big pointy goblin ears & horns
  [-0.95, 0.95].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.75, 6), goblinMat);
    ear.position.set(ex, 3.25, 0.1);
    ear.rotation.z = ex < 0 ? 1.3 : -1.3;
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 8), hornMat);
    horn.position.set(ex * 0.42, 4.05, 0.25);
    horn.rotation.z = ex < 0 ? 0.35 : -0.35;
    g.add(ear, horn);
  });

  // Glowing angry yellow/red eyes
  [-0.28, 0.28].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff1e1e }));
    eye.position.set(ex, 3.4, 0.86);
    g.add(eye);
  });

  const crown = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.08, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.15 })
  );
  crown.rotation.x = Math.PI / 2;
  crown.position.set(0, 3.95, 0.15);

  const tag = makeSpeechBubble('👹 CRACKER GOBLIN BOSS');
  tag.scale.set(3.4, 1.05, 1);
  tag.position.set(0, 5.1, 0);

  g.add(body, legL, legR, armL, armR, head, crown, tag);
  g.userData = { alive: true, nodeId: 'firepit', moveTimer: 2.0, armL, armR };
  return g;
}

export function createLeaderCrown() {
  const grp = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.5, metalness: 0.9, roughness: 0.15 });
  const base = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 16), goldMat);
  base.rotation.x = Math.PI / 2;
  grp.add(base);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const pt = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), goldMat);
    pt.position.set(Math.cos(a) * 0.3, 0.14, Math.sin(a) * 0.3);
    grp.add(pt);
  }
  return grp;
}
