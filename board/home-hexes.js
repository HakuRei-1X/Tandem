// Home's background: a flat wall of hexagons seen at an angle, close on the right and fading out far away on the left. It slides slowly to the left. Every hexagon holds one of the AIs Tandem works
// with. One soft pulse at a time runs through the gaps from the near top right corner to the far bottom left one, each in the next AI's colour.
// Pointing at a hexagon turns it into a small terminal with code running in it. The graphics card draws it all in one pass.
// Appearance has a setting to show the live wallpaper here instead (surface.js). Without WebGL 2 the names join the page as a list.
// Llama comes through OpenRouter or a local server; the rest connect directly or run on this PC.
(()=>{
  const AIS=['claude','codex','gemini','grok','deepseek','qwen','kimi','glm','mistral','sonar','nova','hermes','llama','openrouter'];
  const TURN=9,SPEED=.15,WIDE=36,TILES=4; // seconds a pulse takes, hexagons a second, characters a line, hexagons that can fade at once
  const CODE=[`// two rings, linked
for (let u = 0; u < TAU; u += step) {
  const x = r * cos(u), y = r * sin(u)
  left.push([x - d, y])
  right.push([x + d, y])
}
const over = u => sin(u) > 0
draw(left, white)
draw(right, coral)
$ node rings.js
✓ 2 rings linked`,`async function upload(file, tries = 3) {
  while (tries--) {
    const res = await send(file)
    if (res.ok) return res.json()
    await sleep(400)
  }
  throw new Error("upload failed")
}
$ npm test
✓ retries after a timeout
✓ 32 tests passed`,`fn main() {
    let jobs = split(plan, 2);
    let done = jobs.map(run);
    for job in done {
        println!("{} finished", job);
    }
}
$ cargo build --release
   Compiling queue
   Compiling valley
✓ finished in 6.2 s`,`def merge(a, b):
    # keep the newer line
    for x, y in zip(a, b):
        yield x if x.at > y.at else y

plan = read("plan.md")
for step in plan.steps:
    assign(step, model=next(team))
$ pytest -q
✓ 18 passed`].map(t=>t.split('\n').map((line,n)=>{
    if(line.length<25)line+='  '+['// ready','// 0.4 s','// next step','// checked'][n%4]; // short lines get a note, so there is code wherever the cursor goes
    line=line.slice(0,WIDE-2);
    const all=/^\s*(\/\/|#)/.test(line)?[112,112,126]:/^✓/.test(line)?[140,201,161]:null,out=[]; // one colour per character
    for(const m of line.matchAll(/"[^"]*"|\b(?:for|let|const|if|else|return|async|await|function|while|throw|new|fn|in|def|yield)\b|^\$|\d+|[\s\S]/g))for(const ch of m[0])out.push([ch,all||(m[0].length>1&&m[0][0]==='"'?[140,201,161]:/^([a-z]{2,}|\$)$/.test(m[0])?[255,156,122]:/^\d/.test(m[0])?[150,178,240]:[196,196,208])]);
    return out}));
  const VERT='#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  // Plane units: a hexagon is 1 wide. view() below is the same sum as plane() here.
  const FRAG=`#version 300 es
precision highp float;
uniform vec2 size;uniform vec4 cam;uniform float unit,slide,time,up,dpr;uniform vec4 main_;uniform float foot;
uniform vec3 glow;uniform float wave;uniform vec4 tiles[${TILES}];uniform vec3 inks[14];uniform sampler2D faces,code;out vec4 o;
void main(){
  vec2 s=vec2(gl_FragCoord.x,size.y*dpr-gl_FragCoord.y)/dpr,e=s-size*.5;
  e=vec2(cam.x*e.x+cam.y*e.y,cam.x*e.y-cam.y*e.x);
  float f=cam.z,sn=sin(cam.w),cs=cos(cam.w),u=e.x*f/max(f*cs-e.x*sn,f*.04),depth=1.+u*sn/f;
  vec2 p=vec2(u,e.y*depth)/unit;p.x+=slide;
  vec2 dx=dFdx(p),dy=dFdy(p),r=vec2(1.,1.7320508);
  vec4 c=floor(vec4(p,p-vec2(.5,.8660254))/r.xyxy)+.5,h=vec4(p-c.xy*r,p-(c.zw+.5)*r);
  bool one=dot(h.xy,h.xy)<dot(h.zw,h.zw);vec2 q=one?h.xy:h.zw,cell=one?vec2(c.x-.5,2.*(c.y-.5)):vec2(c.z-.5,2.*(c.w-.5)+1.);
  vec2 a=abs(q);bool flat_=a.x>a.x*.5+a.y*.8660254;vec2 n=flat_?vec2(1.,0.):sign(q)*vec2(.5,.8660254);
  float d=.5-(flat_?a.x:a.x*.5+a.y*.8660254),px=max(length(vec2(dot(n,dx),dot(n,dy))),1e-5);
  float ai=mod(cell.x+cell.y*5.,14.);vec3 ink=inks[int(ai+.5)];
  float on=0.;for(int i=0;i<${TILES};i++)if(abs(tiles[i].x-cell.x)<.5&&abs(tiles[i].y-cell.y)<.5)on=max(on,tiles[i].z);
  // Panels with a gap between them.
  float inside=smoothstep(-.5,.5,(d-.022)/px),rim=inside*(1.-smoothstep(.6,1.6,(d-.022)/px));
  vec3 col=mix(vec3(.045,.045,.051),vec3(.074,.074,.084)+.008*(.5-q.y),inside);
  col=mix(col,vec3(.125,.125,.142),rim*.8);
  // The pulse: along the diagonal from the top right (0) to the bottom left (1), a soft head and a longer tail.
  float g=((size.x-s.x)*size.x+s.y*size.y)/dot(size,size)-wave,band=exp(-pow(g/(g>0.?.09:.17),2.));
  float line=(1.-inside)*.36+rim*.26+inside*.06*exp(-(d-.022)/.05);
  // The face, brighter as the pulse passes.
  vec2 at=vec2(mod(ai,4.),floor(ai/4.)),t=(q/1.+.5);
  vec4 face=textureGrad(faces,(at+clamp(t,0.02,.98))/4.,dx/4.,dy/4.);
  col=mix(col,face.rgb/max(face.a,.001),face.a*(.34+.24*band)*(1.-on));
  if(on>.001){
    float prog=mod(ai,4.),k=.74;vec2 z=vec2((q.x+.45)*k,q.y*k);
    float beat=time/.7+ai*3.,step_=floor(beat)+smoothstep(0.,.45,fract(beat));
    vec4 ch=textureGrad(code,vec2((prog+clamp(z.x,.0,.995))/4.,z.y+step_/11.),vec2(dx.x*k/4.,dx.y*k),vec2(dy.x*k/4.,dy.y*k));
    col=mix(col,vec3(.05,.05,.058),inside*on*.75);
    col=mix(col,ch.rgb/max(ch.a,.001),ch.a*on*.8*smoothstep(.02,.09,d));
    col=mix(col,ink,rim*on*.75);
  }
  // Quiet behind Home's own text, under the title bar and at the far end.
  vec2 b=max(main_.xy-s,s-main_.zw);float out_=length(max(b,0.))+min(max(b.x,b.y),0.);
  float dim=mix(.05,1.,smoothstep(0.,120.,out_))*mix(.12,1.,smoothstep(foot-14.,foot-110.,s.y))*smoothstep(-40.,60.,s.y),far=1.-smoothstep(1.,1.75,depth);
  // The pulse can be seen further away than the wall, so it runs on into the far corner.
  float reach=max(far,.6*(1.-smoothstep(1.6,2.6,depth)));
  o=vec4(mix(vec3(16.,16.,18.)/255.,col,dim*far*up)+glow*line*band*reach*dim*up,1.);
}`;
  const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};

  function start(){
    const home=$('#tHome');if(!home)return;
    const main=home.querySelector('.homeMain'),foot=home.querySelector('footer'),root=document.documentElement;
    const cv=document.createElement('canvas');cv.id='homeHexes';cv.setAttribute('aria-hidden','true');home.prepend(cv);
    const list=document.createElement('ul');list.className='homeAIs';list.setAttribute('aria-label','AIs that work with Tandem');foot.before(list);
    const ais=AIS.flatMap(id=>{const x=window.tandemAI?.list.find(a=>a.id===id);if(!x)return [];
      const li=document.createElement('li');li.innerHTML=window.tandemAI.badge(id==='claude'||id==='codex'?{provider:id}:{model:id});li.append(x.name);list.append(li);
      return [{name:x.name,rgb:x.rgb.split(',').map(Number),svg:li.querySelector('svg')}]});
    // omp does the file and command work for local and connected models (harness.mjs).
    const credit=document.createElement('a');credit.className='homeCredit';credit.href='https://omp.sh';credit.target='_blank';credit.rel='noreferrer';
    credit.textContent='harness: tandem + omp';credit.title='Tandem’s own harness, together with omp (oh-my-pi, MIT) for local and connected models';foot.append(credit);
    const gl=ais.length===14&&cv.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
    if(!gl){cv.remove();home.dataset.ais='list';return}

    let raf=0,timer=0,last=0,rate=0,skip=1,time=0,W=0,H=0,top=0,unit=1,cam=[1,0,1,0],box=[0,0,0,0],footY=0,at={},ready=false;
    const gaps=[],mouse={x:0,y:0,on:false},open=[];
    function build(){
      const make=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s},p=gl.createProgram();
      gl.attachShader(p,make(gl.VERTEX_SHADER,VERT));const fs=make(gl.FRAGMENT_SHADER,FRAG);gl.attachShader(p,fs);gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)){if(!gl.isContextLost())console.warn('Home background:',gl.getShaderInfoLog(fs)||gl.getProgramInfoLog(p));return false}
      gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
      at=Object.fromEntries(['size','cam','unit','slide','time','up','dpr','main_','foot','glow','wave','tiles','inks','faces','code'].map(n=>[n,gl.getUniformLocation(p,n)]));
      gl.uniform1i(at.faces,0);gl.uniform1i(at.code,1);gl.uniform3fv(at.inks,ais.flatMap(x=>x.rgb.map(v=>v/255)));return true;
    }
    function texture(slot,img,wrap){
      gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
      const x=gl.getExtension('EXT_texture_filter_anisotropic');if(x)gl.texParameterf(gl.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,8);
    }
    // Logos with their names, and the four programs, are drawn once.
    async function paint(){
      const S=320,faces=document.createElement('canvas');faces.width=faces.height=S*4;const f=faces.getContext('2d');
      f.font='500 30px '+getComputedStyle(home).fontFamily;f.textAlign='center';
      await Promise.all(ais.map(async(x,i)=>{
        const svg=x.svg.cloneNode(true),img=new Image(),X=(i%4)*S+S/2,Y=Math.floor(i/4)*S+S/2;
        svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('width',112);svg.setAttribute('height',112);svg.style.color='rgb('+x.rgb+')';
        img.src='data:image/svg+xml,'+encodeURIComponent(svg.outerHTML);await img.decode().catch(()=>{});
        if(img.naturalWidth)f.drawImage(img,X-56,Y-78,112,112);f.fillStyle='#a9a9b3';f.fillText(x.name,X,Y+82)}));
      const strip=document.createElement('canvas');strip.width=2048;strip.height=512;const c=strip.getContext('2d');c.font='25px Consolas,monospace';const cw=c.measureText('0').width;
      CODE.forEach((lines,n)=>{for(let q=0;q<11;q++)(lines[q]||[]).forEach(([ch,rgb],j)=>{c.fillStyle='rgb('+rgb+')';c.fillText(ch,n*512+j*cw,(q+.72)*512/11)})});
      return ()=>{texture(0,faces,gl.CLAMP_TO_EDGE);texture(1,strip,gl.REPEAT)};
    }
    // Screen to wall: the same sum as in the shader. Gives the hexagon under a point.
    function view(x,y){
      const X=x-W/2,Y=y-H/2,a=cam[0]*X+cam[1]*Y,b=cam[0]*Y-cam[1]*X,sn=Math.sin(cam[3]),u=a*cam[2]/Math.max(cam[2]*Math.cos(cam[3])-a*sn,cam[2]*.04);
      const px=u/unit+time*SPEED,py=b*(1+u*sn/cam[2])/unit,R=Math.sqrt(3);
      const c=Math.floor(px),r=Math.floor(py/R),e=Math.floor(px-.5),g=Math.floor(py/R-.5);
      const one=(px-c-.5)**2+(py-(r+.5)*R)**2<(px-e-1)**2+(py-(g+1)*R)**2;
      const col=one?c:e,row=one?r*2:g*2+1;return {col,row,name:ais[(((col+row*5)%14)+14)%14].name};
    }
    const pulse=()=>{const n=Math.floor(time/TURN);return {n,ai:ais[n%14],wave:(time/TURN-n)*1.75-.3}};
    const blocked=()=>root.classList.contains('homeWall')&&(root.classList.contains('live')||root.classList.contains('nativeWall'));
    function draw(){
      if(!ready||!W)return;
      const loops=Math.floor(time*SPEED/14)*14,p=pulse(),t=new Float32Array(TILES*4).fill(-999);
      open.forEach((o,i)=>t.set([o.col-loops,o.row,ease(o.on),0],i*4));
      gl.uniform2f(at.size,W,H);gl.uniform4fv(at.cam,cam);gl.uniform1f(at.unit,unit);gl.uniform1f(at.slide,time*SPEED-loops);gl.uniform1f(at.time,time%770);
      gl.uniform1f(at.up,ease(time/1.4));gl.uniform1f(at.dpr,cv.width/W);gl.uniform4fv(at.main_,box);gl.uniform1f(at.foot,footY);
      gl.uniform3fv(at.glow,p.ai.rgb.map(v=>v/255));gl.uniform1f(at.wave,p.wave);gl.uniform4fv(at.tiles,t);
      gl.viewport(0,0,cv.width,cv.height);gl.drawArrays(gl.TRIANGLES,0,3);
    }
    function size(){
      const w=home.clientWidth,h=home.clientHeight;if(!w||!h)return;
      const m=main.getBoundingClientRect();top=home.getBoundingClientRect().top;W=w;H=h;
      // Rows lean a little. The right side is close, the left lies far back.
      const span=Math.max(w,h*.62);unit=Math.max(104,Math.min(190,span*.155));cam=[Math.cos(.1),-Math.sin(.1),span*1.02,-.64];
      box=[m.left,m.top-top,m.right,m.bottom-top];footY=foot.getBoundingClientRect().top-top;
      cv.style.top=top+'px';cv.style.height=H+'px';const k=Math.min(devicePixelRatio||1,2);cv.width=Math.round(W*k);cv.height=Math.round(H*k);draw();
    }
    const quiet=()=>!ready||!W||home.hidden||document.hidden||hostVisible===false||boardMotion.matches||blocked()||['still','tandemIdle','paused','covered'].some(x=>root.classList.contains(x));
    function tick(now){
      if(quiet()){raf=0;return}
      // The middle of the first 60 gaps tells how fast the screen is. Above 200 Hz the page then sleeps through an even share of its frames.
      if(gaps.length<60&&gaps.push(now-last)===60){rate=[...gaps].sort((a,b)=>a-b)[30];skip=Math.max(1,Math.min(4,Math.floor(1000/rate/100)))}
      if(skip>1)timer=setTimeout(()=>{raf=requestAnimationFrame(tick)},rate*(skip-1)-rate*.6);else raf=requestAnimationFrame(tick);
      const dt=clamp((now-last)/1000*10)/10;last=now;time+=dt;
      const hit=mouse.on&&!mouse.busy&&mouse.y<footY-8?view(mouse.x,mouse.y):null;
      if(hit&&!open.some(o=>o.col===hit.col&&o.row===hit.row)){if(open.length===TILES)open.splice(open.reduce((a,o,i)=>o.on<open[a].on?i:a,0),1);open.push({...hit,on:0})}
      for(let i=open.length;i--;){const o=open[i],here=hit&&o.col===hit.col&&o.row===hit.row;o.on=clamp(o.on+dt*(here?4:-1.6));if(!o.on&&!here)open.splice(i,1)}
      draw();
    }
    const sync=()=>{cv.hidden=blocked();if(!raf&&!quiet()){clearTimeout(timer);last=performance.now();raf=requestAnimationFrame(tick)}};
    home.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY-top;mouse.on=e.pointerType!=='touch';mouse.busy=!!e.target.closest('.homeMain,footer :is(button,label,a)')});
    home.addEventListener('pointerleave',()=>{mouse.on=false});
    const watch=new ResizeObserver(()=>{size();sync()});watch.observe(home);watch.observe(main);
    const still=()=>boardMotion.matches||root.classList.contains('still'),fresh=()=>{time=still()?TURN*.6:0;open.length=0};
    let was=home.hidden;new MutationObserver(()=>{if(was&&!home.hidden)fresh();was=home.hidden;sync()}).observe(home,{attributes:true,attributeFilter:['hidden']});
    new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',sync);boardMotion.addEventListener('change',()=>{draw();sync()});
    let load;const set=()=>{ready=build();if(!ready){home.dataset.ais='list';return}load();size();sync()};
    // The graphics driver can restart; everything is then built again.
    cv.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false});cv.addEventListener('webglcontextrestored',set);
    paint().then(f=>{load=f;fresh();set()});
    window.homeHexes={turn:TURN,names:ais.map(x=>x.name),get ready(){return ready},get running(){return !!raf},get shown(){return !cv.hidden},get pulse(){const p=pulse();return {name:p.ai.name,wave:p.wave}},
      get open(){return open.map(o=>({...o}))},hit:(x,y)=>view(x,y-top),at(t){time=t;draw()},get canvas(){return cv}};
  }
  document.readyState==='complete'?start():addEventListener('load',start,{once:true});
})();
