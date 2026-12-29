const $=id=>document.getElementById(id);
const UKE=['man','tir','ons','tor','fre','lør','søn'];
const les=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const skriv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const sirdal={navn:'Sinnes, Sirdal',lat:58.93,lon:6.84};
const STANDARD={dagerFrem:4,varsler:[
 {navn:'⛳ Golfvær',aktiv:false,sted:{navn:'',lat:null,lon:null},fra:9,til:19,krav:{minTemp:12,maksVind:6,maksNedbor:1}},
 {navn:'⛷️ Fint skivær',aktiv:true,sted:sirdal,fra:9,til:16,krav:{minTemp:-12,maksTemp:1,maksVind:6,maksNedbor:0.5,maksSkyer:50}},
 {navn:'❄️ Pudderalarm',aktiv:true,sted:sirdal,fra:9,til:16,krav:{minNysno:15}}]};
let cfg=les('cfg')||structuredClone(STANDARD), sha=null;
const status=t=>$('status').textContent=t;

function el(tag,attr={},...barn){
  const e=Object.assign(document.createElement(tag),attr);
  e.append(...barn); return e;
}
function felt(tekst,verdi,type,endre){
  const i=el('input',{type,value:verdi??''});
  if(type==='number') i.step='any';
  i.oninput=()=>endre(type==='number'?(i.value===''?null:+i.value):i.value);
  return el('label',{},tekst,i);
}
function hake(tekst,paa,endre){
  const i=el('input',{type:'checkbox',checked:paa});
  i.onchange=()=>endre(i.checked);
  return el('label',{},i,' '+tekst);
}
// navn, nøkkel for min, nøkkel for maks, laveste, høyeste, steg, enhet
const SKALAER=[['Temperatur','minTemp','maksTemp',-30,35,1,'°'],['Vind','minVind','maksVind',0,20,1,'m/s'],
  ['Nedbør','minNedbor','maksNedbor',0,10,0.5,'mm'],['Skydekke','minSkyer','maksSkyer',0,100,5,'%'],
  ['Nysnø','minNysno','maksNysno',0,60,1,'cm']];
function glider(krav,navn,kMin,kMaks,lav,hoy,steg,enhet){
  const lag=(verdi,hva)=>el('input',{type:'range',min:lav,max:hoy,step:steg,value:verdi,ariaLabel:navn+' '+hva});
  const a=lag(krav[kMin]??lav,'minst'), b=lag(krav[kMaks]??hoy,'høyst'), tekst=el('button',{type:'button',className:'verdi'});
  const vis=()=>{
    const min=krav[kMin], maks=krav[kMaks];
    tekst.textContent='✎ '+navn+': '+(min!=null&&maks!=null?`${min} til ${maks} ${enhet}`:
      min!=null?`minst ${min} ${enhet}`:maks!=null?`høyst ${maks} ${enhet}`:'ingen grense');
    a.style.zIndex=+a.value>(lav+hoy)/2?2:0;
  };
  const endre=flyttet=>{
    if(+a.value>+b.value) flyttet.value=(flyttet===a?b:a).value;
    // bare håndtaket du drar endres, så en innskrevet verdi beholdes
    if(flyttet===a) krav[kMin]=+a.value<=lav?null:+a.value;
    else krav[kMaks]=+b.value>=hoy?null:+b.value;
    vis();
  };
  a.oninput=()=>endre(a); b.oninput=()=>endre(b); vis();
  tekst.onclick=()=>skrivInn(`${navn} (${enhet})`,krav[kMin],krav[kMaks],lav,hoy,(min,maks)=>{
    krav[kMin]=min; krav[kMaks]=maks; a.value=min??lav; b.value=maks??hoy; vis();
  });
  return el('div',{className:'glider'},tekst,el('div',{},a,b));
}
function skrivInn(tittel,min,maks,lav,hoy,ferdig){
  $('verdiTittel').textContent=tittel;
  $('omraade').textContent=`Fra ${lav} til ${hoy}. Tomt felt betyr ingen grense.`;
  for(const [id,v] of [['vMin',min],['vMaks',maks]]) Object.assign($(id),{min:lav,max:hoy,value:v??''});
  $('verdiSkjema').onsubmit=()=>{
    const les=id=>$(id).value===''?null:+$(id).value;
    let x=les('vMin'), y=les('vMaks');
    if(x!=null&&y!=null&&x>y) [x,y]=[y,x];
    ferdig(x,y);
  };
  $('verdivindu').showModal();
}
$('vAvbryt').onclick=()=>$('verdivindu').close();

