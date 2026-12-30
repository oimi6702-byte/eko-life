const fs = require('fs');

let game = fs.readFileSync('game.js', 'utf8');
let html = fs.readFileSync('index.html', 'utf8');
let css = fs.readFileSync('style.css', 'utf8');

if (!game.includes("const runButton = document.getElementById('run');")) {
  const anchor = "const stick = document.getElementById('stick');\nlet touchId = null;";
  if (!game.includes(anchor)) throw Error('Joystick setup missing.');

  game = game.replace(anchor, `const stick = document.getElementById('stick');
const runButton = document.getElementById('run');
let runEnabled = false;
let touchId = null;

runButton.addEventListener('click', () => {
  runEnabled = !runEnabled;
  runButton.classList.toggle('active', runEnabled);
  runButton.textContent = runEnabled ? 'RUN ON' : 'RUN';
  runButton.setAttribute('aria-pressed', String(runEnabled));
});`);
}

game = game.replace(
  'const running = keys.shift || inputLength > 0.85;',
  'const running = keys.shift || runEnabled;'
);

if (!game.includes('const running = keys.shift || runEnabled;')) {
  throw Error('Could not verify running condition.');
}

const oldControls = `      <div class="joystick" id="joystick">
        <div class="stick" id="stick"></div>
      </div>
      <button id="interact">INTERACT</button>`;

const newControls = `      <div class="joystick" id="joystick">
        <div class="stick" id="stick"></div>
      </div>
      <button id="run" type="button" aria-pressed="false">RUN</button>
      <button id="interact">INTERACT</button>`;

if (html.includes(oldControls)) {
  html = html.replace(oldControls, newControls);
} else if (!html.includes('id="run"')) {
  throw Error('Could not find HTML control position.');
}

if (!css.includes('#run {')) {
  css += `
.controls { gap: 10px; }

#run {
  min-width: 76px;
  border: 1px solid #ffffff55;
  background: #18232ddd;
  color: white;
  border-radius: 12px;
  padding: 15px 12px;
  font-weight: 900;
  font-size: 12px;
  touch-action: manipulation;
}

#run.active {
  background: #e5a52f;
  color: #171717;
  border-color: #ffd477;
}

@media (max-width: 390px) {
  .controls { left: 12px; right: 12px; gap: 7px; }
  #run { min-width: 65px; padding: 14px 8px; }
}
`;
}

fs.writeFileSync('game.js', game);
fs.writeFileSync('index.html', html);
fs.writeFileSync('style.css', css);

console.log('Movement controls configured.');
