import "./eko-systems.js";
import { moveWithCollisions } from "./world-physics.js";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const container = document.getElementById('game');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91c9e9);
scene.fog = new THREE.Fog(0x91c9e9, 45, 125);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 180);
const cameraTarget = new THREE.Vector3();
const renderer = new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power'});
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.0));
renderer.shadowMap.enabled = false;
container.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x53634a, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-20, 35, 20); scene.add(sun);
const hemisphere=scene.children.find(o=>o.isHemisphereLight);
let baseSky=0x91c9e9,lastGameHour=8;

const ground = new THREE.Mesh(new THREE.PlaneGeometry(180,180),new THREE.MeshLambertMaterial({color:0x71975c}));
ground.rotation.x=-Math.PI/2; scene.add(ground);
const road = new THREE.Mesh(new THREE.PlaneGeometry(13,160),new THREE.MeshLambertMaterial({color:0x34383b}));
road.rotation.x=-Math.PI/2; road.position.set(0,.025,0); scene.add(road);
for(let z=-75;z<80;z+=8){const line=new THREE.Mesh(new THREE.BoxGeometry(.16,.035,4),new THREE.MeshBasicMaterial({color:0xf5e8c3}));line.position.set(0,.06,z);scene.add(line);}
// Open drainage channels and raised road edges typical of many Lagos streets.
for(const side of [-1,1]){
  const drain=new THREE.Mesh(new THREE.BoxGeometry(.42,.12,160),new THREE.MeshLambertMaterial({color:0x242a2b}));drain.position.set(side*6.72,.02,0);scene.add(drain);
  const curb=new THREE.Mesh(new THREE.BoxGeometry(.18,.2,160),new THREE.MeshLambertMaterial({color:0x9a9b91}));curb.position.set(side*6.48,.1,0);scene.add(curb);
}
// Low-cost streetlights and utility poles, kept low-poly for mobile performance.
for(let z=-60;z<=60;z+=30){
  for(const side of [-1,1]){
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,5,5),new THREE.MeshLambertMaterial({color:0x555d5e}));pole.position.set(side*7.25,2.5,z);scene.add(pole);
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.9,.08,.08),new THREE.MeshLambertMaterial({color:0x555d5e}));arm.position.set(side*7.65,4.85,z);scene.add(arm);
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.35,.12,.3),new THREE.MeshBasicMaterial({color:0xf0df9c}));lamp.position.set(side*8.05,4.78,z);scene.add(lamp);
  }
}


const buildings=[];
let buildingColors=[0xe4b77e,0xc8d1d3,0xd8a5a0,0xb3c5a4,0xe1d5b6,0x8faab8];
function building(x,z,width,height,depth,color){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),new THREE.MeshLambertMaterial({color}));
  mesh.position.set(x,height/2,z);scene.add(mesh);buildings.push(mesh);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(width+.15,.2,depth+.15),new THREE.MeshLambertMaterial({color:0x45494b}));
  roof.position.set(x,height+.1,z);scene.add(roof);
  for(let y=2;y<height-.5;y+=2.5)for(let w=-width/2+1;w<width/2-.5;w+=2){const win=new THREE.Mesh(new THREE.BoxGeometry(.8,1.1,.06),new THREE.MeshBasicMaterial({color:0x638b9b}));win.position.set(x+w,y,z+depth/2+.04);scene.add(win);}
}
for(let z=-65;z<=65;z+=17){building(-12-Math.random()*5,z,7,6+Math.random()*12,9,buildingColors[Math.floor(Math.random()*buildingColors.length)]);building(12+Math.random()*5,z+5,7,7+Math.random()*13,9,buildingColors[Math.floor(Math.random()*buildingColors.length)]);}
function palm(x,z){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.17,.28,4,6),new THREE.MeshLambertMaterial({color:0x79522d}));trunk.position.set(x,2,z);scene.add(trunk);for(let i=0;i<7;i++){const leaf=new THREE.Mesh(new THREE.ConeGeometry(.45,3.2,5),new THREE.MeshLambertMaterial({color:0x236c38}));leaf.position.set(x+Math.sin(i)*1.2,4.2,z+Math.cos(i)*1.2);leaf.rotation.z=Math.sin(i)*.8;leaf.rotation.x=Math.cos(i)*.8;scene.add(leaf);}}
for(let z=-65;z<=65;z+=12){palm(-8.5,z);palm(8.5,z+5);}

