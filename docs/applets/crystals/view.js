// Orthographic crystal viewer. The virtual trackball stores an orientation
// quaternion, so a drag can roll the structure and pass freely over either pole.
(() => {
  'use strict';
  const unit=q=>{const n=Math.hypot(...q);return q.map(x=>x/n)};
  const product=([w,x,y,z],[a,b,c,d])=>[
    w*a-x*b-y*c-z*d, w*b+x*a+y*d-z*c,
    w*c-x*d+y*a+z*b, w*d+x*c-y*b+z*a
  ];
  const axisAngle=(axis,angle)=>[Math.cos(angle/2),...axis.map(x=>x*Math.sin(angle/2))];
  const initial=product(axisAngle([1,0,0],-1.02),axisAngle([0,0,1],.58));
  function cameraMatrix([w,x,y,z]) {
    return [1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),
      2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),
      2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)];
  }
  // Measure the projected half-extents around the rotation center. Include
  // boundary atoms as well as cell corners with no atoms on them.
  function projectedBounds(geometry,m) {
    let x=0,y=0;
    function include([a,b,c],radius=0) {
      x=Math.max(x,Math.abs(m[0]*a+m[1]*b+m[2]*c)+radius);
      y=Math.max(y,Math.abs(m[3]*a+m[4]*b+m[5]*c)+radius);
    }
    for(const edge of geometry.lines) {include(edge.start);include(edge.end);}
    for(const atom of geometry.atoms) include(atom.p,atom.radius);
    return {x,y};
  }
  const lerp=(a,b,t)=>a+(b-a)*t;
  function shade(rgb,t) {
    return 'rgb('+rgb.map(v=>Math.round(t>0?lerp(v,255,t):v*(1+t))).join(',')+')';
  }
  function sphere(color) {
    const size=96, sprite=document.createElement('canvas');
    sprite.width=sprite.height=size;
    const ctx=sprite.getContext('2d'),r=size/2-1;
    const rgb=[1,3,5].map(start=>parseInt(color.slice(start,start+2),16));
    const grad=ctx.createRadialGradient(33,27,2,47,47,r);
    grad.addColorStop(0,shade(rgb,.78));
    grad.addColorStop(.28,shade(rgb,.24));
    grad.addColorStop(.64,shade(rgb,-.08));
    grad.addColorStop(1,shade(rgb,-.48));
    ctx.fillStyle=grad;ctx.beginPath();ctx.arc(48,48,r,0,2*Math.PI);ctx.fill();
    return sprite;
  }

  class CrystalView {
    constructor(canvas,colors) {
      this.canvas=canvas;this.ctx=canvas.getContext('2d');this.colors=colors;
      this.sprites=new Map();this.pointers=new Map();this.selected=new Set();
      this.orientation=initial;this.zoom=1;this.bonds=true;this.polyhedra=false;
      this.observer=new ResizeObserver(()=>this.drawSoon());
      this.observer.observe(canvas);
      this.bindInput();
    }
    setGeometry(geometry) {
      this.openingBounds=projectedBounds(geometry,cameraMatrix(initial));
      this.geometry=geometry;this.selected=new Set(geometry.types.keys());
      this.reset();
    }
    reset() { this.orientation=initial;this.zoom=1;this.drawSoon(); }
    changeZoom(factor) { this.zoom=Math.max(.3,Math.min(6,this.zoom*factor));this.drawSoon(); }
    drawSoon() {
      if(this.pending) return;
      this.pending=requestAnimationFrame(()=>{this.pending=0;this.draw()});
    }
    draw() {
      const g=this.geometry, c=this.ctx;
      if(!g || !c) return;
      const W=this.canvas.clientWidth,H=this.canvas.clientHeight;
      if(!W || !H) return;
      const dpr=Math.min(devicePixelRatio||1,2);
      const pw=Math.round(W*dpr),ph=Math.round(H*dpr);
      if(this.canvas.width!==pw || this.canvas.height!==ph) {this.canvas.width=pw;this.canvas.height=ph;}
      c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
      const m=cameraMatrix(this.orientation);
      const fit=b=>Math.min(W/(2*b.x),H/(2*b.y));
      // Keep the opening scale when rotating, backing off only if the
      // crystal would cross the frame. Manual zoom is relative to this fit.
      let scale=.94*fit(this.openingBounds);
      if(this.orientation!==initial) scale=Math.min(scale,.98*fit(projectedBounds(g,m)));
      const s=scale*this.zoom;
      const project=([x,y,z])=>[W/2+s*(m[0]*x+m[1]*y+m[2]*z),H/2-s*(m[3]*x+m[4]*y+m[5]*z),m[6]*x+m[7]*y+m[8]*z];
      const projected=g.atoms.map(atom=>project(atom.p)), scene=[];
      function line(p,q,color,width) {
        scene.push({depth:(p[2]+q[2])/2,paint(){
          c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1]);c.stroke();
        }});
      }
      for(const edge of g.lines) line(project(edge.start),project(edge.end),edge.inner?'#cfd4da77':'#8e969eb3',edge.inner?.65:.95);
      if(this.bonds) for(const [ia,ib] of g.links) {
        const a=projected[ia],b=projected[ib];
        // Segment depths avoid painting a whole long bond over a foreground atom.
        const mid=a.map((v,k)=>(v+b[k])/2);
        const width=Math.max(.95,Math.min(4,s*.075));
        line(a,mid,'#82858a',width);line(mid,b,'#82858a',width);
      }
      if(this.polyhedra) for(const face of g.polygons) {
        if(!this.selected.has(face.type)) continue;
        const vs=face.ids.map(i=>projected[i]);
        const color=this.colors.get(face.el)||'#888888';
        scene.push({depth:vs.reduce((sum,p)=>sum+p[2],0)/vs.length,paint(){
          c.beginPath();c.moveTo(vs[0][0],vs[0][1]);
          for(let i=1;i<vs.length;i++) c.lineTo(vs[i][0],vs[i][1]);
          c.closePath();c.fillStyle=color+'43';c.fill();
          c.strokeStyle='#535a6266';c.lineWidth=.65;c.stroke();
        }});
      }
      for(const [i,a] of g.atoms.entries()) {
        const [x,y,z]=projected[i],r=Math.max(1.45,s*a.radius);
        if(!this.sprites.has(a.el)) this.sprites.set(a.el,sphere(this.colors.get(a.el)||'#888888'));
        const sprite=this.sprites.get(a.el);
        scene.push({depth:z+a.radius*.35,paint(){c.drawImage(sprite,x-r,y-r,2*r,2*r)}});
      }
      scene.sort((a,b)=>a.depth-b.depth);
      for(const item of scene) item.paint();
    }
    trackball(point) {
      const rect=this.canvas.getBoundingClientRect(),r=Math.min(rect.width,rect.height)/2;
      const x=(point.x-rect.left-rect.width/2)/r,y=(rect.top+rect.height/2-point.y)/r;
      const d=x*x+y*y;
      return unit([x,y,d<=.5?Math.sqrt(1-d):.5/Math.sqrt(d)]);
    }
    bindInput() {
      const c=this.canvas, points=this.pointers;
      const pos=e=>({x:e.clientX,y:e.clientY});
      const gap=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y)};
      c.addEventListener('pointerdown',e=>{
        if(e.button!==0)return;
        c.setPointerCapture(e.pointerId);points.set(e.pointerId,pos(e));
      });
      c.addEventListener('pointermove',e=>{
        if(!points.has(e.pointerId))return;
        const before=points.get(e.pointerId),oldGap=points.size===2?gap():0;
        points.set(e.pointerId,pos(e));
        if(points.size===2 && oldGap>1) {this.changeZoom(gap()/oldGap);return;}
        if(points.size!==1)return;
        const a=this.trackball(before),b=this.trackball(pos(e));
        const turn=unit([1+a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
          a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]);
        this.orientation=unit(product(turn,this.orientation));this.drawSoon();
      });
      for(const kind of ['pointerup','pointercancel','lostpointercapture']) c.addEventListener(kind,e=>points.delete(e.pointerId));
      c.addEventListener('wheel',e=>{
        e.preventDefault();
        const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?c.clientHeight:1);
        this.changeZoom(Math.exp(-Math.max(-200,Math.min(200,delta))*.002));
      },{passive:false});
      c.addEventListener('keydown',e=>{
        const turns={ArrowLeft:[[0,1,0],-.15],ArrowRight:[[0,1,0],.15],ArrowUp:[[1,0,0],-.15],ArrowDown:[[1,0,0],.15]};
        if(turns[e.key]) {this.orientation=unit(product(axisAngle(...turns[e.key]),this.orientation));this.drawSoon();}
        else if(['+','='].includes(e.key))this.changeZoom(1.2);
        else if(e.key==='-')this.changeZoom(1/1.2);
        else if(e.key==='Home')this.reset();
        else return;
        e.preventDefault();
      });
    }
  }
  window.PanCrystalView=CrystalView;
})();
