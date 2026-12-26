// Home's backdrop: Tandem's mark, two linked rings, with a second linked pair inside it. Each ring is a twisted ribbon of fine lines.
// All four rock about the line through their centres, at least 25 degrees apart, so they stay linked, never touch and never close up.
// Small stretches break into fine cubes now and then, and wherever the cursor comes near, where they also ease out of its way.
// Every AI on Home sends its own colour rippling out from its name. The equations beside the rings are the ones used below.
// Llama comes through OpenRouter or a local server; the rest connect directly or run on this PC.
(()=>{
  const SIDES=[['codex','grok','qwen','glm','sonar','hermes','openrouter'],['claude','gemini','deepseek','kimi','mistral','nova','llama']];
  const RAD=Math.PI/180,TAU=Math.PI*2,STEPS=132,LEVELS=12,LAP=9,TURN=40,APART=.62,ROCK=20*RAD;
  // side, size, resting angle, lines in the ribbon, brightness. The first two are the mark itself.
  const RINGS=[[-1,1,45,9,1],[1,1,135,9,1],[-1,.74,20,5,.6],[1,.74,160,5,.6]].map(([sign,size,deg,lines,power],id)=>({sign,size,rest:deg*RAD,lines,power,id}));
  const COLORS=['226,229,238','255,156,122'];
  const WAVE=1.8,WAVES=3,REACH=95,PUSH=REACH/2;
  const POINTS=RINGS.reduce((n,r)=>n+r.lines*(STEPS+1),0);
  const frac=x=>x-Math.floor(x),rand=n=>frac(Math.sin(n*127.1)*43758.5453),smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};

  // Made-up sample work, never real chats. "$" and ">" lines are typed, the others appear whole.
  const TERMS=[[
    '> add a retry to the upload queue','reading  upload.js','editing  upload.js   +14 -3','running  npm test','32 passed','',
    '> now cover the timeout case','editing  upload.test.js   +21','33 passed'],[
    '$ cargo build --release','   Compiling queue v0.3.1','   Compiling rings v0.1.0','    Finished in 6.2s','$ cargo test','test links_never_touch ... ok','test ribbon_closes ... ok','ok. 2 passed; 0 failed']];
  const typed=l=>/^[$>]/.test(l),took=l=>typed(l)?.9+l.length/20:.7;
  function terminal(lines,t){
    t%=lines.reduce((n,l)=>n+took(l),0)+5;const out=[];
    for(const l of lines){
      if(t<=0)break;
      out.push(typed(l)&&t<took(l)?l.slice(0,2+Math.max(0,Math.floor((t-.5)*20)))+'_':l);t-=took(l);
    }
    return out.slice(-6).join('\n');
  }

  function start(){
    const home=$('#tHome');if(!home)return;
    const cv=document.createElement('canvas');cv.id='homeRings';cv.setAttribute('aria-hidden','true');home.prepend(cv);
    const c=cv.getContext('2d'),main=home.querySelector('.homeMain'),foot=home.querySelector('footer');
    const names=[];
    const lists=SIDES.map((ids,side)=>{
      const ul=document.createElement('ul');ul.className='homeAIs '+(side?'right':'left');ul.setAttribute('aria-label',side?'More AIs that work with Tandem':'AIs that work with Tandem');
      ids.forEach((id,i)=>{const x=window.tandemAI?.list.find(a=>a.id===id);if(!x)return;
        const li=document.createElement('li');li.innerHTML=window.tandemAI.badge(id==='claude'||id==='codex'?{provider:id}:{model:id});li.append(x.name);ul.append(li);
        names.push({li,side,i,rgb:x.rgb,x:0,y:0})});
      home.append(ul);return ul;
    });
    // The order colours go out in: left and right take turns, spread over the arc.
    const order=[...names.keys()].sort((a,b)=>(names[a].i*3%7)-(names[b].i*3%7)||names[a].side-names[b].side);
    // omp does the file and command work for local and connected models (harness.mjs).
    const credit=document.createElement('a');credit.className='homeCredit';credit.href='https://omp.sh';credit.target='_blank';credit.rel='noreferrer';
    credit.textContent='harness: omp';credit.title='Local and connected models use tools through omp (oh-my-pi, MIT)';foot.append(credit);
    const notes=['tl','tr','bl','br'].map(at=>{const el=document.createElement('pre');el.className='homeNote '+at;el.setAttribute('aria-hidden','true');home.append(el);return el});

    const root=document.documentElement;
    // Per point: how far it has moved aside and how much of it is cubes. They ease, so nothing jumps.
    const ox=new Float32Array(POINTS),oy=new Float32Array(POINTS),cube=new Float32Array(POINTS);
    const mouse={x:-1e4,y:-1e4,on:false};
    let raf=0,last=0,time=6,W=0,H=0,R=0,X=0,Y=0,noted=-1,sent=-1;
    const tilt=t=>ROCK*Math.sin(t/TURN*TAU);

    function draw(dt=0){
      if(!W)return;
      const k=cv.width/W;c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,W,H);c.lineWidth=1;c.lineCap='round';
      const lap=time/LAP%2,quick=1-Math.exp(-dt*9),slow=1-Math.exp(-dt*2.2);
      const beat=Math.floor(time/WAVE),waves=[];
      for(let n=0;n<WAVES;n++){if(beat-n<0||!names.length)continue;
        const age=time-(beat-n)*WAVE,from=names[order[(beat-n)%order.length]];
        waves.push({x:from.x,y:from.y,r:age*R*.62,fade:Math.sin(Math.PI*age/(WAVE*WAVES)),rgb:from.rgb,paths:Array.from({length:6},()=>new Path2D()),dots:Array.from({length:6},()=>new Path2D())})}
      const broad=R*.24;let at=0;
      for(const g of RINGS){
        const a=g.rest+tilt(time),ca=Math.cos(a),sa=Math.sin(a),lines=Array.from({length:LEVELS},()=>new Path2D()),dots=Array.from({length:LEVELS},()=>new Path2D()),tops=new Path2D();
        const since=g.id<2?((lap-g.id)%2+2)%2:9; // laps since the light entered this ring
        // Two stretches a ring take turns coming apart.
        const spots=[0,1].map(n=>{const span=13+3*g.id+5*n,q=time/span+rand(g.id*7+n),turn=Math.floor(q);return {u:rand(turn*3.7+g.id*11+n*5),much:smooth(Math.sin(Math.PI*frac(q))*3-1.6)}});
        for(let n=0;n<g.lines;n++){
          const s=(n/(g.lines-1)-.5)*.19;let px=0,py=0;
          for(let i=0;i<=STEPS;i++,at++){
            // u runs from the inner end, inside the other rings, all the way round.
            const f=i/STEPS,u=f*TAU,phi=u+time*.16+g.id*2,r=g.size+s*Math.cos(phi),w=s*Math.sin(phi);
            const x=g.sign*(APART-r*Math.cos(u)),y=r*Math.sin(u)*ca-w*sa,z=r*Math.sin(u)*sa+w*ca,near=1+z*.16;
            let sx=X+x*R*near,sy=Y+(y+x*.10)*R*near;
            const mx=sx-mouse.x,my=sy-mouse.y,d=Math.hypot(mx,my)||1,close=mouse.on&&d<REACH?1-d/REACH:0;
            let apart=close?smooth(close*2.2):0;
            for(const p of spots){const e=Math.abs(frac(f-p.u+.5)-.5);if(e<.07)apart=Math.max(apart,p.much*smooth((.07-e)/.035))}
            if(dt){
              const push=PUSH*close*close,ease=close?quick:slow;
              ox[at]+=(mx/d*push-ox[at])*ease;oy[at]+=(my/d*push-oy[at])*ease;cube[at]+=(apart-cube[at])*(apart>cube[at]?quick*.6:slow);
            }else if(!raf)cube[at]=apart;
            sx+=ox[at];sy+=oy[at];
            if(i){
              const behind=since-f,glow=behind<-.06?0:behind<0?1+behind/.06:Math.exp(-behind*5.5),lit=((.17+.2*(z+1)/2)*g.power+.6*glow),m=cube[at];
              const level=v=>Math.min(LEVELS-1,Math.floor(v*LEVELS));
              if(m<.97){const p=lines[level(lit*(1-m))];p.moveTo(px,py);p.lineTo(sx,sy)}
              const bits=m>.04?7:0,spread=m*6;
              for(let b=0;b<bits;b++){
                const h=at*7+b,t=b/7,bx=px+(sx-px)*t+(rand(h)-.5)*spread+Math.sin(time*.9+h)*m*.8,by=py+(sy-py)*t+(rand(h+.5)-.5)*spread+Math.cos(time*.8+h)*m*.8,e=.75+rand(h+.25)*.65;
                dots[level(Math.min(.95,lit*1.5*m))].rect(bx,by,e,e);
                if(m>.5&&e>1.2)tops.rect(bx,by,e,.4); // the lit top face
              }
              for(const v of waves){
                const q=(Math.hypot(sx-v.x,sy-v.y)-v.r)/broad;if(q>1.6||q<-1.6)continue;
                const o=Math.exp(-q*q*2)*v.fade*(g.power*.5+.5);if(o<.09)continue;const l=Math.min(5,Math.floor(o*6));
                if(m<.6){v.paths[l].moveTo(px,py);v.paths[l].lineTo(sx,sy)}else v.dots[l].rect(sx+(rand(at*3)-.5)*spread,sy+(rand(at*3+.5)-.5)*spread,1.3,1.3);
              }
            }
            px=sx;py=sy;
          }
        }
        const rgb=COLORS[g.id%2];
        for(let i=0;i<LEVELS;i++){c.strokeStyle=c.fillStyle='rgba('+rgb+','+((i+.6)/LEVELS).toFixed(3)+')';c.stroke(lines[i]);c.fill(dots[i])}
        c.fillStyle='rgba(255,255,255,.3)';c.fill(tops);
      }
      for(const v of waves)for(let i=0;i<6;i++){c.strokeStyle=c.fillStyle='rgba('+v.rgb+','+((i+.7)/6*.85).toFixed(3)+')';c.stroke(v.paths[i]);c.fill(v.dots[i])}
      if(beat!==sent){sent=beat;const now=names[order[beat%order.length]];for(const n of names)n.li.classList.toggle('lit',n===now&&!boardMotion.matches)}
      const tenth=Math.floor(time*10);if(tenth!==noted){noted=tenth;write(lap)}
    }

    // The same sums as above, for the middle of the ring that holds the light, at the light.
    function write(lap){
      if(!home.dataset.notes)return;
      const id=Math.floor(lap)%2,g=RINGS[id],f=lap%1,u=f*TAU,th=g.rest+tilt(time),n=(v,d=2)=>(v<0?'−':' ')+Math.abs(v).toFixed(d);
      const p=[g.sign*(APART-Math.cos(u)),Math.sin(u)*Math.cos(th),Math.sin(u)*Math.sin(th)];
      const at=Math.round(f*STEPS)+(id*g.lines+(g.lines-1)/2)*(STEPS+1),moved=Math.hypot(ox[at],oy[at]);
      const text=[terminal(TERMS[1],time+4),
        'r = ρ + s cos φ      φ = u + 0.16t\n'+
        'x = ±(0.62 − r cos u)\n'+
        'y = r sin u cos θ − s sin φ sin θ\n'+
        'z = r sin u sin θ + s sin φ cos θ\n'+
        'u ='+n(u)+'   →  ('+p.map(v=>n(v)).join(',')+' )',
        terminal(TERMS[0],time),
        't ='+n(time,1)+' s\n'+
        'θ = '+Math.round(g.rest/RAD)+'° + 20° sin(2πt / 40) ='+n(th/RAD,1)+'°\n'+
        'light  = e^(−5.5 Δ)\n'+
        'ripple = e^(−2q²),  q = (d − vt) / w\n'+
        'cursor = 47.5 (1 − d/95)²  ='+n(moved,1)+' px'];
      notes.forEach((el,i)=>{if(el.textContent!==text[i])el.textContent=text[i]});
    }

    function size(){
      const w=home.clientWidth,h=home.clientHeight;if(!w||!h)return;W=w;H=h;
      const k=Math.min(devicePixelRatio||1,2);cv.width=Math.round(W*k);cv.height=Math.round(H*k);
      const top=home.getBoundingClientRect().top-home.scrollTop,below=main.getBoundingClientRect().bottom-top+20,room=foot.getBoundingClientRect().top-top-20-below,side=W/2-420;
      // Tall window: the rings get the empty space above the footer. Wide: they stand behind Home, with the names in the margins.
      const low=room>=360&&W>=640,wide=!low&&side>=200&&H>=560;let most=0;
      if(low){R=Math.min(room*.42,(W/2-165)/(1.1+APART));Y=below+room/2;most=1.05}
      else{R=wide?Math.min(H*.42,(420+side*.34)/(1+APART)):Math.min(H*.36,W*.27);Y=H/2;
        if(wide)most=Math.min(.95,Math.acos(Math.min(1,(436-APART*R)/(R*1.1+20))))}
      X=W/2;
      home.dataset.rings=low?'low':wide?'wide':'plain';
      for(const n of names){const a=(n.i-3)*most/3,s=n.side?1:-1;
        n.x=X+s*(APART*R+(R*1.1+20)*Math.cos(a));n.y=Y+(R*1.1+20)*Math.sin(a)+s*R*.16;n.li.style.left=n.x+'px';n.li.style.top=n.y+52+'px'}
      // Notes go where they are clear of Home and the names: all four corners, or the two the names leave free.
      const spare=(room-R*2.6)/2,four=low&&spare>=130&&W>=900||wide&&W>=1840,two=wide&&!four&&W>=1420&&H>=800;
      home.dataset.notes=four?'four':two?'two':'';
      const inset=low?Math.max(24,W/2-420):24,high=low?below+Math.max(0,spare-190)/2:16,deep=low?H-(below+room)+Math.max(0,spare-190)/2:16;
      home.style.setProperty('--noteX',inset+'px');home.style.setProperty('--noteTop',high+52+'px');home.style.setProperty('--noteBottom',deep+'px');
      noted=-1;draw();
    }
    const quiet=()=>home.hidden||document.hidden||hostVisible===false||boardMotion.matches||['still','tandemIdle','paused'].some(x=>root.classList.contains(x));
    function tick(now){
      if(quiet()){raf=0;return}
      raf=requestAnimationFrame(tick);if(now-last<31)return;
      const dt=Math.min(.1,(now-last)/1000);time+=dt;last=now;draw(dt);
    }
    const sync=()=>{if(!raf&&!quiet()){last=performance.now();raf=requestAnimationFrame(tick)}};
    home.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY-52;mouse.on=e.pointerType!=='touch'});
    home.addEventListener('pointerleave',()=>{mouse.on=false});
    const watch=new ResizeObserver(()=>{size();sync()});watch.observe(home);watch.observe(main);
    new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',sync);boardMotion.addEventListener('change',()=>{draw();sync()});
    size();sync();
    window.homeRings={get running(){return !!raf},at(t,dt=0){time=t;draw(dt)},rings:RINGS.length,
      get moved(){let m=0;for(let i=0;i<POINTS;i++)m=Math.max(m,Math.hypot(ox[i],oy[i]));return m},
      get cubes(){return cube.reduce((n,v)=>n+(v>.5),0)/POINTS},
      cost(){const t=performance.now();for(let i=0;i<30;i++)draw(.001);c.getImageData(0,0,1,1);return (performance.now()-t)/30}};
  }
  document.readyState==='complete'?start():addEventListener('load',start,{once:true});
})();
