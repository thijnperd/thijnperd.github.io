import { builder } from './scenery.js';
import * as T from 'three';
import { atlas, attachMap } from './atlas.js';
import { makePierre } from '../pierre/pierre.js';

const {sin,cos,PI}=Math;
const tau=2*PI;
const sand='#f0bd83', pine='#145450', dark='#122f38',
  timber='#713e32', cedar='#a45b3a', paper='#fff0c3', red='#cc492a', copper='#318b82';

export function harbour(index) {
  const island=new T.Group();
  const {add,finish}=builder(island);
  const ground=['#a2b857','#bea34a','#345564','#729e68','#799686'][index];
  const stone=[
    ['#924931','#c46538','#e58b50','#f8be74'],
    ['#91654a','#a67653','#bf8f6c','#e2bd82'],
    ['#172843','#26365e','#385582','#426c7f'],
    ['#67463c','#96644c','#af7854','#d29a6d'],
    ['#223442','#385165','#536979','#98a6a6'],
  ][index];
  let seed=501+index;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const tree=(x,z,h)=>{
    if(index===2){
      for(let j=0;j<3;j++){
        const height=h*(j===1?1:.58);
        add('taper',x+(j-1)*.105,.48+height*.4,z,.15,height*.8,.15,'#217288',0,(1-j)*.22);
        add('cone',x+(j-1)*(.105+height*.09),.48+height*.91,z,.13,height*.24,.13,'#6be1d2',0,(1-j)*.22);
      }
      return;
    }
    add('box',x,.51+h*.29,z,.07,h*.58,.07,timber);
    if(index===1||index===3){
      const leaf=index===1?['#c34b25','#ee8525','#f6b737']:['#387b62','#659752','#89bc67'];
      for(let n=0;n<3;n++)add('rock',x+(n-1)*h*.14,.51+h*(n===1?.83:.6),z+(n-1)*.08,
        h*.51,h*.61,h*.5,leaf[n],n,.3);
      return;
    }
    for(let n=0;n<3;n++){
      const r=h*(.55-.085*n);
      add('cone',x,.51+h*(.44+.21*n),z,r,h*.61,r,[dark,pine,'#28705a'][n],n);
    }
  };
  // Slipways stay clear on the south side. Stepped cliffs break the skyline
  // towards the back, leaving room for the buildings and the boat in front.
  add('round',0,-.18,0,3.8,.85,3.1,stone[0]);
  add('round',0,.33,0,3.65,.24,3.02,stone[2]);
  add('round',0,.44,0,3.41,.12,2.77,ground);
  for(let n=0;n<58;n++){
    const a=n*tau/58, r=1.83+random()*.16+.14*sin(3*a+index)+.09*cos(7*a);
    const x=cos(a)*r, z=sin(a)*r*.82;
    if(z>0&&x>-.28&&x<.79)continue;
    const rise=Math.max(0,-sin(a)+.21*cos(4*a))*[.23,.43,.98,.14,1.3][index];
    const h=.41+random()*.43+rise;
    add(index===2?'taper':'rock',x,.07+rise*.35,z,.45+random()*.35,h,.59,stone[n%4],a,random()*.23);
    if(n%3===0)add('rock',x*1.22,0,z*1.22,.28,.18+random()*.32,.37,stone[1],a);
    if(n%3===0 && (z<-.15||Math.abs(x)>1.58))tree(x*.77,z*.77,.4+random()*(z<0?1.21:.46));
    if(n%3===0)add('rock',x*.79,.5,z*.79,.34,.24,.31,ground,a);
    if(index!==2 && n%2===0){
      for(let j=0;j<3;j++)add('rock',x*.72+j*.063,.57+random()*.06,z*.74,.068,.084,.07,[paper,'#ffb136','#ff7654'][j]);
    }
  }
  for(let j=0;j<12;j++)add('box',.23,.49-j*.022,.96+j*.11,.56+random()*.035,.075,.105,j%2?cedar:'#ca8f5a');
  for(const z of [1.46,2.08])for(const x of [-.045,.5]){
    const top=z>2?.4:.52;
    add('round',x,top/2-.05,z,.079,top+.1,.079,timber);
    add('round',x,top-.026,z,.089,.045,.089,paper);
  }
  for(let j=0;j<5;j++)add('box',.05+j*.04,.515,.42+j*.129,.34,.05,.122,index===2?copper:'#e7c68e',random()*.12);
  const house=(x,z,w,h,roof)=>{
    const eave=.53+h, rise=w*.36, half=w*.5+.09, slope=Math.atan(.72);
    const trim=index===4?'#26616a':index===3?'#69322c':'#81482e';
    add('box',x,.53+h/2,z,w,h,.86,index===3?'#cf754a':paper);
    add('box',x,.565,z,w+.055,.125,.92,'#657072');
    add('gable',x,eave,z,w,rise,.86,trim);
    for(const side of [-1,1]){
      const angle=-side*slope;
      for(let row=0;row<5;row++){
        const d=half*(row+.5)/5;
        add('box',x+side*d,eave+rise-.72*d+.04,z,half/5/Math.cos(slope)+.024,.072,1.08,row%2?roof:new T.Color(roof).multiplyScalar(.82),0,angle);
      }
      for(const end of [-1,1]){
        add('box',x+side*half/2,eave+rise-half*.36+.02,z+end*.54,half/Math.cos(slope),.095,.055,trim,0,angle);
        add('box',x+side*(w/2-.022),.53+h/2,z+end*.43,.065,h,.06,trim);
      }
      const wx=x+side*w*.295, wy=.55+h*.55, pane=w*.13;
      add('box',wx,wy,z+.447,pane+.05,h*.46,.05,timber);
      add('light',wx,wy,z+.478,pane,h*.39,.018,'#ffcb71');
      add('box',wx,wy,z+.492,.017,h*.41,.014,trim);
      add('box',wx,wy,z+.493,pane,.021,.014,trim);
      add('box',wx,wy-h*.23,z+.48,pane+.09,.035,.1,paper);
      for(const a of [-1,1]) add('box',wx+a*(pane*.5+.044),wy,z+.461,.05,h*.44,.027,copper);
      for(const a of [-1,1]){
        add('box',x+side*(w/2+.012),wy,z+a*.19,.035,h*.45,.19,trim);
        add('light',x+side*(w/2+.032),wy,z+a*.19,.015,h*.37,.14,'#ffc969');
      }
    }
    add('box',x,eave,z,w+.07,.067,.93,trim);
    add('box',x,eave+rise+.067,z,.115,.092,1.16,roof);
    add('round',x,eave+rise*.42,z+.443,w*.135,.04,w*.135,paper,0,0,PI/2);
    add('light',x,eave+rise*.42,z+.47,w*.09,.02,w*.09,'#ffb14f',0,0,PI/2);
    add('box',x,.53+h*.35,z+.45,w*.208,h*.7,.064,trim);
    add('box',x,.53+h*.33,z+.49,w*.156,h*.63,.023,copper);
    add('ball',x+w*.05,.53+h*.32,z+.508,.036,.036,.036,sand);
    add('box',x,.54,z+.55,w*.29,.087,.23,'#bba588');
  };
  const mover=new T.Group();
  island.add(mover);
  const moving=builder(mover);
  if(index===0){
    house(-.18,-.21,1.46,.88,red);
    add('box',-.59,1.67,-.39,.23,.94,.21,timber);
    add('box',-.59,2.12,-.39,.29,.1,.26,red);
    mover.position.set(-.94,.87,.53);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      moving.add('box',0,0,0,.865,.045,.045,cedar,0,a);
      moving.add('box',.42*cos(a),.42*sin(a),0,.072,.222,.22,timber,0,a);
    }
    moving.add('round',0,0,.06,.17,.3,.17,sand,0,0,PI/2);
    // A two-ink sunset on the drying line, ordered with a 4 x 4 Bayer matrix.
    for(const x of [.48,1.49])add('box',x,1,.54,.045,1.1,.045,dark);
    add('box',.985,1.51,.54,1.06,.023,.023,timber);
    add('box',.985,1.17,.54,.89,.67,.025,paper);
    const threshold=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    for(let y=0;y<11;y++)for(let x=0;x<16;x++){
      const sun=(x-9)**2+(y-6)**2<10;
      const amount=y<2+sin(x*.6)?16:sun?0:14-y;
      if(threshold[(y%4)*4+x%4]<amount)
        add('box',.61+x*.05,.92+y*.05,.56,.05,.05,.018,y<3?dark:red);
    }
    for(const x of [.69,1.28])add('box',x,1.48,.57,.052,.13,.06,cedar);
    for(const z of [-.09,.09])moving.add('ring',0,0,z,.82,.82,.82,sand);
  }else if(index===1){
    add('round',0,1.06,0,1.66,1.13,1.66,paper);
    add('ball',0,1.63,0,1.79,1.58,1.79,copper);
    add('round',0,1.62,0,1.92,.14,1.92,dark);
    // Copper dome with a clerestory and gold ribs.
    add('round',0,1.54,0,1.86,.066,1.86,sand);
    add('round',0,.57,0,2.04,.16,2.04,'#ba9a75');
    add('round',0,2.38,0,.4,.12,.4,dark);
    add('light',0,2.48,0,.26,.17,.26,'#ffce77');
    add('cone',0,2.65,0,.5,.21,.5,copper);
    add('ball',0,2.81,0,.09,.09,.09,sand);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      for(let j=0;j<5;j++){
        const q=(j+.5)*PI/10;
        add('box',.898*sin(a)*cos(q),1.63+.8*sin(q),.898*cos(a)*cos(q),.03,.28,.028,sand,a,0,-q);
      }
    }

    for(let n=0;n<16;n++){
      const a=n*PI/8;
      add('box',.83*sin(a),1.04,.83*cos(a),.19,.67,.06,dark,a);
      add('light',.86*sin(a),1.06,.86*cos(a),.11,.54,.035,'#ffd174',a);
      add('round',.93*sin(a+.19),1.03,.93*cos(a+.19),.092,1.08,.092,paper);
    }
    for(let j=0;j<4;j++)add('box',0,.55+j*.06,1.19-j*.095,.76-j*.07,.1,.17,sand);
    // A reading desk and a book with separate covers, pages and type.
    for(const side of [-1,1]){
      for(let j=0;j<6;j++){
        const w=.59-j*.016;
        add('box',side*w*.5,1.17+j*.021,.975,w,.034,.15,j?paper:timber,0,side*(.21+j*.016));
      }
      for(let j=0;j<4;j++)add('box',side*.27,1.24-j*.039,1.058,.29,.011,.014,cedar,0,side*.26);
    }
    add('box',0,1.01,1.01,.058,.33,.06,red);
    // Shelves follow the curve of the rotunda.
    for(const side of [-1,1])for(let row=0;row<3;row++){
      const x=side*1.03,y=.57+row*.23;
      add('box',x,y,.645,.53,.045,.27,timber);
      for(let j=0;j<6;j++){
        const h=.13+random()*.08;
        add('box',x-.19+j*.078,y+.02+h/2,.65,.065,h,.2,[red,copper,dark,cedar,paper][(j+row)%5]);
      }
    }
  }else if(index===2){
    add('round',0,.63,0,1.96,.29,1.96,dark);
    add('round',0,.8,0,1.77,.062,1.77,copper);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      add('box',sin(a)*.95,.77,cos(a)*.95,.13,.39,.11,copper,a);
      add('light',sin(a)*.95,.973,cos(a)*.95,.094,.035,.09,'#85fff0',a);
      add('box',sin(a)*.74,.84,cos(a)*.74,.026,.025,.18,sand,a);
    }
    for(let j=0;j<3;j++)add('box',0,.54+j*.09,1.29-.14*j,.74,.1,.16,'#a7a28a');
    mover.position.y=1.98;
    const net=new T.IcosahedronGeometry(.91,0);
    mover.add(new T.LineSegments(new T.EdgesGeometry(net),new T.LineBasicMaterial({color:0x9ffff4})));
    const pos=net.attributes.position, seen=new Set();
    for(let i=0;i<pos.count;i++){
      const p=new T.Vector3().fromBufferAttribute(pos,i), key=p.toArray().join();
      if(seen.has(key))continue;
      seen.add(key);
      moving.add('rock',p.x,p.y,p.z,.18,.18,.18,'#8efffb');
    }
    net.dispose();
    // Folded Markdown sheets occupy the linked vertices of the note graph.
    for(let j=0;j<6;j++){
      const a=j*PI/3, y=j%2?.28:-.28;
      const page=(height,width,h,depth,color)=>moving.add('box',depth*sin(a),y+height,depth*cos(a),width,h,.025,color,a);
      page(0,.37,.45,.95,dark);
      page(.02,.34,.41,.97,paper);
      page(.126,.18,.04,.99,copper);
      for(let k=0;k<3;k++)page(.045-.056*k,.234-k*.035,.018,.99,dark);
    }
    moving.add('rock',0,0,0,.81,1.16,.81,'#16b6bf',.4,.15);
    moving.add('ring',0,0,0,2.55,2.55,2.55,'#edc786',0,0,1.13);
  }else if(index===3){
    house(-.67,-.27,.96,.79,'#924938');
    house(.67,-.27,.96,.79,'#924938');
    add('box',0,1.26,.16,.73,1.57,.79,'#db873f');
    // The square tower needs a roof with four hips. Let the eaves clear
    // the corners of the clock housing, also when seen from the chart.
    add('box',0,2.016,.16,.79,.07,.85,timber);
    add('box',0,2.063,.16,.85,.036,.91,'#b7773e');
    add('box',0,2.100,.16,.96,.052,1.02,dark);
    add('hipRoof',0,2.466,.16,.96,.68,1.02,'#184053');
    add('ball',0,2.805,.16,.089,.089,.089,sand);
    add('box',0,.84,.57,.34,.65,.05,timber);
    add('round',0,1.62,.578,.63,.048,.63,timber,0,0,PI/2);
    add('round',0,1.62,.59,.56,.05,.56,paper,0,0,PI/2);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      add('box',.224*sin(a),1.62+.224*cos(a),.624,.023,.052,.014,dark,0,-a);
    }
    for(const side of [-1,1]) add('box',side*.33,1.26,.57,.052,1.55,.058,timber);
    add('round',0,2.885,.16,.032,.31,.032,timber);
    add('box',.14,2.94,.16,.28,.14,.026,red);
    mover.position.set(0,1.62,.64);
    moving.add('box',0,.106,0,.032,.24,.04,dark);
    moving.add('box',.065,.038,0,.16,.04,.04,dark,0,.52);
    // A week of coloured lesson blocks on the school noticeboard.
    for(const x of [-1.23,-.52])add('box',x,.76,.61,.055,.59,.055,timber);
    add('box',-.875,.98,.61,.91,.56,.07,timber);
    add('box',-.875,.97,.65,.83,.47,.03,paper);
    add('box',-.875,1.24,.61,1,.072,.16,dark);
    for(let day=0;day<5;day++)for(let hour=0;hour<4;hour++){
      const course=[copper,red,'#e89335','#5774ab',paper][(day*3+hour*hour+hour)%5];
      add('box',-1.18+day*.153,.81+hour*.104,.672,.133,.084,.02,course);
    }
    for(let j=0;j<6;j++)add('box',.59+j*.14,.695,.69,.095,.43,.054,paper);
    add('box',.94,.76,.665,.88,.056,.058,cedar);
  }else{
    house(.63,.08,.79,.57,dark);
    for(let i=0;i<4;i++)add('taper',-.37,.76+i*.48,-.05,.89-i*.13,.5,.89-i*.13,i%2?red:paper);
    add('round',-.37,2.47,-.05,.89,.12,.89,dark);
    add('round',-.37,2.74,-.05,.51,.46,.51,'#ffc056');
    add('cone',-.37,3.11,-.05,.89,.36,.89,dark);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      add('box',-.37+.41*sin(a),2.64,-.05+.41*cos(a),.022,.24,.022,dark,a);
      add('box',-.37+.41*sin(a+.262),2.76,-.05+.41*cos(a+.262),.224,.026,.026,dark,a+.262);
      if(j%2===0)add('box',-.37+.267*sin(a),2.74,-.05+.267*cos(a),.035,.43,.035,dark,a);
    }
    add('ball',-.37,3.32,-.05,.11,.11,.11,sand);
    for(let j=0;j<3;j++)add('box',-.37,.86+j*.48,.36-j*.065,.098,.19,.04,dark);
    mover.position.set(-.37,2.74,-.05);
    // A sorting bench under the beam, with annotated reports in three trays.
    for(let i=0;i<3;i++){
      const x=.56+i*.29;
      add('box',x,.57,.82,.308,.112,.44,timber);
      for(let j=0;j<4+i*2;j++)add('box',x,.64+j*.025,.82,.228,.024,.32,j%2?paper:'#e5c992',random()*.22);
      add('box',x,.606,.59,.18,.07,.03,[copper,sand,red][i]);
      add('box',x,.735+i*.05,.79,.146,.011,.028,dark);
    }
    moving.add('light',0,0,.27,.25,.33,.06,'#ffe493');
    const beam=new T.Mesh(new T.ConeGeometry(.73,4,30,1,true),new T.ShaderMaterial({
      transparent:true, depthWrite:false, side:T.DoubleSide,
      vertexShader:`varying float strength;
        void main(){
          strength=uv.y;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying float strength;
        void main(){gl_FragColor=vec4(1.,.79,.42,.18*strength*strength);}`
    }));
    beam.rotation.x=-PI/2;beam.position.z=2.24;mover.add(beam);
  }
  finish();moving.finish();
  return {island,mover,surface:atlas(island)};
}

