const fs = require('fs');

const path = 'game.js';
let code = fs.readFileSync(path, 'utf8');
let changes = 0;

function replace(oldText, newText, description) {
  if (code.includes(oldText)) {
    code = code.replace(oldText, newText);
    console.log('[UPDATED]', description);
    changes++;
    return true;
  }
  return false;
}

// Handle the animated character movement.
const animated = replace(
  'const speed = running ? 5 : 3;',
  'const speed = running ? 6.2 : 4.0;',
  'Walking and running speed'
);

// Also support the original prototype movement.
if (!animated) {
  const x = replace(
    'player.position.x += x * 5 * dt;',
    'player.position.x += x * 6.2 * dt;',
    'Horizontal movement speed'
  );

  const z = replace(
    'player.position.z += z * 5 * dt;',
    'player.position.z += z * 6.2 * dt;',
    'Forward movement speed'
  );

  if (!x || !z) {
    throw new Error('Movement code not recognised. No file saved.');
  }
}

// Improve skeletal animation playback when available.
replace(
  'action.setEffectiveTimeScale(1);',
  'action.setEffectiveTimeScale(action === runAction ? 1.3 : 1.15);',
  'Character animation playback'
);

// Prevent excessive slowdown after dropped frames.
replace(
  'const dt = Math.min((now - last) / 1000, .04);',
  'const dt = Math.min((now - last) / 1000, .08);',
  'Frame timing'
);

// Reduce camera follow delay.
replace(
  'camera.position.lerp(target, .08);',
  'camera.position.lerp(target, 1 - Math.exp(-12 * dt));',
  'Camera responsiveness'
);

// Reduce GPU load on lower-powered phones.
replace(
  'renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));',
  'renderer.setPixelRatio(Math.min(devicePixelRatio, 1.0));',
  'Mobile graphics performance'
);

if (changes === 0) {
  throw new Error('No changes made. Check current game.js.');
}

fs.writeFileSync(path, code);
console.log('');
console.log('Movement tuning saved successfully.');
console.log('Total modifications:', changes);