const player=new THREE.Group();scene.add(player);
let insideInterior=false,currentInteriorType='',returnPosition=null,returnRotation=0;
const exteriorObjects=[];
const interiorGroup=new THREE.Group();interiorGroup.visible=false;scene.add(interiorGroup);
const vehicleRig=new THREE.Group();vehicleRig.visible=false;player.add(vehicleRig);
let vehicleMode=false,vehicleKind='';
let mixer=null,walkAction=null,runAction=null,activeAction=null;
function playAnimation(action){if(!action||activeAction===action)return;action.reset();action.setEffectiveWeight(1);action.setEffectiveTimeScale(action===runAction?1.3:1.15);action.play();if(activeAction)action.crossFadeFrom(activeAction,.2,true);activeAction=action;}
player.position.set(0,0,7);
document.getElementById('loading').style.display='grid';
const loader=new GLTFLoader();
loader.load('/models/player.glb',(gltf)=>{const model=gltf.scene;const bounds=new THREE.Box3().setFromObject(model);const size=new THREE.Vector3();bounds.getSize(size);if(size.y>0)model.scale.setScalar(2/size.y);model.updateMatrixWorld(true);const scaledBounds=new THREE.Box3().setFromObject(model);model.position.y-=scaledBounds.min.y;model.visible=!vehicleMode;player.add(model);mixer=new THREE.AnimationMixer(model);const clips=gltf.animations||[];const walkClip=clips.find(c=>c.name.toLowerCase().includes('walk'));const runClip=clips.find(c=>c.name.toLowerCase().includes('run'));if(walkClip)walkAction=mixer.clipAction(walkClip);if(runClip)runAction=mixer.clipAction(runClip);document.getElementById('loading').style.display='none';notify('Your character is ready. Explore Lagos!');console.log('Character loaded:',clips.map(c=>c.name));},undefined,(error)=>{console.error('Character loading failed:',error);document.getElementById('loading').style.display='none';notify('Character failed to load. Check that player.glb is in public/models.');});