const berthYaw = route => .29 + .1 * sin(route * 2);
const heading = tangent => Math.atan2(tangent.z, -tangent.x);
const wrapAngle = angle => Math.atan2(sin(angle), cos(angle));

// The berths sit clear of the end of each jetty. Route the long crossings
// around the outer reefs, including when the chart is folded for portrait.
function makeRoute(ports, start, bends) {
  let from = start;
  const legs = ports.map(([x, z], i) => {
    const berth = [x - .68, z + 2.58];
    const points = [from, ...bends[i], berth].map(([a,b]) => new T.Vector3(a, 0, b));
    from = berth;
    const curve = new T.CatmullRomCurve3(points);
    const dockTurn = t => wrapAngle(heading(curve.getTangent(t)) - berthYaw(i + t));
    return { curve, departure: dockTurn(0), arrival: dockTurn(1) };
  });
  return { ports, legs };
}

const wide = makeRoute(
  [[-7,-3.6], [0,-4.75], [7,-3.6], [4.25,3.55], [-4.25,3.55]],
  [0,.28],
  [
    [[-3,.12], [-6,-.24]],
    [[-5.8,-.52], [-3.6,-1.02]],
    [[1.7,-1.72], [4.5,-1.01]],
    [[7.55,.65], [7.6,4.7], [5.9,6.32]],
    [[1.2,6.71], [-2.77,6.66]],
  ],
);
const tall = makeRoute(
  [[-3.1,-6.8], [3.1,-6.8], [0,-.55], [2.98,5.45], [-2.98,5.45]],
  [0,-4.59],
  [
    [[-1.6,-3.65]],
    [[-1.8,-3.72], [.91,-3.83]],
    [[3.31,-2.36], [3.12,.51], [1.71,2.1]],
    [[.82,2.45], [4.97,3.04], [5.72,6.31], [4.54,8.15]],
    [[.7,8.36], [-1.89,8.3]],
  ],
);

