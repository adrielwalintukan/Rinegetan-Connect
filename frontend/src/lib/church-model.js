/* eslint-disable */
// Ported from the C14 mockup (Sumber-C14/model2.js): a facade study of the church built from one front photo.
// Shapes and sizes are estimates. Rendering is on demand (pointer, keys, tools, resize), never a running loop.
/**
 * @param {typeof import("three")} T the three.js module, loaded only when the model nears the viewport
 * @param {HTMLCanvasElement} canvas
 * @param {string} symbolSrc image URL of the church symbol drawn on the facade plaque
 * @returns {{ operate: (action: "left" | "right" | "in" | "out" | "reset") => void, dispose: () => void }}
 */
export function startModel(T, canvas, symbolSrc) {

const scene=new T.Scene(),cam=new T.PerspectiveCamera(33,1,.1,100),r=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
r.setPixelRatio(Math.min(devicePixelRatio||1,2));r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
const light=new T.DirectionalLight(0xffe2c9,2.18);light.position.set(-13,12,7);light.castShadow=true;Object.assign(light.shadow.camera,{left:-14,right:14,top:15,bottom:-13,far:65});light.shadow.mapSize.set(1024,1024);light.shadow.bias=-.0004;scene.add(light,new T.HemisphereLight(0xfffcf4,0xbeb5bf,1.59));
const cream=0xf3e8dd,trim=0xd9b79a,roof=0x514c4a,glass=0x2f3941,tile=0xc8ad98;
const mats=new Map();
function obj(geo,x,y,z,color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.8}));const m=new T.Mesh(geo,mats.get(color));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;scene.add(m);return m}
const box=(x,y,z,w,h,d,c)=>obj(new T.BoxGeometry(w,h,d),x,y,z,c);
function gable(x,y,z,w,h,d,porch=false){
const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(0,h);s.lineTo(w/2,0);s.closePath();
obj(new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}),x,y,z-d,porch?0xeed8bd:cream);
for(const k of [-1,1]){
const l=Math.hypot(w/2,h)+.19,a=-k*Math.atan2(h,w/2);
for(const [dy,dz,t,depth,col] of [[.13,-d/2,.11,d+.44,roof],[0,.2,porch?.36:.22,.19,cream],[-.11,.095,.16,.21,trim],[.16,.23,.037,.16,0x807369]])box(x+k*w/4,y+h/2+dy,z+dz,l,t,depth,col).rotation.z=a;
}}
function pane(x,y,z,w,h){
box(x,y,z,w+.24,h+.24,.09,0xf7efe7);box(x,y,z+.06,w+.08,h+.08,.07,0x947c69);box(x,y,z+.105,w,h,.06,glass);
for(let i=1;i<4;i++)box(x+w*(i/4-.5),y,z+.15,.035,h,.04,0x191d21);
box(x,y+h*.19,z+.15,w,.042,.04,0x12191e);box(x,y-h/2-.08,z+.12,w+.32,.07,.21,cream)}
box(0,-.15,0,14,.28,11,0x9a937a);box(0,-.04,1,13.6,.1,8.45,0xcebdac);
box(0,2.8,-1.06,10.8,5.6,6.5,cream);gable(0,5.62,2.23,7.64,2.87,6.7);
for(const i of [-1,1]){
const x=i*4.56;
box(x,3.37,1.37,1.72,6.74,2.06,cream);
for(const j of [-1,1])box(x+j*.74,3.32,2.42,.29,6.65,.18,trim);
for(const [y,w,h,d,col] of [[6.61,1.9,.16,2.18,trim],[6.76,2.2,.2,2.41,cream],[6.88,2.24,.05,2.44,roof],[7.39,1.48,.11,1.64,trim],[7.46,1.54,.045,1.71,roof]])box(x,y,1.37,w,h,d,col);
obj(new T.CylinderGeometry(.94,1.25,.47,4),x,7.12,1.37,roof).rotation.y=Math.PI/4;
obj(new T.ConeGeometry(.72,2.27,4),x,8.61,1.37,0xe6cdb4).rotation.y=Math.PI/4;
box(x,5.54,2.48,.175,1.19,.1,0x515258);box(x,5.73,2.48,.73,.18,.1,0x515258);
pane(x,3.51,2.47,.81,1.24);pane(i*2.54,3.51,2.23,1.8,1.2);
box(i*1.22,5.27,2.3,.32,4.29,.2,trim);
pane(i*2.54,1.28,2.23,1.82,1.26);pane(x,.99,2.47,.87,1.86);
for(let j=0;j<5;j++){
const z=1.49-j*1.27;
box(i*5.49,2.6,z-.62,.18,5.18,.13,trim);
for(const y of [1.24,3.61]){box(i*5.43,y,z,.12,.99,y<2?1.44:1.25,glass).rotation.x=Math.PI/2;box(i*5.51,y,z,.055,1.39,.04,roof)}}
for(const y of [.16,2.6,4.47,5.2])box(i*5.49,y,-1.02,.24,.18,6.64,trim);
for(const v of [1.95,5.66]){
const a=i*v;
for(const [y,w,h,col] of [[.17,.74,.32,trim],[.37,.64,.09,cream],[1.31,.51,1.84,cream],[2.25,.6,.16,trim],[2.37,.72,.11,cream]])box(a,y,4.37,w,h,w,col);
}}
box(0,4.46,2.43,10.85,.33,.21,trim);
box(0,2.53,3.37,12.45,.22,2.83,0xe8d4bf);
for(const k of [-1,1]){box(k*4.16,2.62,4.78,4.16,.39,.16,cream);box(k*4.16,2.84,4.78,4.18,.052,.24,roof);box(k*4.3,2.71,3.36,3.94,.16,2.82,roof)}
gable(0,2.69,4.68,4.27,1.39,2.38,true);
pane(0,1.03,2.28,1.39,1.95);box(0,1.02,2.46,.062,1.94,.07,roof);
for(const k of [-1,1])box(k*.07,.94,2.5,.024,.33,.04,0xdca65b);
for(let j=0;j<3;j++)box(0,.025+j*.045,5.16-j*.22,3.27,.065,.28,tile);
const sign=document.createElement('canvas');sign.width=512;sign.height=780;const c=sign.getContext('2d');c.fillStyle='#eee6dd';c.fillRect(0,0,512,780);c.fillStyle='#1c3037';c.textAlign='center';
for(const [s,y,t] of [[47,357,'GEREJA MASEHI'],[89,434,'ADVENT'],[45,487,'HARI KETUJUH'],[50,582,'JEMAAT'],[69,655,'RINEGETAN'],[35,708,'MINAHASA']]){c.font='bold '+s+'px Arial';c.fillText(t,256,y,468)}
c.fillRect(32,510,448,4);
const tex=new T.CanvasTexture(sign);tex.colorSpace=T.SRGBColorSpace;const plaque=new T.Mesh(new T.PlaneGeometry(1.52,2.32),new T.MeshBasicMaterial({map:tex}));plaque.position.set(0,6.01,2.39);scene.add(plaque);
const sym=new Image();sym.onload=()=>{c.drawImage(sym,110,25,292,262);tex.needsUpdate=true;draw()};sym.src=symbolSrc;