// Danfo and local service landmarks. These are actual proximity-based world interactions.
const bus=new THREE.Group();
const busBody=new THREE.Mesh(new THREE.BoxGeometry(2.3,1.7,4.5),new THREE.MeshLambertMaterial({color:0xe4b51c}));busBody.position.y=1.2;bus.add(busBody);
const busTop=new THREE.Mesh(new THREE.BoxGeometry(2.15,.75,2.7),new THREE.MeshLambertMaterial({color:0x9dbbc3}));busTop.position.set(0,2.35,-.25);bus.add(busTop);
const busWindowMat=new THREE.MeshBasicMaterial({color:0x344b55});
for(const side of [-1,1])for(const z of [-1.25,-.25,.75]){const w=new THREE.Mesh(new THREE.BoxGeometry(.04,.55,.68),busWindowMat);w.position.set(side*1.17,2.15,z);bus.add(w);}
for(const side of [-1,1])for(const z of [-1.35,1.35]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.2,8),new THREE.MeshLambertMaterial({color:0x17191b}));wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.15,.55,z);bus.add(wheel);}
const bumper=new THREE.Mesh(new THREE.BoxGeometry(2.35,.18,.16),new THREE.MeshLambertMaterial({color:0x262a2b}));bumper.position.set(0,.48,2.28);bus.add(bumper);
for(const x of [-.75,.75]){const headlight=new THREE.Mesh(new THREE.BoxGeometry(.28,.2,.08),new THREE.MeshBasicMaterial({color:0xf4e8a6}));headlight.position.set(x,.95,2.3);bus.add(headlight);}
bus.position.set(4,0,-8);scene.add(bus);
// Parked keke and okada add familiar Nigerian street transport silhouettes.
function makeKeke(x,z){const g=new THREE.Group();const yellow=new THREE.MeshLambertMaterial({color:0xe2b51c}),black=new THREE.MeshLambertMaterial({color:0x191b1d}),glass=new THREE.MeshLambertMaterial({color:0x789aa5});const body=new THREE.Mesh(new THREE.BoxGeometry(1.7,1.15,2.2),yellow);body.position.y=1;g.add(body);const roof=new THREE.Mesh(new THREE.BoxGeometry(1.8,.15,1.9),black);roof.position.y=1.95;g.add(roof);const screen=new THREE.Mesh(new THREE.BoxGeometry(1.2,.65,.05),glass);screen.position.set(0,1.5,-1.12);g.add(screen);for(const [wx,wz] of [[-.85,-.65],[.85,-.65],[0,.9]]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.16,8),black);wheel.rotation.z=Math.PI/2;wheel.position.set(wx,.35,wz);g.add(wheel);}g.position.set(x,0,z);scene.add(g);return g;}
function makeOkada(x,z){const g=new THREE.Group();const black=new THREE.MeshLambertMaterial({color:0x17191b}),red=new THREE.MeshLambertMaterial({color:0x9b3d2f});for(const wz of [-.85,.85]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.14,8),black);wheel.rotation.z=Math.PI/2;wheel.position.set(0,.4,wz);g.add(wheel);}const frame=new THREE.Mesh(new THREE.BoxGeometry(.28,.35,1.25),red);frame.position.y=.95;g.add(frame);const seat=new THREE.Mesh(new THREE.BoxGeometry(.4,.14,.65),black);seat.position.set(0,1.25,.35);g.add(seat);const handle=new THREE.Mesh(new THREE.BoxGeometry(.8,.08,.08),black);handle.position.set(0,1.35,-.8);g.add(handle);g.position.set(x,0,z);scene.add(g);return g;}
makeKeke(-4.8, -25);
makeOkada(4.7, 31);
const generator=new THREE.Group();const genBody=new THREE.Mesh(new THREE.BoxGeometry(1.1,.8,.7),new THREE.MeshLambertMaterial({color:0x4b5050}));genBody.position.y=.4;generator.add(genBody);const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.35,5),new THREE.MeshLambertMaterial({color:0x242627}));exhaust.position.set(.35,.85,-.15);generator.add(exhaust);generator.position.set(-5.7,0,58);scene.add(generator);
const landmarks=[];
function landmark(type,label,x,z,color){
  const group=new THREE.Group();
  const walls=new THREE.Mesh(new THREE.BoxGeometry(2.5,2.15,2),new THREE.MeshLambertMaterial({color}));walls.position.y=1.08;group.add(walls);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(2.75,.2,2.25),new THREE.MeshLambertMaterial({color:0x343b3c}));roof.position.y=2.22;group.add(roof);
  const door=new THREE.Mesh(new THREE.BoxGeometry(.52,1.25,.06),new THREE.MeshLambertMaterial({color:0x46382b}));door.position.set(-.68,.65,1.03);group.add(door);
  const windowMat=new THREE.MeshBasicMaterial({color:0x79a2ad});
  for(const wx of [.45]){const win=new THREE.Mesh(new THREE.BoxGeometry(.68,.58,.05),windowMat);win.position.set(wx,1.35,1.03);group.add(win);}
  const awning=new THREE.Mesh(new THREE.BoxGeometry(2.65,.12,.55),new THREE.MeshLambertMaterial({color:0xc18b45}));awning.position.set(0,1.95,1.2);group.add(awning);
  const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=96;const signCtx=signCanvas.getContext('2d');signCtx.fillStyle='#25343b';signCtx.fillRect(0,0,512,96);signCtx.fillStyle='#f4d47a';signCtx.font='bold 48px Arial';signCtx.textAlign='center';signCtx.textBaseline='middle';const signText={market:'PROVISIONS',atm:'ATM / BANK',work:'JOBS',school:'LEARNING',clinic:'CLINIC',home:'HOME'}[type]||label.toUpperCase();signCtx.fillText(signText,256,48);const signTexture=new THREE.CanvasTexture(signCanvas);const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.15,.34),new THREE.MeshBasicMaterial({map:signTexture}));sign.position.set(0,1.68,1.09);group.add(sign);
  group.position.set(x,0,z);scene.add(group);landmarks.push({type,label,position:group.position,group});
}
landmark('market','Neighbourhood provision shop',-4,-5,0xb76a3d);
landmark('atm','Bank / ATM',-4,12,0x397c9b);
landmark('work','Employment centre',4,23,0x657caa);
landmark('school','Learning centre',-4,34,0x9b7d45);
landmark('clinic','Community clinic',4,46,0x6b9b83);
landmark('fuel','Fuel station',4,-44,0x9a7544);
landmark('home','Residential compound',-4,58,0xc18c66);

