/* Shared map engine for the guide. Needs Leaflet and window.FWDATA. */
(function(){
const D=window.FWDATA;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'$'+n.toLocaleString('en-US');
const tag=n=>'$'+(Math.floor(n/1e4)/100).toFixed(2)+'M';
const ll=c=>[c[1],c[0]];
const BIGTOWNS=['Fort Worth','Dallas','Arlington','Weatherford','Grapevine','Keller','Benbrook','Burleson','Irving','Grand Prairie','Mansfield'];
const SKIPTOWNS=['Westover Hills','Southlake','Westlake','Aledo'];
const STY={color:'#1a1918',weight:1.6,fillColor:'#1a1918',fillOpacity:.13,opacity:.85};
const HOV={weight:3,fillOpacity:.28,opacity:1};
const SEL={weight:3.5,fillOpacity:.30,opacity:1};

function base(el,o){
  const map=L.map(el,{scrollWheelZoom:!o.mini,zoomSnap:.25,zoomDelta:.5,minZoom:9,maxZoom:16,attributionControl:true,dragging:!o.mini||!L.Browser.mobile,tap:!o.mini});
  map.attributionControl.setPrefix(false).addAttribution('Roads, water and towns: U.S. Census Bureau');
  [['base',250],['roads',300],['labels',420],['pills',640]].forEach(([n,z])=>{map.createPane(n);map.getPane(n).style.zIndex=z});
  map.getPane('labels').style.pointerEvents='none';
  const R=D.ref;
  Object.entries(R.water).forEach(([n,rings])=>{
    rings.forEach(r=>L.polygon(r,{pane:'base',interactive:false,color:'#a9c0ce',weight:1,fillColor:'#cfdde6',fillOpacity:1}).addTo(map));
    const big=rings.reduce((a,b)=>b.length>a.length?b:a);
    L.marker(L.polygon(big).getBounds().getCenter(),{pane:'labels',interactive:false,icon:L.divIcon({className:'',html:'<div class="lake'+(/Weatherford|Granbury|Mountain Creek|Joe Pool/.test(n)?' small':'')+'">'+esc(n)+'</div>',iconSize:null})}).addTo(map);
  });
  R.river.forEach(p=>L.polyline(p,{pane:'base',interactive:false,color:'#9fbccd',weight:2,opacity:.9}).addTo(map));
  const MAJOR=/^(I-|820|635|CTP|DNT|161|114|121|183|360|NWP)/,cas=[],lin=[];
  Object.entries(R.roads).forEach(([code,ls])=>ls.forEach(p=>{const m=MAJOR.test(code);
    cas.push(L.polyline(p,{pane:'roads',interactive:false,color:'#fff',weight:m?5:3.5}));
    lin.push(L.polyline(p,{pane:'roads',interactive:false,color:m?'#9a948c':'#bcb6ae',weight:m?2.5:1.6,lineCap:'round'}))}));
  cas.forEach(l=>l.addTo(map));lin.forEach(l=>l.addTo(map));
  const lab=c=>c==='CTP'?'Chisholm Trl':c==='NWP'?'Northwest Pkwy':c==='820'?'Loop 820':c;
  R.shields.forEach(([c,la,lo])=>L.marker([la,lo],{pane:'labels',interactive:false,icon:L.divIcon({className:'',html:'<div class="shield'+(/^(I-|820)/.test(c)?'':' st')+'">'+esc(lab(c))+'</div>',iconSize:null})}).addTo(map));
  R.places.filter(p=>!SKIPTOWNS.includes(p[0])).forEach(([n,lo,la])=>L.marker([la,lo],{pane:'labels',interactive:false,icon:L.divIcon({className:'',html:'<div class="town'+(BIGTOWNS.includes(n)?' big':'')+'">'+esc(n)+'</div>',iconSize:null})}).addTo(map));
  D.landmarks.forEach(([n,la,lo])=>L.marker([la,lo],{pane:'labels',interactive:false,icon:L.divIcon({className:'',html:'<div class="lm">'+esc(n)+'</div>',iconSize:null,iconAnchor:[6,7]})}).addTo(map));
  L.geoJSON({type:'FeatureCollection',features:['t8','t10'].map(k=>({type:'Feature',geometry:D.shapes[k]}))},{pane:'roads',interactive:false,style:()=>({color:'#6b655f',weight:1.4,dashArray:'5 5',fill:false,opacity:.9})}).addTo(map);
  L.marker(ll(D.tcu),{icon:L.divIcon({className:'',html:'<div class="tcu">TCU</div>',iconSize:null,iconAnchor:[16,10]}),title:'TCU, Amon G. Carter Stadium',zIndexOffset:1000}).addTo(map);
  const zc=()=>{const z=map.getZoom(),c=el.classList;c.toggle('hidetags',z<11);c.toggle('hidesmall',z<12);c.toggle('hidefar',z<11);c.toggle('hidefar2',z<10);c.toggle('hidenear',z>=11)};
  map.on('zoomend',zc);map.whenReady(zc);
  return map;
}
const sq=(t,c,cls,tip)=>{const m=L.marker(ll(c),{icon:L.divIcon({className:'',html:'<div class="sq '+cls+'">'+esc(t)+'</div>',iconSize:null,iconAnchor:[10,10]}),title:tip||t});if(tip)m.bindTooltip(tip);return m};
function pin(h,link){
  const m=L.marker(ll(h.ll),{icon:L.divIcon({className:'',html:'<div class="pin"></div><span class="ptag">'+tag(h.lp)+'</span>',iconSize:[14,14],iconAnchor:[7,7]}),title:h.addr,zIndexOffset:500});
  m.bindPopup('<b style="font:700 15px Work Sans,sans-serif">'+esc(h.addr)+'</b><br><span style="font-family:Arimo">'+money(h.lp)+'</span>'+(h.extra?'<br>'+esc(h.extra):'')+'<br><a href="'+link(h)+'" style="font:700 13px Work Sans,sans-serif;color:#1a1918">See the home</a>');
  return m;
}

/* HOME: every neighborhood, hover/click, card that links to its page */
window.FWHome=function(el,card,root){
  const map=base(el,{});let sel=null;const layers={},markers={};
  const page=id=>'#'+D.slug[id];
  D.areas.forEach(a=>{
    const lyr=L.geoJSON({type:'Feature',geometry:D.shapes[a.id]},{style:()=>({...STY})}).addTo(map);
    lyr.bindTooltip(a.name,{sticky:true,direction:'top'});
    lyr.on('mouseover',()=>hov(a.id,true));lyr.on('mouseout',()=>hov(a.id,false));
    lyr.on('click',e=>{L.DomEvent.stopPropagation(e);select(a.id,true)});
    layers[a.id]=lyr;
    const c=a.pillAt?L.latLng(a.pillAt):lyr.getBounds().getCenter();
    const m=L.marker(c,{pane:'pills',keyboard:false,icon:L.divIcon({className:'',html:'<button class="apill'+(a.fw?' fw':'')+'" data-a="'+a.id+'">'+esc(a.pill)+'</button>',iconSize:null})}).addTo(map);
    m.on('click',()=>select(a.id,true));m.on('mouseover',()=>hov(a.id,true));m.on('mouseout',()=>hov(a.id,false));
  });
  function hov(id,on){if(sel===id)return;layers[id].setStyle(on?HOV:{...STY})}
  const fwB=L.featureGroup(D.areas.filter(a=>a.fw).map(a=>layers[a.id])).getBounds();
  L.marker(fwB.getCenter(),{pane:'pills',icon:L.divIcon({className:'',html:'<button class="apill cluster">'+(window.innerWidth<600?'Fort Worth (7)':'Fort Worth neighborhoods (7)')+'</button>',iconSize:null})}).addTo(map).on('click',()=>{select(null);map.fitBounds(fwB,{padding:[30,30]})});
  const homeL=L.layerGroup().addTo(map);
  D.homes.forEach(h=>{const m=pin(h,x=>'#h-'+x.mls);m.on('click',()=>{if(sel!==h.area)select(h.area,false)});homeL.addLayer(m);markers[h.mls]=m});
  const LY={homes:homeL,clubs:L.layerGroup(D.clubs.map(c=>sq(c[0],c[1],'club',c[0]+(c[0]==='Vaquero'?' Club':' Country Club')))),priv:L.layerGroup(D.priv.map(c=>sq(c[0],c[1],'priv',c[0]))),hs:L.layerGroup(D.hsPins.map(c=>sq(c[0]+' HS',c[1],'',c[0]+' High School')))};
  document.querySelectorAll('.tg[data-layer]').forEach(b=>b.addEventListener('click',()=>{const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);on?LY[b.dataset.layer].addTo(map):map.removeLayer(LY[b.dataset.layer])}));
  const allB=L.featureGroup(Object.values(layers)).getBounds();
  const fitAll=()=>map.fitBounds(allB,{padding:[40,40]});
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.view;
    if(v==='all'){select(null);fitAll()}else if(v==='fw'){select(null);map.fitBounds(fwB,{padding:[30,30]})}
    else if(v==='carroll'){select(null);map.fitBounds(L.featureGroup([layers.a8]).getBounds().pad(.15))}else select(v,true)}));
  function select(id,zoom){
    if(sel&&layers[sel])layers[sel].setStyle({...STY});sel=id;
    document.querySelectorAll('.apill[data-a]').forEach(p=>p.classList.toggle('on',p.dataset.a===id));
    if(id){layers[id].setStyle(SEL);layers[id].bringToFront();
      if(zoom){const w=window.innerWidth>820;map.fitBounds(layers[id].getBounds(),{paddingTopLeft:[40,40],paddingBottomRight:[w?Math.min(440,window.innerWidth*.4)+30:40,40],maxZoom:14})}}
    if(!id){card.classList.remove('open');card.innerHTML='';return}
    const a=D.areas.find(x=>x.id===id),hs=D.homes.filter(h=>h.area===id);
    card.innerHTML='<button class="x" aria-label="Close">×</button><p class="group">'+esc(a.group)+'</p><h2>'+esc(a.name)+'</h2><p>'+esc(a.short)+'</p>'+
      '<div class="facts">'+a.facts.slice(0,4).map(f=>'<div><span class="lbl">'+esc(f[0])+'</span><b>'+esc(f[1])+'</b><small>'+esc(f[2])+'</small></div>').join('')+'</div>'+
      '<p class="lbl">'+(hs.length?hs.length+(hs.length>1?' homes':' home')+' for sale':'No homes for sale right now')+'</p>'+
      '<a class="more" href="'+page(id)+'">Go to '+esc(a.pill)+'</a>';
    card.classList.add('open');card.scrollTop=0;card.querySelector('.x').onclick=()=>select(null);
    if(window.innerWidth<=820)card.scrollIntoView({behavior:'smooth',block:'start'});
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sel)select(null)});
  fitAll();
};

