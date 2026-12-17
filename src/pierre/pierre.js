import * as T from 'three';

export const clips = { Idle:4, Walk:1, Run:0.62, Jump:1.55, Sit:4, Sleep:5, Celebrate:2.4 };
const {sin,cos,PI,max,min,sqrt}=Math;
const clamp=x=>max(0,min(1,x));

// One continuous surface from the rounded sole through the toe to the hip.
function makeBoot(){
  const curve=new T.CatmullRomCurve3([
    // radius, height, forward offset
    [0,0,.052],[.128,.012,.052],[.177,.06,.052],[.187,.125,.049],
    [.183,.18,.032],[.174,.245,.008],[.18,.32,0],[.208,.405,0],[.218,.62,0],[0,.68,0]
  ].map(p=>new T.Vector3(...p)));
  const rings=curve.getPoints(45);
  const geo=new T.LatheGeometry(rings.map(p=>new T.Vector2(p.x,p.y)),36);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const ring=rings[i%rings.length];
    pos.setZ(i,pos.getZ(i)*(1+ring.z*3.5)+ring.z);
  }
  geo.computeVertexNormals();
  // Match the shading across the lathe seam.
  const n=geo.attributes.normal, v=new T.Vector3(), w=new T.Vector3();
  for(let i=0;i<rings.length;i++){
    const j=i+36*rings.length;
    v.fromBufferAttribute(n,i).add(w.fromBufferAttribute(n,j)).normalize();
    n.setXYZ(i,v.x,v.y,v.z);
    n.setXYZ(j,v.x,v.y,v.z);
  }
  return geo;
}

export function makePierre(scene){
  const turn=new T.Group(), rig=new T.Group(), head=new T.Group();
  scene.add(turn);
  turn.add(rig);
  rig.add(head);
  const blue=new T.MeshStandardMaterial({color:0x3989dc,roughness:.52});
  const white=new T.MeshStandardMaterial({color:0xffffff,roughness:.38});
  const ink=new T.MeshBasicMaterial({color:0x102c64});
  const rim=new T.MeshStandardMaterial({color:0x225498});
  const tongue=new T.MeshStandardMaterial({color:0x488ada});
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const obj=new T.Mesh(geo,mat);
    parent.add(obj);
    obj.position.set(x,y,z);
    return obj;
  }
  // A soft, slightly squared capsule, revolved around its vertical axis.
  const profile=[];
  for(let i=0;i<=96;i++){
    const t=PI*(i/96-.5);
    profile.push(new T.Vector2(cos(t)**.68,1.53*Math.sign(t)*Math.abs(sin(t))**.64));
  }
  mesh(head,new T.LatheGeometry(profile,96),blue);
  const feet=[], eyes=[];
  for(const side of [-1,1]){
    const foot=new T.Group();
    rig.add(foot);
    mesh(foot,makeBoot(),blue,0,-.55,0);
    feet.push(foot);
    const eye=new T.Group();
    head.add(eye);
    eye.position.set(side*.34,.755,.946);
    eye.rotation.set(-.155,side*.36,0,'YXZ');
    mesh(eye,new T.CapsuleGeometry(.143,.255,12,32),rim).scale.z=.39;
    mesh(eye,new T.CapsuleGeometry(.13,.25,12,32),white,0,0,.021).scale.z=.51;
    eyes.push(eye);
  }
  const smile=new T.Shape();
  smile.moveTo(-.19,.06);
  smile.bezierCurveTo(-.19,.16,-.10,.055,0,.066);
  smile.bezierCurveTo(.10,.055,.19,.16,.19,.06);
  smile.bezierCurveTo(.18,-.16,-.18,-.16,-.19,.06);
  const mouth=mesh(head,new T.ShapeGeometry(smile,32),ink,0,.33,1.006);
  mouth.rotation.x=-.06;
  mesh(mouth,new T.SphereGeometry(1,32,16),tongue,0,-.051,.004).scale.set(.098,.036,.009);
  const oh=mesh(head,new T.SphereGeometry(1,32,16),ink,0,.33,1);
  oh.scale.set(.089,.107,.026);
  const shadow=mesh(scene,new T.PlaneGeometry(3.8,3.8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{opacity:{value:1}},
    vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p;uniform float opacity;void main(){float r=dot(p,p);gl_FragColor=vec4(.04,.08,.23,opacity*(.28*exp(-20.*r)+.32*exp(-68.*r)));}'
  }));
  shadow.rotation.x=-PI/2;

  return function pose(clip,expression,phase,angle){
    const a=phase*2*PI, sleep=clip==='Sleep', sitting=sleep||clip==='Sit';
    const run=clip==='Run', gait=run||clip==='Walk', party=clip==='Celebrate';
    const hop=party||clip==='Jump';
    const u=party?(phase*2)%1:phase;
    const flight=clamp((u-.17)/.55);
    const air=hop?4*flight*(1-flight):0;
    const dip=hop?.16*(max(0,1-Math.abs(u-.115)/.085)+max(0,1-Math.abs(u-.76)/.1)):0;
    const bounce=gait?(run?.17:.075)*sin(a)**2:air*(party?.56:.78);
    const stretch=1-dip+air*.047+(gait?.02*sin(2*a):.012*sin(a));
    turn.rotation.y=angle*PI/180;
    rig.scale.set(1/sqrt(stretch),stretch,1/sqrt(stretch));
    rig.position.y=bounce;
    head.position.set(0,sitting?1.31:1.79,0);
    head.scale.set(1,sitting?.855:1,1);
    head.rotation.set(sleep?.26+.05*sin(a):run?.17:sitting?-.08:.018*cos(a),
      gait?.09*sin(a):.05*sin(a),gait?.052*sin(a):hop?air*(party?.26*Math.sign(.5-phase):-.205):sleep?-.15:.029*sin(a));
    for(let i=0;i<2;i++){
      const side=i*2-1, swing=side*sin(a);
      const foot=feet[i];
      // Rotate around an embedded hip. Both feet follow the torso's roll in air.
      foot.position.set(side*.345,.55,0);
      foot.rotation.set(0,side*.09,0);
      if(sitting){
        foot.position.set(side*.475,.39,.61);
        foot.rotation.x=-1.28;
      }else if(hop){
        const kick=side===(party&&phase<.5?1:-1);
        const reach=kick?air:0;
        foot.position.set(side*.345,-1.24-.175*reach,.16*reach)
          .applyQuaternion(head.quaternion).add(head.position);
        foot.rotation.x=air*(kick?-.78:.31);
        foot.rotation.z=side*air*(kick?.4:.13);
        foot.quaternion.premultiply(head.quaternion);
      }else if(gait){
        foot.rotation.x=-swing*(run?.9:.63);
        foot.position.y+=max(0,side*cos(a))*(run?.11:.065)-swing*swing*(run?.14:.08);
        foot.position.z=swing*.095;
      }
      const blink=gait?1:clamp(Math.abs(phase-.73)*45);
      eyes[i].scale.y=sleep?.09:max(.075,blink)*(expression==='Sleepy'?.32:expression==='Curious'&&i===0?.67:1);
    }
    mouth.visible=!sleep&&expression!=='Surprised';
    mouth.scale.set(expression==='Happy'?1:.67,expression==='Happy'?1:.32,1);
    oh.visible=!mouth.visible;
    if(sleep)oh.scale.setScalar(.05+.01*sin(a));
    else oh.scale.set(.089,.107,.026);
    shadow.material.uniforms.opacity.value=1-bounce*.78;
    shadow.scale.setScalar(1+bounce*.22);
  };
}