// Collision boundaries for the seven service buildings.
const worldCollisionBoxes = landmarks.map(({position}) => ({
  minX: position.x - 1.25,
  maxX: position.x + 1.25,
  minZ: position.z - 1.0,
  maxZ: position.z + 1.0
}));

// Lightweight low-poly pedestrians provide real street-level social interactions.
const pedestrians=[];
function pedestrian(name,x,z,shirt,skin){
  const person=new THREE.Group();
  const skinMat=new THREE.MeshLambertMaterial({color:skin});
  const shirtMat=new THREE.MeshLambertMaterial({color:shirt});
  const trouserMat=new THREE.MeshLambertMaterial({color:0x303a4a});
  const torso=new THREE.Mesh(new THREE.CylinderGeometry(.24,.31,.9,6),shirtMat);torso.position.y=1.25;person.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.23,8,6),skinMat);head.position.y=1.92;person.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(.235,8,5),new THREE.MeshLambertMaterial({color:0x171412}));hair.scale.set(1,.45,1);hair.position.y=2.08;person.add(hair);
  for(const side of [-1,1]){
    const arm=new THREE.Mesh(new THREE.CylinderGeometry(.075,.09,.72,5),shirtMat);arm.position.set(side*.32,1.28,0);arm.rotation.z=side*.12;person.add(arm);
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(.1,.12,.7,5),trouserMat);leg.position.set(side*.13,.43,0);person.add(leg);
  }
  person.position.set(x,0,z);scene.add(person);pedestrians.push({name,group:person,direction:x>0?1:-1,speed:.35+Math.random()*.18});
}
pedestrian('Tunde',-4.5,-34,0x287a68,0x754a32);
pedestrian('Amaka',4.5,-10,0x9b4262,0x86543b);
pedestrian('Chinedu',-4.5,18,0x416b9d,0x6d432e);
pedestrian('Zainab',4.5,42,0x9b7b31,0x815038);
for(const object of scene.children)if(object!==player&&object!==interiorGroup&&!object.isLight)exteriorObjects.push(object);

