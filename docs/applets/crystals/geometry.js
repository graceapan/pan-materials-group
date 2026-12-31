// Geometry is built once per structure in Cartesian angstroms. The first shell
// is a distance-based visualization convention, not a bond-order assignment.
(() => {
  'use strict';
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const subtract = (a, b) => a.map((v, i) => v - b[i]);
  const scale = (a, k) => a.map(v => v * k);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const magnitude = a => Math.hypot(...a);
  const cart = (f, lattice) => [0,1,2].map(k => f[0]*lattice[0][k] + f[1]*lattice[1][k] + f[2]*lattice[2][k]);
  const zeros = [0, 0, 0];
  function wrap(x) {
    const f = x - Math.floor(x);
    return f < 1e-5 || f > 1-1e-5 ? 0 : f;
  }

  // Enumerate supporting planes of a small ligand shell. Coplanar triples
  // share a face. A 2-D hull removes interior and collinear face points.
  function convexFaces(points) {
    const faces = new Map();
    for (let a=0; a<points.length-2; a++) {
      for (let b=a+1; b<points.length-1; b++) {
        for (let c=b+1; c<points.length; c++) {
          const n = cross(subtract(points[b],points[a]), subtract(points[c],points[a]));
          const len = magnitude(n);
          if (len < 1e-6) continue;
          const axis = scale(n,1/len);
          const distances = points.map(p => dot(axis,subtract(p,points[a])));
          if (Math.min(...distances) < -.0005 && Math.max(...distances) > .0005) continue;
          const ids = distances.flatMap((v,i) => Math.abs(v)<=.0005 ? [i] : []);
          const key = ids.join(',');
          if (faces.has(key)) continue;
          const u = subtract(points[b],points[a]);
          const v = cross(axis,u);
          const flat = ids.map(i=>[dot(points[i],u),dot(points[i],v),i])
            .sort((p,q)=>p[0]-q[0] || p[1]-q[1]);
          function chain(seq) {
            const h=[];
            for(const p of seq) {
              while(h.length>1) {
                const x=h[h.length-2], y=h[h.length-1];
                if ((y[0]-x[0])*(p[1]-x[1])-(y[1]-x[1])*(p[0]-x[0])>1e-8) break;
                h.pop();
              }
              h.push(p);
            }
            h.pop();
            return h;
          }
          const loop=chain(flat).concat(chain(flat.slice().reverse())).map(p=>p[2]);
          if(loop.length>=3) faces.set(key,loop);
        }
      }
    }
    return [...faces.values()];
  }

  function firstShell(index, sites, lattice, reciprocalLengths) {
    const center=sites[index];
    // Reciprocal-vector bounds include periodic neighbors in skewed cells.
    const cutoff=4.5, candidates=[];
    for(const [j,s] of sites.entries()) {
      const d=subtract(s.f,center.f);
      const lo=d.map((v,k)=>Math.ceil(-cutoff*reciprocalLengths[k]-v));
      const hi=d.map((v,k)=>Math.floor(cutoff*reciprocalLengths[k]-v));
      for(let x=lo[0];x<=hi[0];x++) for(let y=lo[1];y<=hi[1];y++) for(let z=lo[2];z<=hi[2];z++) {
        const offset=[x,y,z];
        const vector=cart(add(d,offset),lattice);
        const distance=magnitude(vector);
        if(distance>.25 && distance<=cutoff) candidates.push({j,offset,vector,distance});
      }
    }
    candidates.sort((a,b)=>a.distance-b.distance);
    const nearest=candidates[0]?.distance || 2.3;
    const neighbors=candidates.filter(n=>n.distance<=nearest*1.18+.001);
    return {nearest,neighbors};
  }

  function build(record) {
    const lat=record.lattice;
    // Keep large cells interactive on phones, including with polyhedra enabled.
    const repeats = record.sites.length > 100 ? 1 : 2;
    const sites=record.sites.map(([el,...xyz])=>({el,f:xyz.map(wrap)}));
    const vol=Math.abs(dot(lat[0],cross(lat[1],lat[2])));
    const reciprocals=[0,1,2].map(i=>magnitude(cross(lat[(i+1)%3],lat[(i+2)%3]))/vol);
    const shells=sites.map((_,i)=>firstShell(i,sites,lat,reciprocals));
    const atoms=[], links=[], polygons=[], types=new Map(), atomMap=new Map(), pairs=new Set();
    const origin = cart(Array(3).fill(repeats / 2), lat);
    const key=(site,cell)=>[site,...cell].join('/');
    for(const [i,site] of sites.entries()) {
      // Include the periodic face, edge and corner images on the outer boundary.
      const max = site.f.map(v => v === 0 ? repeats : repeats - 1);
      for(let x=0;x<=max[0];x++) for(let y=0;y<=max[1];y++) for(let z=0;z<=max[2];z++) {
        const cell=[x,y,z], p=subtract(cart(add(site.f,cell),lat),origin);
        const radius=Math.min(.53,Math.max(.16,shells[i].nearest*(site.el==='H'?.12:.17)));
        atomMap.set(key(i,cell),atoms.length);
        atoms.push({p,el:site.el,site:i,cell,radius});
      }
    }
    const shellFaces=shells.map(({neighbors}) => neighbors.length >=3 && neighbors.length<=16
      ? convexFaces(neighbors.map(n=>n.vector)) : []);
    for(const [i,a] of atoms.entries()) {
      const shell=shells[a.site].neighbors;
      const neighborIds=shell.map(n=>atomMap.get(key(n.j,add(a.cell,n.offset))));
      for(const j of neighborIds) {
        if(j===undefined) continue;
        const pair=i<j?i+','+j:j+','+i;
        if(!pairs.has(pair)) { links.push([i,j]); pairs.add(pair); }
      }
      if(neighborIds.includes(undefined) || !shellFaces[a.site].length) continue;
      const counts=new Map();
      for(const n of shell) {
        const ligand=sites[n.j].el;
        counts.set(ligand,(counts.get(ligand)||0)+1);
      }
      const ligands=[...counts].sort(([a],[b])=>a.localeCompare(b)).map(([el,n])=>el+(n>1?n:'')).join('');
      const type=a.el+'–'+ligands;
      types.set(type,a.el);
      for(const face of shellFaces[a.site]) polygons.push({type,el:a.el,ids:face.map(n=>neighborIds[n])});
    }
    const lines=[];
    for(let axis=0;axis<3;axis++) for(let j=0;j<=repeats;j++) for(let k=0;k<=repeats;k++) {
      const f=zeros.slice(); f[(axis+1)%3]=j; f[(axis+2)%3]=k;
      const start=subtract(cart(f,lat),origin);
      const inner = repeats === 2 && (j === 1 || k === 1);
      lines.push({start, end: add(start, scale(lat[axis], repeats)), inner});
    }
    const radius=Math.max(...lines.flatMap(l=>[magnitude(l.start),magnitude(l.end)]))+.45;
    return {atoms,links,polygons,types,lines,radius,repeats};
  }
  window.PanCrystalGeometry={build};
})();
