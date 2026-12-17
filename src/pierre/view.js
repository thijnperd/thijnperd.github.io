import * as T from 'three';
import {makePierre} from './pierre.js';

export const surfaces={Smooth:[0,1],Subtle:[22,2],Pierre:[40,5],Strong:[86,4]};
export const lights={
  Dawn:['#ffc5af','#fff5dc',0xffd0ae,0x939fff,2.4],
  Daylight:['#cfddff','#fbfcff',0xfffaff,0xd4e5ff,2.3],
  Sunset:['#e79889','#ffe3ba',0xffad74,0xc582bd,2.8],
  Midnight:['#101630','#364475',0x93baff,0x6257bd,1.35]
};

export function createPierreView(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,3,-3,.1,80);
  camera.position.set(0,3.54,12);
  camera.lookAt(0,1.96,0);
  const pose=makePierre(scene);
  const key=new T.DirectionalLight(), fill=new T.HemisphereLight(0xffffff,0xc0c7ef,1.66);
  const edge=new T.DirectionalLight(0xc7ddff,1.5);
  key.position.set(4,6,5);
  edge.position.set(-4,3,-4);
  scene.add(key,fill,edge);

  // Quantize in display space so that the Bayer values stay consistent across lighting presets.
  const buffer=new T.WebGLRenderTarget(1,1,{samples:2});
  const display=new T.Scene(), screen=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const uniforms={image:{value:buffer.texture},size:{value:new T.Vector2()},block:{value:1},strength:{value:0}};
  display.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D image;
      uniform vec2 size;
      uniform float block,strength;
      float bayer(vec2 p){p=floor(p);return fract(p.x*.5+p.y*p.y*.75);}
      void main(){
        vec2 p=floor(gl_FragCoord.xy/block);
        vec4 c=texture2D(image,(p+.5)*block/size);
        if(c.a<.001) discard;
        vec3 rgb=sRGBTransferOETF(vec4(c.rgb/c.a,1.)).rgb;
        float t=bayer(p)+.25*bayer(p*.5)+.0625*bayer(p*.25)+.0078125;
        float levels=3.+10.*pow(1.-strength,3.);
        vec3 dots=floor(rgb*levels+t)/levels;
        gl_FragColor=vec4(mix(rgb,dots,sqrt(strength)),c.a);
      }`
  })));

  function resize(w,h){
    const span=Math.max(5.35,3.72*h/w);
    camera.top=span/2;
    camera.bottom=-span/2;
    camera.right=span*w/h/2;
    camera.left=-camera.right;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.4,1250/w));
    renderer.setSize(w,h,false);
    renderer.getDrawingBufferSize(uniforms.size.value);
    buffer.setSize(canvas.width,canvas.height);
  }
  function light(name){
    const [,,warm,cool,power]=lights[name];
    key.color.setHex(warm);
    key.intensity=power;
    fill.color.setHex(cool);
    fill.intensity=name==='Midnight'?.63:1.75;
  }
  function draw(state,phase){
    pose(state.motion,state.face,phase,state.angle);
    uniforms.block.value=state.pixel===1?1:Math.round(state.pixel*renderer.getPixelRatio());
    uniforms.strength.value=state.amount/100;
    renderer.setRenderTarget(buffer);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(display,screen);
  }
  function dispose(){
    renderer.setAnimationLoop(null);
    for(const root of [scene,display]) root.traverse(obj=>{
      obj.geometry?.dispose();
      obj.material?.dispose();
    });
    buffer.dispose();
    renderer.dispose();
  }
  return {resize,light,draw,dispose,animate:fn=>renderer.setAnimationLoop(fn)};
}
