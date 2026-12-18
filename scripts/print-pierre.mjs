import { writeFileSync } from 'node:fs';

// Surface nets in millimetres. Z is up and the face looks toward -Y.
const { abs, max, min, sqrt } = Math;
const blend = (a,b,r) => min(a,b) - max(0,r-abs(a-b)) ** 2 / (4*r);
const step = .25;
function field(x,y,z) {
  x = abs(x);
  const height = (z-33)/37;
  const depth = y - (z-33)*.085 + 2.4*Math.exp(-((z-16)**2)/105);
  const radius = 25.2 + 1.15*Math.exp(-((z-18)**2)/185);
  const u = x/radius, v = depth/23.6;
  let body = 24 * ((sqrt(u*u+v*v)**2.85 + abs(height)**2.85)**(1/2.85)-1);

  if (z < 22 && y < -5) {
    // Short, slightly splayed legs with a broad, softly squared toe.
    const dx = x - 13.5 + .092*(y+26);
    const dz = z-6.2;
    const toe = ((abs((dx-.105*dz)/5.7)**2.38 + abs((dz-.52)/7.65)**2.38
      + abs((y+30)/5.6)**3.1)**(1/2.38)-1)*5.7;
    const leg = (sqrt((dx/5.45)**2 + ((y+21)/12.1)**2 + (dz/5.85)**2)-1)*5.5;
    body = blend(body,blend(leg,toe,1.35),2.1);
  }
  if (depth < -12 && x < 15 && z > 34 && z < 60) {
    // Relief follows the curvature of the face, including at the upper eyelids.
    const eye = sqrt((x-8.6)**2 + max(0,abs(z-49)-3.4)**2);
    const relief = (sqrt((eye/3.25)**2 + ((body+.36)/1.92)**2)-1)*1.92;
    body = blend(body,relief,.30);
    const t = min(x/3.5,1);
    const smile = sqrt(max(0,x-3.5)**2 + (z-39.1-.94*t*t)**2 + (body-.05)**2)-.95;
    body = -blend(-body,smile,.25);
  }
  return max(body,-z);
}

const nx=232, ny=272, nz=288, slab=nx*ny;
const values = new Float64Array(slab*2), ids = new Int32Array(slab*2);
const points=[], faces=[];
const offsets=[1,nx,slab];
const edges=[];
for(let c=0;c<8;c++) for(let bit=1;bit<=4;bit*=2) if(!(c&bit)) edges.push([c,c+bit]);
const samples=new Float64Array(8);
for(let k=0;k<nz;k++){
  const z=(k-2.5)*step, layer=(k%2)*slab;
  for(let j=0;j<ny;j++){
    const y=(j-151.5)*step;
    for(let i=0;i<nx;i++){
      const x=(i-115.5)*step, idx=layer+j*nx+i;
      values[idx]=field(x,y,z);
      if(!i||!j||!k) continue;
      const base=idx-1-nx+(layer ? -slab : slab);
      const dz=layer ? slab : -slab;
      let mask=0;
      for(let c=0;c<8;c++){
        samples[c]=values[base+(c&1)+(c&2?nx:0)+(c&4?dz:0)];
        if(samples[c]<0) mask|=1<<c;
      }
      if(mask===0||mask===255) continue;
      let sx=0,sy=0,sz=0,n=0;
      for(const [a,b] of edges){
        if((samples[a]<0)===(samples[b]<0)) continue;
        const t=samples[a]/(samples[a]-samples[b]);
        sx+=(a&1)?1:(b&1)?t:0;
        sy+=(a&2)?1:(b&2)?t:0;
        sz+=(a&4)?1:(b&4)?t:0;
        n++;
      }
      const id=points.length;
      ids[idx]=id;
      points.push([x+step*(sx/n-1),y+step*(sy/n-1),max(0,z+step*(sz/n-1))].map(Math.fround));
      offsets[2]=dz;
      for(let a=0;a<3;a++){
        if((samples[0]<0)===(samples[1<<a]<0)) continue;
        const b=offsets[(a+1)%3],c=offsets[(a+2)%3];
        const p=ids[idx-b],q=ids[idx-b-c],r=ids[idx-c];
        if(samples[0]<0) faces.push([id,p,q],[id,q,r]);
        else faces.push([id,r,q],[id,q,p]);
      }
    }
  }
}

const stl=Buffer.alloc(84+50*faces.length);
stl.write('Little Pierre | sitting | millimetres | Z up');
stl.writeUInt32LE(faces.length,80);
const edgesSeen=new Set(), parents=points.map((_,i)=>i);
function root(i){while(i!==parents[i]) i=parents[i]=parents[parents[i]];return i;}
let pos=84, volume=0,baseArea=0;
for(const face of faces){
  for(let j=0;j<3;j++){
    const a=face[j], b=face[(j+1)%3], key=a*points.length+b;
    if(edgesSeen.has(key)) throw Error('Duplicate directed edge');
    edgesSeen.add(key);
    parents[root(a)]=root(b);
  }
  const [a,b,c]=face.map(i=>points[i]);
  const u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]);
  const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const length=Math.hypot(...normal);
  if(!(length>1e-10)) throw Error('Degenerate face');
  volume+=normal.reduce((s,v,i)=>s+v*a[i],0)/6;
  if(!a[2]&&!b[2]&&!c[2]) baseArea+=length/2;
  for(const vector of [normal.map(v=>v/length),a,b,c]){
    for(const f of vector){stl.writeFloatLE(f,pos);pos+=4;}
  }
  pos+=2;
}
for(const key of edgesSeen){
  if(!edgesSeen.has((key%points.length)*points.length+Math.floor(key/points.length))) throw Error('Open boundary');
}
if(points.length-faces.length/2!==2 || parents.some((_,i)=>root(i)!==root(0)) || volume<=0) throw Error('Invalid solid');
const bounds=[0,1,2].map(i=>points.reduce(([lo,hi],p)=>[min(lo,p[i]),max(hi,p[i])],[Infinity,-Infinity]));
console.log({bounds,triangles:faces.length,volume,baseArea});
writeFileSync(new URL('../print/Little-Pierre-Sitting.stl',import.meta.url),stl);