let kart, punkt, valgt, ferdig;
function velgPaaKart(sted, svar){
  if(!window.L) return status('Kartet lastet ikke. Sjekk nettet og åpne appen på nytt.');
  ferdig=svar; valgt=null;
  $('kartvindu').showModal();
  if(!kart){
    kart=L.map('kart');
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(kart);
    kart.on('click',e=>merk(e.latlng.wrap()));
  }
  punkt?.remove(); punkt=null;
  kart.invalidateSize();
  if(sted.lat!=null&&sted.lon!=null){kart.setView([sted.lat,sted.lon],12);merk(L.latLng(sted.lat,sted.lon))}
  else kart.setView([59,7],7);
}
function merk(p){
  valgt=p; punkt?.remove();
  punkt=L.circleMarker(p,{radius:10}).addTo(kart);
}
$('lukk').onclick=()=>$('kartvindu').close();
$('bruk').onclick=()=>{
  if(valgt) ferdig(+valgt.lat.toFixed(4),+valgt.lng.toFixed(4));
  $('kartvindu').close();
};

const kopi=x=>JSON.parse(JSON.stringify(x));
function klargjor(c){
  // eldre innstillinger hadde felles dagvalg; hvert varsel får sitt eget, og en fast id
  for(const r of c.varsler){
    r.dager??=[...(c.varseldager??[0,1,2,3,4,5,6])];
    r.id??=Math.random().toString(36).slice(2,10);
  }
  delete c.varseldager;
  return c;
}
let lagret=kopi(klargjor(cfg));  // slik det sist ble lagret

function tegn(apen){
  $('varsler').replaceChildren(...cfg.varsler.map((r,nr)=>{
    const tittel=el('summary',{},r.navn+(r.aktiv?'':' (av)'));
    const lat=felt('Breddegrad',r.sted.lat,'number',v=>r.sted.lat=v);
    const lon=felt('Lengdegrad',r.sted.lon,'number',v=>r.sted.lon=v);
    const her=el('button',{textContent:'Bruk der jeg står nå',onclick:()=>navigator.geolocation.getCurrentPosition(p=>{
      r.sted.lat=+p.coords.latitude.toFixed(4); r.sted.lon=+p.coords.longitude.toFixed(4); tegn(nr);
    },()=>status('Fikk ikke posisjonen din.'))});
    const lim=felt('Eller lim inn «bredde, lengde» fra Google Maps','','text',v=>{
      const m=v.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
      if(m){r.sted={...r.sted,lat:+m[1],lon:+m[2]}; tegn(nr);}
    });
    const d=el('details',{open:apen===nr},tittel,
      hake('Varselet er på',r.aktiv,v=>r.aktiv=v),
      felt('Navn',r.navn,'text',v=>{r.navn=v;tittel.textContent=v}),
      felt('Sted',r.sted.navn,'text',v=>r.sted={...r.sted,navn:v}),
      el('button',{textContent:'Velg på kart',onclick:()=>velgPaaKart(r.sted,(a,o)=>{r.sted={...r.sted,lat:a,lon:o};tegn(nr)})}),
      el('div',{className:'to'},lat,lon), lim, her,
      el('div',{className:'to'},felt('Fra klokken',r.fra,'number',v=>r.fra=v),felt('Til klokken',r.til,'number',v=>r.til=v)),
      el('p',{},el('small',{},'Dra håndtakene. Helt ute på kanten betyr ingen grense.')),
      ...SKALAER.map(x=>glider(r.krav,...x)),
      el('label',{},'Hvilke dager ønsker jeg å bli varslet?'),
      el('div',{className:'valg'},...UKE.map((n,i)=>hake(n,r.dager.includes(i),v=>
        r.dager=v?[...r.dager,i]:r.dager.filter(x=>x!==i)))),
      knapperad(r,nr));
    r.sted={...r.sted};
    return d;
  }));
  $('dagerFrem').value=cfg.dagerFrem;
}

$('nytt').onclick=()=>{
  cfg.varsler.push({navn:'Nytt varsel',aktiv:true,sted:{navn:'',lat:null,lon:null},fra:9,til:18,krav:{}});
  tegn(cfg.varsler.length-1);
};
$('dagerFrem').oninput=e=>cfg.dagerFrem=+e.target.value||4;

