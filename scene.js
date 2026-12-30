// Live particle valley. Projected ridge profiles are shared by the filaments and point cloud.
(() => {
  const hero = document.querySelector(".hero");
  const stage = hero.querySelector(".stage");
  const title = hero.querySelector("h1");
  const motion = document.querySelector("#motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.querySelector("#cloud");
  const lines = document.querySelector("#circuit");
  const ctx = lines.getContext("2d");
  let width, height, dpr, elapsed = 0, last = 0, frameId;
  let visible = false, paused = reduced.matches;
  const target = {x:0, y:0};
  let mx = 0, my = 0;
  title.replaceChildren(...Array.from(title.dataset.text, char => {
    const span = document.createElement("span");
    span.textContent = char;
    return span;
  }));
  title.setAttribute("aria-label",title.dataset.text);

  // Each strip is a ridge in the valley. One sample stores the crest, the slope,
  // the curvature of a fold and the intensity of the travelling light.
  const land = hero.querySelector("#landscape");
  const brush = land.getContext("2d");
  const layerCount = 7;
  let columns, profiles;
  const {sin, cos, exp, PI} = Math;
  // Distant pinpricks and two nearer groups move at different speeds.
  const dust = Array.from({length:1150}, () => ({
    x:Math.random(), y:Math.random(), r:.32+Math.random()**3*.86, phase:Math.random()*6.28
  }));
  function sky(t) {
    const count=width<720 ? 340 : dust.length;
    brush.fillStyle="#dfbcff";
    for(let i=0;i<count;i++){
      const star=dust[i];
      const d=star.r*star.r;
      const x=(star.x+t*.005*d+mx*.018*d+1)%1;
      const y=(star.y+.009*sin(t*.31+star.phase)-my*.012*d)*.74;
      brush.globalAlpha=(.35+.21*sin(star.phase+t*1.16))*Math.min(1,.27+Math.abs(x-.5)*2);
      brush.fillRect(width*x,height*y,star.r,star.r);
    }
    brush.globalAlpha=1;
    for(const side of [-1,1]){
      const dx=.5+side*(.43+.04*sin(t*.42));
      const dy=.43+.06*sin(.56*t+side);
      glow(dx,dy,.23,.32,"#6c27b12b","#35157d1f");
    }
  }

  function createField() {
    const gl = canvas.getContext("webgl2", {alpha:true, antialias:false, depth:false});
    if (!gl) return;
    const program = gl.createProgram();
    function shader(type, source) {
      const s = gl.createShader(type);
      gl.shaderSource(s, "#version 300 es\n" + source);
      gl.compileShader(s);
      gl.attachShader(program, s);
      gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER, `
      precision highp float;
      layout(location=0) in vec4 profile;
      uniform float time, pixel, advance;
      uniform int cols, rows;
      out vec4 tone;
      out float blur;
      float hash(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        int column=gl_InstanceID%cols;
        int layer=gl_InstanceID/cols;
        float depth=float(layer)/6.;
        float x=float(column)/float(cols-1);
        float seed=hash(vec2(float(gl_InstanceID),float(gl_VertexID)));
        float rare=smoothstep(.963,1.,seed);
        float v=fract((float(gl_VertexID)+.5)/float(rows)+time*(.051+.068*depth)+advance*.45);
        float flicker=.72+.28*sin(time*3.+seed*30.);
        float y=profile.x+v*(profile.y+profile.z*(1.-v));
        float intensity=profile.w;
        float focus=1.-smoothstep(.4,.99,v);
        // The near plane has large, soft out-of-focus points.
        blur=smoothstep(.85,1.08,depth+v*.11);
        float size=(1.+depth*1.1+seed*1.35+rare*2.)*(.78+.4*v);
        float alpha=(.19+.65*seed*seed+.25*rare)*flicker*(.33+focus*.67);
        if(layer==6){
          size*=2.6+4.3*v;
          alpha*=smoothstep(.77,.99,seed)*.85;
          y+=.018*sin(seed*71.+time+12.*x);
        }
        alpha*=smoothstep(.0,.06,v)*(1.-smoothstep(.73,1.,v));
        x+=(seed-.5)*.55/float(cols);
        y+=(seed-.5)*.0035;
        gl_Position=vec4(x*2.-1.,1.-2.*y,0.,1.);
        vec3 violet=mix(vec3(.48,.21,1.),vec3(.81,.38,1.),.5+.5*sin(8.*x+depth*7.+time*.5));
        vec3 rgb=mix(violet,vec3(.97,.87,1.),clamp(rare*.52+intensity*.2,0.,1.));
        tone=vec4(rgb,alpha*(.42+.65*intensity));
        gl_PointSize=max(1.,size*pixel);
      }`);
    shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      in vec4 tone;
      in float blur;
      out vec4 color;
      void main(){
        float r=2.*length(gl_PointCoord-.5);
        float k=mix(1.-smoothstep(.12,1.,r),exp(-3.8*r*r)*(1.-smoothstep(.75,1.,r)),blur);
        color=vec4(tone.rgb,tone.a*k);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn(gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
    gl.vertexAttribDivisor(0,1);
    const loc = {};
    for (const name of ["time","pixel","advance","rows","cols"]) loc[name] = gl.getUniformLocation(program,name);
    return (t, progress) => {
      const rows = width < 760 ? 21 : 32;
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER,profiles,gl.DYNAMIC_DRAW);
      gl.uniform1i(loc.cols,columns);
      gl.uniform1i(loc.rows,rows);
      gl.uniform1f(loc.pixel,dpr*Math.min(1.5,Math.max(.8,width/1440)));
      gl.uniform1f(loc.time,t);
      gl.uniform1f(loc.advance,progress);
      gl.drawArraysInstanced(gl.POINTS,0,rows,columns*layerCount);
    };
  }
  let drawField = brush && createField();
  canvas.addEventListener("webglcontextlost",e => {e.preventDefault();drawField=null});
  canvas.addEventListener("webglcontextrestored",() => {drawField=createField();refresh()});

  function glow(x,y,rx,ry,inner,outer) {
    brush.save();
    brush.translate(x*width,y*height);
    brush.scale(rx*width,ry*height);
    const g=brush.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,inner);
    g.addColorStop(.42,outer);
    g.addColorStop(1,"rgba(75,30,200,0)");
    brush.fillStyle=g;
    brush.fillRect(-1,-1,2,2);
    brush.restore();
  }
  function trace(offset,v,step=4) {
    brush.beginPath();
    for (let i=0;i<columns;i+=step) {
      const j=offset+i*4;
      const y=profiles[j]+v*(profiles[j+1]+profiles[j+2]*(1-v));
      brush.lineTo(i*width/(columns-1),height*y);
    }
  }
  function landscape(t, progress) {
    if (!brush) return;
    brush.clearRect(0,0,width,height);
    const narrow=width<720;
    const horizon=.704+.009*sin(.68*t)+my*.012;
    const center=.5+.056*sin(.38*t)+mx*.025;
    brush.globalCompositeOperation="lighter";
    sky(t);
    glow(center,horizon,.48,.265,"#9551edaa","#4b2a9533");
    glow(center,horizon,.31,.084,"#ffeaff","#a65dda77");
    glow(center,horizon,.19,.009,"#ffe5ffd9","#b58cff44");
    for(let n=0;n<layerCount;n++){
      if (n===6 && !drawField) break;
      const offset=n*columns*4;
      const depth=n/(layerCount-1);
      const near=depth*depth;
      const direction=n%2===0?1:-1;
      const phase=t*(.48+.49*depth)*direction+2.17*n;
      const light=.5+.52*sin(phase*.91+1.2*n);
      const push=.022*mx*depth+.035*sin(.52*t+depth*3.2);
      const lift=(narrow ? .68 : 1)*(.174+.074*sin(.56*t+n*1.91));
      for(let i=0;i<columns;i++){
        const x=i/(columns-1);
        const u=x-center+push;
        const side=.5-.5*cos(PI*Math.min(1,Math.abs(u)*1.96));
        const amp=(.01+.023*depth+.032*side)*(narrow ? .7 : 1);
        const swell=sin(8*u+phase)+.5*cos(14*u-phase*1.3+n)+.22*sin(29*u+phase*1.7);
        const ripple=.09*sin(47*u+phase*1.32)+.035*cos(85*u-phase*2.1);
        let y=horizon+.012*n+.148*near-lift*side*side*(1-.56*near)
          +amp*(swell+ripple)+depth*my*.035;
        // Keep the central light and the lettering clear at every camera angle.
        y=Math.max(y,(narrow ? .665 : .678)-.32*side*side);
        const dx=x-.5-mx*.5, dy=y-.5+my*.5;
        y-=.03*exp(-48*(dx*dx+dy*dy));
        const j=offset+i*4;
        profiles[j]=y;
        profiles[j+1]=.058+.145*depth+.048*sin(phase+11*x);
        profiles[j+2]=.19*sin(10*x+phase*.88+n)+.06*cos(24*u-phase);
        profiles[j+3]=.62+.38*cos(16*u+phase*1.8)+1.5*exp(-125*(x-light)**2);
      }
      if(n===6) continue;
      // Translucent faces build atmospheric depth; the thinner filaments follow the folds.
      brush.globalCompositeOperation="source-over";
      trace(offset,0);
      brush.lineTo(width,height*1.3);
      brush.lineTo(0,height*1.3);
      brush.closePath();
      const face=brush.createLinearGradient(0,height*.48,0,height);
      face.addColorStop(0,"#4721a675");
      face.addColorStop(.5,"#1e105d88");
      face.addColorStop(1,"#030216c0");
      brush.fillStyle=face;
      brush.fill();
      brush.globalCompositeOperation="lighter";
      const thread=brush.createLinearGradient(0,0,width,0);
      const pulse=Math.max(.081,Math.min(.919,light));
      thread.addColorStop(0,"#682be4");
      thread.addColorStop(pulse-.08,n%2?"#7136fd":"#c448eb");
      thread.addColorStop(pulse,"#ffdfff");
      thread.addColorStop(pulse+.08,"#8851fa");
      thread.addColorStop(1,n%2?"#ce62fd":"#6050ef");
      brush.strokeStyle=thread;
      for(const [weight,alpha] of [[28,.04],[12,.07],[4,.18],[1.25,.93]]){
        trace(offset,0);
        brush.lineWidth=weight;
        brush.globalAlpha=alpha;
        brush.stroke();
      }
      const count=narrow?15:23;
      for(let f=1;f<=count;f++) {
        const v=f/count;
        trace(offset,v*v*.89);
        brush.globalAlpha=(.26+.10*sin(f*1.1+phase))*(1-v)+.026;
        brush.lineWidth=.8;
        brush.stroke();
      }
      // A second, animated dotted surface for devices without WebGL.
      if(!drawField){
        brush.setLineDash([1.1,3+n*.45]);
        brush.lineCap="round";
        brush.lineDashOffset=phase*5;
        for(let f=0;f<20;f++){
          const v=(f/20+t*.085+progress*.2)%1;
          trace(offset,v);
          brush.lineWidth=1.2+.32*n;
          brush.globalAlpha=.46*sin(PI*v);
          brush.stroke();
        }
        brush.setLineDash([]);
        brush.lineCap="butt";
      }
      brush.globalAlpha=1;
      const pos=offset+4*Math.round(pulse*(columns-1));
      glow(pulse,profiles[pos],.063,.025,"#e3bbffbb","#9a53ff42");
    }
    if(!stage.classList.contains("live")) stage.classList.add("live");
  }
  const stars = Array.from({length:240}, () => ({
    angle:Math.random()*Math.PI*2, depth:.28+Math.random(), y:Math.random(), r:Math.random()**3*1.6+.4
  }));
  function circuitry(t) {
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.translate(width*.5,height*.46);
    for (const star of stars) {
      const a = star.angle + .074*t;
      const z = 1 + Math.cos(a)*.32;
      const x = (Math.sin(a)*star.depth*.61 + mx*.032)*width/z;
      const y = ((star.y-.5)*.91+Math.cos(t*.38+a)*.022-my*.02)*height/z;
      const strength = Math.min(1,Math.abs(x)/width*3+Math.abs(y)/height);
      ctx.globalAlpha = strength*(.43+.28*Math.cos(a*4+t*.93));
      ctx.fillStyle = "#d6bcff";
      ctx.beginPath();
      ctx.arc(x,y,star.r/z,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
    if (width < 650) return;
    // Copper traces with light pulses travelling toward the centre from each side.
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(side===1?0:width,height*(side===1?.36:.32));
      ctx.scale(side,1);
      ctx.translate(mx*side*8,my*-6);
      for (let j=0;j<7;j++) {
        const x=width*(.035+.017*j);
        const k=(j%3===1?-1:1);
        const y=(j-3)*height*.045;
        const step=width*(.025+.01*(j%4));
        const end=x+step+width*(.028+.025*(j%3));
        const ey=y+step*k;
        const f=(1+t*.087+j*.37+side*.1)%1;
        const gradient=ctx.createLinearGradient(0,0,end,0);
        const center=.08+.84*f;
        gradient.addColorStop(0,"#9567ff09");
        gradient.addColorStop(center-.075,"#b791ff24");
        gradient.addColorStop(center,"#dabdff80");
        gradient.addColorStop(center+.075,"#b791ff20");
        gradient.addColorStop(1,"#b791ff16");
        ctx.strokeStyle=gradient;
        ctx.lineWidth=.85;
        ctx.beginPath();
        ctx.moveTo(-10,y);
        ctx.lineTo(x,y);
        ctx.lineTo(x+step,ey);
        ctx.lineTo(end,ey);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(end+2.6,ey,2.25,0,Math.PI*2);
        ctx.strokeStyle="#c6a1ff44";
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  function paint() {
    const t = elapsed;
    const progress = paused ? 0 : Math.max(0,Math.min(1, scrollY/height));
    const orbit = Math.sin(t*.26);
    const atmosphere = 1 - Math.min(1,progress*1.65);
    hero.querySelector('.slides').style.opacity=atmosphere;
    const yaw = orbit*1.8 + mx*4;
    stage.style.transform = 'scale('+(1 + progress*.26)+') translateY('+progress*12+'%)';
    title.style.transform = 'rotateY('+yaw+'deg) rotateX('+(-my*4)+'deg)';
    Array.from(title.children).forEach((char,i) => {
      char.style.transform = 'rotateY('+((1.5-i)*(3+orbit*1.5))+'deg)';
    });
    landscape(t,progress);
    drawField?.(t,progress);
    circuitry(t);
  }
  function tick(now) {
    if (now-last >= (width < 720 ? 32 : 16)) {
      elapsed += Math.min((now-last)/1000,.18);
      last = now;
      mx += (target.x-mx)*.08;
      my += (target.y-my)*.08;
      paint();
    }
    frameId = requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frameId);
    if (!visible || document.hidden || !width) return;
    paint();
    last=performance.now();
    if (!paused) frameId=requestAnimationFrame(tick);
  }
  function setPaused(value) {
    paused = value;
    hero.classList.toggle("paused",paused);
    motion.setAttribute("aria-label",paused ? "播放动画" : "暂停动画");
    refresh();
  }
  motion.onclick=()=>setPaused(!paused);
  reduced.onchange=()=>setPaused(reduced.matches);
  setPaused(paused);
  hero.addEventListener("pointermove",e=>{
    if (e.pointerType==="touch") return;
    target.x=2*e.clientX/width-1;
    target.y=1-2*(e.clientY+scrollY)/height;
  });
  hero.addEventListener("pointerleave",()=>{target.x=target.y=0});
  new ResizeObserver(()=>{
    width=hero.clientWidth;
    height=hero.clientHeight;
    dpr=Math.min(devicePixelRatio, width>1600?1.25:1.6);
    columns=4*Math.round(Math.min(820,Math.max(180,width/2.35))/4)+1;
    profiles=new Float32Array(columns*layerCount*4);
    land.width=lines.width=canvas.width=Math.round(width*dpr);
    land.height=lines.height=canvas.height=Math.round(height*dpr);
    brush?.setTransform(dpr,0,0,dpr,0,0);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    refresh();
  }).observe(hero);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    refresh();
  }).observe(hero);
  document.addEventListener("visibilitychange",refresh);
})();
