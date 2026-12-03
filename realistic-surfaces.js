import * as THREE from 'three';

// Surface variation uses its own seed so it cannot move any planted instance.
function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvas(width, height = width) {
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  return surface.getContext('2d');
}

function colorTexture(ctx) {
  const texture = new THREE.CanvasTexture(ctx.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Periodic noise keeps adjoining ground tiles continuous, including at oblique angles.
function noiseLayer(grid, random) {
  const cells = Float32Array.from({length:grid * grid}, random);
  const at = (x, y) => cells[(y % grid) * grid + x % grid];
  const ease = t => t*t*(3-2*t);
  return (u, v) => {
    const x = Math.floor(u*grid), y = Math.floor(v*grid);
    const a = ease(u*grid-x), b = ease(v*grid-y);
    return (1-b)*((1-a)*at(x,y)+a*at(x+1,y)) + b*((1-a)*at(x,y+1)+a*at(x+1,y+1));
  };
}

export function finishGround(texture, turf) {
  const ctx = texture.image.getContext('2d'), size = ctx.canvas.width;
  const random = randomSource(turf ? 81 : 42);
  const broad = noiseLayer(4,random), fine = noiseLayer(19,random);
  const pixels = ctx.createImageData(size,size);
  const base = turf ? [109,122,86] : [186,183,172];
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    const i=(y*size+x)*4, u=x/size, v=y/size;
    const patch = broad(u,v)-.5, grain = fine(u,v)-.5;
    const value = (random()-.5)*(turf?19:14) + patch*(turf?31:14) + grain*(turf?19:10);
    pixels.data[i]=base[0]+value+(turf?patch*15:0);
    pixels.data[i+1]=base[1]+value;
    pixels.data[i+2]=base[2]+value;
    pixels.data[i+3]=255;
  }
  ctx.globalAlpha=1;
  ctx.putImageData(pixels,0,0);
  for (let i=0; i<(turf?9800:3500); i++) {
    const x=random()*size, y=random()*size;
    ctx.strokeStyle=turf?(random()>.62?'#c5b38877':'#52604466'):(random()>.65?'#faf5e54a':'#615e5350');
    ctx.lineWidth=turf?.8:.6;
    ctx.beginPath(); ctx.moveTo(x,y);
    ctx.lineTo(x+random()*(turf?4:1.3), y+(turf?-3:.7)*random()); ctx.stroke();
  }
  texture.needsUpdate=true;
}

export function daylight(scene) {
  const ctx=canvas(512,256), sky=ctx.createLinearGradient(0,0,0,256);
  for(const [height,color] of [[0,'#6897b9'],[.32,'#b2cddd'],[.49,'#e0e3d9'],[.52,'#a5aa95'],[.75,'#747960'],[1,'#5a6050']]) sky.addColorStop(height,color);
  ctx.fillStyle=sky; ctx.fillRect(0,0,512,256);
  const texture=colorTexture(ctx);
  texture.mapping=THREE.EquirectangularReflectionMapping;
  scene.background=texture;
  scene.environment=texture;
  scene.environmentIntensity=.42;
  scene.fog.color.set('#d4dbd4');
}

export function broadleafCrown() {
  const ctx=canvas(128), random=randomSource(771);
  // Each transparent card is a twig bearing paired lanceolate leaves.
  ctx.strokeStyle='#796f49'; ctx.lineWidth=1.7;
  ctx.beginPath(); ctx.moveTo(62,127); ctx.quadraticCurveTo(66,70,64,8); ctx.stroke();
  for(let j=0;j<7;j++) for(const side of [-1,1]){
    const y=118-j*14, span=18+22*Math.sin((j+1)/8*Math.PI);
    const end=64+side*span;
    ctx.fillStyle=['#9daa78','#b3bf84','#879865'][(j+(side+1)/2)%3];
    ctx.beginPath(); ctx.moveTo(64,y);
    ctx.quadraticCurveTo(end,y-5,end+side*6,y-31);
    ctx.quadraticCurveTo(64+side*6,y-30,64,y);ctx.fill();
    ctx.strokeStyle='#cbd3a581';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(64,y);ctx.lineTo(end,y-29);ctx.stroke();
  }
  const positions=[], normals=[], colors=[], uvs=[], indices=[];
  for(let i=0;i<340;i++){
    const y=random()*2-1, phi=random()*Math.PI*2, ring=Math.sqrt(1-y*y);
    const n=new THREE.Vector3(ring*Math.cos(phi),y,ring*Math.sin(phi));
    const center=n.clone().multiplyScalar(.42+.48*Math.cbrt(random()));
    const across=new THREE.Vector3(-Math.sin(phi),0,Math.cos(phi)).multiplyScalar(.14+.14*random());
    const axis=n.clone().multiplyScalar(.19).add(new THREE.Vector3(0,.16,0));
    const light=.62+.25*random()+.10*y, start=positions.length/3;
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){
      const p=center.clone().addScaledVector(across,2*u-1).addScaledVector(axis,2*v-1);
      positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);uvs.push(u,v);colors.push(light,light,light*.94);
    }
    indices.push(start,start+1,start+2,start+2,start+1,start+3);
  }
  const geometry=new THREE.BufferGeometry();
  for(const [name,data,size] of [['position',positions,3],['normal',normals,3],['uv',uvs,2],['color',colors,3]]) geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
  geometry.setIndex(indices);
  return {geometry, surface:{map:colorTexture(ctx),alphaTest:.28,side:THREE.DoubleSide,vertexColors:true,roughness:.84}};
}

