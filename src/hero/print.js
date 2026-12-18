import * as T from 'three';

// A sheet with a travelling curl. Interpolate in camera space so that the
// leading edge passes close to the lens at every supported aspect ratio.
export function createPrint(scene, desk) {
  const page = document.createElement('canvas');
  page.width = 768;
  page.height = 576;
  const ink = page.getContext('2d');
  const texture = new T.CanvasTexture(page);
  texture.colorSpace = T.SRGBColorSpace;
  const geometry = new T.PlaneGeometry(1, 1, 28, 16);
  const pos = geometry.attributes.position;
  const material = new T.MeshBasicMaterial({ map:texture, side:T.DoubleSide });
  const sheet = new T.Mesh(geometry,material);
  sheet.frustumCulled = false;
  sheet.visible = false;
  scene.add(sheet);
  const start = new T.Vector3(), finish = new T.Vector3(), lift = new T.Vector3();
  const resting = new T.Quaternion(), flat = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,.22,0,'YXZ'));
  let loaded = false;
  function develop(image) {
    ink.fillStyle = '#fff6db';
    ink.fillRect(0,0,768,576);
    const scale = Math.min(704/image.width,528/image.height);
    const w = image.width*scale, h = image.height*scale;
    ink.drawImage(image,(768-w)/2,24+(528-h)/2,w,h);
    texture.needsUpdate = loaded = true;
  }
  function update(camera,progress) {
    sheet.visible = loaded && progress < .78;
    if (!sheet.visible) return;
    const t = T.MathUtils.smoothstep(progress,.025,.78);
    const arc = Math.sin(Math.PI*t);
    start.set(.60,.057,.51).applyMatrix4(desk.matrixWorld);
    finish.set(-1.3,1.05,-1.45).applyQuaternion(camera.quaternion).add(camera.position);
    lift.set(0,0,-.73).applyQuaternion(camera.quaternion).add(camera.position);
    if(t<.5) sheet.position.lerpVectors(start,lift,1-(1-2*t)**3);
    else sheet.position.lerpVectors(lift,finish,(2*t-1)**2);
    resting.copy(desk.quaternion).multiply(flat);
    sheet.quaternion.copy(resting).slerp(camera.quaternion,Math.min(1,t*2));
    const cover=T.MathUtils.smoothstep(t,.18,.47)*(1-T.MathUtils.smoothstep(t,.53,.82));
    sheet.rotateZ((-.25*arc+t*.44)*(1-cover));
    const height=2*.73*Math.tan(T.MathUtils.degToRad(camera.fov*.5));
    const size=T.MathUtils.lerp(.42,height*Math.max(camera.aspect,4/3)*1.21,cover);
    sheet.scale.set(size,size*.75,size);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i), y=pos.getY(i);
      pos.setZ(i,(1-cover)*arc*(.078*Math.sin(x*5+t*7+y*2)+.18*y*y));
    }
    pos.needsUpdate = true;
  }
  const postcard=new Image();
  postcard.onload=()=>develop(postcard);
  postcard.src='/postcard.png';
  return { update };
}