export function createArchipelago(scene, water,renderer){
  const world=new T.Group();
  world.rotation.y=.4;
  world.position.set(-8,0,-18);
  scene.add(world);
  const ports=Array.from({length:5},(_,i)=>harbour(i));
  ports.forEach((p,i)=>{attachMap(p.surface,i);world.add(p.island)});
  const {boat,pose}=makeCutter();
  world.add(boat);
  const generator=new T.PMREMGenerator(renderer);
  const sky=new T.Scene();
  const dome=new T.Mesh(new T.SphereGeometry(12,24,16),new T.ShaderMaterial({
    side:T.BackSide,
    vertexShader:'varying float h;void main(){h=position.y/12.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float h;void main(){gl_FragColor=vec4(mix(vec3(.045,.15,.17),vec3(.76,.88,1.),smoothstep(-.4,.65,h)),1.);}'
  }));
  sky.add(dome);
  const probe=generator.fromScene(sky,.04,.1,30,{size:64});
  generator.dispose();dome.material.dispose();dome.geometry.dispose();
  const movingMaterials=new Set();
  for(const node of [boat,...ports.map(p=>p.mover)])node.traverse(mesh=>{
    if(!mesh.isMesh||mesh.material.transparent)return;
    mesh.castShadow=mesh.receiveShadow=true;
    if(mesh.material.isMeshStandardMaterial){
      mesh.material.envMap=probe.texture;
      movingMaterials.add(mesh.material);
    }
  });
  const target = new T.Vector3(), eye = new T.Vector3(), projected = new T.Vector3();
  const tangent = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3();
  const labels = [...document.querySelectorAll('.port')];
  // The same water catches a different colour from each coast.
  const tides = [
    [1,1,1], [1.32,1,.85], [1.04,1.08,.76], [.94,.64,1.44], [.74,1.06,1.2], [.92,.74,1.04],
  ].map(rgb => new T.Vector3(...rgb));
  const { lerp, smoothstep, degToRad } = T.MathUtils;
  world.updateMatrix();
  function voyage(camera, time, progress, route, night) {
    world.visible = progress >= .4025;
    if (!world.visible) return;
    const portrait = camera.aspect <= 1;
    const { ports: points, legs } = portrait ? tall : wide;
    const index = Math.min(legs.length - 1, Math.floor(route));
    const t = smoothstep(route - index, .08, .92);
    const underway = sin(PI * t);
    const close = smoothstep(route, .03, .93);
    const u = smoothstep(progress, 0, 1);
    const { curve, departure, arrival } = legs[index];
    water.uTide.value.lerpVectors(tides[index], tides[index + 1], t);
    curve.getPointAt(t, boat.position);
    curve.getTangentAt(t, tangent);

    // Keep the direction of each docking turn even when the curve's
    // tangent crosses the ±π seam while easing into a broadside.
    const yaw = berthYaw(route);
    const reference = t < .5 ? departure : arrival;
    const turn = reference + wrapAngle(heading(tangent) - yaw - reference);
    boat.rotation.y = yaw + turn * smoothstep(underway, 0, .54);
    boat.rotation.z = .034 * sin(time * 1.45);
    boat.rotation.x = .036 * cos(time * 1.24);
    boat.position.y = .028 + .028 * sin(time * 1.9);
    pose('Sit', 'Happy', (time / 4) % 1, (yaw - boat.rotation.y) * 180 / PI - 9);
    projected.copy(boat.position).applyMatrix4(world.matrix);
    const direction = boat.rotation.y + world.rotation.y;
    water.uHull.value.set(projected.x, projected.z, cos(direction), -sin(direction));
    water.uWake.value = underway;

    // Frame a docked island beside the text, or above it on a narrow phone.
    // Offshore, follow the traveller and pull back to reveal the next coast.
    const mapDistance = portrait ? Math.max(29, 15.6 / camera.aspect) : Math.max(19.8, 29.3 / camera.aspect);
    const bearing = lerp(portrait ? .94 : .72, .49 + underway * .22, close);
    const dockDistance = portrait ? Math.max(13.9, 7.5 / camera.aspect) : Math.max(8.55, 11.8 / camera.aspect);
    const distance = lerp(mapDistance, dockDistance + 3.8 * underway, close);
    const viewHeight = 2 * distance * Math.tan(degToRad(camera.fov * .5));
    const angle = yaw * close;
    right.set(cos(angle), 0, -sin(angle));
    up.set(-sin(angle)*sin(bearing), cos(bearing), -cos(angle)*sin(bearing));
    target.set(boat.position.x + .68, 1.03 + .21 * smoothstep(route, 4, 5), boat.position.z - 1.98);
    target.lerp(boat.position, underway * .66);
    target.multiplyScalar(close);
    target.y += .7 * (1 - close);
    target.addScaledVector(right, portrait ? 0 : -viewHeight * camera.aspect * .175 * close);
    if (portrait) target.addScaledVector(up, -viewHeight * .163 * close);
    eye.set(sin(angle)*cos(bearing), sin(bearing), cos(angle)*cos(bearing));
    eye.multiplyScalar(distance).add(target);
    eye.applyMatrix4(world.matrix);
    target.applyMatrix4(world.matrix);
    camera.position.lerp(eye,u);
    projected.set(0,0,-distance).applyQuaternion(camera.quaternion).add(camera.position);
    camera.lookAt(projected.lerp(target,u));
    camera.updateMatrixWorld();

    for (const material of movingMaterials) material.envMapIntensity = .55 - .34 * night;
    // Unfold the compact chart into open water. Move the coasts relative
    // to the current berth so the next island cannot obscure it on phones.
    const source = points[Math.max(0, index - 1)];
    const destination = points[index];
    const focusX = lerp(source[0], destination[0], t);
    const focusZ = lerp(source[1], destination[1], t);
    const spread = close * (portrait ? 2 : 1.45) * (1 - .84 * underway);
    ports.forEach(({island, mover, surface}, i) => {
      surface.material.lightMapIntensity = .87 - .52 * night;
      const [x,z] = points[i];
      island.position.set(x + (x - focusX) * spread, 0, z + (z - focusZ) * spread);
      projected.copy(island.position).applyMatrix4(world.matrix);
      water.uPorts.value[i].set(projected.x, projected.z);
      if (i === 0) mover.rotation.z = time * .38;
      if (i === 2 || i === 4) mover.rotation.y = time * (i === 2 ? .24 : .58) + .48;
      if (i === 3) mover.rotation.z = -time * .07;
      if (labels[i] && route < .35) {
        projected.copy(island.position);
        projected.z += 1.86;
        projected.applyMatrix4(world.matrix).project(camera);
        const x = (50 + 50 * projected.x).toFixed(2) + '%';
        const y = (50 - 50 * projected.y).toFixed(2) + '%';
        if (labels[i].style.getPropertyValue('--port-x') !== x) labels[i].style.setProperty('--port-x', x);
        if (labels[i].style.top !== y) labels[i].style.top = y;
      }
    });
  }
  voyage.dispose=()=>probe.dispose();
  return voyage;
}

