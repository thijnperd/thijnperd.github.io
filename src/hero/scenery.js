import * as T from 'three';

// Batch repeated fittings by shape, preserving the colour and transform of each instance.
export function builder(parent) {
  const batches=new Map();
  const stamp=new T.Object3D();
  function add(shape,x,y,z,w,h,d,c,ry=0,rz=0,rx=0){
    stamp.position.set(x,y,z);
    stamp.scale.set(w,h,d);
    stamp.rotation.set(rx,ry,rz,'YXZ');
    stamp.updateMatrix();
    if(!batches.has(shape)) batches.set(shape,[]);
    batches.get(shape).push([stamp.matrix.clone(),new T.Color(c)]);
  }
  function finish(){
    for(const [shape,list] of batches){
      const geometry=({
        box:()=>new T.BoxGeometry(),
        gable:()=>{
          const profile=new T.Shape();
          profile.moveTo(-.5,0);profile.lineTo(.5,0);profile.lineTo(0,1);profile.closePath();
          return new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
        },
        rock:()=>new T.DodecahedronGeometry(.5),
        cone:()=>new T.ConeGeometry(.5,1,7),
        hipRoof:()=>new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(Math.PI/4),
        round:()=>new T.CylinderGeometry(.5,.5,1,16),
        taper:()=>new T.CylinderGeometry(.39,.5,1,12),
        ball:()=>new T.SphereGeometry(.5,18,12),
        ring:()=>new T.TorusGeometry(.48,.017,5,48),
        light:()=>new T.BoxGeometry()
      })[shape]();
      const material=shape==='light'?new T.MeshBasicMaterial():new T.MeshStandardMaterial({flatShading:true,roughness:.88});
      const mesh=new T.InstancedMesh(geometry,material,list.length);
      list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      parent.add(mesh);
    }
  }
  return {add,finish};
}
