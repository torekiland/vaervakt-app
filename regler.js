// Samme regler som i vaervakt.py
const DEL = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
// Norsk klokketid uttrykt som millisekunder "som om det var UTC"
const lokal = d => Date.parse(DEL.format(d).replace(' ','T')+'Z');

function perioder(serie){
  const ut=[]; let dekket=0;
  for(const p of serie){
    const d=p.data, t=d.next_1_hours?1:d.next_6_hours?6:0;
    if(!t) continue;
    const start=lokal(new Date(p.time));
    if(start<dekket) continue;
    dekket=start+t*36e5;
    const n=d.instant.details;
    ut.push({start,slutt:dekket,temp:n.air_temperature,vind:n.wind_speed,skyer:n.cloud_area_fraction??100,
      nedbor:d['next_'+t+'_hours'].details.precipitation_amount||0});
  }
  return ut;
}

function vurder(r, alle, dag){  // dag = "2027-01-02"
  const a=Date.parse(dag+'T00:00Z')+r.fra*36e5, b=Date.parse(dag+'T00:00Z')+r.til*36e5;
  const del=p=>Math.min(p.slutt,b)-Math.max(p.start,a);
  const v=alle.filter(p=>del(p)>=(p.slutt-p.start)/2);
  if(!v.length || v.reduce((s,p)=>s+del(p),0) < (b-a)*0.6) return null;
  const sum=f=>v.reduce((s,p)=>s+p[f],0);
  const temp=sum('temp')/v.length, skyer=sum('skyer')/v.length, regn=sum('nedbor');
  const vind=Math.max(...v.map(p=>p.vind));
  const ni=Date.parse(dag+'T09:00Z');
  const sno=alle.filter(p=>p.slutt>ni-864e5 && p.slutt<=ni && p.temp<=0.5).reduce((s,p)=>s+p.nedbor,0);
  const k=r.krav, har=x=>x!==null && x!==undefined && x!=='';
  if(har(k.minTemp)&&temp<k.minTemp) return null;
  if(har(k.maksTemp)&&temp>k.maksTemp) return null;
  if(har(k.maksVind)&&vind>k.maksVind) return null;
  if(har(k.maksNedbor)&&regn>k.maksNedbor) return null;
  if(har(k.maksSkyer)&&skyer>k.maksSkyer) return null;
  if(har(k.minVind)&&vind<k.minVind) return null;
  if(har(k.minNedbor)&&regn<k.minNedbor) return null;
  if(har(k.minSkyer)&&skyer<k.minSkyer) return null;
  if(har(k.maksNysno)&&sno>k.maksNysno) return null;
  if(har(k.minNysno)&&sno<k.minNysno) return null;
  return `${temp.toFixed(0)}°, vind ${vind.toFixed(0)} m/s, ${regn.toFixed(1)} mm`+(har(k.minNysno)?`, ca. ${sno.toFixed(0)} cm nysnø`:'');
}