const earth=box(0,-.32,-3,56,.14,36,0x707343);
box(0,-.21,10,4.2,.11,9.3,0xbcb199);
box(0,-.13,5.46,4.2,.14,.45,tile);
let seed=471;
function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
const shrubs=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial(),164);
const dummy=new T.Object3D();
for(let n=0;n<164;n++){const k=n%2?1:-1,b=n<108,x=b?2.8+rnd()*7:7.7+rnd()*5,z=b?6.32+rnd()*.84:-5+rnd()*9;
const rad=b?.22+rnd()*.34:.8+rnd()*1.2;dummy.position.set(k*x,rad*.23,z);dummy.scale.set(rad,rad*(b?.7:1.6),rad);dummy.rotation.y=rnd()*4;dummy.updateMatrix();shrubs.setMatrixAt(n,dummy.matrix);shrubs.setColorAt(n,new T.Color().setHSL(.17+rnd()*.08,.3+rnd()*.23,.17+rnd()*.19))}
shrubs.receiveShadow=shrubs.castShadow=true;scene.add(shrubs);
let angle=.32,zoom=1,start;
function draw(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;r.setSize(w,h,false);cam.aspect=w/h;cam.zoom=zoom;cam.position.set(26*Math.sin(angle),2.08,26*Math.cos(angle));cam.lookAt(0,4.57,1.3);cam.updateProjectionMatrix();r.render(scene,cam)}

function rotate(a){angle=Math.max(-.54,Math.min(.54,a));draw()}
canvas.onpointerdown=e=>{start=[angle,e.clientX];canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(start)rotate(start[0]+(e.clientX-start[1])*.005)};canvas.onlostpointercapture=()=>start=null;
canvas.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();rotate(angle+(e.key==='ArrowRight'?.15:-.15))}};
const resize=new ResizeObserver(draw);resize.observe(canvas);draw();
const operate=action=>{if(action==='reset'){zoom=1;angle=0}else if(action==='left'||action==='right')angle=Math.min(.54,Math.max(-.54,angle+(action==='left'?-.16:.16)));else zoom=Math.max(.85,Math.min(1.6,zoom+(action==='in'?.14:-.14)));draw()}
return{operate,dispose(){resize.disconnect();canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=canvas.onkeydown=null;r.dispose()}};
}
