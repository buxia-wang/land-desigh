import * as THREE from 'three';

const spans = {bark:[.65,.85],coating:[.18,.18],oak:[1.18,.46], concrete:[.70,.70], stone:[.48,.48], enamel:[.095,.095],
  brushed:[.12,.12], linen:[.045,.045], render:[.28,.28], tile:[.40,.40]};
const library = new Map();
const loader = new THREE.TextureLoader();
const pending = [];

export function surface(name, color, metalness=0) {
  if (!library.has(name)) {
    const channels = {};
    for (const [slot,suffix] of [['map','color'],['normalMap','normal'],['roughnessMap','rough']]) {
      let succeed, fail;
      const ready=new Promise((resolve,reject)=>{succeed=resolve;fail=reject});
      ready.catch(()=>{}); // Rendering can continue while an unavailable map blocks GLB export.
      pending.push(ready);
      const url = new URL('./materials/'+name+'-'+suffix+'.jpg',import.meta.url);
      const texture=loader.load(url.href,succeed,undefined,fail);
      texture.name=name+'-'+suffix;
      texture.colorSpace=slot==='map'?THREE.SRGBColorSpace:THREE.NoColorSpace;
      texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
      texture.repeat.set(1/spans[name][0],1/spans[name][1]);
      texture.anisotropy=4;
      channels[slot]=texture;
    }
    library.set(name,channels);
  }
  const mat=new THREE.MeshStandardMaterial({color,metalness,roughness:1,...library.get(name)});
  mat.name=name; return mat;
}

export function waitForMaterials() { return Promise.all(pending); }

// A UV unit is one metre. Give each face its real dimensions, with timber grain
// along the board and a different cut through the swatch on adjacent slats.
export function boxMapping(geometry, material, x, y, z) {
  if (!spans[material.name]) return;
  const {position,normal,uv}=geometry.attributes;
  const {width,height,depth}=geometry.parameters;
  for(let i=0;i<uv.count;i++){
    let u,v,a,b;
    if(Math.abs(normal.getX(i))>.5){u=position.getZ(i);v=position.getY(i);a=depth;b=height;}
    else if(Math.abs(normal.getY(i))>.5){u=position.getX(i);v=-position.getZ(i);a=width;b=depth;}
    else {u=position.getX(i);v=position.getY(i);a=width;b=height;}
    if(material.name==='oak' && b>a) [u,v]=[v,-u];
    uv.setXY(i,u+x*.23+y*.19,v+z*.73);
  }
}

export function foldedWall(parent, width, depth, base, height, side, openings, material) {
  const positions=[], coords=[];
  for(let center=-width/2+.22;center<width/2-.14;center+=.19) {
    const hole=openings.find(([lo,hi])=>center>lo-.045 && center<hi+.045);
    const spans=hole?[[base+.13,hole[2]],[hole[3],base+height-.13]]:[[base+.13,base+height-.13]];
    for(const [bottom,top] of spans){
      if(top<=bottom) continue;
      const profile=[[-.046,.001],[-.023,.036],[.023,.036],[.046,.001]];
      for(let k=1;k<profile.length;k++){
        const [a,za]=profile[k-1], [b,zb]=profile[k];
        const quad=[[a,bottom,za],[b,bottom,zb],[b,top,zb],[a,top,za]];
        for(const i of (side>0?[0,1,2,0,2,3]:[2,1,0,3,2,0])){
          const [dx,y,dz]=quad[i];
          positions.push(center+dx,y,side*(depth/2+dz));coords.push(center+dx,y);
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));g.computeVertexNormals();
  const folds=new THREE.Mesh(g,material);folds.name='梯形折边压型墙板';
  folds.castShadow=folds.receiveShadow=true;parent.add(folds);
}

export function trunkGeometry(topRadius,bottomRadius,height,segments) {
  const geometry=new THREE.CylinderGeometry(topRadius,bottomRadius,height,segments);
  const uv=geometry.attributes.uv;
  const circumference=Math.PI*(topRadius+bottomRadius);
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*circumference,uv.getY(i)*height);
  return geometry;
}
