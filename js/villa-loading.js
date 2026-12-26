// The preview is entirely local and never changes the saved villa finishes.
(function(){
  const svg=document.querySelector('#architecture');
  const controls=[...document.querySelectorAll('.tile-preview [data-finish]')];
  const turn=document.querySelector('#turnPreview');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  // A 300 × 300 floor, projected down either side of the room at the same angle.
  const at=(x,y,z=0)=>`translate(${380+x-y} ${192+.46*(x+y)-z})`;
  const fade=(id,colors,axis='x')=>{
    const stops=colors.split(' ');
    return `<linearGradient id="${id}" ${axis==='y'?'x2="0" y2="1"':axis==='d'?'x2=".82" y2="1"':''}>`+
      stops.map((color,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="#${color}"/>`).join('')+'</linearGradient>';
  };
  const shadow=(x,y,w,h,alpha=.5)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="url(#soft)" opacity="${alpha}"/>`;
  const defs=`<defs>
    ${fade('linen','fffefa e4dfd4 cbc2b6','y')}
    ${fade('fabric','f6f2e9 ded8cc d1c9bc b3a99d','y')}
    ${fade('end','c3b9ac a69c90','d')}
    ${fade('oak','796050 49382e 8a705c 715342 47372d')}
    ${fade('sage','9fae95 637961 324e43','d')}
    ${fade('clay','faf9f3 e1dcd2 a1988b')}
    ${fade('glassView','a9c3cc eaf0ec f8f8ec','y')}
    ${fade('plaster','bab6ac e4e1d9 f3f0e8 e9e6dc','d')}
    ${fade('drape','d9d7cf ffffff faf9f6 d2d1cb')}
    ${fade('base','c5bfb4 e6e1d7','y')}
    <radialGradient id="soft"><stop stop-color="#231f19" stop-opacity=".84"/><stop offset="1" stop-color="#282c28" stop-opacity="0"/></radialGradient>
    <radialGradient id="globe" cx=".33" cy=".25" r=".78"><stop stop-color="#fff"/><stop offset=".6" stop-color="#f6f5ed"/><stop offset="1" stop-color="#c4c1b8"/></radialGradient>
    <linearGradient id="roomShade" x1=".2" x2=".65" y2="1"><stop stop-color="#35352d" stop-opacity=".39"/><stop offset="1" stop-color="#403934" stop-opacity="0"/></linearGradient>
    <pattern id="pearl" width="208" height="173" patternUnits="userSpaceOnUse">
      <rect width="208" height="173" fill="#f7f6f2"/>
      <path d="M-5 17L34 25 60 22 103 45 136 42 154 50 206 54M66 120L90 127 105 144 149 151" stroke="#d9d9d6" opacity=".44" stroke-width="5"/>
      <path d="M-10 14L16 19 27 25 55 24 63 21 109 46 121 48 141 42 169 53 215 58M82 33L96 32 111 37 141 42M63 120L89 126 112 147 148 151 178 176M3 99L14 104 32 124 52 131" stroke="#b1b6b7" opacity=".7" stroke-width="1.2"/>
    </pattern>
    <pattern id="stone" width="91" height="84" patternUnits="userSpaceOnUse">
      <rect width="91" height="84" fill="#bdb4a7"/>
      ${repeat(26,i=>`<path d="M${i*17%91} ${i*i*13%83}l${i%9+3} -1" stroke="${i%3?'#988f83':'#f6f5f1'}" stroke-width="${i%4+1}" opacity=".46"/>`)}
    </pattern>
    <pattern id="slate" width="110" height="135" patternUnits="userSpaceOnUse">
      <rect width="110" height="135" fill="#3d4648"/>
      <path d="M26 0L35 30 23 48 22 87 7 103 2 140M20 53L12 59 8 71M91 0L76 26 77 46 46 80 44 120 37 140" stroke="#848e90" stroke-width="1.6"/>
      <path d="M85 0L74 30 61 49 56 68 34 91 26 127" stroke="#5f6868" stroke-width="8" opacity=".45"/>
    </pattern>
    <clipPath id="room-edge"><path d="M80 330 380 192 680 330 380 468Z"/></clipPath>
    <clipPath id="view"><rect x="12" y="-155" width="276" height="150"/></clipPath>
  </defs>`;
  // The view through the sliding doors is part of the illustration.
  const garden=`<g clip-path="url(#view)">
    <rect x="10" y="-157" width="280" height="155" fill="url(#glassView)"/>
    <path d="M0 -77Q60 -123 120 -91T232 -99L300 -115V0H0" fill="#c2d0c5"/>
    <path d="M0 -48Q115 -121 200 -72L300 -102V0H0" fill="#96aa98"/>
    <path d="M0 -55Q85 -82 148 -53T300 -66V0H0" fill="#718974"/>
    <path d="M0 -37H300V-8H0Z" fill="#a4c3c0"/>
    <path d="M0 -39H300M0 -9H300" stroke="#f6f6ef" stroke-width="5"/>
    ${repeat(7,i=>`<path d="M${(i*53)%220} ${-30+i*3}h${i*8+21}" stroke="#eef8f8" opacity=".7"/>`)}
    <g transform="translate(179 -98) scale(.66)" fill="#4d6d5c">
      <path d="M-4 92Q7 34 -2 0Q1 41 -11 92Z"/>
      ${repeat(9,i=>`<path transform="rotate(${i*26-194}) scale(${i%3*.16+.7})" d="M0 0Q34 -37 80 8Q69 -5 48 -8L49 -12 42 -8 28 -5 33 -12 22 -5Z"/>`)}
    </g>
    <path d="M-10 -20L97 -160H156L36 -5H0ZM102 0L222 -156H239L114 0Z" fill="white" opacity=".18"/>
    <path d="M0 -151H300M0 -7H300M12 -157V0M76 -157V0M150 -157V0M224 -157V0M288 -157V0" stroke="#303b39" stroke-width="4"/>
  </g>`;
  const walls=`<g class="room-walls">
    <path d="M68 336V162L380 18 692 162V336L680 330 380 192 80 330Z" fill="#fff"/>
    <path d="M68 162L80 168V330L68 336Z" fill="#c0bcb3"/>
    <path d="M692 162L680 168V330L692 336Z" fill="#dedbd1"/>
    <g transform="matrix(1 -.46 0 1 80 330)">
      <path d="M0 0V-162H300V0Z" fill="#e2e0da"/>${garden}
      ${repeat(2,k=>`<g transform="translate(${k?300:0} 0) scale(${k?-1:1} 1)">
        ${repeat(4,i=>`<path transform="translate(${i*9+6})" d="M0 -156H11L14 -3Q7 2 -2 -2Z" fill="url(#drape)" opacity="${.98-i*.06}"/>`)}
      </g>`)}
      <path d="M0 -162H300V-153H0Z" fill="#fcfcf8"/>
    </g>
    <g transform="matrix(1 .46 0 1 380 192)">
      <path d="M0 0V-162H300V0Z" fill="url(#plaster)"/>
      <path d="M2 -136L70 -162H184L0 -41ZM0 -27L225 -147V-124L0 -3Z" fill="#fff" opacity=".37"/>
      <path d="M222 -162H300V0H222Z" fill="#4e3d32"/>
      ${repeat(13,i=>`<path d="M${222+i*6} -162h4V-1h-4Z" fill="url(#oak)"/>`)}
      <path d="M0 -7H222V0H0Z" fill="#bdb9b0"/>
      <g transform="translate(72 -143)">
        <rect x="4" y="4" width="112" height="74" fill="#786b5d" opacity=".25"/>
        <rect width="112" height="74" fill="#f8f5ee" stroke="#554739" stroke-width="3"/>
        <path d="M9 65V33a23 23 0 0 1 46 0v32Z" fill="#b86c51"/>
        <circle cx="77" cy="22" r="12" fill="#b9ac94"/>
        <path d="M9 65V47Q40 53 53 38T103 46V65" fill="#6a7d6c"/>
        <path d="M41 65Q74 34 103 56V65Z" fill="#30453e"/>
      </g>
    </g>
  </g>`;
  const floorBase=`<g transform="translate(0 12)">
    ${shadow(379,339,375,166,.24)}${shadow(378,410,217,88,.25)}
    <path d="M68 324L380 468 692 324 692 336 380 480 68 336Z" fill="#a49e92"/>
    <path d="M380 468L692 324V336L380 480Z" fill="url(#base)"/>
    <path d="M68 324 80 318 380 456 680 318 692 324 380 468Z" fill="#fdfcfa"/>
  </g>`;
  // Each cushion has a top, front and return on the same axes as the floor.
  function block(x,y,z,w,d,h,top='linen',front='fabric'){
    return `<g transform="${at(x,y,z+h)}">
      <g transform="matrix(1 .46 0 1 ${-d} ${d*.46})"><rect width="${w}" height="${h}" rx="4" fill="url(#${front})"/></g>
      <g transform="matrix(1 -.46 0 1 ${w-d} ${(w+d)*.46})"><rect width="${d}" height="${h}" rx="4" fill="url(#end)"/></g>
      <g transform="matrix(1 .46 -1 .46 0 0)"><rect width="${w}" height="${d}" rx="4" fill="url(#${top})"/></g>
    </g>`;
  }
  function pillow(x,y,color,tilt){
    return `<g transform="${at(x,y,48)} rotate(${tilt})">
      <path d="M-22 12Q-20 29 17 27L25 17Z" fill="#705749" opacity=".22"/>
      <path d="M-17 -24Q-4 -15 12 -16L20 -16Q25 -1 15 23Q1 18 -21 14Q-15 -5 -17 -24Z" fill="${color}"/>
      <path d="M16 -13Q19 3 13 18L9 12 12 20 -16 13" stroke="#292e2b" stroke-width="1" opacity=".21"/>
    </g>`;
  }
  const seating=`<g class="seating">
    <g transform="matrix(1 .46 -1 .46 380 192)">
      ${shadow(137,51,147,67,.65)}${shadow(134,49,112,51,.88)}
      <rect x="42" y="18" width="180" height="60" rx="6" fill="#564c40"/>
    </g>
    ${block(31,8,5,196,72,16)}
    ${block(33,6,19,189,20,42)}
    ${block(31,10,13,17,70,29)}
    ${repeat(3,i=>block(48+54*i,25,20,53.6,56,14))}
    ${repeat(3,i=>block(48+54*i,17,34,53.6,19,32))}
    ${pillow(71,45,'url(#sage)',15)}
    ${pillow(99,49,'url(#linen)',28)}
    ${pillow(190,43,'#b77c5f',31)}
    ${pillow(170,49,'url(#sage)',16)}
    ${block(210,10,13,17,70,29)}
  </g>`;
  const pendant=(x,y,len,r)=>`<g transform="${at(x,y,182)}">
    <path d="M0 0V${len}" stroke="#373a37" stroke-width="1.5"/>
    <rect x="-4" y="${len-5}" width="8" height="10" fill="#373837"/>
    <circle cy="${len+r-1}" r="${r}" fill="url(#globe)"/>
  </g>`;
  function leaves(n){
    return repeat(n,i=>{
      const x=(i%2?1:-1)*(15+i*29%43),y=-42-i*31%75;
      return `<g><path d="M0 0Q0 ${y*.68} ${x} ${y}" stroke="#486047" stroke-width="1.7"/>
        <g transform="translate(${x} ${y}) rotate(${(i%2?1:-1)*(i*23%68+12)})">
          <path d="M0 0Q-26 -15 -1 -46Q27 -13 0 0" fill="${['#42674d','#748961','#2b5342','#67805a'][i%4]}"/>
          <path d="M0 0Q-26 -15 -1 -46Z" fill="#1a342e" opacity=".24"/>
        </g></g>`;
    });
  }
  const plant=`<g transform="${at(42,243)}">
    ${shadow(9,1,50,18,.48)}${shadow(1,1,25,10,.72)}
    <path d="M-22 -36H22L18 -4Q0 7 -18 -4Z" fill="url(#clay)"/>
    <ellipse cy="-36" rx="22" ry="9" fill="#f9f8f1"/>
    <ellipse cy="-36" rx="18" ry="6" fill="#4a4338"/>
    <g transform="translate(0 -36)"><g class="leaves">${leaves(11)}</g></g>
  </g>`;
  const tables=`<g transform="${at(264,41)}">
    ${shadow(0,0,43,17)}
    <path d="M-16 -35V0Q0 9 16 0V-35Z" fill="url(#oak)"/>
    <ellipse cy="-34" rx="25" ry="11" fill="#584439"/>
    <ellipse cy="-38" rx="25" ry="11" fill="#927764"/>
    <path d="M-8 -39Q-14 -49 -4 -55V-65H4V-55Q14 -49 8 -39Q0 -35 -8 -39Z" fill="url(#globe)"/>
  </g>${pendant(264,25,63,15)}${pendant(250,42,43,10)}
  <g transform="${at(140,148)}">
    ${shadow(12,2,77,30,.45)}${shadow(0,1,45,18,.79)}
    <path d="M-31 -29H31V-2Q0 22 -31 -2Z" fill="url(#oak)"/>
    ${repeat(17,i=>`<path d="M${i*3.5-28} -22V${9-(8-i)**2*.1}" stroke="#31251f" opacity=".54" stroke-width="2"/>`)}
    <ellipse cy="-26" rx="51" ry="23" fill="#a9a498"/>
    <ellipse cy="-32" rx="51" ry="23" fill="#fcfaf4"/>
    <g transform="matrix(1 .35 -1 .6 0 -42)">
      <rect width="30" height="25" fill="#4a514b"/><rect y="-3" width="30" height="23" fill="#9a9c91"/>
      <rect x="3" y="-6" width="26" height="18" fill="#e3dacb"/>
    </g>
    ${shadow(-17,-34,18,7)}
    <path d="M-25 -36Q-34 -52 -22 -57V-63H-12V-57Q0 -52 -8 -36Q-15 -30 -25 -36Z" fill="url(#sage)"/>
    <g transform="translate(-17 -62) scale(.26 .27)">${leaves(6)}</g>
  </g>`;
  svg.innerHTML=defs+floorBase+walls+`
    <g transform="matrix(1 .46 -1 .46 380 192)">
      <rect width="300" height="300" fill="#9d9a93"/>
      <g id="previewFloor"></g>
    </g>
    <g pointer-events="none" clip-path="url(#room-edge)">
      <path d="M80 330 380 192 680 330 380 468Z" fill="url(#roomShade)"/>
      <g class="sunlight" fill="#fff" opacity=".31">
        ${repeat(4,i=>`<path transform="translate(${i*74} ${-i*34.04})" d="M93 324l69 -31.74 292 106 -69 31.74Z"/>`)}
      </g>
    </g>
    <g class="furnishings" pointer-events="none">${seating}${tables}${plant}</g>`;
  const floor=svg.querySelector('#previewFloor');
  const tiles=Array.from({length:18},(_,i)=>{
    const tile=document.createElementNS(svg.namespaceURI,'rect');
    tile.setAttribute('x',String(i%6*50+.48));
    tile.setAttribute('y',String(Math.floor(i/6)*100+.48));
    tile.setAttribute('width','49.04');
    tile.setAttribute('height','99.04');
    tile.setAttribute('fill','url(#pearl)');
    tile.style.setProperty('--i',i);
    floor.append(tile);
    return tile;
  });
  function place(tile,index,delay=0){
    tile.setAttribute('fill','url(#'+controls[index].dataset.finish+')');
    tile.dataset.index=index;
    if(!motion.matches)tile.animate([{opacity:.28},{opacity:1}],{delay,duration:210,fill:'backwards'});
  }
  let selected=0;
  function choose(index){
    selected=index;
    controls.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    tiles.forEach((tile,i)=>place(tile,index,12*i));
  }
  controls.forEach((button,i)=>{
    button.insertAdjacentHTML('afterbegin',`<svg aria-hidden="true" viewBox="0 0 94 94"><rect width="94" height="94" fill="url(#${button.dataset.finish})"/></svg>`);
    button.onclick=()=>choose(i);
  });
  turn.onclick=()=>{
    const rotated=turn.getAttribute('aria-pressed')==='false';
    turn.setAttribute('aria-pressed',String(rotated));
    floor.setAttribute('transform',rotated?'rotate(90 150 150)':'');
    if(!motion.matches)floor.animate([{opacity:.35},{opacity:1}],{duration:230});
  };
  let stroke=null;
  svg.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    svg.setPointerCapture(e.pointerId);
    const tile=e.target.parentNode===floor?e.target:null;
    stroke={id:e.pointerId,x:e.clientX,index:tile?(Number(tile.dataset.index||0)+1)%controls.length:null};
    if(tile)place(tile,stroke.index);
  };
  svg.onpointermove=e=>{
    if(e.pointerId!==stroke?.id||stroke.index===null)return;
    const tile=document.elementFromPoint(e.clientX,e.clientY);
    if(tile?.parentNode===floor&&Number(tile.dataset.index||0)!==stroke.index)place(tile,stroke.index);
  };
  svg.onpointerup=e=>{
    if(e.pointerId!==stroke?.id)return;
    const dx=e.clientX-stroke.x;
    if(stroke.index===null&&Math.abs(dx)>28){
      choose((selected+Math.sign(dx)+controls.length)%controls.length);
    }
    stroke=null;
  };
  svg.onpointercancel=svg.onlostpointercapture=()=>{stroke=null;};
})();