/* MINI: one neighborhood with its homes, clubs and schools */
window.FWMini=function(el,id){
  const map=base(el,{mini:true});
  D.areas.forEach(a=>L.geoJSON({type:'Feature',geometry:D.shapes[a.id]},{interactive:false,style:()=>a.id===id?{...STY,...SEL}:{...STY,fillOpacity:.05,opacity:.35}}).addTo(map));
  D.homes.filter(h=>h.area===id).forEach(h=>pin(h,x=>'#h-'+x.mls).addTo(map));
  D.clubs.forEach(c=>sq(c[0],c[1],'club',c[0]+(c[0]==='Vaquero'?' Club':' Country Club')).addTo(map));
  D.hsPins.forEach(c=>sq(c[0]+' HS',c[1],'',c[0]+' High School').addTo(map));
  D.priv.forEach(c=>sq(c[0],c[1],'priv',c[0]).addTo(map));
  const b=L.geoJSON({type:'Feature',geometry:D.shapes[id]}).getBounds();
  map.fitBounds(b.pad(id==='a7'?.05:.6),{maxZoom:14});
};

/* SCHOOLS: neighborhoods shaded by high school, school pins */
window.FWSchools=function(el){
  const map=base(el,{});
  const shade={paschal:.42,ah:.22,nc:.55,aledo:.3,carroll:.3,wh:.18};
  D.areas.forEach(a=>{
    const lyr=L.geoJSON({type:'Feature',geometry:D.shapes[a.id]},{style:()=>({...STY,fillOpacity:shade[a.hs]})}).addTo(map);
    const s=D.areaSchools[a.id];
    lyr.bindPopup('<b style="font:800 15px Work Sans,sans-serif">'+esc(a.name)+'</b><br>'+s.map(x=>'<span style="font:600 13px Work Sans,sans-serif">'+esc(x)+'</span>').join('<br>'));
    lyr.on('mouseover',()=>lyr.setStyle(HOV));lyr.on('mouseout',()=>lyr.setStyle({...STY,fillOpacity:shade[a.hs]}));
  });
  D.hsPins.forEach(c=>{const m=L.marker(ll(c[1]),{pane:'pills',icon:L.divIcon({className:'',html:'<a class="apill" href="#hs-'+c[2]+'">'+esc(c[0])+' HS</a>',iconSize:null})}).addTo(map)});
  D.priv.forEach(c=>{if(c[0]==="All Saints'"){L.marker(ll(c[1]),{pane:'pills',icon:L.divIcon({className:'',html:'<a class="apill" style="position:relative;left:-40px;top:-30px" href="#private-all-saints-episcopal-school">All Saints\' Episcopal</a>',iconSize:null})}).addTo(map)}else if(c[0]==='Fort Worth Country Day'){L.marker(ll(c[1]),{pane:'pills',icon:L.divIcon({className:'',html:'<a class="apill" style="position:relative;left:-60px;top:-30px" href="#private-fort-worth-country-day">Fort Worth Country Day</a>',iconSize:null})}).addTo(map)}else sq(c[0],c[1],'priv',c[0]).addTo(map)});
  map.fitBounds(L.featureGroup(D.areas.map(a=>L.geoJSON({type:'Feature',geometry:D.shapes[a.id]}))).getBounds(),{padding:[40,40]});
};

