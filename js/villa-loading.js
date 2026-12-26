// Palm Court in miniature. Project the floors, glazing and wood screens into
// a single SVG so the loader can run independently of the WebGL renderer.
(() => {
  const svg=document.getElementById('architecture');
  if(!svg)return;
  const gold='#eac78d',ivory='#ffebc2',bronze='#a47c4b',dark='#141619';
  const ink='url(#ink)',stone='url(#stone)',glass='url(#glass)',wood='url(#wood)';
  const round=n=>Math.round(n*10)/10;
  const point=(x,z,h)=>{
    const d=1.01-(x-300)*.00058+z*.0012;
    return [round(455+(.88*(x-300)+.77*z)/d),round(228+(109-h)/d)];
  };
  const P=p=>point(...p).join(',');
  const path=(d,fill='none',stroke=gold,width=1,opacity=1)=>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" opacity="${opacity}"/>`;
  const line=(points,stroke=gold,width=1,opacity=1)=>path('M'+points.map(P).join('L'),'none',stroke,width,opacity);
  const face=(points,fill,stroke=gold,width=1,opacity=1)=>path('M'+points.map(P).join('L')+'Z',fill,stroke,width,opacity);
  const panel=(x,r,z,b,t,...paint)=>face([[x,z,b],[r,z,b],[r,z,t],[x,z,t]],...paint);
  const side=(x,z,end,b,t,...paint)=>face([[x,z,b],[x,end,b],[x,end,t],[x,z,t]],...paint);
  const deck=(x,r,z,end,y,...paint)=>face([[x,z,y],[r,z,y],[r,end,y],[x,end,y]],...paint);
  const count=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const group=(name,content)=>`<g class="${name}">${content}</g>`;
  const at=(id,x,y,scale=1)=>`<use href="#${id}" transform="translate(${x} ${y}) scale(${scale})"/>`;
  const placed=(id,p,s)=>at(id,...point(...p),s);
  let seed=79;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);

  // Draw the palms as curved ribs with tapered leaflets.
  function palm(){
    let art=path('M-7 231Q-15 116 0 0Q-9 118 5 231Z',ink,bronze,1.2);
    art+=count(34,i=>path('M'+round(-8-Math.sin(i*.09)*4)+' '+(229-i*6)+'l8 -3','none',bronze,.85,.66));
    for(const sign of [-1,1]){
      for(let k=0;k<9;k++){
        const span=[56,91,108,94,79,40,23,78,62][k]*(.78+.32*random());
        const rise=[86,57,32,18,2,-10,75,72,17][k]*(.7+.36*random());
        const drop=[-32,-7,13,38,62,84,-53,4,49][k]+random()*18;
        const xy=t=>[sign*(span*t*(1.5-.5*t)),drop*t*t-2*rise*t*(1-t)];
        const [x,y]=xy(1);
        art+=path(`M0 0Q${round(sign*span*.75)} ${round(-rise)} ${round(x)} ${round(y)}`,'none',gold,1.25,.9);
        let leaves='';
        for(let i=1;i<21;i++){
          const t=i/22,[x0,y0]=xy(t);
          const len=(8+Math.sin(Math.PI*t)*19)*(random()*.45+.65);
          const u=sign*len*(.13+.43*t),v=len*(.84+.54*random());
          leaves+=`M${round(x0)},${round(y0)}q${round(u*.7)} 2 ${round(u)} ${round(v)}q${round(-u*.48)} ${round(-v*.8)} ${round(-u)} ${round(-v)}Z`;
        }
        art+=path(leaves,k%2?bronze:gold,'none',0,.68);
      }
    }
    return art;
  }
  const defs=`<defs>
    <linearGradient id="stone" x2=".93" y2=".27"><stop stop-color="#66523d"/><stop offset=".33" stop-color="#3c342c"/><stop offset=".92" stop-color="#292623"/><stop offset="1" stop-color="#554633"/></linearGradient>
    <linearGradient id="ink" x2="0" y2="1"><stop stop-color="#252427"/><stop offset="1" stop-color="#0d1015"/></linearGradient>
    <linearGradient id="wood"><stop stop-color="#32251e"/><stop offset=".65" stop-color="#62422a"/><stop offset="1" stop-color="#251f1c"/></linearGradient>
    <linearGradient id="glass" x2=".36" y2="1"><stop stop-color="#141a20"/><stop offset=".35" stop-color="#474441"/><stop offset=".57" stop-color="#293035"/><stop offset="1" stop-color="#171b1e"/></linearGradient>
    <linearGradient id="goldDust" x2="0" y2="1"><stop stop-color="#ffdb91" stop-opacity=".8"/><stop offset="1" stop-color="#faad51" stop-opacity="0"/></linearGradient>
    <radialGradient id="amber" cy="0" r=".98"><stop stop-color="#ffdc93"/><stop offset=".4" stop-color="#ffab49" stop-opacity=".55"/><stop offset="1" stop-color="#fa9939" stop-opacity="0"/></radialGradient>
    <radialGradient id="flare"><stop stop-color="#fffce8"/><stop offset=".13" stop-color="#ffdb8f" stop-opacity=".88"/><stop offset="1" stop-color="#ec9540" stop-opacity="0"/></radialGradient>
    <radialGradient id="fade"><stop offset=".46" stop-color="white"/><stop offset="1" stop-color="black"/></radialGradient>
    <mask id="groundFade"><ellipse cx="485" cy="358" rx="490" ry="99" fill="url(#fade)"/></mask>
    <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
      <path d="M0 0V6" stroke="#faddab" stroke-width=".65" opacity=".44"/>
    </pattern>
    <g id="spark"><circle r="14" fill="url(#flare)"/><path d="M-12 0H12M0 -12V12" stroke="#ffecc3" stroke-width=".8"/><circle r="1.8" fill="#fff"/></g>
    <g id="palm">${palm()}</g>
    <g id="bush">${count(34,()=>{const x=round(random()*52-26),y=round(-8-random()*28);return path(`M0 0Q${round(x*.2)} ${y} ${x} ${y}Q${round(x*.45)} ${round(y*.58)} 0 0Z`,dark,random()>.5?gold:bronze,.75,.85)})}</g>
    <g id="spot"><path d="M-2 0L-31 71H31L2 0Z" fill="url(#goldDust)" stroke="none" opacity=".48"/><circle r="11" fill="url(#flare)"/><path d="M-3 0H3" stroke="#fff3ce" stroke-width="2"/></g>
  </defs>`;
  const guides=group('draft',[
    ...[0,119,336,470,600].map(x=>line([[x,-5,-55],[x,-5,271]],gold,.8,.45)),
    ...[0,112,227].map(y=>line([[-120,0,y],[700,0,y]],gold,.85,.55)),
    ...[0,112,227].map(y=>line([[600,-98,y],[600,420,y]],gold,.9,.6)),
    ...[0,119,336,470,600].map(x=>placed('spark',[x,0,227],.48)),
    line([[0,0,259],[600,0,259]],gold,.8,.46),
    ...[0,119,336,470,600].map(x=>line([[x-5,0,254],[x+5,0,264]],gold,1,.85)),
    path('M99 331H935M175 73H879M456 18V402','none',bronze,.7,.46)
  ].join(''));
  const site=`<g mask="url(#groundFade)">
    ${deck(-200,800,-360,400,0,'#191816','none')}
    ${count(23,i=>line([[-180+i*45,-340,0],[-180+i*45,340,0]],bronze,.85,.49))}
    ${count(16,i=>line([[-300,-335+i*47,0],[930,-335+i*47,0]],bronze,.75,.55))}
    ${deck(-16,649,-25,310,.3,'#100f10',gold,1.15)}
    ${group('pool-of-light',deck(200,465,-300,5,1,'url(#goldDust)','none',0,.32))}
    ${count(7,i=>deck(261,369,-319+i*42,-282+i*42,2,stone,gold,.85,.89))}
    ${count(4,i=>panel(212,443,-91+i*16,1+i*3,4+i*3,ink,gold,1.15)+deck(212,443,-91+i*16,-75+i*16,4+i*3,stone,gold,1))}
    ${deck(-5,607,-27,295,13,stone,gold)}
  </g>`;
  const outline=group('outline',[
    line([[0,0,0],[0,0,227],[600,0,227],[600,0,0],[0,0,0]]),
    line([[600,0,227],[600,283,227],[600,283,0],[600,0,0]]),
    line([[0,0,112],[600,0,112],[600,283,112]]),
    ...[56,217,313,415,541].map(x=>line([[x,0,13],[x,0,222]],gold,.9))
  ].join(''));
  // Each opening is drawn from the inside out. The two floors can settle
  // into place independently without stretching the stone or the windows.
  const panes=[];
  function windows(x,r,z,b,t,n){
    const step=(r-x)/n;
    panes.push(panel(x,r,z,b,t,'white','none'));
    let s=panel(x,r,z,b,t,glass,bronze,1.4);
    s+=group('lamplight',panel(x,r,z,b,t,'url(#amber)','none',0,.72));
    s+=count(2*n,i=>line([[x+step*i/2,z,b],[x+step*i/2,z,t]],gold,.8,i%2?.25:.6));
    s+=count(n,i=>{
      const left=x+step*i;
      return face([[left,z,b+13],[left+step,z,t-15],[left+step,z,t-2],[left,z,b+30]],'#faefda','none',0,.068)
        +panel(left,left+2,z,b,t,dark,bronze,.88);
    });
    s+=line([[x,z,t-8],[r,z,t-8]],ivory,1.1,.8);
    return s;
  }
  function pillar(x,r,z,b,t){
    return side(r,z,z+18,b,t,ink,bronze,.8)+panel(x,r,z,b,t,stone,gold,1.3)+
      panel(x,r,z,b,t,'url(#hatch)','none')+
      count(Math.floor((t-b)/41),i=>line([[x,z,b+(i+1)*41],[r,z,b+(i+1)*41]],gold,.8,.48));
  }
  function fins(x,r,z,b,t,n){
    return count(n,i=>{
      const a=x+(r-x)*i/n;
      return `<g class="fin" style="--i:${i}">`+side(a+4,z,z+11,b,t,ink,bronze,.8)+
        panel(a,a+4,z,b,t,wood,gold,1)+line([[a,z,b],[a,z,t]],ivory,.85)+'</g>';
    });
  }
  function slab(x,r,z,h,depth){
    return deck(x,r,z,0,h,ink,gold,1.2)+side(r,z,depth,h,h+9,ink,gold,1.15)+
      panel(x,r,z,h,h+9,stone,gold,1.4)+line([[x,z,h+6],[r,z,h+6]],ivory,.75,.8);
  }
  function rail(x,r,z,h){
    return panel(x,r,z,h,h+28,'#293236',gold,.85,.58)+
      count(6,i=>line([[x+(r-x)*i/5,z,h],[x+(r-x)*i/5,z,h+28]],gold,.8,.7))+
      line([[x,z,h+28],[r,z,h+28]],ivory,1.65,.9);
  }
  function flank(b,t){
    return side(600,0,282,b,t,ink,gold,1.4)+side(600,16,255,b+12,t-5,glass,bronze,.9)+
      group('lamplight',side(600,16,255,b+12,t-5,'url(#amber)','none',0,.42))+
      count(9,i=>side(600,15+i*28,21+i*28,b+10,t-4,dark,bronze,.8))+
      side(600,196,237,b,t,stone,gold,.9)+side(600,196,237,b,t,'url(#hatch)','none');
  }
  const ground=group('ground-tier',[
    flank(12,105),panel(0,600,0,13,106,dark,bronze),
    // Recessed garage, entry portal and stone spine.
    panel(12,206,0,13,105,ink,bronze),panel(66,164,0,19,94,wood,bronze),
    count(13,i=>line([[67+i*8,0,19],[67+i*8,0,94]],gold,.7,.4)),
    pillar(0,18,-21,13,105),pillar(167,226,-21,13,105),
    windows(228,392,0,13,106,4),panel(247,310,-2,14,100,wood,ivory),
    line([[301,-2,38],[301,-2,76]],ivory,2.6),windows(456,587,0,13,105,3),
    pillar(445,463,-10,13,106),pillar(587,600,0,13,106),
    group('lamplight', [47,123,267,339,502,562].map(x=>placed('spot',[x,-12,104],.85)).join('')),
    slab(-4,604,-26,105,286)
  ].join(''));
  const upper=group('upper-tier',[
    flank(114,219),panel(0,600,0,114,219,dark,bronze),
    group('windows',windows(10,212,0,114,220,5)+windows(221,442,0,114,220,5)+windows(464,598,0,114,220,4)),
    pillar(0,16,-18,114,220),pillar(211,233,-18,114,220),
    pillar(445,468,-12,114,220),pillar(586,600,0,114,220),
    fins(21,72,-9,115,218,6),fins(537,587,-9,115,218,6),
    group('lamplight',[98,169,273,346,505].map(x=>placed('spot',[x,-9,217],.81)).join('')),
    rail(16,210,-22,115),rail(234,358,-22,115),rail(466,588,-20,115)
  ].join(''));
  const roof=group('roof-tier',slab(-6,607,-29,219,287)+
    panel(13,577,-3,228,234,ink,gold,1.1)+side(577,-3,262,228,234,ink,gold,1.1)+
    line([[-6,-29,220],[607,-29,220],[607,287,220]],ivory,1.9));
  const portal=group('portal',pillar(413,452,-34,13,222)+fins(351,413,-34,13,221,7)+
    panel(339,452,-34,220,227,stone,ivory,1.3)+
    group('lamplight',placed('spot',[428,-35,219],1.1)));
  function bed(x,r,z){
    return deck(x,r,z,z+34,19,dark,bronze,.85)+
      count(Math.ceil((r-x)/20),i=>placed('bush',[x+i*20+9,z+8,16],round(.58+random()*.4)))+
      side(r,z,z+34,1,15,ink,bronze)+panel(x,r,z,1,15,stone,gold)+
      line([[x,z,12],[r,z,12]],gold,1.1);
  }
  const greenery=group('garden',bed(52,210,-89)+bed(449,580,-86)+
    group('garden-lamps',[56,124,202,454,513,579].map(x=>placed('spark',[x,-90,14],.74)).join(''))+
    at('palm',156,113,.98)+at('palm',891,158,.77)+at('palm',846,218,.57));
  const reflection=`<defs>
    <clipPath id="window-panes">${panes.join('')}</clipPath>
    <linearGradient id="sun-ray"><stop stop-color="#fff4cd" stop-opacity="0"/>
      <stop offset=".67" stop-color="#fff4cd" stop-opacity=".3"/>
      <stop offset="1" stop-color="#fff4cd" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <g clip-path="url(#window-panes)"><g class="window-sheen">
    <path d="M-190 350L-12 30H102L-76 350Z" fill="url(#sun-ray)"/>
    <path d="M-65 350L113 30H142L-36 350Z" fill="#fff2c1" opacity=".08"/>
  </g></g>`;
  const edges=[
    [[-6,-29,226],[607,-29,226],[607,287,226]],
    [[604,286,114],[604,-26,114],[-4,-26,114]],
    [[351,-34,13],[351,-34,227],[452,-34,227],[452,-34,13]],
    [[212,-91,4],[443,-91,4]]
  ];
  const rays=edges.map((pts,i)=>`<path class="trace" pathLength="100" style="--i:${i}" d="M${pts.map(P).join('L')}"/>`).join('');
  const stars=[[-6,-29,227],[607,-29,227],[351,-34,114],[604,-26,114],[0,-26,114],[443,-91,4],[210,-89,15]]
    .map((p,i)=>`<g class="glint" style="--i:${i}">${placed('spark',p,1)}</g>`).join('');
  const aerial=count(30,i=>`<circle class="mote" style="--i:${i}" cx="${round(96+random()*801)}" cy="${round(94+random()*262)}" r="${round(.55+random()*1.25)}" fill="#ffdc9d" stroke="none"/>`);
  svg.innerHTML=defs+guides+outline+group('site',site)+ground+upper+reflection+roof+portal+greenery+rays+stars+aerial;
})();