$('sjekk').onclick=async()=>{
  const ut=$('treff'); ut.textContent='Henter vær …';
  const lager={}, linjer=[], idag=DEL.format(new Date()).slice(0,10);
  for(let i=1;i<=cfg.dagerFrem;i++){
    const t=new Date(Date.parse(idag)+i*864e5), dag=t.toISOString().slice(0,10), uke=(t.getUTCDay()+6)%7;
    for(const r of cfg.varsler){
      if(!r.aktiv||r.sted.lat==null||r.sted.lon==null||!r.dager.includes(uke)) continue;
      const url=`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${r.sted.lat.toFixed(4)}&lon=${r.sted.lon.toFixed(4)}`;
      try{
        lager[url]??=fetch(url).then(s=>{if(!s.ok)throw Error(s.status);return s.json()}).then(j=>perioder(j.properties.timeseries));
        const tekst=vurder(r,await lager[url],dag);
        if(tekst) linjer.push(`${r.navn} ${UKE[uke]} ${t.getUTCDate()}.${t.getUTCMonth()+1}. (${r.sted.navn}): ${tekst}`);
      }catch{linjer.push(`Klarte ikke hente vær for ${r.navn}.`)}
    }
  }
  ut.replaceChildren(...(linjer.length?linjer:['Ingen treff akkurat nå.']).map(l=>el('p',{},l)));
};

// ---- GitHub: les og lagre varsler.json i det private repoet ----
async function github(metode,kropp){
  const s=await fetch(`https://api.github.com/repos/${$('repo').value.trim()}/contents/varsler.json`,{
    method:metode,cache:'no-store',body:kropp&&JSON.stringify(kropp),
    headers:{Authorization:'Bearer '+$('token').value.trim(),Accept:'application/vnd.github+json'}});
  if(!s.ok) throw Object.assign(Error('GitHub svarte '+s.status),{kode:s.status});
  return s.json();
}
const til64=t=>btoa(String.fromCharCode(...new TextEncoder().encode(t)));
const fra64=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\n/g,'')),c=>c.charCodeAt(0)));

async function hentFraGithub(){
  try{
    const f=await github('GET'); sha=f.sha; cfg=klargjor(JSON.parse(fra64(f.content))); lagret=kopi(cfg);
    skriv('cfg',cfg); tegn(); status('Innstillingene er hentet.');
  }catch(e){status(e.kode===404?'Fant ikke varsler.json. Trykk «Lagre» for å opprette den (sjekk også repo-navnet).':'Kunne ikke hente: '+e.message)}
}
$('koble').onclick=()=>{skriv('gh',{repo:$('repo').value,token:$('token').value});hentFraGithub()};
// Lagrer på telefonen og på GitHub. Svarer med en melding til brukeren.
async function lagre(data){
  lagret=kopi(data); skriv('cfg',lagret);
  if(!$('token').value) return 'Lagret på telefonen. Koble til GitHub for å få varsler.';
  try{
    const svar=await github('PUT',{message:'Oppdatert fra appen',content:til64(JSON.stringify(lagret,null,2)),...(sha&&{sha})});
    sha=svar.content.sha; return 'Lagret. Varslene bruker de nye innstillingene.';
  }catch(e){return 'Kunne ikke lagre på GitHub: '+e.message+(e.kode===409||e.kode===422?'. Trykk «Koble til og hent» og prøv igjen.':'')}
}
$('lagre').onclick=async()=>status(await lagre(cfg));

function knapperad(r,nr){
  const melding=el('p',{role:'status'});
  const finn=()=>lagret.varsler.findIndex(x=>x.id===r.id);
  const lagreEtt=el('button',{textContent:'Lagre',onclick:async()=>{
    // bare dette varselet lagres; ulagrede endringer i andre varsler holdes utenfor
    const data=kopi(lagret), i=finn();
    if(i<0) data.varsler.push(kopi(r)); else data.varsler[i]=kopi(r);
    melding.textContent='Lagrer …';
    melding.textContent=await lagre(data);
  }});
  const angre=el('button',{textContent:'Tilbakestill',onclick:()=>{
    const i=finn();
    if(i<0){melding.textContent='Varselet er ikke lagret ennå, så det er ingenting å gå tilbake til.';return}
    cfg.varsler[nr]=kopi(lagret.varsler[i]); tegn(nr);
  }});
  const slett=el('button',{textContent:'Slett',className:'slett',onclick:async()=>{
    if(!confirm('Slette '+r.navn+'?')) return;
    const i=finn(); cfg.varsler.splice(nr,1); tegn();
    if(i>=0){const data=kopi(lagret); data.varsler.splice(i,1); status(await lagre(data))}
  }});
  return el('div',{},el('div',{className:'rad'},lagreEtt,angre,slett),melding);
}
const gh=les('gh');
tegn();
if(gh){$('repo').value=gh.repo;$('token').value=gh.token;hentFraGithub()}