/* PLACES: one neighborhood with lettered places and its homes */
window.FWPlaces=function(el,id,places,homes){
  const map=base(el,{mini:true});
  D.areas.forEach(a=>L.geoJSON({type:'Feature',geometry:D.shapes[a.id]},{interactive:false,style:()=>a.id===id?{...STY,fillOpacity:.16,weight:2.5}:{...STY,fillOpacity:.04,opacity:.3}}).addTo(map));
  const G={grocery:'G',shop:'S',med:'+',golf:'\u2691',park:'P'};const pts=[];
  places.forEach(p=>{const a=document.createElement('a');a.href=p.url;a.target='_blank';a.rel='noopener';a.textContent=p.name;
    L.marker([p.lat,p.lon],{icon:L.divIcon({className:'',html:'<div class="lp">'+G[p.cat]+'</div>',iconSize:[22,22],iconAnchor:[11,11]}),title:p.name,zIndexOffset:600}).addTo(map).bindPopup(a);pts.push([p.lat,p.lon])});
  homes.forEach(h=>{L.marker([h.ll[1],h.ll[0]],{icon:L.divIcon({className:'',html:'<div class="lp h">H</div><span class="ptag">'+tag(h.lp)+'</span>',iconSize:[22,22],iconAnchor:[11,11]}),title:h.addr,zIndexOffset:700}).addTo(map).bindPopup('<a href="#h-'+h.mls+'">'+esc(h.addr)+'</a><br>'+money(h.lp));pts.push([h.ll[1],h.ll[0]])});
  const b=L.geoJSON({type:'Feature',geometry:D.shapes[id]}).getBounds();pts.forEach(p=>b.extend(p));
  map.fitBounds(b,{padding:[24,24],maxZoom:14});
};
})();
