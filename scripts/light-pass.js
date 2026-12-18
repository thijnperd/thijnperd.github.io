import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {harbour} from '../src/hero/archipelago.js';
import {size,cell,columns} from '../src/hero/atlas.js';

const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true});
const ray=new T.Ray(), tangent=new T.Vector3(), bitangent=new T.Vector3();
const axis=new T.Vector3(), hitPoint=new T.Vector3();
function hemisphere(n,r,angle){
  tangent.crossVectors(n,Math.abs(n.y)<.98?axis.set(0,1,0):axis.set(1,0,0)).normalize();
  bitangent.crossVectors(n,tangent);
  ray.direction.copy(n).multiplyScalar(Math.sqrt(1-r))
    .addScaledVector(tangent,Math.sqrt(r)*Math.cos(angle)).addScaledVector(bitangent,Math.sqrt(r)*Math.sin(angle));
}
export function render(index){
  const {island,surface}=harbour(index);
  const geo=surface.geometry, {position,normal,color}=geo.attributes;
  const tree=new MeshBVH(geo,{indirect:true});
  const count=position.count/3;
  console.log(count+' triangles');
  const data=new Float32Array(columns*columns*4*3);
  const n=new T.Vector3(),p=new T.Vector3(),center=new T.Vector3(), tint=new T.Vector3();
  const samples=72;
  const shared=new Map();
  for(let j=0;j<count;j++){
    n.fromBufferAttribute(normal,j*3);
    center.set(0,0,0);
    for(let k=0;k<3;k++)center.add(p.fromBufferAttribute(position,j*3+k));
    center.divideScalar(3);
    for(let k=0;k<3;k++){
      p.fromBufferAttribute(position,j*3+k);
      const offset=(j*3+k)*4;
      // Reuse irradiance across coplanar split faces, never across a crease.
      const key=[p.x,p.y,p.z,n.x,n.y,n.z].map(x=>Math.round(x*10000)).join('/');
      if(shared.has(key)){
        const from=shared.get(key);
        data.copyWithin(offset,from,from+3);
        continue;
      }
      shared.set(key,offset);
      p.lerp(center,.055).addScaledVector(n,.001);
      for(let s=0;s<samples;s++){
        ray.origin.copy(p);
        tint.setScalar(1);
        for(let bounce=0;bounce<3;bounce++){
          hemisphere(bounce?axisNormal:n,((s*(bounce===1?17:1)+.5)%samples)/samples,s*2.39996323+bounce*1.23+j*.037);
          const hit=tree.raycastFirst(ray,T.DoubleSide,.0003,6);
          if(!hit){
            const sky=.36+.64*Math.max(ray.direction.y,0);
            data[offset]+=tint.x*sky*.91/samples;
            data[offset+1]+=tint.y*sky*.96/samples;
            data[offset+2]+=tint.z*sky/samples;
            break;
          }
          if(hit.face.normal.dot(ray.direction)>0)break;
          tint.multiply(hitPoint.fromBufferAttribute(color,hit.face.a));
          axisNormal.copy(hit.face.normal);
          ray.origin.copy(hit.point).addScaledVector(axisNormal,.001);
        }
      }
    }
  }
  // Rasterize the three estimates per triangle into a linear half-float
  // irradiance target, extending edge samples through the guard band.
  const source=new T.DataTexture(data,columns*3,columns,T.RGBAFormat,T.FloatType);
  source.needsUpdate=true;
  const target=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType,depthBuffer:false});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{paths:{value:source}},toneMapped:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D paths;
    void main(){
      vec2 cell=floor(gl_FragCoord.xy/${cell}.);
      vec2 w=clamp((mod(gl_FragCoord.xy,${cell}.)-2.5)/3.,0.,1.);
      w/=max(1.,w.x+w.y);
      ivec2 at=ivec2(cell*vec2(3.,1.));
      gl_FragColor=vec4((texelFetch(paths,at,0)*(1.-w.x-w.y)+texelFetch(paths,at+ivec2(1,0),0)*w.x+texelFetch(paths,at+ivec2(2,0),0)*w.y).rgb,1.);
    }`
  }));
  renderer.toneMapping=T.NoToneMapping;
  renderer.setRenderTarget(target);renderer.render(quad,new T.Camera());
  const half=new Uint16Array(size*size*4);
  renderer.readRenderTargetPixels(target,0,0,size,size,half);
  renderer.setRenderTarget(null);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(size,size);
  for(let i=0;i<half.length;i++)img.data[i]=255*T.DataUtils.fromHalfFloat(half[i]);
  if(!img.data.some((x,i)=>i%4!==3&&x>30))throw Error('Empty lightmap');
  ctx.putImageData(img,0,0);
  const result={island:canvas.toDataURL()};
  const map=new T.CanvasTexture(canvas);map.flipY=false;map.channel=1;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  surface.material.lightMap=map;surface.material.lightMapIntensity=.72;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.03,50);
  const light=new T.DirectionalLight(0xffead5,2.1);light.position.set(-4,6,3);
  scene.background=new T.Color('#90b7ca');
  scene.add(island,light,new T.HemisphereLight(0xffffff,0x446677,.68));
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.setSize(480,480);
  for(const [name,x,y,z,h] of [['wide',3,4,6,.9],['corner',-2,1.3,2,1],['detail',.4,1.4,2.3,.75]]){
    camera.position.set(x,y,z);camera.lookAt(0,h,0);renderer.render(scene,camera);
    result[name]=renderer.domElement.toDataURL();
  }
  target.dispose();source.dispose();quad.geometry.dispose();quad.material.dispose();map.dispose();
  scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});
  return result;
}
const axisNormal=new T.Vector3();