const keys={};let joyX=0,joyY=0;
addEventListener('keydown',e=>keys[e.key.toLowerCase()]=true);
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
const joystick=document.getElementById('joystick'),stick=document.getElementById('stick'),runButton=document.getElementById('run');
let runEnabled=false,touchId=null;
runButton.addEventListener('click',()=>{runEnabled=!runEnabled;runButton.classList.toggle('active',runEnabled);runButton.textContent=runEnabled?'RUN ON':'RUN';runButton.setAttribute('aria-pressed',String(runEnabled));notify(runEnabled?'Running enabled.':'Walking enabled.');});
joystick.addEventListener('pointerdown',e=>{touchId=e.pointerId;joystick.setPointerCapture(touchId);moveJoystick(e);});
joystick.addEventListener('pointermove',e=>{if(e.pointerId===touchId)moveJoystick(e);});
function moveJoystick(e){const rect=joystick.getBoundingClientRect();const dx=e.clientX-(rect.left+rect.width/2),dy=e.clientY-(rect.top+rect.height/2),max=35,length=Math.hypot(dx,dy),scale=Math.min(1,max/(length||1)),x=dx*scale,y=dy*scale;stick.style.transform=`translate(${x}px, ${y}px)`;joyX=x/max;joyY=y/max;}
function releaseJoystick(e){if(e.pointerId!==touchId)return;touchId=null;joyX=0;joyY=0;stick.style.transform='';}
joystick.addEventListener('pointerup',releaseJoystick);joystick.addEventListener('pointercancel',releaseJoystick);
let messageTimeout;
function notify(msg){const el=document.getElementById('message');if(!el)return;el.textContent=msg;clearTimeout(messageTimeout);messageTimeout=setTimeout(()=>{el.textContent='Explore Lagos and build your life.';},2500);}
function getNearby(){if(insideInterior)return null;let best=null;const busDistance=player.position.distanceTo(bus.position);if(busDistance<5)best={type:'transport',label:'Danfo bus stop',distance:busDistance};for(const item of landmarks){const d=player.position.distanceTo(item.position);if(d<4.2&&(!best||d<best.distance))best={type:item.type,label:item.label,distance:d};}for(const npc of pedestrians){const d=player.position.distanceTo(npc.group.position);if(d<3.5&&(!best||d<best.distance))best={type:'person',label:npc.name,distance:d};}return best;}
const cityThemes={
  Lagos:{sky:0x91c9e9,ground:0x71975c,road:0x34383b,buildings:[0xe4b77e,0xc8d1d3,0xd8a5a0,0xb3c5a4,0xe1d5b6,0x8faab8]},
  Abuja:{sky:0xa9c6dc,ground:0x8d966d,road:0x3b3d40,buildings:[0xd9c6a2,0xc4b99e,0xb4b7aa,0xe1d8c5,0xa8b3b5]},
  Ibadan:{sky:0x9bc6d7,ground:0x66834e,road:0x373a3c,buildings:[0xb8794d,0xd6b58a,0x9eaa91,0xc8a17c,0xd5d0bd]},
  'Port Harcourt':{sky:0x8dbbc6,ground:0x4e805b,road:0x353b3d,buildings:[0xc7b49b,0x9eafa2,0xd2c5a8,0x8eaaa8,0xb9a38a]},
  Kano:{sky:0xbdd0d8,ground:0xb49a67,road:0x49433a,buildings:[0xc9a46b,0xd8bd8c,0xa98255,0xe0c99a,0xb99365]},
  Enugu:{sky:0x9dbed0,ground:0x64845c,road:0x373a3b,buildings:[0xb5a38d,0xd4c6a8,0x8e9b83,0xc7a88d,0xaeb9a9]},
  'Benin City':{sky:0x9cc4d5,ground:0x69835b,road:0x363a3b,buildings:[0xd2b58c,0xb5a58d,0x9ba78e,0xc9a17d]},
  Calabar:{sky:0x8fc4d5,ground:0x5e8c62,road:0x343b3d,buildings:[0xd4c3a2,0x9eafa0,0xb9c7b5,0xc5a486]},
  Jos:{sky:0x9eb8cb,ground:0x75845d,road:0x3c4144,buildings:[0xc7b89b,0x9aa7a5,0xd7c8a8,0xb5a18a]},
  Kaduna:{sky:0xaabfd0,ground:0x9c956d,road:0x3b3c3b,buildings:[0xcbb58e,0xd8c49e,0xb8a27d,0x9b9b88]},
  Abeokuta:{sky:0x9bc3d4,ground:0x70875a,road:0x393b3c,buildings:[0xd2b18b,0xc0aa8b,0x9da995,0xb98c70]},
  Owerri:{sky:0x93c2d4,ground:0x5f865e,road:0x343a3b,buildings:[0xd2c0a0,0xb2bda8,0xc49d7e,0x91a59a]},
  Uyo:{sky:0x8ec1d3,ground:0x5c8c62,road:0x343a3b,buildings:[0xd4c6aa,0xb9bda7,0x9eb1a4,0xc2a181]},
  Accra:{sky:0x8ec7df,ground:0x6b9565,road:0x393c3e,buildings:[0xe2c79c,0xd4a77e,0xb9c4b2,0xc8b5a0,0x9db4b0]},
  London:{sky:0x879aa8,ground:0x68796c,road:0x303438,buildings:[0x8f9699,0xb8b8b1,0x9b8f85,0xc2b8a8,0x7d8c91]},
  Toronto:{sky:0xb7c8d6,ground:0xa8b7b7,road:0x41484d,buildings:[0xb9c3c8,0xd4d6d2,0x9daeb8,0xc1bcb3,0x8799a5]}
};
function disposeGroup(group){for(const child of [...group.children]){child.traverse?.(node=>{if(node.geometry)node.geometry.dispose();if(node.material){if(Array.isArray(node.material))node.material.forEach(m=>m.dispose());else node.material.dispose();}});}group.clear();}
function enterInterior(type){
  if(insideInterior)return;
  returnPosition=player.position.clone();returnRotation=player.rotation.y;insideInterior=true;currentInteriorType=type;
  setVehicleActive(false,vehicleKind);
  exteriorObjects.forEach(o=>o.visible=false);disposeGroup(interiorGroup);
  const wallMat=new THREE.MeshLambertMaterial({color:0xd9d1bf}),floorMat=new THREE.MeshLambertMaterial({color:0x827c6d}),darkMat=new THREE.MeshLambertMaterial({color:0x4a4035});
  const floor=new THREE.Mesh(new THREE.BoxGeometry(16,.2,16),floorMat);floor.position.y=-.12;interiorGroup.add(floor);
  const addWall=(w,h,d,x,y,z,mat=wallMat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);interiorGroup.add(m);};
  addWall(16,4,.25,0,2,-8);addWall(.25,4,16,-8,2,0);addWall(.25,4,16,8,2,0);addWall(6.5,4,.25,-4.75,2,8);addWall(6.5,4,.25,4.75,2,8);
  const addBox=(w,h,d,x,y,z,color)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color}));m.position.set(x,y,z);interiorGroup.add(m);return m;};
  if(type==='market'){
    addBox(5,.9,1,0,.55,-3.5,0x805b3b);addBox(6,1.8,.35,0,2,-7.4,0x4a4035);
    for(let i=0;i<4;i++)addBox(.75,.45,.5,-2.1+i*1.4,1.1,-7.1,[0xd28a3e,0x6d9b52,0xb84d3d,0xe0c15b][i]);
  }else if(type==='atm'){
    addBox(1.5,2.3,.7,0,1.15,-6.8,0x49616b);addBox(.85,.65,.08,0,1.55,-6.4,0x5b9ab1);addBox(.6,.12,.08,0,.95,-6.35,0x242a2d);addBox(4,.85,1,0,.5,-3,0x6e5945);
  }else if(type==='work'){
    addBox(5,.75,1.2,0,.5,-3.5,0x805b3b);addBox(4,1.8,.25,0,2,-7.5,0x52616b);
    for(const x of [-2,2])addBox(.9,.65,.9,x,.35,-1.5,0x48545a);
  }else if(type==='school'){
    addBox(5,1.5,.18,0,2,-7.5,0x355c50);
    for(const z of [-3,0,3])for(const x of [-2,2]){addBox(1.5,.15,.8,x,.85,z,0x805b3b);addBox(.12,.75,.12,x,.38,z+.3,0x4b4035);}
  }else if(type==='clinic'){
    addBox(3,.45,4,-1,.5,-3,0xe4e8e7);addBox(3.1,.12,4,-1,.78,-3,0x9dbbc3);addBox(1.5,2,.5,4,1,-6.8,0xe6e8e6);addBox(2,.7,.8,3,.35,-1,0x647d86);
  }else if(type==='home'){
    addBox(4,.8,1.3,0,.5,-4,0x536b62);addBox(2,.25,1.2,0,.8,-1,0x4a4035);addBox(3,.55,4,3,.35,3,0x9caaad);
  }
  const light=new THREE.Mesh(new THREE.SphereGeometry(.18,6,5),new THREE.MeshBasicMaterial({color:0xffe7a8}));light.position.set(0,3.7,0);interiorGroup.add(light);
  interiorGroup.visible=true;player.position.set(0,0,2.5);player.rotation.y=Math.PI;scene.fog=null;scene.background.setHex(0x343c42);
  const btn=document.getElementById('interact');if(btn)btn.textContent='EXIT';notify('Entered '+type+'. Press EXIT to return outside.');
}
function exitInterior(){if(!insideInterior)return;insideInterior=false;currentInteriorType='';interiorGroup.visible=false;exteriorObjects.forEach(o=>o.visible=true);if(returnPosition)player.position.copy(returnPosition);player.rotation.y=returnRotation;scene.fog=new THREE.Fog(baseSky,45,125);setTime(lastGameHour);const btn=document.getElementById('interact');if(btn)btn.textContent='INTERACT';notify('You returned to the street.');window.EkoLifeSystems?.refreshMap?.();}
function setTime(hour){lastGameHour=hour;const daylight=Math.max(0,Math.min(1,Math.sin(((hour-6)/12)*Math.PI)));const sky=new THREE.Color(baseSky).lerp(new THREE.Color(0x101a30),1-daylight);if(!insideInterior)scene.background.copy(sky);if(scene.fog)scene.fog.color.copy(sky);sun.intensity=.18+1.82*daylight;if(hemisphere)hemisphere.intensity=.45+1.55*daylight;}
function setCity(city){const t=cityThemes[city]||cityThemes.Lagos;baseSky=t.sky;ground.material.color.setHex(t.ground);road.material.color.setHex(t.road);buildings.forEach((b,i)=>b.material.color.setHex(t.buildings[i%t.buildings.length]));setTime(lastGameHour);notify('Now exploring '+city+'. The street environment has changed.');}
function setVehicleActive(active,name){
  vehicleMode=!!active;vehicleRig.visible=vehicleMode;
  for(const child of player.children)if(child!==vehicleRig)child.visible=!vehicleMode;
  if(!vehicleMode)return;
  if(vehicleKind===name&&vehicleRig.children.length)return;
  vehicleKind=name;vehicleRig.clear();
  const dark=new THREE.MeshLambertMaterial({color:0x171a1c}),rubber=new THREE.MeshLambertMaterial({color:0x111315});
  const bodyColor=new THREE.MeshLambertMaterial({color:name.toLowerCase().includes('bicycle')?0x287b9c:name.toLowerCase().includes('motorcycle')?0xb43d2f:0x3d718e});
  const wheel=(z,r)=>{const w=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.16,8),rubber);w.rotation.z=Math.PI/2;w.position.set(0,r,z);vehicleRig.add(w);};
  if(name.toLowerCase().includes('car')){
    const body=new THREE.Mesh(new THREE.BoxGeometry(1.9,.75,3.1),bodyColor);body.position.y=.85;vehicleRig.add(body);
    const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.55,.7,1.55),new THREE.MeshLambertMaterial({color:0x8eabb4}));cabin.position.set(0,1.55,-.15);vehicleRig.add(cabin);
    for(const x of [-.92,.92])for(const z of [-1.05,1.05]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.18,8),rubber);w.rotation.z=Math.PI/2;w.position.set(x,.38,z);vehicleRig.add(w);}
  }else if(name.toLowerCase().includes('motorcycle')){
    wheel(-.88,.43);wheel(.88,.43);
    const frame=new THREE.Mesh(new THREE.BoxGeometry(.22,.25,1.2),bodyColor);frame.position.set(0,.95,0);vehicleRig.add(frame);
    const tank=new THREE.Mesh(new THREE.BoxGeometry(.48,.38,.55),bodyColor);tank.position.set(0,1.18,-.15);vehicleRig.add(tank);
    const seat=new THREE.Mesh(new THREE.BoxGeometry(.45,.14,.65),dark);seat.position.set(0,1.25,.42);vehicleRig.add(seat);
    const bar=new THREE.Mesh(new THREE.BoxGeometry(.85,.08,.08),dark);bar.position.set(0,1.35,-.75);vehicleRig.add(bar);
  }else{
    wheel(-.95,.52);wheel(.95,.52);
    const frameA=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1.05,5),bodyColor);frameA.position.set(0,.85,-.35);frameA.rotation.x=Math.PI/3;vehicleRig.add(frameA);
    const frameB=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1.05,5),bodyColor);frameB.position.set(0,.85,.35);frameB.rotation.x=-Math.PI/3;vehicleRig.add(frameB);
    const seat=new THREE.Mesh(new THREE.BoxGeometry(.35,.1,.45),dark);seat.position.set(0,1.15,.05);vehicleRig.add(seat);
    const bar=new THREE.Mesh(new THREE.BoxGeometry(.65,.07,.07),dark);bar.position.set(0,1.35,-.85);vehicleRig.add(bar);
  }
  // Simple seated driver silhouette so owned vehicles are not empty shells.
  const riderSkin=new THREE.MeshLambertMaterial({color:0x80543c});
  const riderShirt=new THREE.MeshLambertMaterial({color:0x263e55});
  const riderBody=new THREE.Mesh(new THREE.CylinderGeometry(.2,.25,.62,6),riderShirt);riderBody.position.set(0,1.55,.15);vehicleRig.add(riderBody);
  const riderHead=new THREE.Mesh(new THREE.SphereGeometry(.19,7,5),riderSkin);riderHead.position.set(0,1.98,-.08);vehicleRig.add(riderHead);
}
window.EkoWorld={getPosition:()=>({x:player.position.x,z:player.position.z}),getNearby,setCity,setTime,setVehicleActive,enterInterior,exitInterior,isInside:()=>insideInterior,getInteriorType:()=>currentInteriorType,notify,getMapData:()=>({inside:insideInterior,player:{x:player.position.x,z:player.position.z},bus:{x:bus.position.x,z:bus.position.z},landmarks:landmarks.map(v=>({label:v.label,x:v.position.x,z:v.position.z,type:v.type})),people:pedestrians.map(v=>({label:v.name,x:v.group.position.x,z:v.group.position.z}))})};
document.getElementById('interact').addEventListener('click',()=>{if(insideInterior){exitInterior();return;}const nearby=getNearby();if(!nearby){notify('Move closer to the danfo stop or a marked local service.');return;}if(window.EkoLifeSystems?.interactWorld)window.EkoLifeSystems.interactWorld();else notify('Approach '+nearby.label+'.');});