export function palmLeafTexture() {
  const ctx=canvas(256,128);
  const random=randomSource(211);
  for(let j=1;j<44;j++)for(const side of [-1,1]){
    const x=j*5.65, end=64+side*(51+7*random())*Math.sin(Math.PI*j/45);
    ctx.fillStyle=['#889e59','#9cb06c','#748f50'][Math.floor(random()*3)];
    ctx.beginPath();ctx.moveTo(x-7,64);ctx.quadraticCurveTo(x+3,(64+end)/2,x+16,end);
    ctx.quadraticCurveTo(x+10,(64+end)/2,x+2,64);ctx.fill();
  }
  ctx.strokeStyle='#a9aa70';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,64);ctx.lineTo(256,64);ctx.stroke();
  return colorTexture(ctx);
}

// Rounded cross sections follow the sill, shoulder and roof of the parked vehicle.
export function carShell(levels,mat,parent) {
  const pos=[],idx=[];
  for(const [y,w,front,rear] of levels){
    for(const [x,z] of [[-w+.16,rear],[w-.16,rear],[w,rear+.18],[w,front-.18],[w-.16,front],[-w+.16,front],[-w,front-.18],[-w,rear+.18]]) pos.push(x,y,z);
  }
  for(let k=0;k<levels.length-1;k++)for(let i=0;i<8;i++){
    const a=k*8+i,b=k*8+(i+1)%8;
    idx.push(a,a+8,b,b,a+8,b+8);
  }
  const top=(levels.length-1)*8;
  for(let i=1;i<7;i++)idx.push(top,top+i+1,top+i);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
}
export function palmBarkTexture() {
  const ctx=canvas(128,512), random=randomSource(193);
  const color=ctx.createLinearGradient(0,0,0,512);
  color.addColorStop(0,'#93a769');
  color.addColorStop(.17,'#899862');
  color.addColorStop(.23,'#aaa695');
  color.addColorStop(1,'#817b6a');
  ctx.fillStyle=color;ctx.fillRect(0,0,128,512);
  for(let i=0;i<3200;i++) {
    ctx.fillStyle=random()>.55?'#51514137':'#e3dbbd40';
    ctx.fillRect(random()*128,random()*512,1,1+random()*5);
  }
  for(let y=114;y<512;y+=11+random()*6) {
    ctx.fillStyle='#615f5060';ctx.fillRect(0,y,128,1.8);
    ctx.fillStyle='#dad3b880';ctx.fillRect(0,y+1.8,128,1);
  }
  return colorTexture(ctx);
}
