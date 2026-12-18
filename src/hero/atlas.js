import * as T from 'three';

export const size=1024, cell=8, columns=size/cell;
export function atlas(island){
  const pos=[],rgb=[],uv=[];
  const point=new T.Vector3(), matrix=new T.Matrix4(), color=new T.Color();
  // Expand repeated primitives once. Each triangle has two guard texels
  // on every side, with the three corners centred on texels.
  for(const mesh of [...island.children]){
    if(!mesh.isInstancedMesh || mesh.material.isMeshBasicMaterial) continue;
    const {index,attributes:{position}}=mesh.geometry;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      mesh.getColorAt(i,color);
      for(let j=0;j<(index?.count??position.count);j++){
        point.fromBufferAttribute(position,index?index.getX(j):j).applyMatrix4(matrix);
        const tri=pos.length/9|0;
        if(tri>=columns**2)throw Error('Harbour atlas overflow');
        uv.push(((tri%columns)*cell+2.5+(j%3===1?3:0))/size,
          (Math.floor(tri/columns)*cell+2.5+(j%3===2?3:0))/size);
        pos.push(point.x,point.y,point.z);
        rgb.push(color.r,color.g,color.b);
      }
    }
    island.remove(mesh);
    mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('uv1',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  const surface=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.88}));
  surface.castShadow=surface.receiveShadow=true;
  island.add(surface);
  return surface;
}
export function attachMap(surface,index){
  const texture=new T.TextureLoader().load('/lighting/island-'+index+'.png');
  texture.flipY=false;
  texture.channel=1;
  texture.generateMipmaps=false;
  texture.minFilter=T.LinearFilter;
  texture.colorSpace=T.NoColorSpace;
  surface.material.lightMap=texture;
  surface.material.lightMapIntensity=.65;
}