camera.position.set(0,7,14);camera.lookAt(player.position);
let last=performance.now();
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.08);last=now;let x=joyX,z=joyY;if(keys.w||keys.arrowup)z=-1;if(keys.s||keys.arrowdown)z=1;if(keys.a||keys.arrowleft)x=-1;if(keys.d||keys.arrowright)x=1;const inputLength=Math.hypot(x,z),moving=inputLength>.12,running=!!(keys.shift||runEnabled),vehicleActive=!!window.EkoLifeSystems?.isVehicleActive?.(),vehicleName=String(window.EkoLifeSystems?.getVehicle?.()||'').toLowerCase();if(moving){x/=inputLength;z/=inputLength;player.rotation.y=Math.atan2(x,z);const speed=vehicleActive?(vehicleName.includes('car')?12:vehicleName.includes('motorcycle')?10:7):(running?6.2:4);const nextPosition = moveWithCollisions(
        player.position,
        x * speed * dt,
        z * speed * dt,
        vehicleActive ? 0.65 : 0.38,
        insideInterior ? [] : worldCollisionBoxes
      );
      player.position.x = nextPosition.x;
      player.position.z = nextPosition.z;playAnimation(running&&runAction?runAction:walkAction);}else if(activeAction){activeAction.fadeOut(.18);activeAction=null;}if(mixer)mixer.update(dt);for(const npc of pedestrians){npc.group.position.z+=npc.direction*npc.speed*dt;if(npc.group.position.z>68||npc.group.position.z< -68){npc.direction*=-1;npc.group.rotation.y=npc.direction>0?0:Math.PI;}}player.position.x=THREE.MathUtils.clamp(player.position.x,-6,6);player.position.z=THREE.MathUtils.clamp(player.position.z,insideInterior?-6:-75,insideInterior?6:75);if(moving)window.EkoLifeSystems?.onMovement?.(dt,running,vehicleActive);cameraTarget.set(player.position.x,insideInterior?4.4:5.5,player.position.z+(insideInterior?4.2:9));camera.position.lerp(cameraTarget,1-Math.exp(-12*dt));camera.lookAt(player.position.x,1,player.position.z);renderer.render(scene,camera);}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
notify('Welcome to EKO LIFE. Your Lagos story begins!');
