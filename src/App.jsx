import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Search, Plus, MapPin, Navigation, Flag, X, LogIn, LogOut, Trophy, LoaderCircle } from 'lucide-react';
import { supabase } from './supabase.js';

const cats = [['all','✨','הכול'],['food','🍽️','אוכל'],['health','🩺','בריאות'],['shopping','🛍️','קניות'],['services','🛠️','שירותים'],['family','👨‍👩‍👧','משפחה'],['nature','🌳','טבע ופנאי'],['accessibility','♿','נגישות'],['other','📍','אחר']];
const pin = new L.DivIcon({className:'pin',html:'<span>📍</span>',iconSize:[34,40],iconAnchor:[17,36]});
function Clicks({pick}) { useMapEvents({click:e=>pick({lat:+e.latlng.lat.toFixed(5),lng:+e.latlng.lng.toFixed(5)})}); return null; }

export default function App() {
  const [places,setPlaces]=useState([]);
  const [profile,setProfile]=useState(null);
  const [session,setSession]=useState(null);
  const [leaders,setLeaders]=useState([]);
  const [cat,setCat]=useState('all'),[q,setQ]=useState(''),[selected,setSelected]=useState(null);
  const [modal,setModal]=useState(false),[authOpen,setAuthOpen]=useState(false),[authMode,setAuthMode]=useState('signin'),[rank,setRank]=useState(false);
  const [point,setPoint]=useState(null),[name,setName]=useState(''),[address,setAddress]=useState(''),[desc,setDesc]=useState(''),[newCat,setNewCat]=useState('services');
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[displayName,setDisplayName]=useState('');
  const [toast,setToast]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
  const configured=Boolean(supabase);

  function say(t){setToast(t);window.setTimeout(()=>setToast(''),3500);}
  async function loadData(currentSession=session) {
    if(!supabase){setLoading(false);return;}
    const {data:placeRows,error:placeError}=await supabase.from('places').select('id,user_id,name,address,category,description,latitude,longitude,status,created_at').order('created_at',{ascending:false});
    if(placeError) say('לא הצלחנו לטעון מקומות: '+placeError.message);
    else setPlaces((placeRows||[]).map(p=>({...p,lat:p.latitude,lng:p.longitude,addedBy:p.user_id===currentSession?.user?.id?'את/ה':'קהילת מצאתי',verified:p.status==='approved'})));
    if(currentSession?.user){
      const {data}=await supabase.from('profiles').select('id,display_name,points').eq('id',currentSession.user.id).maybeSingle();
      setProfile(data||null);
    } else setProfile(null);
    const {data:ranking}=await supabase.from('profiles').select('id,display_name,points').order('points',{ascending:false}).limit(10);
    setLeaders(ranking||[]);
    setLoading(false);
  }
  useEffect(()=>{
    if(!supabase){setLoading(false);return;}
    let active=true;
    supabase.auth.getSession().then(({data})=>{if(active){setSession(data.session);loadData(data.session);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,nextSession)=>{
      setSession(nextSession);
      window.setTimeout(()=>{if(active)loadData(nextSession);},0);
    });
    return ()=>{active=false;subscription.unsubscribe();};
  },[]);

  const filtered=useMemo(()=>places.filter(p=>(cat==='all'||p.category===cat)&&[p.name,p.address,p.description].join(' ').toLowerCase().includes(q.toLowerCase())),[places,cat,q]);
  const score=profile?.points||0;
  function add(p){if(!session){setAuthOpen(true);say('צריך להתחבר כדי להוסיף מקום.');return;}setPoint(p);setName('');setAddress('');setDesc('');setModal(true);}
  async function save(e){
    e.preventDefault();if(!point||!name.trim()||!address.trim()||!session)return;
    setSaving(true);
    const {data,error}=await supabase.from('places').insert({user_id:session.user.id,name:name.trim(),address:address.trim(),description:desc.trim(),category:newCat,latitude:point.lat,longitude:point.lng,status:'pending'}).select().single();
    setSaving(false);
    if(error){say('לא הצלחנו לשמור את המקום: '+error.message);return;}
    setPlaces(old=>[{...data,lat:data.latitude,lng:data.longitude,addedBy:'את/ה',verified:data.status==='approved'},...old]);
    setSelected({...data,lat:data.latitude,lng:data.longitude,addedBy:'את/ה',verified:data.status==='approved'});
    setModal(false);say('המקום פורסם אוטומטית! קיבלת 3 נקודות 🎉');
  }
  async function authenticate(e){
    e.preventDefault();if(!supabase)return;setSaving(true);
    const result=authMode==='signup'
      ? await supabase.auth.signUp({email,password,options:{data:{display_name:displayName.trim()||email.split('@')[0]}}})
      : await supabase.auth.signInWithPassword({email,password});
    setSaving(false);
    if(result.error){say('שגיאה בהתחברות: '+result.error.message);return;}
    if(authMode==='signup'&&!result.data.session){say('נשלח אליך מייל לאימות החשבון. לאחר האימות אפשר להתחבר.');setAuthMode('signin');}
    else {setAuthOpen(false);setPassword('');say('התחברת בהצלחה!');}
  }
  async function signOut(){await supabase.auth.signOut();setProfile(null);setSelected(null);say('התנתקת מהחשבון.');}
  const go=(provider,p)=>window.open(provider==='waze'?'https://waze.com/ul?ll='+p.lat+'%2C'+p.lng+'&navigate=yes':'https://www.google.com/maps/dir/?api=1&destination='+p.lat+','+p.lng,'_blank','noopener,noreferrer');
  async function reportPlace(p){
    if(!session){setAuthOpen(true);say('צריך להתחבר כדי לדווח.');return;}
    const reason=window.prompt('מה לא תקין במקום הזה?','המקום כבר לא קיים');
    if(!reason?.trim())return;
    const {error}=await supabase.from('place_reports').insert({place_id:p.id,user_id:session.user.id,reason:reason.trim()});
    if(error){say(error.code==='23505'?'כבר דיווחת על המקום הזה.':'לא הצלחנו לשלוח דיווח: '+error.message);return;}
    say('תודה! הדיווח נשלח לבדיקה.');
  }

  return <div className="app">
    <header><div className="brand"><b>מ!</b><div><strong>מצאתי! 🇮🇱</strong><small>המקומות השווים — במפה אחת</small></div></div>
      <div className="head-actions"><button onClick={()=>setRank(true)}>🏆 {score} נקודות</button>
        {session?<button onClick={signOut}><LogOut size={15}/> יציאה</button>:<button onClick={()=>setAuthOpen(true)}><LogIn size={15}/> התחברות</button>}
      </div>
    </header>
    {!configured&&<div className="toast">חיבור Supabase חסר. יש להגדיר משתני סביבה לפי ‎.env.example.</div>}
    <main><aside><section className="intro"><label>הקהילה מגלה, כולם מרוויחים</label><h1>מה מחפשים<br/><em>היום?</em></h1><p>מגלים מקומות שימושיים ליד הבית ובכל הארץ — ומשתפים את כולם.</p></section>
      <div className="search"><Search size={18}/><input placeholder="חיפוש מקום או אזור..." value={q} onChange={e=>setQ(e.target.value)}/></div>
      <div className="section-title">קטגוריות <small>{filtered.length} מקומות</small></div>
      <div className="cats">{cats.map(c=><button className={cat===c[0]?'active':''} key={c[0]} onClick={()=>setCat(c[0])}>{c[1]} {c[2]}</button>)}</div>
      <button className="add" onClick={()=>add({lat:32.0853,lng:34.7818})}><Plus/> הוספת מקום חדש <span>+3 נק׳ לאחר אימות</span></button>
      <div className="section-title">מקומות בקהילה {loading&&<LoaderCircle size={14}/>}</div>
      <div className="places">{filtered.map(p=><button key={p.id} onClick={()=>setSelected(p)} className="place"><span>{cats.find(c=>c[0]===p.category)?.[1]||'📍'}</span><div><b>{p.name}</b><small><MapPin size={12}/> {p.address}</small></div><i>‹</i></button>)}
        {!loading&&!filtered.length&&<p className="empty">עדיין אין מקומות בקטגוריה הזו. אולי אתם מכירים מקום שכדאי להוסיף? 🙂</p>}</div>
      <footer>🇮🇱 נבנה יחד, בשביל כולנו</footer></aside>
      <section className="map-area"><div className="map-tools"><b>🟢 מפת ישראל <small>לחצו על המפה כדי להוסיף מקום</small></b><button onClick={()=>add({lat:32.0853,lng:34.7818})}><Plus size={16}/> הוספת מקום</button></div>
        <MapContainer center={[31.5,34.9]} zoom={7} minZoom={6} className="map"><TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><Clicks pick={add}/>
          {filtered.map(p=><Marker key={p.id} position={[p.lat,p.lng]} icon={pin} eventHandlers={{click:()=>setSelected(p)}}><Popup><b>{p.name}</b><br/>{p.address}</Popup></Marker>)}
        </MapContainer><div className="hint">📍 לחצו על מקום במפה לפרטים, או על נקודה ריקה להוספה</div>
        {selected&&<article className="detail"><button className="close" onClick={()=>setSelected(null)}><X/></button><div className="detail-head"><span>{cats.find(c=>c[0]===selected.category)?.[1]||'📍'}</span><div><small>{cats.find(c=>c[0]===selected.category)?.[2]}</small><h3>{selected.name}</h3><p><MapPin size={13}/> {selected.address}</p></div></div>
          {selected.description&&<p>{selected.description}</p>}<small>{selected.verified?'✓ מקום מאומת':'ממתין לאימות'} · {selected.addedBy}</small>
          <div className="actions"><button onClick={()=>go('waze',selected)}><Navigation size={15}/> Waze</button><button onClick={()=>go('maps',selected)}>Google Maps ↗</button><button onClick={()=>reportPlace(selected)}><Flag size={14}/> דיווח</button></div>
        </article>}
      </section>
    </main>
    {modal&&<div className="backdrop" onClick={e=>e.target===e.currentTarget&&setModal(false)}><form className="dialog" onSubmit={save}><button type="button" className="close" onClick={()=>setModal(false)}><X/></button><label className="kicker">משתפים את הקהילה</label><h2>מוסיפים מקום חדש 📍</h2><p>כל מקום שימושי שתוסיפו עוזר למישהו אחר למצוא בדיוק את מה שהוא צריך.</p>
      <label>שם המקום<input required value={name} onChange={e=>setName(e.target.value)} placeholder="למשל: גינת כלבים שכונתית"/></label>
      <label>כתובת או אזור<input required value={address} onChange={e=>setAddress(e.target.value)} placeholder="עיר, רחוב או אזור"/></label>
      <label>קטגוריה<select value={newCat} onChange={e=>setNewCat(e.target.value)}>{cats.slice(1).map(c=><option key={c[0]} value={c[0]}>{c[1]} {c[2]}</option>)}</select></label>
      <label>תיאור<textarea rows="3" value={desc} onChange={e=>setDesc(e.target.value)} placeholder="מה כדאי לדעת על המקום?"/></label>
      <small className="coords">מיקום: {point?.lat}, {point?.lng} · אפשר לבחור נקודה מדויקת בלחיצה על המפה</small><div className="reward">🎁 3 נקודות יוענקו לאחר אימות המקום.</div>
      <button className="submit" disabled={saving}>{saving?'שומר...':'פרסום המקום'} <Plus size={16}/></button>
    </form></div>}
    {authOpen&&<div className="backdrop" onClick={e=>e.target===e.currentTarget&&setAuthOpen(false)}><form className="dialog" onSubmit={authenticate}><button type="button" className="close" onClick={()=>setAuthOpen(false)}><X/></button><label className="kicker">ברוכים הבאים לקהילה</label><h2>{authMode==='signup'?'יצירת חשבון':'התחברות'} 👋</h2><p>{authMode==='signup'?'פותחים חשבון כדי להוסיף מקומות, לדווח ולצבור נקודות.':'התחברו כדי להוסיף מקומות ולצבור נקודות.'}</p>
      {authMode==='signup'&&<label>איך לקרוא לך?<input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="שם לתצוגה"/></label>}
      <label>כתובת אימייל<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label>
      <label>סיסמה<input type="password" required minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder="לפחות 6 תווים"/></label>
      <button className="submit" disabled={saving}>{saving?'רגע...':authMode==='signup'?'יצירת חשבון':'כניסה'}</button>
      <p className="auth-switch">{authMode==='signup'?'כבר יש לך חשבון?':'אין לך חשבון עדיין?'} <button type="button" onClick={()=>setAuthMode(authMode==='signup'?'signin':'signup')}>{authMode==='signup'?'להתחברות':'להרשמה'}</button></p>
    </form></div>}
    {rank&&<div className="backdrop" onClick={()=>setRank(false)}><div className="dialog" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setRank(false)}><X/></button><h2><Trophy/> לוח המובילים 🏆</h2><p>כל מקום חדש שאומת מזכה את המוסיפים ב־3 נקודות.</p>
      {leaders.map((l,i)=><div className="score" key={l.id}><span>{i+1}. {l.display_name}</span><b>{l.points}</b></div>)}{!leaders.length&&<small>לוח המובילים יתמלא לאחר הצטרפות משתמשים ואישור מקומות.</small>}
    </div></div>}
    {toast&&<div className="toast">{toast}</div>}
  </div>;
}