function makeCutter(){
  const boat=new T.Group(), fittings=builder(boat);
  const wood='#8b492f', cream='#fff2ca', blue='#105266';
  const point=(x,y,z)=>new T.Vector3(x,y,z);
  function panel(vertices,color){
    const geometry=new T.BufferGeometry().setFromPoints(vertices);
    geometry.computeVertexNormals();
    boat.add(new T.Mesh(geometry,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.8})));
  }
  function line(a,b,r,color){
    const center=a.clone().lerp(b,.5);
    const q=new T.Quaternion().setFromUnitVectors(point(0,1,0),b.clone().sub(a).normalize());
    const e=new T.Euler().setFromQuaternion(q,'YXZ');
    fittings.add('round',center.x,center.y,center.z,r,a.distanceTo(b),r,color,e.y,e.z,e.x);
  }
  // Loft the hull from a narrow keel through the painted strakes to the rail.
  const stations=[[-.88,.008,.16],[-.64,.26,.055],[-.24,.375,.01],[.23,.39,0],[.6,.32,.045],[.78,.24,.1]];
  const sections=[[-.13,.28],[.09,.86],[.17,.92],[.21,.95],[.29,1],[.325,1],[.325,0]];
  const planks=[red,blue,cream,blue,wood,'#dca76c'].map(()=>[]);
  for(const side of [-1,1]){
    const v=(i,k)=>{
      const [x,width,rise]=stations[i], [height,beam]=sections[k];
      return point(x,height+rise,side*width*beam);
    };
    for(let k=0;k<planks.length;k++){
      for(let i=1;i<stations.length;i++){
        const a=v(i-1,k),b=v(i,k),c=v(i,k+1),d=v(i-1,k+1);
        planks[k].push(a,b,c,c,d,a);
      }
    }
    for(const x of [.1,.38])fittings.add('round',x,.242,side*.37,.064,.03,.064,sand,0,0,PI/2);
    line(point(-.85,.48,side*.03),point(-.19,1.66,0),.012,cream);
    line(point(.73,.44,side*.2),point(-.19,1.66,0),.012,wood);
  }
  planks.forEach((verts,k)=>panel(verts,[red,blue,cream,blue,wood,'#dca76c'][k]));
  fittings.add('box',.76,.26,0,.052,.32,.47,blue);
  fittings.add('box',.82,.15,0,.11,.44,.05,wood);
  fittings.add('box',.38,.387,0,.22,.077,.69,wood);
  line(point(-.19,.33,0),point(-.19,1.83,0),.045,wood);
  line(point(-.22,1.16,0),point(.62,1.22,0),.041,wood);
  fittings.add('ball',-.19,1.84,0,.077,.077,.077,sand);
  for(const side of [-1,1]){
    fittings.add('ring',.52,.32,side*.341,.25,.25,.25,cream);
    for(let i=0;i<4;i++){
      const a=i*PI/2;
      fittings.add('box',.52+.116*cos(a),.32+.116*sin(a),side*.344,.032,.054,.03,red,0,a);
    }
    for(let i=1;i<stations.length;i++){
      const rail=([x,z,rise])=>point(x,.33+rise,side*z);
      line(rail(stations[i-1]),rail(stations[i]),.028,sand);
    }
  }
  fittings.finish();
  // Seamed, bellied sails with a reefed main that clears Pierre's head.
  for(const side of [-1,1]){
    const cloth=(u,v)=>point(-.19+side*(.04+u*(1-v)*(side<0?.58:.76)),
      (side<0?.58:1.19)+v*(side<0?.96:.5)+.058*u*(1-v),-.18*sin(PI*u)*(1-v));
    const sail=[],stripe=[];
    for(let j=0;j<8;j++)for(let row=0;row<8;row++){
      const u=j/8,w=(j+1)/8,v=row/8,h=(row+1)/8;
      const fabric=row===1?stripe:sail;
      fabric.push(cloth(u,v),cloth(w,v),cloth(u,h));
      if(row<7)fabric.push(cloth(w,v),cloth(w,h),cloth(u,h));
    }
    panel(sail,side<0?'#ef8744':cream);
    panel(stripe,side<0?cream:red);
  }
  panel([point(-.17,1.8,0),point(.26,1.71,.05),point(-.17,1.63,0)],red);
  const passenger=new T.Group();
  passenger.position.set(.35,.426,.04); passenger.scale.setScalar(.255);
  boat.add(passenger);
  return {boat,pose:makePierre(passenger)};
}
