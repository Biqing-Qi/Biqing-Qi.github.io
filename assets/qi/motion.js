// Layered ink currents, traveling wave fronts and two swimming koi.
// The motion is independent from the portrait and the typographic layout.
(() => {
  'use strict';
  const root=document.documentElement;
  const hero=document.getElementById('about-me');
  const panel=hero.querySelector('.terrain');
  const canvas=panel.querySelector('canvas');
  const c=canvas.getContext('2d');
  const button=hero.querySelector('.motion-control');
  if(!c||!window.matchMedia)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  const {sin,cos,exp,PI,min,max}=Math;
  const turn=2*PI;
  const still=()=>root.classList.contains('still');
  const canMove=()=>!reduce.matches&&!still();
  const noise=n=>{const a=sin(n*156.13+2.32)*8257.14;return a-Math.floor(a)};
  let width=0,height=0,small=false,time=0,frame=0,last=0,visible=true;
  let tilt=0,target=0,drift=0,aim=0;
  const drops=[];
  let lastDrop=-1,oldX=0,oldY=0;
  const flecks=Array.from({length:95},(_,n)=>[noise(n+2),noise(n+105),noise(n+220),noise(n+355)]);
  function gradient(stops) {
    const g=c.createLinearGradient(0,0,width,height*.06);
    for(const [p,color] of stops)g.addColorStop(p,color);
    return g;
  }
  function pool(x,y,w,h,tint) {
    c.save(); c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,tint);g.addColorStop(1,'rgba(175,214,197,0)');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  // Depth varies across each ribbon. The ridges travel at different speeds so
  // the wakes meet and separate without moving the entire surface together.
  function flow(u,v,b) {
    const t=time*.37, s=sin(t*.56+b);
    const lift=.9 - (.47+.085*b)*u + .118*b;
    const edge=.11*sin(6.6*u+t*.69+.74*b) + .063*sin(12*u-1.6+t*.8+b*.28);
    const vein=.054*sin(u*12+v*1.34-t*.66+b) + .016*cos(u*22+t*.61+v-b*.4);
    const bend=.043*cos(3.3*u+v*2+t*.8)*sin(7.6*u+.56*b-t);
    const thickness=v*(.17+.08*cos(9*u+1.6*b+t*.45));
    return (lift+edge+vein+bend+thickness+.023*s+tilt*.018*u)*height;
  }
  function stream(b,ink,wash,n,alpha) {
    const steps=small?70:130;
    const path=(v,reverse=false)=>{
      for(let step=0;step<=steps;step++){
        const u=reverse ? 1-step/steps : step/steps;
        const x=u*width,y=flow(u,v,b);
        if(!step&&!reverse)c.moveTo(x,y);else c.lineTo(x,y);
      }
    };
    c.beginPath();path(-.53);path(.59,true);c.closePath();
    c.fillStyle=wash;c.globalAlpha=alpha;c.fill();
    const scale=small ? .74 : 1;
    c.strokeStyle=ink;
    for(let i=0;i<n;i++){
      const v=(i/(n-1)-.5)*1.13;
      const weight=.39+.61*sin(PI*i/(n-1));
      c.beginPath();path(v);
      c.lineWidth=(.32+noise(i+90*b)*.54)*scale;
      c.globalAlpha=weight*alpha*(.4+.6*noise(i+24*b));
      c.stroke();
    }
    // Fleeting highlights describe the direction of the current.
    for(let i=0;i<4;i++){
      const p=((time*.038+i*.256+.12*b+2)%1.2)-.1;
      const v=.8*noise(i+67+b)-.4;
      const x=p*width;
      const g=c.createLinearGradient(x-115,0,x+85,0);
      g.addColorStop(0,'#ffffff00');g.addColorStop(.57,'#ffffff');g.addColorStop(1,'#ffffff00');
      c.strokeStyle=g;c.lineWidth=1.55*scale;c.globalAlpha=.85;
      c.beginPath();path(v);c.stroke();
    }
    c.globalAlpha=1;
  }
  function ripple(x,y,age,radius,strength,squash=.37) {
    if(age<=0||age>=1)return;
    const front=radius*Math.pow(age,.72);
    const fade=sin(PI*Math.pow(age,.7))*strength;
    c.save();c.translate(x,y);
    c.scale(1,squash);
    for(let i=0;i<4;i++) {
      const r=front*(1-i*.106)-i*2.35;
      if(r<2)continue;
      const gradient=c.createLinearGradient(-r,0,r,0);
      gradient.addColorStop(0,'#468878');
      gradient.addColorStop(.18,'#92bdad');
      gradient.addColorStop(.54,'#57978960');
      gradient.addColorStop(.79,'#75a395');
      gradient.addColorStop(1,'#418475');
      c.globalAlpha=fade*(1-i*.18);
      c.lineWidth=(i===1?2:1.1);
      for(let k=0;k<2;k++) {
        c.strokeStyle=k?'#ffffff':gradient;
        c.beginPath();
        for(let n=0;n<=104;n++) {
          const a=turn*n/104;
          const rr=r*(1+.014*sin(3*a+age*7+i*.21)+.009*cos(7*a+age*8)) + (k?1.85:0);
          c.lineTo(rr*cos(a),rr*sin(a));
        }
        c.stroke();
      }
    }
    c.restore();
  }

  // A swimming spine, softened fins and a forked tail, viewed from above.
  function koi(x,y,angle,length,red) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(length/100,length/100);
    const phase=time*(red?3.25:2.92)+(red?0:1.9);
    const mid=u=>sin(phase-u*4.85)*(.76+u*u*12.5);
    const pt=(u,v=0)=>[44-100*u,mid(u)+v];
    const edge=red?'#af4834':'#335e5b', base=red?'#d66d4a':'#547b77';
    const brush=c.createLinearGradient(46,0,-43,0);
    brush.addColorStop(0,red?'#b34c33':'#335757');
    brush.addColorStop(.28,red?'#d85e37':'#46706c');
    brush.addColorStop(.73,base);brush.addColorStop(1,red?'#de9368':'#86a6a0');
    for(const side of [-1,1]) {
      const dy=side*2*sin(phase*.5);
      c.beginPath();c.moveTo(...pt(.18,side*5));
      c.bezierCurveTo(...pt(.21,side*16),...pt(.34,side*21+dy),...pt(.40,side*18+dy));
      c.quadraticCurveTo(...pt(.33,side*9),...pt(.38,side*4));
      c.closePath();c.fillStyle=base;c.globalAlpha=.44;c.fill();
      c.beginPath();c.moveTo(...pt(.5,side*4));c.quadraticCurveTo(...pt(.51,side*11),...pt(.63,side*11));c.lineTo(...pt(.58,side*3));c.closePath();c.fill();
    }
    c.beginPath();c.moveTo(...pt(.65,-2.6));
    c.bezierCurveTo(...pt(.79,-3),...pt(.84,-13),...pt(1,-13));
    c.quadraticCurveTo(...pt(.94,-7),...pt(.87,0));
    c.quadraticCurveTo(...pt(.93,7),...pt(.99,13));
    c.bezierCurveTo(...pt(.83,12),...pt(.76,3),...pt(.65,2.6));
    c.fillStyle=brush;c.globalAlpha=.55;c.fill();
    const radius=u=>10.2*Math.pow(max(0,sin(PI*(u+.012)/.77)),.44)*(1.22-1.23*u);
    c.beginPath();
    for(const side of [-1,1]) for(let i=0;i<=34;i++){
      const u=.75*(side<0?i/34:1-i/34);
      c.lineTo(...pt(u,side*radius(u)));
    }
    c.closePath();c.fillStyle=brush;c.globalAlpha=red ? .89 : .71;c.fill();
    c.save();c.clip();
    c.fillStyle=red?'#ffedd4':'#d4e5df';c.globalAlpha=red ? .82 : .42;
    for(const [u,v,r] of [[.21,-7,5],[.285,-5,6],[.31,2,5],[.38,5,4],[.51,-4,4],[.55,-1,3]]){
      c.beginPath();c.arc(...pt(u,v),r,0,turn);c.fill();
    }
    c.beginPath();c.moveTo(...pt(.19));c.quadraticCurveTo(...pt(.38,-4),...pt(.58,1));c.lineWidth=1.2;c.strokeStyle='#fff3d6';c.globalAlpha=.55;c.stroke();
    c.restore();
    for(const side of [-1,1]){
      c.beginPath();c.arc(...pt(.095,6.1*side),1.45,0,turn);c.fillStyle=edge;c.globalAlpha=.95;c.fill();
    }
    c.restore();
  }
  function swim() {
    const t=time*.26;
    const size=min(height*.146,width*.088);
    const a=t-.92;
    if(small) {
      const x=width*(.39+.051*sin(a)),y=height*(.573+.091*cos(a));
      koi(x,y,Math.atan2(-.091*height*sin(a),.051*width*cos(a)),size*1.12,true);
      return;
    }
    const x=width*(.415+.066*sin(a)), y=height*(.754+.123*cos(a));
    koi(x,y,Math.atan2(-.123*height*sin(a),.068*width*cos(a)),size,true);
    const b=.87*t+.27;
    const cx=width*(.905+.052*cos(b)),cy=height*(.408+.23*sin(b));
    koi(cx,cy,Math.atan2(.23*height*cos(b),-.052*width*sin(b)),size*.86,false);
  }
  function draw() {
    c.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    c.clearRect(0,0,width,height);
    const t=time;
    pool(width*.77,height*.58,width*.74,height*.91,'#bcdfd382');
    pool(width*.96,height*.32,width*.39,height*.51,'#aed4d15e');
    pool(width*.45,height*.9,width*.38,height*.35,'#b1dacc8c');
    const ink=gradient([[0,'#49867419'],[.34,'#4d907fac'],[.63,'#3b7f74bd'],[.86,'#528e84a1'],[1,'#3a776c99']]);
    const wash=gradient([[0,'#81bca000'],[.48,'#69b19e45'],[.85,'#bfe2d9b4'],[1,'#6da99d63']]);
    stream(-1.2,ink,wash,small?10:21,.47);
    stream(.25,ink,wash,small?16:32,.78);
    stream(1.95,ink,wash,small?13:24,.65);
    stream(3.7,ink,wash,small?10:23,.49);
    swim();
    for(let i=0;i<flecks.length;i++) {
      const [x,y,v,w]=flecks[i];
      const u=(x+t*.014*(.4+v))%1;
      const cy=flow(u,y-.5,.25+2.6*w);
      const p=.5+.5*cos(t*1.9+v*48);
      c.fillStyle=i%7===0?'#599c8b':'#ffffff';
      c.globalAlpha=.15+.75*p;
      c.beginPath();c.ellipse(width*u,cy,(.65+p*2.45)*v+.44,.5+p*.6,-.23,0,turn);c.fill();
    }
    c.globalAlpha=1;
    ripple(width*(.363+drift*.014),height*.67,(t/7.5+.47)%1,min(150,width*.21),.62);
    ripple(width*.91,height*.32,(t/8.8+.25)%1,min(180,width*.24),.74);
    ripple(width*.747,height*.946,(t/10+.69)%1,min(235,width*.31),.7,.26);
    while(drops.length && t-drops[0].at>2.8)drops.shift();
    drops.forEach(d=>ripple(d.x*width,d.y*height,(t-d.at)/2.8,d.size,.8,.45));
    if(!panel.classList.contains('ready'))panel.classList.add('ready');
  }
  function resize() {
    if(reduce.matches || (still()&&!width))return;
    const w=panel.clientWidth,h=panel.clientHeight;
    if(!w||!h)return;
    const scale=min(2,max(1.5,devicePixelRatio||1),Math.sqrt(2000000/(w*h)));
    if(w===width&&h===height&&canvas.width===Math.round(w*scale))return;
    width=w;height=h;small=innerWidth<=720;
    canvas.width=Math.round(w*scale);
    canvas.height=Math.round(h*scale);
    draw();
  }
  function tick(now){
    if(!canMove()||document.hidden||!visible) {frame=0;return}
    frame=requestAnimationFrame(tick);
    if(now-last<(small?39:32))return;
    const dt=min(.08,(now-last)/1000);
    last=now;time+=dt;
    const ease=1-exp(-dt*3.6);
    drift+=(aim-drift)*ease;tilt+=(target-tilt)*ease;
    if(width)draw();
  }
  function label() {
    const zh=root.lang==='zh';
    const text = still() ? (zh ? '播放动效' : 'Play animation') : (zh ? '暂停动效' : 'Pause animation');
    button.title=text;
    button.setAttribute('aria-label',text);
    button.hidden=reduce.matches;
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame=0;
    label();
    if (reduce.matches) {
      panel.classList.remove('ready');
      width=height=0;drops.length=0;
      canvas.width=canvas.height=1;
      return;
    }
    if (!canMove() || !visible || document.hidden) return;
    resize();
    last=performance.now();
    frame=requestAnimationFrame(tick);
  }

  function touchWater(event,press) {
    if (!canMove() || (!press && (!fine.matches || event.pointerType==='touch')))return;
    if (event.target.closest('button,a'))return;
    const rect=panel.getBoundingClientRect();
    const x=event.clientX-rect.left,y=event.clientY-rect.top;
    if(x<width*.14 || x>width || y<0 || y>height)return;
    aim=x/width*2-1;target=y/height*2-1;
    if(!press && (time-lastDrop<.53 || Math.hypot(x-oldX,y-oldY)<35))return;
    if(drops.length>=5)drops.shift();
    drops.push({x:x/width,y:y/height,at:time,size:min(width*.31,press?165:117)});
    oldX=x;oldY=y;lastDrop=time;
  }
  hero.addEventListener('pointermove',e=>touchWater(e,false),{passive:true});
  hero.addEventListener('pointerdown',e=>touchWater(e,true),{passive:true});
  hero.addEventListener('pointerleave',()=>{aim=target=0});
  button.addEventListener('click', () => {
    root.classList.toggle('still');
    hero.classList.remove('arrive');
    try { localStorage.setItem('biqing.motion',still() ? 'off' : 'on'); } catch (_) {}
    sync();
  });
  if ('IntersectionObserver' in window) {
    visible = hero.getBoundingClientRect().bottom>0;
    new IntersectionObserver(([entry]) => {
      visible=entry.isIntersecting;
      sync();
    }).observe(hero);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(panel);
  window.addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(label).observe(root,{attributes:true,attributeFilter:['lang']});
  if (reduce.addEventListener) reduce.addEventListener('change',sync);
  else reduce.addListener(sync);
  if (canMove() && (!location.hash || location.hash==='#about-me') && window.scrollY<10) {
    hero.classList.add('arrive');
    window.setTimeout(()=>hero.classList.remove('arrive'),1100);
  }
  sync();
})();
