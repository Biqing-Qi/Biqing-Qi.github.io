// Bilingual, self-contained SDAR2 previews. Data sources: https://jetastra.github.io/SDAR2/
(() => {
  'use strict';
  const $ = (s,el=document) => el.querySelector(s);
  const all = (s,el=document) => Array.from(el.querySelectorAll(s));
  const root = document.documentElement;
  const viewer = $('#demo-viewer');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const still = () => reduced.matches || root.classList.contains('still');
  const lang = (en,zh) => root.lang === 'zh' ? zh : en;
  const {sin,cos,PI,min,max,round,abs} = Math;
  const clamp = (x,a=0,b=1) => min(b,max(a,x));
  const frames = JSON.parse($('#irc-frames').textContent);
  const cube=document.createElement('canvas');
  cube.width=600;cube.height=338;
  const structure = $('.structure canvas',viewer);

  // Draw each face once. During playback, reuse the four sprites and the fixed
  // depth order of the 16 token blocks instead of re-sorting 512 cubes per frame.
  function voxel(colors) {
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=68;
    const ctx=sprite.getContext('2d');
    ctx.translate(34,34);ctx.scale(2,2);
    ctx.lineJoin='round';ctx.lineWidth=.85;ctx.strokeStyle=colors[3];
    function face(color,...vertices) {
      ctx.beginPath();
      vertices.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.stroke();
    }
    face(colors[1],[-15,-8],[0,-.8],[0,15],[-15,7.8]);
    face(colors[2],[15,-8],[0,-.8],[0,15],[15,7.8]);
    face(colors[0],[0,-15.2],[15,-8],[0,-.8],[-15,-8]);
    return sprite;
  }
  const ice=voxel(['#f7fcff','#b1d0ed','#cee4f8','#ffffff']);
  const teal=voxel(['#b2fcfe','#1ab5c0','#40d6d5','#c5ffff']);
  const solid=[voxel(['#73b4f7','#205794','#327ac7','#a1c7f0']),voxel(['#94cafa','#3667ab','#418bce','#b1dafa'])];
  const voxels=[];
  const rand=k=>{const v=sin(k*31.1+27.7)*3131;return v-Math.floor(v)};
  for(let i=0;i<8;i++)for(let j=0;j<8;j++)for(let k=0;k<8;k++) {
    const idx=i*64+j*8+k;
    voxels.push({
      depth:i+j+k, block:2*i+Math.floor(j/4), sprite:solid[k%2],
      x:282+(i-j)*16, y:179+(i+j-7)*7.6-(k-3.5)*17.6,
      dist:.15+rand(idx)**3, dx:36+rand(idx+600)*105, dy:50+rand(idx+8)*48
    });
  }
  voxels.sort((a,b)=>a.depth-b.depth);
  const floor=document.createElement('canvas');
  floor.width=cube.width;floor.height=cube.height;
  {
    const ctx=floor.getContext('2d');
    ctx.strokeStyle='#8eb1da38';
    ctx.beginPath();
    for(let i=-16;i<19;i++)for(const slope of [-.47,.47]) {
      ctx.moveTo(0,310+i*30-slope*300);
      ctx.lineTo(600,310+i*30+slope*300);
    }
    ctx.stroke();
    // Dissolve the isometric grid into the background before the particle stream.
    const fade=ctx.createRadialGradient(262,174,58,262,174,313);
    fade.addColorStop(0,'#000');fade.addColorStop(.98,'#0000');
    ctx.globalCompositeOperation='destination-in';
    ctx.fillStyle=fade;ctx.fillRect(0,0,600,338);
    const edge=ctx.createLinearGradient(0,0,0,338);
    edge.addColorStop(0,'#0000');edge.addColorStop(.21,'#000');
    edge.addColorStop(.84,'#000');edge.addColorStop(1,'#0000');
    ctx.fillStyle=edge;ctx.fillRect(0,0,600,338);
    ctx.globalCompositeOperation='source-over';
    ctx.translate(290,286);ctx.scale(1,.26);
    const shadow=ctx.createRadialGradient(0,0,0,0,0,190);
    shadow.addColorStop(0,'#3275bf52');shadow.addColorStop(1,'#3275bf00');
    ctx.fillStyle=shadow;ctx.fillRect(-192,-192,384,384);
  }
  function drawBlocks(phase) {
    const ctx=cube.getContext('2d');
    ctx.clearRect(0,0,600,338);
    ctx.drawImage(floor,0,0);
    const current=Math.floor(phase);
    for(const p of voxels) {
      const offset=clamp((p.block-phase)/6)**2*p.dist;
      const r=17*(1-.57*offset);
      const sprite=p.block===current?teal:p.block>phase?ice:p.sprite;
      ctx.drawImage(sprite,p.x+offset*p.dx-r,p.y-offset*p.dy-r,2*r,2*r);
    }
  }

  const finalIndex=frames.length-1;
  const saddle=49;
  // A single fractional path coordinate drives geometry, energy and the graph.
  // Linear interpolation preserves all 95 recorded points, including the endpoints.
  function reactionAt(t) {
    const position=clamp(t)*finalIndex;
    const i=Math.floor(position), f=position-i;
    const a=frames[i], b=frames[min(i+1,finalIndex)];
    const row=f===0?a:a.map((v,j)=>v+(b[j]-v)*f);
    return {position, energy:row[0], row};
  }
  function energyText(energy) {
    // Prevent a negative zero at the product endpoint.
    return (abs(energy)<.05?0:energy).toFixed(1);
  }
  function energyGraph(graph,compact=false) {
    const left=compact?10:4, bottom=compact?108:116, span=compact?284:296, height=compact?92:104;
    const x=i=>left+span*i/finalIndex;
    const y=e=>bottom-height*e/frames[saddle][0];
    const curve=frames.map((row,i)=>(i?'L':'M')+x(i).toFixed(3)+' '+y(row[0]).toFixed(3)).join('');
    $('.energy-fill',graph).setAttribute('d',curve+' L'+x(finalIndex)+' '+bottom+'H'+left+'Z');
    $('.energy-line',graph).setAttribute('d',curve);
    const dot=$('.energy-dot',graph), line=$('.energy-marker',graph);
    return ({position,energy})=>{
      const px=x(position),py=y(energy);
      dot.setAttribute('transform','translate('+px+' '+py+')');
      line.setAttribute('d','M'+px+' '+py+'V'+bottom);
    };
  }

  // Atomic coordinates are from the L1 SDAR2 run. Keep the same camera scale
  // throughout playback so the path of the mobile hydrogen remains visible.
  const atoms = ['C','C','H','C','H','C','C','H','H','H','C','H','H','H'];
  const bonds = [[0,1],[0,5],[0,8],[1,2],[1,3],[3,4],[3,6],[5,6],[5,10],[6,7],[10,11],[10,12],[10,13],[0,9],[1,9]];
  const initialCamera = () => ({yaw:-.19,pitch:.90});
  let camera=initialCamera();
  function drawScene(canvas,sample,yaw,pitch,compact=false) {
    const ctx=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
    const scale=compact?w/6.67:min(w/6.45,h/(4.52+1.6*abs(sin(yaw))));
    const cx=cos(yaw), sx=sin(yaw), cy=cos(pitch), sy=sin(pitch);
    const f=sample.row, xyz=atoms.map((atom,i)=>f.slice(1+i*3,4+i*3));
    ctx.clearRect(0,0,w,h);
    const points=xyz.map(([x,y,z],i)=>{
      const side=cx*x+sx*z, back=cx*z-sx*x;
      const up=cy*y+sy*back, depth=sy*y-cy*back;
      const k=scale*(1+depth*.026);
      return {x:w*(compact ? .50:.49)+(side-.13)*k,y:h*(compact ? .524:.51)+up*k,depth,
        r:k*(i===9 ? .268 : atoms[i]==='C' ? .35 : .213)};
    });
    function ball(i) {
      const {x,y,r}=points[i];
      const hot=i===9, carbon=atoms[i]==='C';
      const shade=hot ? ['#fff2bd','#f57d35','#9a3414'] : carbon ? ['#c6ebe2','#3b8078','#103c37'] : ['#fff','#fffefa','#87a7a2'];
      ctx.save();
      if (hot) {
        const emphasis=Math.exp(-(((sample.position-saddle)/10)**2));
        const halo=ctx.createRadialGradient(x,y,r*.6,x,y,r*2.1);
        halo.addColorStop(0,'#ff8b456e');halo.addColorStop(1,'#ff933c00');
        ctx.fillStyle=halo;ctx.fillRect(x-2.1*r,y-2.1*r,4.2*r,4.2*r);
        ctx.beginPath();ctx.arc(x,y,r*(1.42+.18*emphasis),0,2*PI);
        ctx.strokeStyle='#cd5b287d';ctx.lineWidth=max(.9,.065*r);ctx.stroke();
      }
      const light=ctx.createRadialGradient(x-r*.37,y-r*.45,.02*r,x,y,r*1.07);
      light.addColorStop(0,shade[0]);light.addColorStop(.5,shade[1]);light.addColorStop(1,shade[2]);
      ctx.fillStyle=light;ctx.shadowColor='#17352f35';ctx.shadowBlur=.17*r;ctx.shadowOffsetY=.13*r;
      ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill();
      if(carbon||hot) {
        ctx.shadowColor='transparent';
        const glint=ctx.createRadialGradient(x-r*.29,y-r*.45,0,x-r*.29,y-r*.45,.43*r);
        glint.addColorStop(0,'#ffffff93');glint.addColorStop(1,'#ffffff00');
        ctx.fillStyle=glint;ctx.fill();
      }
      ctx.restore();
    }
    function bond(i,j) {
      const a=points[i],b=points[j],dx=b.x-a.x,dy=b.y-a.y;
      const d=Math.hypot(...xyz[i].map((x,k)=>x-xyz[j][k]));
      const hot=j===9;
      if(hot && d>1.73) return;
      ctx.save();
      const thick=scale*(hot ? .107 : j===10||atoms[j]==='C' ? .135 : .094);
      const norm=thick/(Math.hypot(dx,dy)||1)/2;
      const g=ctx.createLinearGradient(a.x+dy*norm,a.y-dx*norm,a.x-dy*norm,a.y+dx*norm);
      g.addColorStop(0,hot?'#b15030':'#4e7975');
      g.addColorStop(.42,hot?'#ffad78':'#b5cec6');
      g.addColorStop(1,hot?'#b44824':'#446861');
      ctx.strokeStyle=g;ctx.lineWidth=thick;
      if(hot && d>1.19) {
        ctx.setLineDash([scale*.105,scale*.08]);ctx.globalAlpha*=clamp((1.78-d)*2.4,.22,1);
      }
      const len=Math.hypot(dx,dy)||1;
      const insetA=min(.43,a.r/len*.9),insetB=min(.43,b.r/len*.9);
      ctx.beginPath();ctx.moveTo(a.x+insetA*dx,a.y+insetA*dy);
      ctx.lineTo(b.x-insetB*dx,b.y-insetB*dy);ctx.stroke();
      ctx.restore();
    }
    const pieces=points.map((p,i)=>({depth:p.depth,draw:()=>ball(i)}));
    for(const [a,b] of bonds)pieces.push({depth:(points[a].depth+points[b].depth)/2-.08,draw:()=>bond(a,b)});
    pieces.sort((a,b)=>a.depth-b.depth).forEach(p=>p.draw());
  }
  // The cover and the large player share the same four tokens and timeline.
  // These are explanatory animation timings, not latency measurements.
  const times={decode:10000,correct:10000,chem:12000};
  // The four SDAR2 steps and scores follow the project's sampler example.
  // The beams illustrate a shared backbone pass. They are not measured activations.
  const commitTimes=[1920,2300,2680,3060];
  const baseScores=[.93,.48,.35,.26], finalScores=[.93,.94,.92,.91];
  const rayColors=['#3653ce','#1178de','#009cbd','#069787'];
  const tau=2*PI;
  const smooth=u=>{u=clamp(u);return u*u*(3-2*u)};
  function glowSprite(color) {
    const c=document.createElement('canvas');
    c.width=c.height=64;
    const pen=c.getContext('2d'), bloom=pen.createRadialGradient(32,32,0,32,32,32);
    bloom.addColorStop(0,'#ffffff');bloom.addColorStop(.14,color+'dc');
    bloom.addColorStop(.44,color+'48');bloom.addColorStop(1,color+'00');
    pen.fillStyle=bloom;pen.fillRect(0,0,64,64);return c;
  }
  const flares=rayColors.map(glowSprite);
  const grains=Array.from({length:264},(_,i)=>({
    lane:i%4,offset:rand(i+170),spin:tau*rand(i+341),
    speed:i%3+2,band:(rand(i+1399)-.5)*2,edge:rand(i+430),size:rand(i+784)
  }));
  // A gently twisting family of curves narrows near the centre and splits
  // into four readable paths. Text stays in the DOM at the output positions.
  function createField(box,expanded) {
    const screen=$('canvas',box),ctx=screen.getContext('2d');
    const slots=all('.beam-slot',box).map(node=>({
      text:$('.beam-word',node),score:$('small',node),node
    }));
    const sentence=all('.beam-sentence span',box);
    const layers=Array.from({length:4},()=>new Float32Array(65));
    const scales=new Float32Array(65);
    const hand={x:0,y:0,reach:0,target:0};
    let last=-1,w=0,h=0,end=0,pad=0,dpr=0;
    function measure(){
      w=box.clientWidth;h=box.clientHeight;
      if(!w||!h)return;
      dpr=min(2.5,max(devicePixelRatio,1.6));
      screen.width=round(w*dpr);screen.height=round(h*dpr);
      ctx.setTransform(screen.width/w,0,0,screen.height/h,0,0);
      const style=getComputedStyle(box);
      end=w*parseFloat(style.getPropertyValue('--end'))/100;
      pad=$('.beam-words',box).getBoundingClientRect().left-box.getBoundingClientRect().left-end;
    }
    function redraw() {
      measure();
      if(w&&h&&last>=0)draw(last,true,correcting,elapsed);
    }
    if('ResizeObserver' in window)new ResizeObserver(redraw).observe(box);
    else window.addEventListener('resize',redraw,{passive:true});
    const hit=box.closest('a')||box;
    hit.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'||still())return;
      const bounds=box.getBoundingClientRect();
      hand.x=e.clientX-bounds.left;hand.y=e.clientY-bounds.top;hand.target=1;
    },{passive:true});
    hit.addEventListener('pointerleave',()=>{hand.target=0});
    function glow(x,y,size,i,opacity) {
      ctx.globalAlpha=opacity;ctx.drawImage(flares[i],x-size,y-size,size*2,size*2);
    }
    function dot(x,y,r,color,opacity) {
      ctx.fillStyle=color;ctx.globalAlpha=opacity;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
    }
    const original=slots.map(s=>s.text.textContent);
    const revision=['Both','agents','works','together'];
    const phases=['draft','check','replace','done'];
    const setText=(el,s)=>{if(el.textContent!==s)el.textContent=s};
    let correcting=false, elapsed=0;
    function scene(ms,fix) {
      const p=ms/times.decode;
      const index=p<.18?0:p<.38?1:p<.635?2:3;
      const stage=phases[index];
      const tag=lang('SDAR · Concept','SDAR · 示意');
      if(!fix){
        if(correcting){
          slots.forEach((slot,i)=>setText(slot.text,original[i]));
          delete box.dataset.stage;delete box.dataset.mode;
          setText($('.beam-stamp',box),'SDAR2');
        }
        correcting=false;
        return;
      }
      correcting=true;
      if(box.dataset.mode!=='correct')box.dataset.mode='correct';
      setText($('.beam-stamp',box),tag);
      if(box.dataset.stage!==stage)box.dataset.stage=stage;
      slots.forEach((slot,i)=>setText(slot.text,i===2&&p>=.51?'work':revision[i]));
      const action=lang(['Draft','Check agreement','Revise one word','Agreement restored'][index],
        ['生成初稿','检查主谓一致','局部修正','主谓一致'][index]);
      if(expanded){
        setText($('.repair-stage',box),action);
        setText($('.repair-sentence',box),['Both agents works together.','Both agents works together.','Both agents […] together.','Both agents work together.'][index]);
        const items=all('.repair-line',viewer);
        items.forEach((row,i)=>{
          const focus=index===0?0:index<3?1:2;
          row.classList.toggle('current',i===focus);
          row.classList.toggle('upcoming',i>focus);
        });
      }else{
        setText($('.repair-outcome',box),index===0?lang('First draft','生成初稿'):index===1?lang('Check the verb','检查谓语动词'):index===2?'works  →  […]':'works  →  work');
      }
    }
    // A return pulse traces the one position being reconsidered. The other
    // three words stay anchored, and no confidence score is implied.
    function returnSignal(p,start,span,line,scale) {
      if(p<.19||p>.7)return;
      const u=clamp((p-.19)/.51), goingBack=u<.5;
      const at=.5+.5*cos(PI*u)**2;
      const color=goingBack?'#b76132':'#00796e';
      const value=x=>{
        const i=Math.min(63,Math.floor(x*64)), f=x*64-i;
        return line[i]+f*(line[i+1]-line[i]);
      };
      ctx.save();
      for(let i=0;i<=23;i++){
        const x=clamp(at+(goingBack?1:-1)*.17*(i/23),.5,1);
        dot(start+x*span,value(x),scale*(2.35-.065*i),color,(1-i/24)*.85);
      }
      const x=start+at*span,y=value(at);
      glow(x,y,18*scale,goingBack?0:3,.6);
      dot(x,y,4.4*scale,color,1);dot(x,y,2.2*scale,'white',1);
      ctx.restore();
    }
    function draw(ms,resize=false,fix=false,clock=ms/times.decode) {
      if(!w||!h||(!resize&&window.devicePixelRatio>dpr&&dpr<2.5))measure();
      if(!w||!h)return;
      last=ms;elapsed=clock;scene(ms,fix);
      if(!resize){
        if(still())hand.reach=hand.target=0;
        hand.reach+=(hand.target-hand.reach)*.14;
      }
      const f=clock,a=tau*f,progress=ms/times.decode;
      const size=min(h/224,w/510);
      const center=w*(expanded ? .163:.176), cy=h*.5;
      const scale=min(w*(expanded ? .515:.562)/600,h*.935/338);
      const start=center+scale*65,span=end-start;
      const bend=clamp(span/h,.57,1.18);
      const extent=t=>cy+h*(t-1.5)*.15;
      const focus=clamp((hand.y/h-.275)/.15,0,3);
      // Cache the centrelines so the particles, pulses and threads coincide.
      for(let j=0;j<=64;j++){
        const u=j/64, fall=1-smooth((u-.275)/.25), split=smooth((u-.475)/.50);
        const splay=sin(PI*u), fan=smooth(abs(u-.5)/.18);
        const q=(start+u*span-hand.x)/(.155*w);
        const deflect=hand.reach*clamp(1-q*q)*splay*.44;
        scales[j]=h*(.143*fall+.014+.047*sin(split*PI))*(1-smooth((u-.66)/.34))*(1-deflect);
        for(let k=0;k<4;k++){
          const drift=.108*cos((u*1.18+.13*k)*tau+a)*fall
            +.031*(fan*sin(2*a+8*u+k)+(1-fan)*.56*sin(2*a+8*u))*splay;
          const y=cy+h*(.121*(1.5-k)*fall+drift*bend+.15*(k-1.5)*split);
          layers[k][j]=y+deflect*(hand.y-y)*.64;
        }
      }
      ctx.clearRect(0,0,w,h);
      // The existing voxel block keeps its isometric view. Flight begins
      // near its loose face, fading the floor before it reaches the text.
      const phase=f<.76 ? 2.7+11.6*(1-cos(PI*f/.76))/2
        : 14.3-(expanded?3.8:11.6)*(1-cos(PI*(f-.76)/.24))/2;
      drawBlocks(ms===times.decode?10.5:phase);
      ctx.globalAlpha=1;
      ctx.drawImage(cube,center-282*scale,cy-181*scale,600*scale,338*scale);
      const strokeScale=clamp(size,.73,1.28);
      const waist=start+span*.5;
      // Thin crossing strands form a single, gently turning ribbon.
      for(let k=0;k<4;k++) {
        const fade=1-hand.reach*.38*clamp(abs(focus-k))*clamp((hand.x/w-.57)*5);
        const layer=layers[k], color=rayColors[k];
        const spectrum=ctx.createLinearGradient(start,0,end,0);
        spectrum.addColorStop(0,color+'00');spectrum.addColorStop(.19,color+'80');
        spectrum.addColorStop(.54,color+'b9');spectrum.addColorStop(1,color);
        ctx.strokeStyle=spectrum;
        for(let n=-5;n<=5;n++){
          ctx.beginPath();
          const offset=n*.19;
          for(let j=0;j<=64;j++){
            const u=j/64;
            const wave=sin(u*8.6+a*2+k*.8+offset)*.62+.45;
            const filigree=.16*sin(u*15-3*a+offset+1.2*k);
            const y=layer[j]+scales[j]*(wave+filigree)*offset;
            ctx.lineTo(start+u*span,y);
          }
          ctx.lineWidth=(n===0?1.4:.71)*strokeScale;
          ctx.globalAlpha=fade*(n===0 ? .96:.5-.035*abs(n));
          ctx.stroke();
          if(n===0){
            ctx.lineWidth=6*strokeScale;ctx.globalAlpha=.075*fade;ctx.stroke();
          }
        }
      }
      for(const p of grains){
        const u=(p.offset+p.speed*f)%1,k=p.lane;
        const j=u*64|0, lerp=u*64-j;
        const offset=(p.band+.34*cos(13*u+a*2+p.spin))*(1+p.edge*.73);
        const pos=layers[k][j]*(1-lerp)+layers[k][j+1]*lerp;
        const x=start+span*u, y=pos+scales[j]*offset;
        const strength=smooth(u/.20)*(1-smooth((u-.72)/.26));
        const radius=(.7+2.9*p.size**3*(1.4-u*1.25))*strokeScale;
        ctx.globalAlpha=(.45+.4*p.edge)*strength;
        ctx.fillStyle=rayColors[k];
        ctx.fillRect(x-radius/2,y-radius/2,radius,radius);
      }
      // Shared reading head, then a pulse arrives at each causal sample.
      const coreY=layers.reduce((y,l)=>y+l[32]/4,0);
      const pulse=(1+sin(a*4))*.5;
      // A soft bloom at the shared focus is narrower than the threads.
      ctx.save();
      ctx.translate(waist,coreY);ctx.scale(1,.24);
      glow(0,0,(42+pulse*21)*size,2,.59);
      ctx.restore();
      glow(waist,coreY,(19+pulse*7)*size,1,.76);
      dot(waist,coreY,(2.4+pulse)*size,'white',.94);
      for(let k=0;k<4;k++){
        const focused=fix&&k===2;
        const stamp=fix?(focused&&progress>=.51?6350:0):commitTimes[k];
        const layer=layers[k],hit=ms-stamp;
        const y=extent(k),color=focused&&progress>=.18&&progress<.51?'#c26530':rayColors[k];
        if(focused)returnSignal(progress,start,span,layer,strokeScale);
        const word=slots[k],lit=ms>=stamp&&(!focused||progress<.38||progress>=.635);
        let reveal=fix&&stamp===0?1:smooth((hit+95)/300);
        if(focused && progress<.51)reveal*=1-smooth((progress-.33)/.05);
        const alpha=expanded||f===1?1:fix?smooth(ms/450)*(1-smooth((ms-9300)/700)):1-smooth((ms-4730)/470);
        const seen=reveal*alpha;
        // Follow the original handoff times and keep a quieter flow afterward.
        for(let q=0;q<2;q++){
          const t=q===0?1+hit/1600:((f*3+.47-.042*k)%1+1)%1;
          if(t<.02||t>=1)continue;
          const power=(q===0?1:.68)*min(1,t*5,(1-t)*13);
          const point=s=>layer[Math.floor(s*64)]*(1-s*64%1)+layer[min(64,Math.floor(s*64)+1)]*(s*64%1);
          const x=start+span*t,v=point(t);
          ctx.beginPath();
          for(let j=0;j<=9;j++){
            const u=max(0,t-.1*(1-j/9));
            ctx.lineTo(start+span*u,point(u));
          }
          const tail=ctx.createLinearGradient(x-.1*span,0,x,0);
          tail.addColorStop(0,color+'00');tail.addColorStop(.87,color);tail.addColorStop(1,'white');
          ctx.strokeStyle=tail;ctx.lineWidth=2.2*strokeScale;ctx.globalAlpha=power;ctx.stroke();
          glow(x,v,11*strokeScale,k,.93*power);dot(x,v,1.68*strokeScale,'#fff',power);
        }
        const echo=ms>3500?clamp(1-abs(((3*f+.47-.042*k+.5)%1)-.5)*12):0;
        const bloom=max(.48*echo,clamp(1-abs(hit)/425)),hot=hand.reach*clamp(1-abs(focus-k))*clamp((hand.x/w-.56)*6);
        const radius=(3.6+bloom*1.3+hot)*strokeScale;
        glow(end,y,(14+8*bloom+4*hot)*strokeScale,k,.48+.42*bloom);
        dot(end,y,radius+1.8*strokeScale,'white',1);
        dot(end,y,radius,color,1);
        if(!lit)dot(end,y,radius*.56,'white',1);
        if(stamp>0&&hit>=0&&hit<670){
          ctx.beginPath();ctx.arc(end,y,(6+hit/49)*strokeScale,0,tau);
          ctx.globalAlpha=.7*(1-hit/670);ctx.lineWidth=1.6*strokeScale;ctx.strokeStyle=color;ctx.stroke();
        }
        // Unresolved slots shimmer as a sparse matrix of mask fragments.
        const x0=end+pad;
        const pitch=clamp(size*4.6,3.2,5.1);
        const cols=round([13,9,5,12][k]*clamp((w-x0)/(pitch*16),.7,1));
        if(seen<1)for(let j=0;j<cols*3;j++){
          const col=j%cols;
          const delta=clamp((col/cols-seen)*7+1);
          if(!delta)continue;
          const n=rand(1303+k*617+j);
          const wave=.5+.5*sin(a*5+n*15+col*.3);
          const edge=pitch*(.4+.41*wave);
          ctx.globalAlpha=(.23+wave*.6)*(1-seen)*delta;ctx.fillStyle=color;
          ctx.fillRect(x0+pitch*col,y+pitch*(Math.floor(j/cols)-1)-edge/2+(n-.5)*pitch*delta,edge,edge);
        }
        if(word.last!==seen){
          word.text.style.clipPath=seen===1?'none':'inset(0 '+((1-seen)*100).toFixed(2)+'% 0 0)';
          word.text.style.opacity=seen===1?'1':String(min(1,seen*2.5));
          word.last=seen;
        }
        word.node.classList.toggle('resolved',lit);
        if(expanded&&!fix){
          sentence[k].classList.toggle('resolved',lit);
          const base=baseScores[k]*smooth((ms-1480)/450);
          const score=base+(finalScores[k]-base)*smooth((hit+180)/205);
          const str=ms<1480?'–':round(score*100)+'%';
          if(word.score.textContent!==str)word.score.textContent=str;
        }
      }
      ctx.globalAlpha=1;
    }
    return draw;
  }

  function timeline(scope) {
    const rows=all('.decoder',scope).map((box,k)=>({
      count:$('.passes',box),
      words:all('.token',box),
      bars:all('.pass-line i',box),
      committed:k ? commitTimes : [1940,4760,7440,7440],
      starts:k ? [350] : [350,3180,5980],
      ends:k ? [3060] : [1940,4760,7440]
    }));
    return ms=>rows.forEach(({count,words,bars,committed,starts,ends})=>{
      const n=starts.filter(t=>ms>=t).length;
      const label=lang(n+(n===1?' pass':' passes'),n+' 次前向计算');
      if(count.textContent!==label) count.textContent=label;
      words.forEach((token,i)=>token.classList.toggle('known',ms>=committed[i]));
      starts.forEach((start,i)=>{
        const u=clamp((ms-start)/(ends[i]-start));
        bars[i].style.setProperty('--p',(100*u).toFixed(1)+'%');
      });
    });
  }
  // Each project has an independent clock. The large player starts on the
  // exact frame shown on the selected project, even when that card is paused.
  const decodeCard=$('.live-decoding'), chemCard=$('.live-chemistry');
  const paintCover=createField($('.mini-board'),false);
  function decodingFrame(card) {
    const poster=card.time===11200;
    card.correction=!poster&&card.time>=5200;
    const position=poster?1:card.correction?(card.time-5200)/6000:card.time/times.decode;
    paintCover(position*times.decode,false,card.correction,card.time/11200);
    return position;
  }
  // The chemistry study shares playback preferences and visibility with the decoder.
  const study=createStudy();
  const cards=[
    {link:decodeCard, paint:decodingFrame, start:800, stillTime:11200,
      play:['Play decoding and self-correction','播放并行解码与自我纠错'], pause:['Pause decoding and self-correction','暂停并行解码与自我纠错']},
    {link:chemCard, paint:study.paintMini, start:400, stillTime:7900,
      play:['Play the AI agent workflow','播放多智能体演示'], pause:['Pause the AI agent workflow','暂停多智能体演示']}
  ];
  const paused=card=>card.manual===null?still():card.manual;
  let coverFrame=0;
  function tickCovers(t) {
    for(const card of cards) {
      if(!card.running)continue;
      if(card.previous===null)card.previous=t;
      const dt=t-card.previous;
      if(dt<32)continue;
      card.previous=t;
      card.time=(card.time+min(dt,100))%card.duration;
      card.position=card.paint(card);
    }
    coverFrame=requestAnimationFrame(tickCovers);
  }
  function syncCovers() {
    const visible=!document.hidden&&!$('dialog[open]');
    for(const card of cards) {
      const stopped=paused(card);
      const title=lang(...(stopped?card.play:card.pause));
      card.button.classList.toggle('paused',stopped);
      card.button.setAttribute('aria-label',title);
      card.button.title=title;
      card.running=visible&&card.inView&&!stopped;
      if(!card.running)card.previous=null;
    }
    if(cards.some(card=>card.running)) {
      if(!coverFrame)coverFrame=requestAnimationFrame(tickCovers);
    } else {
      cancelAnimationFrame(coverFrame);
      coverFrame=0;
    }
  }
  function preferenceChanged() {
    for(const card of cards){
      card.manual=null;
      card.time=still()?card.stillTime:card.start;
      card.position=card.paint(card);
    }
    syncCovers();
  }
  const visibility='IntersectionObserver' in window?new IntersectionObserver(entries=>{
    for(const entry of entries) {
      const card=cards.find(c=>c.link===entry.target);
      card.inView=entry.isIntersecting&&entry.intersectionRatio>=.12;
    }
    syncCovers();
  },{threshold:[0,.12]}):null;
  for(const card of cards) {
    card.button=$('.cover-play',card.link.parentElement);
    card.duration=card.link===chemCard?27000:11200;
    card.previous=null;
    card.inView=!visibility;
    card.button.addEventListener('click',()=>{
      card.manual=!paused(card);
      syncCovers();
    });
    if(visibility)visibility.observe(card.link);
  }
  const dialogObserver=new MutationObserver(syncCovers);
  all('dialog').forEach(dialog=>dialogObserver.observe(dialog,{attributes:true,attributeFilter:['open']}));
  document.addEventListener('visibilitychange',syncCovers);
  if(reduced.addEventListener)reduced.addEventListener('change',preferenceChanged);
  new MutationObserver(()=>{decodingFrame(cards[0]);cards[1].paint(cards[1]);syncCovers()}).observe(root,{attributeFilter:['lang']});
  let globalPaused=root.classList.contains('still');
  new MutationObserver(()=>{
    const state=root.classList.contains('still');
    if(globalPaused!==state){globalPaused=state;preferenceChanged()}
  }).observe(root,{attributeFilter:['class']});
  preferenceChanged();
  study.start();

  if(!viewer.showModal) return;
  const panels=all('[data-panel]',viewer);
  const switches=all('[data-switch]',viewer);
  const video=$('video',viewer);
  const controls=$('.play-controls',viewer), play=$('.playback',controls);
  const speed=$('.speed',controls), scrub=$('input',controls), clock=$('.run-time',controls);
  const paintDialog=timeline(viewer);
  const paintExpanded=createField($('.beam-large',viewer),true);
  const source=$('.demo-source',viewer);
  const details=$('.detail',viewer);
  const labels=all('.jump-point button',viewer);
  const graph=$('.energy-chart',viewer);
  let active='decode', progress=0, rate=1, frame=0, previous=0;
  const paintEnergy=energyGraph(graph);
  function renderChem() {
    const sample=reactionAt(progress),index=round(sample.position);
    drawScene(structure,sample,camera.yaw,camera.pitch);
    $('#energy-val').textContent=energyText(sample.energy);
    paintEnergy(sample);
    labels.forEach(b=>b.setAttribute('aria-pressed',String(index===Number(b.dataset.step))));
    details.textContent=lang('SDAR2 · L1 reaction path','SDAR2 · L1 反应路径')+' · '+(index+1)+' / '+frames.length;
  }
  function renderDecode() {
    const fix=active==='correct';
    paintExpanded(progress*times.decode,false,fix);
    if(fix){
      details.textContent=lang('Illustrative example · Not a recorded model output','原理示意 · 非模型实测输出');
      return;
    }
    paintDialog(progress*times.decode);
    details.textContent=lang('Illustration only · Animation time','原理示例 · 时间为动画时长');
  }
  function adjustSize() {
    if(!viewer.open||active!=='chem')return;
    const ratio=min(2,window.devicePixelRatio||1.5);
    const w=round(structure.clientWidth*ratio),h=round(structure.clientHeight*ratio);
    if(w>1&&h>1&&(structure.width!==w||structure.height!==h)) {
      structure.width=w; structure.height=h;
    }
    renderChem();
  }
  function resetView(){camera=initialCamera();renderChem()}
  $('.reset-view',viewer).addEventListener('click',resetView);
  let drag;
  structure.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    structure.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,...camera};
  });
  structure.addEventListener('pointermove',e=>{
    if(!drag||!structure.hasPointerCapture(e.pointerId))return;
    camera.yaw=drag.yaw+(e.clientX-drag.x)*.013;
    camera.pitch=drag.pitch+(e.clientY-drag.y)*.013;
    renderChem();
  });
  structure.addEventListener('lostpointercapture',()=>{drag=null});
  structure.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home')resetView();
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')camera.yaw+=e.key==='ArrowLeft'?-.16:.16;
    if(e.key==='ArrowUp'||e.key==='ArrowDown')camera.pitch+=e.key==='ArrowUp'?-.16:.16;
    renderChem();
  });
  if('ResizeObserver' in window)new ResizeObserver(adjustSize).observe(structure);
  window.addEventListener('resize',adjustSize,{passive:true});

  const format=ms=>'0:'+String(Math.floor(ms/1000)).padStart(2,'0');
  function showFrame(t) {
    progress=clamp(t);
    scrub.value=round(progress*1000);
    clock.textContent=format(progress*times[active])+' / '+format(times[active]);
    scrub.setAttribute('aria-valuetext',clock.textContent);
    if(active==='chem')renderChem();
    else renderDecode();
  }
  function playbackLabel() {
    const text=frame?lang('Pause','暂停'):progress===1?lang('Replay','重新播放'):lang('Play','播放');
    play.classList.toggle('playing',!!frame);
    play.setAttribute('aria-label',text);
    play.title=text;
  }
  function pause() {
    cancelAnimationFrame(frame);frame=0;previous=0;
    playbackLabel();
  }
  function run() {
    if(frame||active==='robot')return;
    if(progress>=1)showFrame(0);
    function tick(t) {
      if(!viewer.open||document.hidden){pause();return}
      const dt=previous?min(80,t-previous):0;
      previous=t;
      showFrame(progress+dt*rate/times[active]);
      if(progress>=1)pause();
      else frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    playbackLabel();
  }
  play.addEventListener('click',()=>frame?pause():run());
  speed.addEventListener('click',()=>{
    rate = rate===1 ? 1.5 : rate===1.5 ? .5 : 1;
    speed.textContent=rate+'×';
  });
  scrub.addEventListener('input',()=>{showFrame(Number(scrub.value)/1000);pause()});
  labels.forEach(b=>b.addEventListener('click',()=>{showFrame(Number(b.dataset.step)/(frames.length-1));pause()}));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && viewer.open){pause();video.pause()}
  });
  if(reduced.addEventListener)reduced.addEventListener('change',()=>{if(reduced.matches)pause()});
  video.addEventListener('error',()=>{if(video.hasAttribute('src'))$('.media-error',viewer).hidden=false});
  function stopMedia() {
    pause();
    if(video.hasAttribute('src')){
      video.pause();video.removeAttribute('src');video.load();
    }
  }
  function select(name,card=null) {
    stopMedia();
    if(card&&card.correction)name='correct';
    active=name;rate=1;speed.textContent='1×';
    const robot=active==='robot';
    const fix=name==='correct';
    viewer.classList.toggle('repairing',fix);
    $('[data-panel=decode]',viewer).setAttribute('aria-labelledby',fix?'repair-title':'decode-title');
    panels.forEach(p=>p.hidden=p.dataset.panel!==(fix?'decode':active));
    switches.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.switch===active)));
    source.hidden=fix;
    if(!fix)source.href=switches.find(b=>b.dataset.switch===name).dataset.source;
    controls.hidden=robot;
    viewer.scrollTop=0;
    if(robot) {
      $('.media-error',viewer).hidden=true;
      details.textContent=lang('SDAR2-VLA · Recorded trials','SDAR2-VLA · 试验录像');
      video.src=video.dataset.file;
      video.preload='metadata';
      if(!still())video.play().catch(()=>{ /* Native controls remain available. */ });
    } else {
      if(name==='chem') {camera=card?{...card.pose}:initialCamera();adjustSize()}
      const start=still()?(name==='chem'?saddle/finalIndex:1):0;
      showFrame(card?card.position:start);
      playbackLabel();
      if(card ? !paused(card) : !still())run();
    }
  }
  all('[data-demo]').forEach(link=>{
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      viewer.showModal();
      select(link.dataset.demo,cards.find(c=>c.link===link));
    });
  });
  function correctionLink(){
    if(location.hash==='#sdar-correction'&&!$('dialog[open]')){viewer.showModal();select('correct')}
  }
  window.addEventListener('hashchange',correctionLink);
  correctionLink();
  switches.forEach(b=>b.addEventListener('click',()=>{if(active!==b.dataset.switch)select(b.dataset.switch)}));
  viewer.addEventListener('close',stopMedia);
  $('.demo-exit',viewer).addEventListener('click',()=>viewer.close());
  viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()});

  function createStudy() {
    // A ball-and-stick projection of the original SDAR2 geometries. Only
    // interpolate between adjacent frames of the same trajectory and ligand.
    const {aldol,nickel,gaps}=JSON.parse($('#lab-data').textContent);
    const distance=(xyz,a,b)=>Math.hypot(...xyz[a].map((v,i)=>v-xyz[b][i]));
    function between(series,position) {
      const i=Math.floor(position), u=position-i, next=series[i+1];
      return !u||!next?series[i]:series[i].map((p,j)=>p.map((v,k)=>v+u*(next[j][k]-v)));
    }
    const hues={
      C:['#30796f','#113936',.372], N:['#437acb','#193361',.38],
      O:['#e75e44','#862c1d',.375], H:['#f8fcf9','#92a9a6',.213],
      Hstar:['#ff9927','#b54a0d',.30], Ni:['#26947c','#115143',.51],
      Me:['#18a59a','#0b5750',.378], Br:['#b85b3b','#702f22',.472]
    };
    const TWO=2*PI;
    const beads={};
    // Small off-screen sprites keep the lighting consistent and inexpensive.
    function bead(key) {
      if(beads[key])return beads[key];
      const [base,dark]=hues[key];
      const img=beads[key]=document.createElement('canvas');
      img.width=img.height=96;
      const c=img.getContext('2d');
      const grad=c.createRadialGradient(32,29,1,50,51,48);
      grad.addColorStop(0,'white');grad.addColorStop(.19,base);
      grad.addColorStop(.60,dark);grad.addColorStop(.85,dark);grad.addColorStop(1,base);
      if(key==='H'){
        grad.addColorStop(.3,'#f2faf7');grad.addColorStop(.6,'#dae3df');
      }
      c.beginPath();c.arc(48,48,47,0,TWO);c.fillStyle=grad;c.fill();
      const shade=c.createLinearGradient(28,0,59,83);
      shade.addColorStop(0,'#ffffff50');shade.addColorStop(.77,base+'47');shade.addColorStop(1,'#12252128');
      c.fillStyle=shade;c.fill();
      const light=c.createRadialGradient(30,24,1,31,26,19);
      light.addColorStop(0,'#ffffffec');light.addColorStop(1,'#ffffff00');
      c.fillStyle=light;c.fill();
      return img;
    }
    function paintMolecule(canvas,sample,turn,compact) {
      const {model,xyz,t,ni,phase}=sample;
      const ctx=canvas.getContext('2d');
      const dpr=min(2.5,max(1.5,window.devicePixelRatio||1));
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      if(canvas.width!==round(w*dpr)||canvas.height!==round(h*dpr)){
        canvas.width=round(w*dpr);canvas.height=round(h*dpr);
      }
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      const tilt=turn.y+(ni?-.43:.86)+.16*sin(TWO*t);
      const yaw=turn.x+(ni?-.26:.02)+(ni ? .46:.39)*sin(TWO*t-.63);
      const ax=cos(yaw),bx=sin(yaw),ay=cos(tilt),by=sin(tilt);
      const points=xyz.map(([x,y,z],i)=>{
        const depth=z*ax-x*bx;
        const raw=model.atoms[i];
        const key=(ni?raw==='H*':i===31)?'Hstar':raw;
        const r=hues[key][2]*(compact?1.06:1);
        return {x:x*ax+z*bx, y:-y*ay+depth*by, z:y*by+depth*ay, key,r};
      });
      // A stable fit even when the visitor turns the entire molecule on its side.
      const limits=k=>[min(...points.map(p=>p[k]-p.r)),max(...points.map(p=>p[k]+p.r))];
      const [l,r]=limits('x'),[top,b]=limits('y');
      const scale=min((w-9)/(r-l),(h-10)/(b-top),w/(ni?9.8:13.05),h/(ni?7.6:8.55));
      for(const q of points) {
        q.x=w/2+(q.x-(r+l)/2)*scale;q.y=h/2+(q.y-(b+top)/2)*scale;
        q.r*=scale*(1+.026*q.z);
      }
      const circle=(p,s,fill,stroke)=>{
        ctx.beginPath();ctx.arc(p.x,p.y,s,0,TWO);ctx.fillStyle=fill;ctx.fill();
        if(stroke){ctx.lineWidth=1;ctx.strokeStyle=stroke;ctx.stroke()}
      };
      const marked=ni?(phase===1?[4,5]:[0,2]):[2,3,31];
      const targets=ni?(phase===1?[[4,5]]:[[0,2],[0,1]]):[[2,3],[4,31],[20,31]];
      for(const k of marked) {
        const p=points[k],radius=p.r+scale*(.19+.08*sin(TWO*4*t));
        circle(p,radius,'#e584292b','#d66c286b');
      }
      const pieces=points.map(p=>({z:p.z,draw:()=>{
        ctx.drawImage(bead(p.key),p.x-p.r,p.y-p.r,p.r*2,p.r*2);
      }}));
      function bond(i,j,active) {
        const a=points[i],b=points[j];
        const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||.1;
        const radius=active ? .115:(a.key==='H'||b.key==='H') ? .067:.101;
        const thick=scale*radius;
        const loose=active&&!ni&&distance(xyz,i,j)>(i===2?1.74:1.22);
        const midX=(a.x+b.x)/2,midY=(a.y+b.y)/2;
        for(const [p,sign] of [[a,1],[b,-1]]) {
          const f=min(p.r/len*.77,.48)*sign;
          pieces.push({z:(p.z*3+(p===a?b:a).z)/4-.14,draw:()=>{
            ctx.lineCap='round';ctx.lineWidth=thick*(loose?1.24:2);
            const u=dy/len*thick, v=-dx/len*thick;
            const g=ctx.createLinearGradient(midX-u,midY-v,midX+u,midY+v);
            const key=active?'Hstar':p.key;
            g.addColorStop(0,hues[key][1]);g.addColorStop(.39,active?'#ffce6d':'#d3e1dc');
            g.addColorStop(.98,hues[key][1]);ctx.strokeStyle=loose?'#ce6426':g;
            if(loose)ctx.setLineDash([max(1,scale*.09),max(2,scale*.21)]);
            ctx.beginPath();ctx.moveTo(p.x+dx*f,p.y+dy*f);ctx.lineTo(midX,midY);ctx.stroke();
            if(loose)ctx.setLineDash([]);
          }});
        }
      }
      for (const [i,j] of model.bonds) {
        if(!targets.some(e=>e[0]===i&&e[1]===j))bond(i,j,false);
      }
      for (const [i,j] of targets)bond(i,j,true);
      pieces.sort((a,b)=>a.z-b.z).forEach(q=>q.draw());
      if(ni&&phase>=2) {
        const [a,b,c]=points;
        const angle=p=>Math.atan2(p.y-a.y,p.x-a.x),start=angle(b);
        const delta=(angle(c)-start+3*PI)%TWO-PI;
        ctx.beginPath();ctx.arc(a.x,a.y,scale*.88,start,start+delta,delta<0);
        ctx.strokeStyle='#bb5723';ctx.lineWidth=1.6;ctx.stroke();
      }
      // Lead lines label real atom indices without obscuring the reaction centre.
      if(!compact&&turn.x===0&&turn.y===0) {
        const captions=ni?[[0,'Ni',-1],[1,'Br',-1],[2,'H',1]]:[[2,'C3',-1],[3,'C4',-1],[31,'H32',1]];
        const used=[];
        for(const [k,label,side] of captions) {
          const p=points[k];
          let best=null;
          for(let n=0;n<24;n++) {
            const angle=PI*2*n/24;
            const x=p.x+cos(angle)*min(58,scale*2.15),y=p.y+sin(angle)*min(52,scale*1.9);
            if(x<17||x>w-17||y<12||y>h-12)continue;
            const margin=min(...points.map(q=>Math.hypot(q.x-x,q.y-y)-q.r),...used.map(q=>Math.hypot(q.x-x,q.y-y)-25));
            const score=min(margin,19)+side*cos(angle)*3;
            if(!best||score>best.score)best={x,y,score};
          }
          if(!best || best.score<8)continue;
          const {x,y}=best;
          used.push(best);
          ctx.lineWidth=1;ctx.strokeStyle='#256754ac';
          ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(x,y);ctx.stroke();
          ctx.fillStyle='#fffffff0';ctx.beginPath();ctx.roundRect(x-15,y-9,30,18,5);ctx.fill();
          ctx.fillStyle='#104538';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 11px -apple-system, sans-serif';
          ctx.fillText(label,x,y+.5);
        }
      }
    }

    const lab=$('#mechanism');
    const find=s=>$(s,lab);
    const stageButtons=all('.lab-step',lab);
    const caseButtons=all('[data-case]',lab);
    const drawSmall=$('canvas',chemCard),drawLarge=find('canvas');
    const playLab=find('.lab-play'),seek=find('input'),tempo=find('.lab-speed');
    const steps=[0,4000,10000,20000,24000];
    const stops=[1800,8610,15000,21800];
    const cycle=24000;
    const targets={A:['2.4','2.7','3.0','3.3','3.6'],B:['0°','8°','16°','24°','32°'],C:['90°','100°','110°','120°','130°']};
    const maxE={A:40,B:1.6,C:12};
    const message=(el,s)=>{if(el.textContent!==s)el.textContent=s};
    const phaseAt=ms=>ms<4000?0:ms<10000?1:ms<20000?2:3;
    const phaseTime=(ms,k)=>(ms-steps[k])/(steps[k+1]-steps[k]);
    const resting=()=>({x:0,y:0});
    let turn=resting(),caseNo=0,ms=0,rateLab=1,rafLab=0,previousLab=null;
    let miniKey='',stageKey='',plotKey='',pointKey='',caseKey='';
    const smallKey=()=>root.lang+':'+caseNo;
    function narrative(ni) {
      if(ni===2)return opvScript;
      return ni?[
        ['Planner','规划智能体','3 hypotheses','3 种假设','Ligand models','配体建模',
         'Moving two methyl groups shifts coupling from the chain end to the benzylic carbon. Test electronic effects, ring twisting and crowding around nickel with four ligands.',
         '移动两个甲基，偶联位点就从链端转向苄位。规划智能体提出电子效应、环间扭转和镍中心位阻三种解释，并选取四种配体做对照。'],
        ['Chemist','计算智能体','GFN2-xTB','GFN2-xTB','Test torsion','比较环间扭转',
         'Fix one coordinate at a time and relax the rest. The ortho ligand costs the most to twist at 24° but the least at 32°. Torsion alone gives an inconsistent ranking.',
         '调用 xTB 固定一个坐标并优化其余自由度。扭转至 24° 时，邻位配体的能量代价最高，到 32° 却最低。扭转能的排序并不稳定。'],
        ['Verifier','验证智能体','60 scan points','60 个扫描点','Check the scans','复核并补齐数据',
         'A researcher flagged structural errors and missing points. SDAR2 rebuilt the models and completed all 60 points. The ortho ligand bends most easily at every target from 100° to 130°.',
         '研究者指出结构错误和缺失点后，SDAR2 重建模型并补齐 60 个扫描点。在 100° 到 130° 的四个目标角度，邻位配体的弯曲能始终最低。'],
        ['Reviewer','评估智能体','Ligand screening','配体筛选','Next hypothesis','下一轮假设',
         'At 130°, bending costs 5.30 kcal/mol for the ortho ligand versus 11.73 for the controls on average. This suggests a screening criterion. The gas-phase model leaves the full mechanism open.',
         '在 130°，邻位配体的弯曲能为 5.30 kcal/mol，对照组均值为 11.73。可据此优先测试低弯曲能配体。气相模型提供了筛选线索，完整机理仍待验证。']
      ]:[
        ['Planner','规划智能体','3 hypotheses','3 种假设','Reaction planning','规划反应路径',
         'Three hypotheses guide the search. The key test is whether C3–C4 bond formation and proton transfer from N21 to O5 share one transition state or require an intermediate.',
         '从三种假设出发，重点检验 C3–C4 成键与质子从 N21 向 O5 转移是否经过同一过渡态，还是需要中间体。'],
        ['Chemist','计算智能体','xTB · Gaussian','xTB · Gaussian','Find a saddle point','定位一阶鞍点',
         'After initial structure screening with xTB, Gaussian locates a saddle point with one imaginary frequency at −373.8 cm⁻¹. Its vibrational mode identifies the motion to check.',
         '用 xTB 初筛构型后，调用 Gaussian 优化过渡态并计算频率。该鞍点仅有一个虚频（−373.8 cm⁻¹），对应的振动模式提示了需要追踪的原子运动。'],
        ['Verifier','验证智能体','Bidirectional IRC','双向 IRC','Verify the endpoints','验证反应路径两端',
         'Follow the intrinsic reaction coordinate from the saddle point in both directions. The paths reach the expected reactant and product. The replay runs from reactant to product.',
         '调用 Gaussian 从鞍点沿内禀反应坐标（IRC）向两侧追踪，分别到达预期的反应物和产物。这里按反应物、过渡态、产物的顺序回放。'],
        ['Reviewer','评估智能体','RDKit · CIP','RDKit · 构型','Check stereochemistry','核对立体构型',
         'RDKit checks the product stereochemistry. The frequency and endpoint tests support a one-step pathway for this model. Its computed free-energy barrier is 7.87 kcal/mol.',
         '用 RDKit 核对产物的立体构型。虚频与两端结构共同支持这条一步反应路径，计算得到的活化自由能为 7.87 kcal/mol。']
      ];
    }
    // The stage timings are editorial. The IRC and control scans retain the
    // measured order, values and atom indices. No chemistry runs in the browser.
    function sampleAt(ni,time) {
      const phase=phaseAt(time),u=phaseTime(time,phase),t=time/cycle;
      if(ni===2)return {phase,ni,u,t};
      if (ni) {
        const scan=['A','B','C','C'][phase];
        const model=nickel[3],path=model[scan];
        // Dwell on each measured scan point and ease into the next one.
        const cursor=clamp(u*4,0,4), j=Math.floor(cursor);
        const travel=clamp((cursor-j-.26)/.48);
        const index=phase===3?4:j+travel*travel*(3-2*travel);
        const i=Math.floor(index);
        const f=index-i;
        const xyz=f?path[i].xyz.map((q,k)=>q.map((v,j)=>v+(path[i+1].xyz[k][j]-v)*f)):path[i].xyz;
        return {model,xyz,t,phase,u,ni,scan,index,mark:index/4};
      }
      const index=phase===0?0:phase===1?44:phase===2?88*u:88;
      let xyz;
      if(phase===1) {
        if(u<.52)xyz=between(aldol.opt,(aldol.opt.length-1)*u/.52);
        else {
          const motion=sin(TWO*(u-.52)/.48*3)*.57;
          xyz=aldol.xyz[44].map((q,i)=>q.map((v,k)=>v+aldol.mode[i][k]*motion));
        }
      } else xyz=between(aldol.xyz,index);
      return {model:aldol,xyz,t,phase,u,ni,scan:'IRC',index,mark:index/88};
    }
    function series(scan) {
      return scan==='IRC'?[aldol.energy]:nickel.map(ligand=>ligand[scan].map(f=>f.energy));
    }
    const pointAt=(values,index)=>{
      const i=Math.floor(index);
      return values[i]+((values[i+1]??values[i])-values[i])*(index-i);
    };
    // Shared scales and cursor position for the card sparkline and the full plot.
    function plot(svg,scan,compact) {
      const data=series(scan),irc=scan==='IRC',limit=irc?12:maxE[scan];
      const x0=compact?4:35, x1=compact?70:287, y0=compact?4:13, y1=compact?33:129;
      const x=f=>x0+(x1-x0)*f;
      const y=v=>irc?y0-(y1-y0)*v/limit:y1-(y1-y0)*v/limit;
      const pair=(a,b)=>a.toFixed(2)+','+b.toFixed(2);
      let html='';
      if(!compact)for(let i=0;i<=4;i++){
        const n=limit*i/4*(irc?-1:1);
        html+='<path d="M'+x0+' '+y(n)+'H'+x1+'" stroke="#d8e2db" stroke-dasharray="3 4"/>';
        html+='<text x="26" y="'+(y(n)+4)+'" text-anchor="end">'+Number(n.toFixed(1))+'</text>';
      }
      const last=data.at(-1),ink='#087870',uid=compact?'mini-fill':'lab-fill';
      const line=arr=>'M'+arr.map((v,i)=>pair(x(i/(arr.length-1)),y(v))).join(' L');
      html+='<defs><linearGradient id="'+uid+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#52b0a2" stop-opacity=".27"/><stop offset="1" stop-color="#52b0a2" stop-opacity=".03"/></linearGradient></defs>';
      html+='<path d="'+line(last)+'V'+y1+'H'+x0+'Z" fill="url(#'+uid+')"/>';
      for(const values of data) {
        const chosen=values===last;
        html+='<path d="'+line(values)+'" fill="none" stroke="'+(chosen?ink:'#5875a1')+'" opacity="'+(chosen?1:.65)+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(chosen?(compact?2:2.9):(compact?1:1.5))+'"/>';
        if(!compact)values.forEach((v,i)=>{
          if(!irc||i%44===0)html+='<circle cx="'+x(i/(values.length-1))+'" cy="'+y(v)+'" r="'+(chosen?3.6:2.6)+'" stroke="'+(chosen?ink:'#526f9b')+'" fill="white" stroke-width="1.6"/>';
        });
      }
      svg.innerHTML=html+'<path class="lab-cross" stroke="'+ink+'" stroke-dasharray="3 3"/><g class="lab-dot"><circle r="'+(compact?5:10)+'" fill="#1a936c36"/><circle r="'+(compact?2.9:5)+'" fill="#198578" stroke="white" stroke-width="1.7"/></g>';
      const dot=$('.lab-dot',svg),lineEl=$('.lab-cross',svg);
      return index=>{
        const cx=x(index/(last.length-1)),cy=y(pointAt(last,index));
        dot.setAttribute('transform','translate('+pair(cx,cy)+')');
        lineEl.setAttribute('d','M'+pair(cx,cy)+'V'+y1);
      };
    }
    let largePlot;
    // The donor and acceptor glyphs identify structural motifs. Coordinates
    // here are graphic layout, independent of the L3 and L4 trajectories.
    const cage=(()=>{
      const phi=(1+Math.sqrt(5))/2, v=[], points=[], edges=[];
      for(const a of [-1,1])for(const b of [-phi,phi])v.push([0,a,b],[a,b,0],[b,0,a]);
      for(const p of v)for(const q of v)if(p!==q&&distance([p,q],0,1)<2.01)points.push(p.map((x,k)=>(2*x+q[k])/3));
      for(let i=0;i<points.length;i++)for(let j=0;j<i;j++)if(distance(points,i,j)<.68)edges.push([i,j]);
      return {points,edges};
    })();
    function showPair(ctx,t,angle,tilt,bead,path,glow) {
      const fall=smooth((t-.16)/.20),r=1-.42*fall;
      ctx.save();
      ctx.globalAlpha=1-smooth((t-.235)/.125);
      ctx.translate((-49+20*fall),-6+4*sin(34*t));
      ctx.rotate(-.33+.1*cos(19*t)+.15*angle);
      ctx.scale(r,r);
      const ink='#136659',sulfur='#dd9946';
      for(let i=0;i<4;i++){
        const x=(i-1.5)*29;
        const pts=Array.from({length:5},(_,j)=>{
          const a=j*TWO/5-PI/2;
          return [x+12.3*cos(a),12.3*sin(a)*(i%2?1:-1)];
        });
        path(pts,'#c6ece2',ink,1.85);
        const s=i%2?1:-1;
        const tail=[pts[2],...[1,2,3,4,5,6].map(j=>[pts[2][0]+(j%2?4:-2),pts[2][1]+s*j*6.8])];
        path(tail,null,'#3a9286',1.8);
        for(const v of tail.slice(1))bead(v,1.85,'#3c9588');
        if(i<3)path([pts[1],[x+29-11.7,s*3.8]],null,ink,2.2);
        pts.forEach((p,j)=>{bead(p,j?3.6:4.6,j?ink:sulfur);bead([p[0]-.8,p[1]-1],1.35,j?'#7fccba':'#feebae')});
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha=1-smooth((t-.245)/.115);
      ctx.translate(73-43*fall,3+5*cos(t*28));ctx.scale(r,r);
      const spin=angle+t*7;
      const verts=cage.points.map(([x,y,z])=>{
        const d=z*cos(spin)-x*sin(spin);
        return [(x*cos(spin)+z*sin(spin))*24,(y*cos(tilt)+d*sin(tilt))*24,d*cos(tilt)-y*sin(tilt)];
      });
      const shell=ctx.createRadialGradient(-12,-20,4,0,0,42);
      shell.addColorStop(0,'#ffefc8');shell.addColorStop(.58,'#e7bc79');shell.addColorStop(1,'#ab6a36');
      bead([0,0],39.5,shell);
      for(const [i,j] of cage.edges){
        const depth=verts[i][2]+verts[j][2];
        path([verts[i],verts[j]],null,depth<0?'#94542847':'#92572e',depth<0 ? .98:1.7);
      }
      for(const p of verts){
        if(p[2]<-.2)continue;
        bead(p,3.35,'#824e26');bead([p[0]-.5,p[1]-.7],2.7,'#f2b452');bead([p[0]-1.2,p[1]-1.5],1.38,'#ffedbc');
      }
      ctx.restore();
      if(fall>0)glow([5,0],35*sin(fall*PI),'#5eecb6');
    }
    // Isometric illustration of an organic solar-cell stack. The active layer
    // is schematic. No computed geometry, spectrum or yield is implied.
    function paintSolar(canvas,s,turn) {
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const dpr=clamp(window.devicePixelRatio||1,1.6,2.5);
      if(canvas.width!==round(w*dpr)||canvas.height!==round(h*dpr)){
        canvas.width=round(w*dpr);canvas.height=round(h*dpr);
      }
      const ctx=canvas.getContext('2d');
      const t=s.t,angle=.66+.15*sin(t*TWO-.6)+turn.x;
      const tilt=clamp(.36+.04*cos(t*TWO)+turn.y*.35,.17,.56);
      const span=24+5*sin(2*t*TWO)-13*smooth((t-.68)/.26);
      const scale=min(w/266,h/174);
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,w,h);
      ctx.translate(w/2,h*.513);ctx.scale(scale,scale);
      const project=(x,y,z=0)=>[x*cos(angle)-y*sin(angle),tilt*(x*sin(angle)+y*cos(angle))-z];
      const path=(points,fill,line,width=1)=>{
        ctx.beginPath();points.forEach(p=>ctx.lineTo(p[0],p[1]));
        if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
        if(line){ctx.lineWidth=width;ctx.strokeStyle=line;ctx.stroke()}
      };
      const bead=(p,r,c)=>{
        ctx.beginPath();ctx.arc(p[0],p[1],r,0,TWO);ctx.fillStyle=c;ctx.fill();
      };
      function glow(p,r,c){
        const g=ctx.createRadialGradient(...p,0,...p,r);
        g.addColorStop(0,'#ffffff');g.addColorStop(.16,c+'e0');g.addColorStop(1,c+'00');bead(p,r,g);
      }
      const box=[[-91,-66],[91,-66],[91,66],[-91,66]];
      const disk=z=>box.map(p=>project(...p,z));
      ctx.globalAlpha=.48+.52*smooth((t-.28)/.14);
      const shadow=ctx.createRadialGradient(0,0,4,0,0,124);
      shadow.addColorStop(0,'#154f494d');shadow.addColorStop(1,'#194d4500');
      ctx.save();ctx.translate(0,47);ctx.scale(1,.31);bead([0,0],124,shadow);ctx.restore();
      // Back contact, interlayer, polymer blend and transparent contact.
      const layers=[
        [-span-8,6,'#11716a','#0c3d44','#073c43','#82d4c4'],
        [-span*.54,3,'#65cbb8','#237e79','#1c746d','#c3f8ed'],
        [2,6,'#154b62','#238585','#0c5864','#a4eee8'],
        [span+11,4,'#c5fcfc98','#71cbd484','#57acb6bb','#f5ffff']
      ];
      ctx.lineJoin='round';ctx.lineCap='round';
      ctx.globalAlpha=1;
      if(t<.36)showPair(ctx,t,angle,tilt,bead,path,glow);
      if(t<.235)return;
      const layerIn=smooth((t-.235)/.135);
      ctx.globalAlpha=smooth((t-.35)/.14);
      for(const pt of box)path([project(...pt,-span-14),project(...pt,span+11)],null,'#66998c55',.75);
      for(let k=0;k<layers.length;k++){
        const [z0,depth,c0,c1,edge,border]=layers[k];
        const visible=k===2?layerIn:smooth((t-[.325,.38,0,.425][k])/.15);
        if(!visible)continue;
        ctx.globalAlpha=visible;
        const z=z0+(k===3?33:-28)*(1-visible);
        const corners=disk(z),base=disk(z-depth);
        const surface=ctx.createLinearGradient(-103,-40,83,39);
        surface.addColorStop(0,c0);surface.addColorStop(1,c1);
        path(base,edge,'#285e6852',.7);
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          path([corners[i],corners[j],base[j],base[i]],edge,'#24747a86',.6);
        }
        path(corners,surface,border,1.05);
        ctx.save();ctx.clip();
        if(k===2){
          // Polymer paths and acceptor domains use different visual encodings.
          for(let j=-5;j<=5;j++){
            const pts=Array.from({length:47},(_,i)=>project(-92+4*i,j*12+5*cos(.56*i+j*2+t*6)+3*sin(1.4*i+j),z));
            path(pts,null,j%2?'#7ee4c9':'#77cfde',1.35);
          }
          for(let i=0;i<88;i++){
            const pt=project(rand(i+822)*180-90,rand(i+911)*130-65,z+2);
            const r=1.1+1.8*rand(142+i);
            bead(pt,r+.6,'#193c4bd9');bead(pt,r,'#eeb452');bead([pt[0]-.4,pt[1]-.5],.5*r,'#ffefb4');
          }
          for(let i=0;i<6;i++){
            const q=(t*5+i*.19)%1;
            glow(project(174*q-87,44*sin(i*1.1+.9*q),z+3),8*sin(q*PI),'#62ffe7');
          }
        } else {
          for(let i=-84;i<85;i+=14)path([project(i,-66,z),project(i,66,z)],null,k===3?'#ffffffc7':'#c3fff372',k===3?1:.67);
          for(let i=-60;i<61;i+=30)path([project(-91,i,z),project(91,i,z)],null,k===3?'#e9fffb9c':'#c3fff373',.6);
          if(k===3){
            for(const i of [-69,0,69])path([project(i,-66,z),project(i,66,z)],null,'#eaffffda',2);
            const a=-210+420*((t*2.2)%1);
            const streak=ctx.createLinearGradient(a-38,0,a+38,0);
            streak.addColorStop(0,'#ffffff00');streak.addColorStop(.5,'#ffffffa4');streak.addColorStop(1,'#ffffff00');
            ctx.fillStyle=streak;ctx.fillRect(-139,-100,278,195);
          }
        }
        ctx.restore();
        path(corners,'#ffffff01',border,.96);
      }
      ctx.globalAlpha=smooth((t-.54)/.08);
      for(let j=0;j<4;j++){
        const [x,y]=project(-56+j*28,0,span+10);
        const advance=(t*6+.23*j)%1;
        const beamLength=clamp(y+75,10,49);
        const x0=x-beamLength*.7,y0=y-beamLength;
        const light=ctx.createLinearGradient(x0,y0,x,y);
        light.addColorStop(0,'#e8a64800');light.addColorStop(.86,'#e6a642dd');light.addColorStop(1,'#f4b34463');
        path([[x0,y0],[x,y]],null,light,1.6);
        glow([x0+advance*beamLength*.7,y0+advance*beamLength],7,'#ffbd45');
        glow([x,y],3+9*advance,'#ffe49b');
      }
      ctx.globalAlpha=1;
    }


    const opvScript=[
      ['Planner','规划智能体','Reference pair','参考组合','Set the target','设定目标',
       'The planner asks two agents to evaluate an organic solar cell. One maps the roles of the materials. The other checks the pair against a published reference.',
       '规划智能体将光伏活性层设计分给两个智能体。一个分析材料各自的作用，另一个查阅文献，核对组合依据。'],
      ['Modeler','建模智能体','P3HT + PCBM','材料配对','Build the blend','构建共混层',
       'The modeler proposes P3HT as the electron donor and PCBM as the acceptor. The layer diagram shows the polymer chains and acceptor domains within a single blend.',
       '建模智能体将 P3HT 作为电子给体，PCBM 作为电子受体。图中的青色链条与金色小球表示共混层中的两类材料。'],
      ['Verifier','验证智能体','Literature','文献对照','Check the reference','核对文献',
       'The verifier finds the same pairing in published solar cells and asks the modeler to distinguish a reference design from a measured device. The diagram is a schematic.',
       '验证智能体从文献中核对两种材料的配对关系，并反馈给建模智能体。这里的器件是结构示意，尚未计算或测量性能。'],
      ['Reviewer','评估智能体','Test plan','验证方案','Select a candidate','给出候选方案',
       'The team returns a P3HT:PCBM reference blend for comparison. The next test would compare light absorption and charge transport against a proposed alternative.',
       '智能体汇总证据，将 P3HT:PCBM 共混层作为对照候选。下一步可与其他材料比较吸光特性和电荷输运。']
    ];
    function wireAgents(scope){
      const nodes=all('.lab-mini-step',scope);
      const pulses=all('.agent-links circle',scope);
      // Each signal travels along the same quadratic curve as its visible link.
      const paths=[[100,20,45,8,35,73],[100,20,155,8,165,73],[35,73,100,44,165,73],[165,73,100,92,35,73]];
      let prev='';
      return s=>{
        const stamp=[s.phase,s.ni,root.lang].join('/');
        if(prev!==stamp){
          const labels=narrative(s.ni);
          nodes.forEach((node,i)=>{
            message($('b',node),lang(labels[i][0],labels[i][1]));
            node.classList.toggle('is-active',i===s.phase||s.phase===3);
          });
          prev=stamp;
        }
        paths.forEach(([ax,ay,bx,by,cx,cy],i)=>{
          const r=(s.t*10+i*.39)%1;
          const u=i<2&&s.phase>=2?1-r:r,v=1-u;
          pulses[i].setAttribute('cx',(v*v*ax+2*v*u*bx+u*u*cx).toFixed(2));
          pulses[i].setAttribute('cy',(v*v*ay+2*v*u*by+u*u*cy).toFixed(2));
          pulses[i].setAttribute('opacity',i>1&&!s.phase ? .25:1);
        });
      }
    }
    const miniNetwork=wireAgents(chemCard), largeNetwork=wireAgents(find('.opv-proof'));
    const outcomes=[
      [['3 hypotheses','3 种假设'],['xTB → Gaussian','xTB → Gaussian'],['IRC check','双向 IRC 验证'],['Path supported','路径得到支持']],
      [['4 ligands','4 种配体'],['GFN2-xTB','GFN2-xTB'],['60 scan points','60 个扫描点'],['Screening rule','筛选线索']],
      [['Choose a pair','选择给受体'],['Model the blend','构建共混层'],['Check literature','文献交叉验证'],['OPV candidate','光伏活性层候选']]
    ];
    function opvCase(){
      message(find('.lab-eyebrow'),lang('Organic photovoltaics   ·   Concept demo','有机光伏   ·   概念演示'));
      message(find('#lab-question'),lang('Which materials could form the active layer of a solar cell?','哪些材料适合搭配成太阳能电池的活性层？'));
      message(find('.lab-system'),lang('Organic solar cell','有机太阳能电池'));
      const link=find('.lab-source');
      link.href='https://pubs.acs.org/doi/10.1021/acsami.7b19234';
      message(link.firstChild,lang('Reference ','参考文献 '));
      find('.lab-legend').innerHTML='<span><i style="background:#20aa9a"></i>P3HT · '+lang('Donor','给体')+'</span><span><i style="background:#e0a246"></i>PCBM · '+lang('Acceptor','受体')+'</span>';
      caseKey=smallKey();
    }
    function paintMini(card) {
      const ni=[2,0,1][Math.floor(card.time/9000)%3],time=card.time%9000/9000*cycle;
      const s=sampleAt(ni,time),opv=ni===2;
      const key=[root.lang,ni,s.phase].join('/');
      if(key!==miniKey){
        miniKey=key;
        message($('.lab-stamp',chemCard),opv?lang('OPV · Concept','有机光伏 · 示意'):ni?'SDAR2  ·  L4':'SDAR2  ·  L3');
        message($('.lab-mini-name',chemCard),opv?'P3HT : PCBM':ni?lang('Nickel catalysis','镍催化偶联'):lang('Aldol addition','羟醛加成'));
        message($('.lab-mini-result',chemCard),lang(...outcomes[ni][s.phase]));
        chemCard.dataset.case=String(ni);
      }
      miniNetwork(s);
      if(opv)paintSolar(drawSmall,s,resting());
      else paintMolecule(drawSmall,s,resting(),true);
      return {ni,time};
    }

    const audit=find('.lab-record'), track=find('.lab-strip'), readout=find('.lab-task');
    const captions=[
      ['Geometry optimization and frequencies','结构优化与频率'],
      ['TS optimization and imaginary frequency','过渡态优化与虚频'],
      ['xTB preoptimization','xTB 预优化'],
      ['QST2 transition state search','QST2 过渡态搜索'],
      ['TS optimization','过渡态优化'],
      ['Forward IRC','正向 IRC'],
      ['Reverse IRC','反向 IRC'],
      ['Geometry optimization','几何优化'],
      ['Frequency analysis and mode check','频率与振动模式检查'],
      ['Single-point energy','单点能计算']
    ];
    let jobKey='';
    const tool=job=>job.method==='XTB'?'xTB':'Gaussian';
    const outcome=key=>({succeeded:lang('Completed','成功'),stopped:lang('Stopped','中止'),failed:lang('Failed','失败')})[key];
    const table=(columns,rows)=>'<table><thead><tr>'+columns.map(k=>'<th scope="col">'+k+'</th>').join('')+'</tr></thead><tbody>'+
      rows.map(row=>'<tr>'+row.map((v,i)=>i?'<td>'+v+'</td>':'<th scope="row">'+v+'</th>').join('')+'</tr>').join('')+'</tbody></table>';
    function renderRecord() {
      jobKey='';
      const jobs=aldol.jobs, k=caseNo?60:jobs.length;
      const tags=caseNo?['A','B','C']:jobs.map(j=>j.phase);
      track.innerHTML=Array.from({length:k},(_,i)=>'<i class="'+tags[caseNo?Math.floor(i/20):i]+'"></i>').join('');
      message(find('.lab-count'),caseNo?lang('60 scan points','60 个扫描点'):lang('47 jobs','47 项任务'));
      const detail=find('.lab-record-body');
      if(!caseNo) {
        const keys=['succeeded','failed','stopped'];
        const tally=keys.map(k=>jobs.filter(row=>row.phase===k).length+' '+outcome(k)).join(' · ');
        const rows=jobs.map((job,i)=>{
          const name=captions.find(a=>a[0]===job.kind);
          return [String(i+1).padStart(2,'0'),tool(job),lang(...name),'<span class="'+job.phase+'">'+outcome(job.phase)+'</span>'];
        });
        detail.innerHTML='<p>'+tally+'</p>'+table(['#',lang('Tool','软件'),lang('Calculation','计算任务'),lang('Status','状态')],rows);
      } else {
        detail.innerHTML='<p>'+lang('GFN2-xTB · 4 ligands × 3 scans × 5 targets. Relative energies in kcal/mol.','GFN2-xTB · 4 种配体 × 3 类扫描 × 5 个目标值。相对能量单位为 kcal/mol。')+'</p>'+
          Object.keys(targets).map((scan,i)=>{
            const title=[lang('Ni–Br stretch (Å)','Ni–Br 键长 (Å)'),lang('Ring torsion','联吡啶环间扭转'),lang('Br–Ni–H bending','Br–Ni–H 键角弯曲')][i];
            const rows=nickel.map((m,n)=>['L'+(n+1),...m[scan].map(q=>q.energy.toFixed(2))]);
            return '<h5>'+title+'</h5>'+table([lang('Ligand','配体'),...targets[scan]],rows);
          }).join('');
      }
      detail.scrollTop=0;
    }
    function updateRecord(s) {
      const {ni,phase,u,index}=s;
      let text,position;
      if(ni) {
        const at=round(index);
        const coord=['Ni–Br','N–C–C–N','Br–Ni–H','Br–Ni–H'][phase];
        text='xTB  ·  '+coord+'  '+targets[s.scan][at]+(s.scan==='A'?' Å':'');
        position=min(phase,2)*20+at*4+3;
      } else {
        const range=[[0,0],[0,23],[23,31],[31,47]][phase];
        position=phase===0?-1:min(range[1]-1,Math.floor(range[0]+(range[1]-range[0])*u*(phase===3?1.25:1)));
        const job=aldol.jobs[position];
        const method=job?['Opt + Freq','TS + Freq','Pre-opt','QST2','TS opt','IRC forward','IRC reverse','Opt','Freq','Energy'][captions.findIndex(pair=>pair[0]===job.kind)]:'';
        text=phase===0?lang('Plan · 3 hypotheses','规划 · 3 种假设'):
          phase===3&&u>.8?'RDKit  ·  CIP':tool(job)+'  ·  '+method;
      }
      const next=smallKey()+position+text;
      if(jobKey===next)return;
      jobKey=next;
      message(readout,text);
      Array.from(track.children).forEach((el,k)=>{
        el.classList.toggle('lit',k<=position);
        el.classList.toggle('now',k===position);
      });
    }
    audit.addEventListener('toggle',()=>{
      if(audit.open){
        pauseLab();
        find('.lab-record-body').scrollTop=0;
        if(audit.getBoundingClientRect().bottom>lab.getBoundingClientRect().bottom)
          lab.scrollTop+=audit.getBoundingClientRect().top-find('.lab-bar').getBoundingClientRect().bottom-6;
      }
    });

    function renderCase() {
      const ni=caseNo;
      caseButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===ni)));
      const body=narrative(ni);
      stageButtons.forEach((el,i)=>{
        message($('b',el),lang(body[i][0],body[i][1]));
        message($('small',el),lang(body[i][2],body[i][3]));
      });
      lab.classList.toggle('is-opv',ni===2);
      drawLarge.setAttribute('aria-label',ni===2?lang('Illustration of a solar cell. Drag or use arrow keys to rotate.','太阳能电池结构示意。拖动或按方向键旋转。'):lang('Molecular structure. Drag or use arrow keys to rotate.','分子结构。拖动或按方向键旋转。'));
      if(ni===2){opvCase();return}
      message(find('.lab-eyebrow'),ni?lang('SDAR2  /  L4   ·   Nickel-catalyzed coupling','SDAR2  /  L4   ·   镍催化偶联'):
        lang('SDAR2  /  L3   ·   Asymmetric aldol addition','SDAR2  /  L3   ·   不对称羟醛加成'));
      message(find('#lab-question'),ni?
        lang('Why does moving two methyl groups change the coupling site?','为什么移动两个甲基就能改变偶联位点？'):
        lang('Do bond formation and proton transfer share a transition state?','碳碳成键与质子转移是否经过同一过渡态？'));
      message(find('.lab-system'),ni?lang('Ortho ligand · [Ni(L4)BrH]','邻位配体 · [Ni(L4)BrH]'):
        lang('53 atoms · C₁₉H₂₈N₃O₃⁺','53 个原子 · C₁₉H₂₈N₃O₃⁺'));
      find('.lab-source').href='https://jetastra.github.io/SDAR2/chemistry-l'+(ni?4:3)+'.html';
      message(find('.lab-source').firstChild,'SDAR2 L'+(ni?4:3)+' ');
      const keys=ni?['Ni','Br','N','Me','Hstar']:['C','N','O','H','Hstar'];
      find('.lab-legend').innerHTML=keys.map(key=>'<span><i style="background:'+hues[key][0]+'"></i>'+(key==='Hstar'?(ni?'H':'H32'):key==='Me'?lang('Methyl C','甲基碳'):key)+'</span>').join('');
      find('.lab-legend').insertAdjacentHTML('beforeend','<span class="lab-hint">'+lang('Drag to rotate','拖动旋转')+'</span>');
      renderRecord();caseKey=smallKey();
    }
    function renderStage(sample) {
      const {ni,phase}=sample;
      const body=narrative(ni)[phase];
      stageButtons.forEach((b,i)=>{
        b.setAttribute('aria-pressed',String(i===phase));
        b.classList.toggle('is-past',i<phase);
      });
      message(find('.lab-job span'),('0'+(phase+1))+'  /  04  ·  '+lang(body[0],body[1]));
      message(find('.lab-job strong'),lang(body[4],body[5]));
      message(find('.lab-summary p'),lang(body[6],body[7]));
      stageKey=smallKey()+phase;
    }
    function renderPlot(sample) {
      const {ni,scan}=sample;
      const title={
        IRC:lang('Reaction path','内禀反应路径'),
        A:lang('Ni–Br stretch','Ni–Br 键拉伸'),
        B:lang('Ring torsion','联吡啶环间扭转'),
        C:lang('Br–Ni–H bending','Br–Ni–H 键角弯曲')
      }[scan];
      message(find('.lab-evidence h4'),title);
      message(find('.lab-units'),ni?
        lang('ΔE (kcal/mol) · Target ','ΔE (kcal/mol) · 目标')+(scan==='A'?lang('distance (Å)','键长 (Å)'):lang('angle (°)','角度 (°)')):
        lang('ΔE (kcal/mol) · TS = 0','ΔE (kcal/mol) · 过渡态为零点'));
      const svg=find('.lab-lines');
      svg.setAttribute('aria-label',title+' · '+lang('Relative energy in kcal/mol','相对能量，单位为千卡每摩尔'));
      largePlot=plot(svg,scan,false);
      const names=ni?targets[scan]:[lang('Reactant','反应物'),lang('TS','过渡态'),lang('Product','产物')];
      const pts=find('.lab-points');
      pts.classList.toggle('is-nickel',!!ni);
      pts.innerHTML=names.map((name,i)=>'<button type="button" data-point="'+i+'">'+name+'</button>').join('');
      const labels=ni?[lang('L1–3 mean','L1–3 均值'),lang('L4 · Ortho','L4 · 邻位')]:['C3–C4','O5–H32'];
      find('.lab-values').innerHTML=labels.map(name=>'<div><span>'+name+'</span><b></b></div>').join('');
      plotKey=smallKey()+scan;
      pointKey='';
    }
    function renderLab() {
      const s=sampleAt(caseNo,ms),{phase,ni}=s;
      if(caseKey!==smallKey())renderCase();
      if(stageKey!==smallKey()+phase)renderStage(s);
      if(ni===2){
        paintSolar(drawLarge,s,turn);largeNetwork(s);
        message(find('.opv-result span'),lang(...outcomes[2][phase]));
      }else renderChemEvidence(s);
      const pulse=phase===3?3-3*s.u:phase+s.u;
      find('.lab-pulse').style.setProperty('--progress',(12.5+pulse*25)+'%');
      seek.value=String(ms);
      const stamp='0:'+String(Math.floor(ms/1000)).padStart(2,'0')+' / 0:24';
      message(find('.lab-time'),stamp);
      seek.setAttribute('aria-valuetext',stamp);
    }
    function renderChemEvidence(s){
      const {ni,scan,index,xyz}=s;
      if(plotKey!==smallKey()+scan)renderPlot(s);
      const nearest=round(index/(ni?1:44));
      if(pointKey!==String(nearest)) {
        all('.lab-points button',lab).forEach((b,i)=>b.setAttribute('aria-pressed',String(nearest===i)));
        pointKey=String(nearest);
      }
      paintMolecule(drawLarge,s,turn,false);
      largePlot(index);updateRecord(s);
      const nums=all('.lab-values b',lab);
      if(ni){
        const values=nickel.map(model=>model[scan][nearest].energy);
        message(nums[0],((values[0]+values[1]+values[2])/3).toFixed(2));
        message(nums[1],values[3].toFixed(2));
      } else {
        message(nums[0],distance(xyz,2,3).toFixed(2)+' Å');
        message(nums[1],distance(xyz,4,31).toFixed(2)+' Å');
      }
    }
    function announcePlayback() {
      const action=rafLab?lang('Pause','暂停'):ms>=cycle?lang('Replay','重新播放'):lang('Play','播放');
      playLab.classList.toggle('running',!!rafLab);
      playLab.setAttribute('aria-label',action);playLab.title=action;
      message(tempo,rateLab+'×');
    }
    function pauseLab() {
      cancelAnimationFrame(rafLab);rafLab=0;previousLab=null;announcePlayback();
    }
    function runLab() {
      if(rafLab)return;
      audit.open=false;
      if(ms>=cycle)ms=0;
      function tick(now) {
        if(!lab.open||document.hidden){pauseLab();return}
        if(previousLab===null)previousLab=now;
        if(now-previousLab>=30){
          ms=min(cycle,ms+rateLab*min(now-previousLab,100));
          previousLab=now;
          renderLab();
        }
        if(ms>=cycle)pauseLab();else rafLab=requestAnimationFrame(tick);
      }
      rafLab=requestAnimationFrame(tick);announcePlayback();
    }
    function inspect(at) {
      ms=clamp(at,0,cycle);
      audit.open=false;pauseLab();renderLab();
    }
    function selectCase(ni,time,playing) {
      audit.open=false;pauseLab();caseNo=ni;turn=resting();ms=time;
      lab.scrollTop=0;renderLab();announcePlayback();
      if(playing)runLab();
    }
    function openLab(start=null) {
      if(!lab.showModal||lab.open)return;
      lab.showModal();
      rateLab=1;
      const card=cards[1],shown=card.position;
      if(start!==null)selectCase(start,still()?stops[start?3:2]:0,!still());
      else selectCase(shown.ni,shown.time,!paused(card));
    }
    for(const link of [chemCard,...all('[data-lab-open]')]) {
      if(!lab.showModal)break;
      link.setAttribute('aria-haspopup','dialog');
      link.addEventListener('click',e=>{
        if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
        e.preventDefault();openLab(link===chemCard?null:0);
      });
    }
    caseButtons.forEach((b,i)=>b.addEventListener('click',()=>{
      if(caseNo!==i)selectCase(i,still()?stops[i?3:2]:0,!!rafLab&&!still());
    }));
    stageButtons.forEach((b,i)=>b.addEventListener('click',()=>inspect(stops[i])));
    find('.lab-points').addEventListener('click',e=>{
      const btn=e.target.closest('[data-point]');
      if(!btn)return;
      const i=Number(btn.dataset.point);
      if(!caseNo)inspect([10000,15000,20000][i]);
      else {
        const k=min(phaseAt(ms),2);
        inspect(min(steps[k+1]-(k===2?0:1),steps[k]+i*(steps[k+1]-steps[k])/4));
      }
    });
    find('.lab-exit').addEventListener('click',()=>lab.close());
    lab.addEventListener('click',e=>{if(e.target===lab)lab.close()});
    lab.addEventListener('close',pauseLab);
    playLab.addEventListener('click',()=>rafLab?pauseLab():runLab());
    seek.addEventListener('input',()=>inspect(Number(seek.value)));
    tempo.addEventListener('click',()=>{
      rateLab=rateLab===1?1.5:rateLab===1.5?2:rateLab===2 ? .5:1;
      announcePlayback();
    });
    const rotate=(x,y)=>{turn={x,y};renderLab()};
    let gesture=null;
    find('.lab-reset').addEventListener('click',()=>rotate(0,0));
    drawLarge.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      drawLarge.setPointerCapture(e.pointerId);
      gesture={originX:e.clientX,originY:e.clientY,...turn};
    });
    drawLarge.addEventListener('pointermove',e=>{
      if(!gesture||!drawLarge.hasPointerCapture(e.pointerId))return;
      rotate(gesture.x+.013*(e.clientX-gesture.originX),gesture.y+.013*(e.clientY-gesture.originY));
    });
    drawLarge.addEventListener('lostpointercapture',()=>{gesture=null});
    drawLarge.addEventListener('keydown',e=>{
      if(e.key==='Home'){e.preventDefault();rotate(0,0);return}
      const delta={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,-.18],ArrowDown:[0,.18]}[e.key];
      if(delta){e.preventDefault();rotate(turn.x+delta[0],turn.y+delta[1])}
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&lab.open)pauseLab()});
    if(reduced.addEventListener)reduced.addEventListener('change',()=>{if(still())pauseLab()});
    if('ResizeObserver' in window) {
      const adapt=new ResizeObserver(()=>{
        if(lab.open)renderLab();
        else if(cards[1].position)paintMini(cards[1]);
      });
      adapt.observe(drawSmall);adapt.observe(drawLarge);
    }
    function labLink(){
      const k=['#marti-validation','#marti-discovery','#marti-solar'].indexOf(location.hash);
      if(k>=0&&!$('dialog[open]'))openLab(k);
    }
    window.addEventListener('hashchange',labLink);
    return {paintMini,start:labLink};
  }
})();
