const fs = require('fs');

let file = fs.readFileSync('game.js', 'utf8');

if (!file.includes('GLTFLoader')) {
  file = file.replace(
    'import * as THREE from "three";',
    'import * as THREE from "three";\nimport { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";'
  );
}

const start = file.indexOf('// Player character');
const end = file.indexOf('// Vehicle: Lagos-style yellow minibus');

if (start < 0 || end < 0 || end <= start) {
  throw new Error('Could not locate the original character section.');
}

const character = [
  '// Animated human player',
  'const player = new THREE.Group();',
  'scene.add(player);',
  '',
  'let mixer = null;',
  'let walkAction = null;',
  'let runAction = null;',
  'let activeAction = null;',
  '',
  'function playAnimation(action) {',
  '  if (!action || activeAction === action) return;',
  '  action.reset();',
  '  action.setEffectiveWeight(1);',
  '  action.setEffectiveTimeScale(1);',
  '  action.play();',
  '  if (activeAction) action.crossFadeFrom(activeAction, 0.2, true);',
  '  activeAction = action;',
  '}',
  '',
  'player.position.set(0, 0, 7);',
  'let modelReady = false;',
  'document.getElementById("loading").style.display = "grid";',
  '',
  'const loader = new GLTFLoader();',
  'loader.load("/models/player.glb", (gltf) => {',
  '  const model = gltf.scene;',
  '  const bounds = new THREE.Box3().setFromObject(model);',
  '  const size = new THREE.Vector3();',
  '  bounds.getSize(size);',
  '  if (size.y > 0) model.scale.setScalar(2 / size.y);',
  '  model.updateMatrixWorld(true);',
  '  const scaledBounds = new THREE.Box3().setFromObject(model);',
  '  model.position.y -= scaledBounds.min.y;',
  '  player.add(model);',
  '  mixer = new THREE.AnimationMixer(model);',
  '  const clips = gltf.animations || [];',
  '  const walkClip = clips.find(c => c.name.toLowerCase().includes("walk"));',
  '  const runClip = clips.find(c => c.name.toLowerCase().includes("run"));',
  '  if (walkClip) walkAction = mixer.clipAction(walkClip);',
  '  if (runClip) runAction = mixer.clipAction(runClip);',
  '  modelReady = true;',
  '  document.getElementById("loading").style.display = "none";',
  '  notify("Your character is ready. Explore Lagos!");',
  '  console.log("Character loaded:", clips.map(c => c.name));',
  '}, undefined, (error) => {',
  '  console.error("Character loading failed:", error);',
  '  document.getElementById("loading").style.display = "none";',
  '  notify("Character failed to load. Check your connection.");',
  '});',
  ''
].join('\n');

file = file.slice(0, start) + character + file.slice(end);

const moveStart = file.indexOf('  let x = joyX;');
const moveEnd = file.indexOf('  player.position.x = THREE.MathUtils.clamp', moveStart);

if (moveStart < 0 || moveEnd < 0) {
  throw new Error('Could not locate the movement section.');
}

const movement = [
  '  let x = joyX;',
  '  let z = joyY;',
  '  if (keys.w || keys.arrowup) z = -1;',
  '  if (keys.s || keys.arrowdown) z = 1;',
  '  if (keys.a || keys.arrowleft) x = -1;',
  '  if (keys.d || keys.arrowright) x = 1;',
  '',
  '  const inputLength = Math.hypot(x, z);',
  '  const moving = inputLength > 0.12;',
  '  const running = keys.shift || inputLength > 0.85;',
  '',
  '  if (moving) {',
  '    x /= inputLength;',
  '    z /= inputLength;',
  '    player.rotation.y = Math.atan2(x, z);',
  '    const speed = running ? 5 : 3;',
  '    player.position.x += x * speed * dt;',
  '    player.position.z += z * speed * dt;',
  '    playAnimation(running && runAction ? runAction : walkAction);',
  '  } else if (activeAction) {',
  '    activeAction.fadeOut(0.18);',
  '    activeAction = null;',
  '  }',
  '',
  '  if (mixer) mixer.update(dt);',
  ''
].join('\n');

file = file.slice(0, moveStart) + movement + file.slice(moveEnd);

file = file.replace(
  'document.getElementById(\'loading\').style.display = \'none\';\nnotify(\'Welcome to EKO LIFE. Your Lagos story begins!\');',
  'notify(\'Welcome to EKO LIFE. Your Lagos story begins!\');'
);

fs.writeFileSync('game.js', file);

console.log('Human model integration saved.');
console.log('Walk and run animation controls installed.');
