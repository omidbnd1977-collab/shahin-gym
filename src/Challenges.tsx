import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Account, Challenge, ChallengeState, Comment, Participant, Role, Round, Status } from './challenges-types';
import './challenges.css';

const STATUS: Record<Status,string> = { proposed:'رأی‌گیری', registration:'ثبت‌نام', active:'در حال برگزاری', completed:'پایان‌یافته', cancelled:'لغوشده', not_selected:'انتخاب نشد' };
const ROLES: Record<Role,string> = { admin:'مدیر', coach:'مربی', member:'عضو' };
const CATEGORIES = ['قدرتی','استقامت','مهارتی','گروهی','آمادگی جسمانی','سایر'];
const LEVELS = ['همه سطوح','مبتدی','متوسط','پیشرفته'];
const fa = (n: number) => n.toLocaleString('fa-IR');
const fmt = (date: string) => new Intl.DateTimeFormat('fa-IR', { dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tehran' }).format(new Date(date));
const localDate = (date: string) => {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(date));
  const get=(type:string)=>parts.find(p=>p.type===type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
};
// Tehran currently observes UTC+03:30 year-round. Form dates represent club time.
const iso = (value:string) => new Date(value+':00+03:30').toISOString();
const emptyState: ChallengeState = { me:null,rounds:[],challenges:[] };
class ChallengePreviewAvailable extends Error {}
async function liveApi<T>(path='', method='GET', body?:unknown):Promise<T> {
  const response = await fetch('/api/challenges'+path, {method, credentials:'same-origin', headers: body === undefined ? undefined : {'Content-Type':'application/json'}, body:body===undefined?undefined:JSON.stringify(body)});
  const data = await response.json().catch(()=>{throw new Error('ارتباط با سرویس چالش‌ها برقرار نشد.');});
  if (response.status===503 && data.code==='CHALLENGES_NOT_CONFIGURED') throw new ChallengePreviewAvailable(data.error);
  if (!response.ok) throw new Error(data.error ?? 'عملیات انجام نشد.');
  return data as T;
}
export const ChallengeApiContext = createContext<typeof liveApi>(liveApi);
const errText = (e:unknown) => e instanceof Error ? e.message : 'عملیات انجام نشد.';
function Symbol({name,size=22}:{name:string;size?:number}) {
  const paths:Record<string,ReactNode> = {
    trophy:<><path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4M12 13v5m-4 3h8m-8 0v-3h8v3" /></>,
    arrow:<path d="m9 6 6 6-6 6M15 12H3" />,
    vote:<><path d="m8 7 4-4 6 6-4 4M5 13h14l2 4v4H3v-4l2-4Z" /><path d="m7 16 10 0" /></>,
    people:<><circle cx="9" cy="8" r="3" /><path d="M3 19v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5" /></>,
    comment:<path d="M20 11a7 7 0 0 1-7 7H8l-5 3V11a8 8 0 0 1 8-8h1a8 8 0 0 1 8 8Z" />,
    clock:<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    close:<path d="m6 6 12 12M18 6 6 18" />,
    plus:<path d="M12 5v14M5 12h14"/>,
    check:<path d="m5 12 4 4L19 6"/>,
    lock:<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
    refresh:<><path d="M20 4v6h-6M4 20v-6h6"/><path d="M20 10a8 8 0 0 0-14-4M4 14a8 8 0 0 0 14 4"/></>,
    settings:<><circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-3 3 2 2-1 3 3 3 3-1 2 2 3-2 3 1 3-3-1-3 2-2-3-3-3-1-1-3Z"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]??paths.trophy}</svg>;
}
function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const dialog=ref.current;dialog?.showModal();return ()=>{dialog?.close();};},[]);
  return <dialog ref={ref} className="ch-dialog" aria-label={title} onCancel={(event)=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div className="ch-dialog-inner"><header><h2>{title}</h2><button className="ch-icon" onClick={onClose} aria-label="بستن"><Symbol name="close"/></button></header>{children}</div>
  </dialog>;
}
// The 12 photos are a 3-column × 4-row local image atlas. Each cell has the same 2:1 aspect ratio.
const DEMO_COVERS: Record<string,number> = {pullup:0,endurance:1,squat:2,rope:3,'team-one':4,'team-two':5,reg:6,plank:7,dumbbell:8,relay:9,active:10,archived:11};
type CoverSubject = Pick<Challenge,'id'|'title'|'category'|'status'|'coverUrl'>;
function coverIndex(c:CoverSubject) {
  if(Object.prototype.hasOwnProperty.call(DEMO_COVERS,c.id))return DEMO_COVERS[c.id];
  if(c.status==='completed')return 11;
  const title=c.title.replace(/[\s\u200c\u200d-]/g,'');
  if(title.includes('بارفیکس'))return 0;
  if(title.includes('اسکوات'))return 2;
  if(title.includes('طناب'))return 3;
  if(title.includes('تعادل'))return 6;
  if(title.includes('پلانک')||title.includes('ثباتمرکزی'))return 7;
  if(title.includes('دمبل'))return 8;
  if(title.includes('تیمی'))return 9;
  return ({'قدرتی':8,'استقامت':1,'مهارتی':5,'گروهی':4,'آمادگی جسمانی':6} as Record<string,number>)[c.category]??10;
}
function ChallengeCover({c}:{c:CoverSubject}) {
  const [failed,setFailed]=useState<string|null>(null);
  const idx=coverIndex(c);
  if(c.coverUrl&&failed!==c.coverUrl)return <div className="ch-cover ch-cover-custom"><img src={c.coverUrl} loading="lazy" decoding="async" alt={'عکس چالش: '+(c.title||'چالش جدید')} onError={()=>setFailed(c.coverUrl)}/></div>;
  return <div className="ch-cover" role="img" aria-label={'تصویر نمایشی چالش: '+(c.title||'چالش جدید')} style={{backgroundPosition:`${(idx%3)*50}% ${Math.floor(idx/3)*100/3}%`}}/>;
}
// Decode and re-encode locally to a small JPEG, stripping original metadata.
async function prepareCover(file:File):Promise<string> {
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('عکس را با فرمت JPG، PNG یا WebP انتخاب کنید.');
  if(file.size>10*1024*1024)throw new Error('حجم فایل نباید بیشتر از ۱۰ مگابایت باشد.');
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();
    img.src=url;
    try{await img.decode();}catch{throw new Error('فایل تصویر خوانده نشد. عکس دیگری انتخاب کنید.');}
    const w=img.naturalWidth,h=img.naturalHeight;
    if(!w||!h||w*h>40_000_000)throw new Error('ابعاد عکس بیش از حد بزرگ است.');
    const cropW=Math.min(w,h*2),cropH=cropW/2;
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(2,Math.floor(Math.min(1280,cropW)/2)*2);
    canvas.height=canvas.width/2;
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('آماده‌سازی تصویر در این مرورگر ممکن نیست.');
    ctx.fillStyle='#151719';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,(w-cropW)/2,(h-cropH)/2,cropW,cropH,0,0,canvas.width,canvas.height);
    for(const quality of [.88,.78,.68,.56,.45,.32]){
      const data=canvas.toDataURL('image/jpeg',quality);
      if(data.startsWith('data:image/jpeg;base64,')&&data.length<=409623)return data;
    }
    throw new Error('حجم تصویر پس از آماده‌سازی زیاد است؛ عکس ساده‌تری انتخاب کنید.');
  }finally{URL.revokeObjectURL(url);}
}
function PhotoPicker({subject,selection,onChange,onProcessing,disabled=false}:{subject:CoverSubject;selection:string|null|undefined;onChange:(v:string|null|undefined)=>void;onProcessing:(v:boolean)=>void;disabled?:boolean}) {
  const [processing,setProcessing]=useState(false),[error,setError]=useState('');
  const current=selection===undefined?subject.coverUrl:selection;
  async function pick(file:File|undefined) {
    if(!file)return;
    setError('');setProcessing(true);onProcessing(true);
    try{onChange(await prepareCover(file));}catch(e){setError(errText(e));}
    finally{setProcessing(false);onProcessing(false);}
  }
  return <section className="ch-photo-picker">
    <div><h3>عکس چالش</h3><p className="ch-muted">عکس افقی یا مربعی (JPG، PNG، WebP) تا ۱۰ مگابایت. تصویر به‌صورت عمومی نمایش داده می‌شود؛ فقط عکس مجاز انتخاب کنید.</p></div>
    <ChallengeCover c={{...subject,coverUrl:current}}/>
    <label className="ch-file-label">انتخاب عکس از دستگاه<input type="file" accept="image/jpeg,image/png,image/webp" disabled={processing||disabled} onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void pick(file);}}/></label>
    {processing&&<p role="status" className="ch-muted">در حال آماده‌سازی تصویر…</p>}
    {error&&<p role="alert" className="ch-alert">{error}</p>}
    <div className="ch-button-row">
      {current&&<button type="button" className="ch-secondary ch-small" disabled={processing||disabled} onClick={()=>{setError('');onChange(null);}}>حذف عکس سفارشی</button>}
      {selection!==undefined&&<button type="button" className="ch-secondary ch-small" disabled={processing||disabled} onClick={()=>{setError('');onChange(undefined);}}>بازگرداندن تصویر قبلی</button>}
      <span className="ch-muted">{current?'پیش‌نمایش برش نهایی':'تصویر خودکار متناسب با نوع چالش'}</span>
    </div>
  </section>;
}
function Bounds({c}:{c:Challenge}) {
  const range=(min:number|null,max:number|null,unit:string)=>min==null&&max==null?'بدون محدودیت':min==null?`تا ${fa(max!)} ${unit}`:max==null?`از ${fa(min)} ${unit}`:`${fa(min)} تا ${fa(max)} ${unit}`;
  return <dl className="ch-facts"><div><dt>رده سنی</dt><dd>{range(c.minAge,c.maxAge,'سال')}</dd></div><div><dt>رده وزنی</dt><dd>{range(c.minWeight,c.maxWeight,'کیلوگرم')}</dd></div><div><dt>سطح</dt><dd>{c.level}</dd></div><div><dt>ظرفیت</dt><dd>{c.capacity==null?'نامحدود':`${fa(Math.max(0,c.capacity-c.registrations))} جای خالی`}</dd></div></dl>;
}

export default function Challenges({onExit,onPreview,demo=false}:{onExit:()=>void;onPreview?:()=>void;demo?:boolean}) {
  const api=useContext(ChallengeApiContext);
  const [available,setAvailable]=useState(false);
  const [data,setData]=useState<ChallengeState>(emptyState);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [filter,setFilter]=useState<'all'|'proposed'|'registration'|'active'|'archive'|'mine'>('all');
  const [search,setSearch]=useState('');
  const [dialog,setDialog]=useState<'login'|'round'|'event'|'accounts'|'password'|'cover'|null>(null);
  const [editing,setEditing]=useState<Challenge|null>(null);
  const [detailId,setDetailId]=useState<string|null>(null);
  const staff=data.me?.role==='coach'||data.me?.role==='admin';
  const refresh=async()=>{setLoading(true);setError('');try{setData(await api<ChallengeState>());setAvailable(true);}catch(e){if(e instanceof ChallengePreviewAvailable&&onPreview){onPreview();return;}setError(errText(e));setAvailable(false);}finally{setLoading(false);}};
  useEffect(()=>{let mounted=true;api<ChallengeState>().then(d=>{if(mounted){setData(d);setAvailable(true);}}).catch(e=>{if(!mounted)return;if(e instanceof ChallengePreviewAvailable&&onPreview){onPreview();return;}setError(errText(e));}).finally(()=>{if(mounted)setLoading(false);});return()=>{mounted=false;};},[]);
  const mutate=async(path:string,method:string,body?:unknown,message='تغییرات ثبت شد.')=>{
    setBusy(true);setError('');setNotice('');
    try{setData(await api<ChallengeState>(path,method,body));window.dispatchEvent(new Event('shahin:challenges-updated'));setNotice(message);return true;}
    catch(e){setError(errText(e));return false;}
    finally{setBusy(false);}
  };
  const logout=async()=>{setBusy(true);try{await api('/logout','POST',{});setData(await api<ChallengeState>());setDetailId(null);setDialog(null);setFilter('all');setNotice('از حساب خارج شدید.');}catch(e){setError(errText(e));}finally{setBusy(false);}};
  const openLogin=()=>{if(demo){setNotice('برای ورود، از انتخاب نقش آزمایشی بالای صفحه استفاده کنید.');return;}if(available)setDialog('login');};
  const eventAction=async(c:Challenge,action:'vote'|'register')=>{
    if(!data.me){openLogin();return;}
    const selected=action==='vote'?c.voted:c.joined;
    if(action==='register' && selected && !window.confirm('ثبت‌نام شما لغو شود؟'))return;
    await mutate(`/events/${c.id}/${action}`,selected?'DELETE':'POST',{},action==='vote'?(selected?'رأی شما حذف شد.':'رأی شما ثبت شد.'):(selected?'ثبت‌نام لغو شد.':'ثبت‌نام شما انجام شد.'));
  };
  const roundMap=new Map(data.rounds.map(r=>[r.id,r]));
  const detail=data.challenges.find(c=>c.id===detailId);
  const matches=(c:Challenge)=> (!search.trim()||[c.title,c.description,c.category].some(s=>s.toLowerCase().includes(search.trim().toLowerCase()))) &&
    (filter==='all'||(filter==='archive'?['completed','cancelled','not_selected'].includes(c.status):filter==='mine'?c.joined||c.voted:c.status===filter));
  const shown=data.challenges.filter(matches);
  const statusLabel=(c:Challenge)=>c.status==='proposed'&&!roundMap.get(c.roundId??'')?.open?'در انتظار اعلام نتیجه':c.status==='registration'&&new Date(c.registrationUntil)<=new Date()?'ثبت‌نام بسته':STATUS[c.status];
  const card=(c:Challenge,round?:Round)=>{
    const regOpen=c.status==='registration'&&new Date(c.registrationUntil)>new Date();
    const full=c.capacity!=null&&c.registrations>=c.capacity;
    const roundTotal=round?data.challenges.filter(e=>e.roundId===round.id).reduce((s,e)=>s+e.votes,0):0;
    const share=roundTotal?Math.round(c.votes/roundTotal*100):0;
    return <article className="ch-event" key={c.id}>
      <ChallengeCover c={c}/>
      <div className="ch-card-top"><span className="ch-category"><Symbol name="trophy" size={18}/>{c.category}</span><span className={'ch-status ch-status-'+c.status}>{statusLabel(c)}</span></div>
      <button className="ch-event-title" onClick={()=>setDetailId(c.id)}>{c.title}<Symbol name="arrow" size={20}/></button>
      <p className="ch-description">{c.description}</p>
      <div className="ch-meta"><Symbol name="clock" size={17}/><span>شروع: {fmt(c.startsAt)}</span></div>
      <Bounds c={c}/>
      {round&&<div className="ch-tally"><div><span>{fa(c.votes)} رأی {c.voted?'· رأی شما':''}</span><b>{fa(share)}٪</b></div><div className="ch-progress" role="progressbar" aria-label="درصد رأی" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}><span style={{width:share+'%'}}/></div></div>}
      {c.status!=='proposed'&&<div className="ch-meta"><Symbol name="people" size={17}/><span>{fa(c.registrations)} ثبت‌نام {c.joined?'· ثبت‌نام کرده‌اید':''}</span></div>}
      {regOpen&&data.me?.role==='member'&&!c.joined&&(c.eligibility||full)&&<p className="ch-reason">{c.eligibility||'ظرفیت تکمیل شده است.'}</p>}
      <div className="ch-card-actions">
        {c.status==='proposed'&&round?.open&&!staff&&<button className={c.voted?'ch-secondary ch-selected':'ch-primary'} disabled={busy} onClick={()=>eventAction(c,'vote')}><Symbol name={c.voted?'check':'vote'} size={18}/>{c.voted?'لغو رأی':'رأی می‌دهم'}</button>}
        {regOpen&&!staff&&<button className={c.joined?'ch-secondary ch-selected':'ch-primary'} disabled={busy||(!c.joined&&data.me?.role==='member'&&(Boolean(c.eligibility)||full))} onClick={()=>eventAction(c,'register')}>{c.joined?'انصراف از ثبت‌نام':'ثبت‌نام در چالش'}</button>}
        <button className="ch-secondary" onClick={()=>setDetailId(c.id)}><Symbol name="comment" size={18}/>{fa(c.commentCount)} نظر · جزئیات</button>
        {staff&&<button className="ch-secondary" onClick={()=>{setDetailId(c.id);setDialog('cover');}}>تغییر عکس</button>}
      </div>
    </article>;
  };
  return <div className="challenge-app" dir="rtl">
    <header className="ch-header"><button className="ch-brand" onClick={onExit}><span>ش</span><b>باشگاه شاهین<small>چالش‌های ورزشی</small></b></button><div className="ch-header-actions">{data.me?<><span className="ch-user"><b>{data.me.name}</b><small>{ROLES[data.me.role]}</small></span>{!demo&&<><button className="ch-secondary" onClick={()=>setDialog('password')} aria-label="تغییر رمز"><Symbol name="lock" size={18}/></button><button className="ch-secondary" onClick={logout} disabled={busy}>خروج</button></>}</>:<button className="ch-primary" onClick={openLogin} disabled={!available}><Symbol name="lock" size={17}/> {demo?'انتخاب نقش از بالای صفحه':'ورود به حساب'}</button>}<button className="ch-back" onClick={onExit}>بازگشت <Symbol name="arrow" size={18}/></button></div></header>
    <main className="ch-main">
      <section className="ch-hero"><div><p className="ch-kicker"><Symbol name="trophy" size={18}/> باشگاه شاهین</p><h1>میدان چالش‌های شاهین</h1><p>با هم انتخاب کنیم، تمرین کنیم و برای پیشرفت رقابت کنیم.</p></div><div className="ch-hero-side"><div><strong>{fa(data.challenges.filter(c=>c.status==='registration'&&new Date(c.registrationUntil)>new Date()).length)}</strong><span>آماده ثبت‌نام</span></div><div><strong>{fa(data.rounds.filter(r=>r.open).length)}</strong><span>رأی‌گیری باز</span></div></div></section>
      {!loading&&!available&&onPreview&&<div className="ch-admin"><div><h2>پیش‌نمایش بخش چالش‌ها</h2><p>ذخیره‌سازی دائمی هنوز فعال نشده است. امکانات را با داده‌های نمونه امتحان کنید.</p></div><div><button className="ch-primary" onClick={onPreview}>مشاهده نسخه آزمایشی</button></div></div>}
      {staff&&<div className="ch-admin"><div><h2>مدیریت چالش‌ها</h2><p>دوره رأی‌گیری ایجاد کنید یا چالشی را مستقیماً برای ثبت‌نام منتشر کنید.</p></div><div><button className="ch-secondary" onClick={()=>setDialog('accounts')}><Symbol name="people" size={18}/> حساب‌ها</button><button className="ch-secondary" onClick={()=>setDialog('round')}><Symbol name="vote" size={18}/> دوره رأی‌گیری جدید</button><button className="ch-primary" onClick={()=>{setEditing(null);setDialog('event');}}><Symbol name="plus" size={18}/> چالش جدید</button></div></div>}
      {error&&<div className="ch-alert" role="alert">{error}<button onClick={()=>setError('')} aria-label="بستن پیام"><Symbol name="close" size={16}/></button></div>}
      {notice&&<div className="ch-notice" role="status">{notice}<button onClick={()=>setNotice('')} aria-label="بستن پیام"><Symbol name="close" size={16}/></button></div>}
      <div className="ch-toolbar"><div className="ch-tabs" aria-label="فیلتر چالش‌ها">{([['all','همه چالش‌ها'],['proposed','رأی‌گیری'],['registration','ثبت‌نام'],['active','در حال برگزاری'],['archive','آرشیو'],...(data.me?.role==='member'?[['mine','چالش‌های من']]:[])] as [typeof filter,string][]).map(([v,label])=><button key={v} aria-pressed={filter===v} onClick={()=>setFilter(v)}>{label}</button>)}</div><div className="ch-search"><input type="search" aria-label="جستجوی چالش‌ها" placeholder="جستجوی چالش…" value={search} onChange={e=>setSearch(e.target.value)}/><button className="ch-icon" title="به‌روزرسانی" aria-label="به‌روزرسانی چالش‌ها" disabled={loading||busy} onClick={refresh}><Symbol name="refresh" size={18}/></button></div></div>
      {!data.me&&!loading&&available&&!error&&<p className="ch-login-hint"><Symbol name="lock" size={16}/> برای رأی دادن، ثبت‌نام یا گفتگو، به حساب اختصاصی چالش‌ها وارد شوید. دریافت حساب از مربی باشگاه.</p>}
      {loading?<div className="ch-empty" role="status">در حال بارگذاری چالش‌ها…</div>:<>
        {data.rounds.map(round=>{
          const candidates=shown.filter(c=>c.roundId===round.id&&c.status==='proposed');
          const allCandidates=data.challenges.filter(c=>c.roundId===round.id&&c.status==='proposed');
          if(!candidates.length && !(staff && filter==='all' && !search && !round.winnerId && !round.cancelledAt && !allCandidates.length))return null;
          const max=Math.max(0,...allCandidates.map(c=>c.votes));
          return <section className="ch-round" key={round.id}><div className="ch-section-head"><div><h2>{round.title}</h2><p>{round.open?'هر عضو یک رأی دارد؛ تا مهلت مقرر می‌توانید آن را تغییر دهید.':'رأی‌گیری پایان یافته است.'}</p></div><div className="ch-button-row"><span className="ch-date"><Symbol name="clock" size={18}/> مهلت: {fmt(round.deadline)}</span>{staff&&!round.winnerId&&!round.cancelledAt&&<button className="ch-danger ch-small" disabled={busy} onClick={()=>{const reason=window.prompt('دلیل لغو کل دوره رأی‌گیری را بنویسید:');if(reason?.trim())void mutate('/rounds/'+round.id+'/cancel','POST',{reason},'دوره رأی‌گیری لغو شد.');}}>لغو دوره</button>}</div></div>{candidates.length?<div className="ch-grid">{candidates.map(c=><div key={c.id} className="ch-candidate">{card(c,round)}{staff&&!round.open&&!round.winnerId&&c.votes===max&&new Date(c.registrationUntil)>new Date()&&<button className="ch-primary ch-winner" disabled={busy} onClick={()=>{if(window.confirm('این چالش به عنوان گزینه منتخب منتشر شود؟'))void mutate(`/rounds/${round.id}/select`,'POST',{eventId:c.id},'چالش منتخب منتشر شد.');}}>تأیید گزینه منتخب</button>}</div>)}</div>:<p className="ch-empty">هنوز گزینه‌ای اضافه نشده است. هنگام ساخت چالش، این دوره را انتخاب کنید.</p>}</section>;
        })}
        {shown.some(c=>c.status!=='proposed')&&<section className="ch-round"><div className="ch-section-head"><div><h2>چالش‌های باشگاه</h2><p>برنامه‌ها و نتیجه‌های رقابت‌های شاهین</p></div></div><div className="ch-grid">{shown.filter(c=>c.status!=='proposed').map(c=>card(c,c.roundId?roundMap.get(c.roundId):undefined))}</div></section>}
        {!shown.length&&!data.rounds.some(r=>staff&&!r.winnerId&&!r.cancelledAt&&filter==='all'&&!search)&&<div className="ch-empty"><Symbol name="trophy" size={42}/><h2>{!available?'چالش‌های واقعی هنوز فعال نیستند':search||filter!=='all'?'چالشی با این فیلتر نیست':'هنوز چالشی منتشر نشده است'}</h2><p>{!available?'پس از اتصال سرویس ذخیره‌سازی، چالش‌های واقعی در اینجا نمایش داده می‌شوند.':staff?'اولین چالش باشگاه را ایجاد کنید.':'چالش‌های جدید به‌محض انتشار در اینجا نمایش داده می‌شوند.'}</p>{staff&&<button className="ch-primary" onClick={()=>{setEditing(null);setDialog('event');}}>ساخت چالش</button>}</div>}
      </>}
      <footer className="ch-footer">رده‌های سنی و وزنی صرفاً برای شرایط منصفانه شرکت در رقابت‌اند؛ اطلاعات فردی اعضا عمومی نمی‌شود. تصویر پیش‌فرض چالش‌ها نمایشی است.</footer>
    </main>
    {dialog==='login'&&!demo&&<LoginDialog onClose={()=>setDialog(null)} onLogin={d=>{setData(d);setDialog(null);setError('');setNotice('خوش آمدید!');}}/>}
    {dialog==='password'&&!demo&&<PasswordDialog onClose={()=>setDialog(null)} onDone={()=>{setDialog(null);setNotice('رمز عبور تغییر کرد.');}}/>}
    {dialog==='round'&&staff&&<RoundDialog onClose={()=>setDialog(null)} onDone={d=>{setData(d);setDialog(null);setNotice('دوره رأی‌گیری ساخته شد.');}}/>}
    {dialog==='event'&&staff&&<EventDialog editing={editing} rounds={data.rounds} onClose={()=>setDialog(null)} onDone={d=>{setData(d);setDialog(null);setNotice('چالش ذخیره شد.');}}/>}
    {dialog==='cover'&&staff&&detail&&<CoverDialog c={detail} onClose={()=>setDialog(null)} onDone={d=>{setData(d);setDialog(null);setNotice('عکس چالش به‌روز شد.');}}/>}
    {dialog==='accounts'&&data.me&&staff&&<AccountsDialog me={data.me} onClose={()=>setDialog(null)} onChanged={()=>{void refresh();}}/>}
    {detail&&!dialog&&<DetailDialog c={detail} me={data.me} staff={staff} round={detail.roundId?roundMap.get(detail.roundId):undefined} onClose={()=>setDetailId(null)} onLogin={openLogin} onEdit={()=>{setEditing(detail);setDialog('event');}} onCover={()=>setDialog('cover')} onChanged={()=>{void refresh();}} onState={d=>setData(d)}/>}
  </div>;
}

function FormFooter({busy,onClose,label,error}:{busy:boolean;onClose:()=>void;label:string;error:string}) {
  return <>{error&&<p className="ch-alert" role="alert">{error}</p>}<div className="ch-form-actions"><button type="button" className="ch-secondary" onClick={onClose}>انصراف</button><button type="submit" className="ch-primary" disabled={busy}>{busy?'در حال ثبت…':label}</button></div></>;
}
function LoginDialog({onClose,onLogin}:{onClose:()=>void;onLogin:(d:ChallengeState)=>void}) {
  const api=useContext(ChallengeApiContext);
  const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{onLogin(await api<ChallengeState>('/login','POST',{username,password}));}catch(e){setError(errText(e));}finally{setBusy(false);}}
  return <Modal title="ورود به حساب چالش‌ها" onClose={onClose}><p className="ch-muted">نام کاربری و رمز اختصاصی را از مربی یا مدیر باشگاه دریافت کنید. حساب تمرین فعلی هنوز به سرویس چالش‌ها متصل نیست.</p><form className="ch-form" onSubmit={submit}><label>نام کاربری<input dir="ltr" autoComplete="username" required value={username} onChange={e=>setUsername(e.target.value)}/></label><label>رمز عبور<input dir="ltr" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><FormFooter busy={busy} onClose={onClose} label="ورود" error={error}/></form></Modal>;
}
function PasswordDialog({onClose,onDone}:{onClose:()=>void;onDone:()=>void}) {
  const api=useContext(ChallengeApiContext);
  const [current,setCurrent]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(e:FormEvent){e.preventDefault();if(password!==confirm){setError('تکرار رمز عبور یکسان نیست.');return;}setBusy(true);setError('');try{await api('/password','POST',{current,password});onDone();}catch(e){setError(errText(e));}finally{setBusy(false);}}
  return <Modal title="تغییر رمز عبور" onClose={onClose}><form className="ch-form" onSubmit={submit}><label>رمز فعلی<input type="password" dir="ltr" autoComplete="current-password" required value={current} onChange={e=>setCurrent(e.target.value)}/></label><label>رمز جدید (حداقل ۱۲ کاراکتر)<input type="password" dir="ltr" autoComplete="new-password" minLength={12} maxLength={200} required value={password} onChange={e=>setPassword(e.target.value)}/></label><label>تکرار رمز جدید<input type="password" dir="ltr" autoComplete="new-password" required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label><FormFooter busy={busy} error={error} label="تغییر رمز" onClose={onClose}/></form></Modal>;
}
function RoundDialog({onClose,onDone}:{onClose:()=>void;onDone:(d:ChallengeState)=>void}) {
  const api=useContext(ChallengeApiContext);
  const [title,setTitle]=useState(''),[deadline,setDeadline]=useState(localDate(new Date(Date.now()+7*86400000).toISOString())),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{onDone(await api<ChallengeState>('/rounds','POST',{title,deadline:iso(deadline)}));}catch(e){setError(errText(e));}finally{setBusy(false);}}
  return <Modal title="دوره رأی‌گیری جدید" onClose={onClose}><p className="ch-muted">پس از ساخت دوره، گزینه‌ها را از فرم چالش جدید به همین دوره اضافه کنید. هر عضو در این دوره فقط یک رأی خواهد داشت.</p><form className="ch-form" onSubmit={submit}><label>عنوان دوره<input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} placeholder="مثلاً چالش ماه آینده"/></label><label>پایان رأی‌گیری (تاریخ میلادی، ساعت تهران)<input type="datetime-local" dir="ltr" required value={deadline} onChange={e=>setDeadline(e.target.value)}/></label><FormFooter busy={busy} error={error} label="ایجاد دوره" onClose={onClose}/></form></Modal>;
}
function CoverDialog({c,onClose,onDone}:{c:Challenge;onClose:()=>void;onDone:(d:ChallengeState)=>void}) {
  const api=useContext(ChallengeApiContext);
  const [selection,setSelection]=useState<string|null|undefined>(undefined),[processing,setProcessing]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(e:FormEvent){
    e.preventDefault();if(selection===undefined||processing||busy)return;
    setBusy(true);setError('');
    try{onDone(await api<ChallengeState>('/events/'+c.id+'/cover','PATCH',{coverImage:selection}));}
    catch(e){setError(errText(e));}finally{setBusy(false);}
  }
  return <Modal title={'تغییر عکس: '+c.title} onClose={onClose}><form className="ch-form" onSubmit={submit}>
    <PhotoPicker subject={c} selection={selection} onChange={setSelection} onProcessing={setProcessing} disabled={busy}/>
    {error&&<p className="ch-alert" role="alert">{error}</p>}
    <div className="ch-form-actions"><button type="button" className="ch-secondary" onClick={onClose} disabled={busy}>انصراف</button><button type="submit" className="ch-primary" disabled={busy||processing||selection===undefined}>{busy?'در حال ذخیره…':'ذخیره عکس'}</button></div>
  </form></Modal>;
}
function EventDialog({editing,rounds,onClose,onDone}:{editing:Challenge|null;rounds:Round[];onClose:()=>void;onDone:(d:ChallengeState)=>void}) {
  const api=useContext(ChallengeApiContext);
  const time=(days:number)=>localDate(new Date(Date.now()+days*86400000).toISOString());
  const [f,setF]=useState({title:editing?.title??'',description:editing?.description??'',category:editing?.category??CATEGORIES[0],level:editing?.level??LEVELS[0],
    rules:editing?.rules??'',location:editing?.location??'',prize:editing?.prize??'',startsAt:editing?localDate(editing.startsAt):time(14),endsAt:editing?localDate(editing.endsAt):time(15),registrationUntil:editing?localDate(editing.registrationUntil):time(13),
    capacity:editing?.capacity?.toString()??'',minAge:editing?.minAge?.toString()??'',maxAge:editing?.maxAge?.toString()??'',minWeight:editing?.minWeight?.toString()??'',maxWeight:editing?.maxWeight?.toString()??'',roundId:editing?.roundId??''});
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [coverSelection,setCoverSelection]=useState<string|null|undefined>(undefined),[photoProcessing,setPhotoProcessing]=useState(false);
  const input=(key:keyof typeof f)=>({value:f[key],onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>)=>setF(old=>({...old,[key]:e.target.value}))});
  const number=(v:string)=>v.trim()===''?null:Number(v);
  async function submit(e:FormEvent){
    e.preventDefault();if(photoProcessing||busy)return;setBusy(true);setError('');
    try{
      const payload={...f,startsAt:iso(f.startsAt),endsAt:iso(f.endsAt),registrationUntil:iso(f.registrationUntil),capacity:number(f.capacity),minAge:number(f.minAge),maxAge:number(f.maxAge),minWeight:number(f.minWeight),maxWeight:number(f.maxWeight),roundId:f.roundId||null,...(coverSelection===undefined?{}:{coverImage:coverSelection})};
      onDone(await api<ChallengeState>(editing?'/events/'+editing.id:'/events',editing?'PATCH':'POST',payload));
    }catch(e){setError(errText(e));}finally{setBusy(false);}
  }
  return <Modal title={editing?'ویرایش چالش':'ایجاد چالش جدید'} onClose={onClose}><form className="ch-form" onSubmit={submit}>
    <label>عنوان چالش<input maxLength={100} required {...input('title')} placeholder="مثلاً رقابت بارفیکس با تکنیک صحیح"/></label>
    {!editing&&<label>روش انتشار<select {...input('roundId')}><option value="">انتشار مستقیم برای ثبت‌نام</option>{rounds.filter(r=>r.open).map(r=><option key={r.id} value={r.id}>گزینه در رأی‌گیری: {r.title}</option>)}</select></label>}
    <div className="ch-form-grid"><label>دسته‌بندی<select {...input('category')}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label><label>سطح<select {...input('level')}>{LEVELS.map(c=><option key={c}>{c}</option>)}</select></label></div>
    <PhotoPicker subject={{id:editing?.id??'',title:f.title,category:f.category,status:editing?.status??(f.roundId?'proposed':'registration'),coverUrl:editing?.coverUrl??null}} selection={coverSelection} onChange={setCoverSelection} onProcessing={setPhotoProcessing} disabled={busy}/>
    <label>توضیحات<textarea required maxLength={2000} rows={3} {...input('description')} placeholder="هدف چالش و شیوه شرکت را توضیح دهید."/></label>
    <div className="ch-form-section"><h3>زمان و مکان</h3><p className="ch-muted">تاریخ ورودی میلادی و ساعت به وقت تهران است؛ نمایش برای اعضا شمسی است.</p></div>
    <div className="ch-form-grid"><label>شروع<input type="datetime-local" dir="ltr" required {...input('startsAt')}/></label><label>پایان<input type="datetime-local" dir="ltr" required {...input('endsAt')}/></label><label>مهلت ثبت‌نام<input type="datetime-local" dir="ltr" required {...input('registrationUntil')}/></label><label>محل برگزاری<input maxLength={150} {...input('location')} placeholder="سالن اصلی باشگاه"/></label></div>
    <div className="ch-form-section"><h3>شرایط و ظرفیت</h3><p className="ch-muted">فیلدهای خالی یعنی بدون محدودیت. وزن برای تعیین رده رقابتی است، نه هدف کاهش یا افزایش وزن.</p></div>
    <div className="ch-form-grid"><label>حداقل سن (سال)<input type="number" min={0} max={120} step={1} {...input('minAge')}/></label><label>حداکثر سن (سال)<input type="number" min={0} max={120} step={1} {...input('maxAge')}/></label><label>حداقل وزن (کیلوگرم)<input type="number" min={1} max={500} step="any" {...input('minWeight')}/></label><label>حداکثر وزن (کیلوگرم)<input type="number" min={1} max={500} step="any" {...input('maxWeight')}/></label><label>حداکثر تعداد شرکت‌کننده<input type="number" min={1} max={10000} step={1} {...input('capacity')}/></label><label>جایزه (اختیاری)<input maxLength={200} {...input('prize')}/></label></div>
    <label>قوانین، داوری و نکات ایمنی<textarea rows={4} maxLength={3000} {...input('rules')} placeholder="معیار امتیاز، شیوه داوری و نکات ایمنی تمرین…"/></label>
    <FormFooter busy={busy||photoProcessing} error={error} onClose={onClose} label={editing?'ذخیره تغییرات':'انتشار چالش'}/>
  </form></Modal>;
}
function AccountsDialog({me,onClose,onChanged}:{me:Account;onClose:()=>void;onChanged:()=>void}) {
  const api=useContext(ChallengeApiContext);
  const [accounts,setAccounts]=useState<Account[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false),[editing,setEditing]=useState<Account|null>(null),[formOpen,setFormOpen]=useState(false),[query,setQuery]=useState(''),[notice,setNotice]=useState('');
  const blank={username:'',name:'',role:'member' as 'member'|'coach',birthDate:'',weight:'',password:'',disabled:false};
  const [f,setF]=useState(blank);
  const load=()=>api<{accounts:Account[]}>('/accounts').then(d=>setAccounts(d.accounts)).catch(e=>setError(errText(e))).finally(()=>setLoading(false));
  useEffect(()=>{void load();},[]);
  const start=(a:Account|null)=>{setEditing(a);setF(a?{username:a.username,name:a.name,role:a.role as 'member'|'coach',birthDate:a.birthDate??'',weight:a.weight?.toString()??'',password:'',disabled:Boolean(a.disabled)}:blank);setFormOpen(true);setError('');setNotice('');};
  const set=(key:keyof typeof f,value:string|boolean)=>setF(old=>({...old,[key]:value}));
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');setNotice('');
    try{await api(editing?'/accounts/'+editing.id:'/accounts',editing?'PATCH':'POST',{...f,birthDate:f.birthDate||null,weight:f.weight===''?null:Number(f.weight)});setFormOpen(false);setNotice(editing?'حساب ویرایش شد.':'حساب ایجاد شد؛ نام کاربری و رمز تعیین‌شده را به‌صورت خصوصی تحویل دهید.');await load();onChanged();}
    catch(e){setError(errText(e));}finally{setBusy(false);}
  }
  return <Modal title="حساب‌های اختصاصی چالش‌ها" onClose={onClose}>
    <p className="ch-muted">حساب‌های اعضا و اطلاعات رده رقابتی در سرور ذخیره می‌شوند. فقط کارکنان مجاز به مدیریت این اطلاعات هستند.</p>
    {notice&&<p className="ch-notice" role="status">{notice}</p>}
    {!formOpen?<><div className="ch-account-toolbar"><input type="search" placeholder="جستجوی نام یا نام کاربری" aria-label="جستجوی حساب‌ها" value={query} onChange={e=>setQuery(e.target.value)}/><button className="ch-primary" onClick={()=>start(null)}><Symbol name="plus" size={18}/> حساب جدید</button></div>{error&&<p className="ch-alert">{error}</p>}
      {loading?<p>در حال بارگذاری…</p>:<div className="ch-account-list">{accounts.filter(a=>(a.name+' '+a.username).toLowerCase().includes(query.toLowerCase())).map(a=><div key={a.id}><span className="ch-account-avatar">{a.name.slice(0,1)}</span><span><b>{a.name}</b><small dir="ltr">{a.username}</small><small>{ROLES[a.role]} · {a.disabled?'غیرفعال':'فعال'}</small></span>{a.role!=='admin'&&<button className="ch-secondary" onClick={()=>start(a)}>ویرایش</button>}</div>)}{accounts.length===0&&<p className="ch-muted">هنوز حسابی ایجاد نشده است.</p>}</div>}</>:
      <form className="ch-form" onSubmit={submit}><label>نام نمایشی (در گفت‌وگو قابل مشاهده است)<input required maxLength={80} value={f.name} onChange={e=>set('name',e.target.value)}/></label><div className="ch-form-grid"><label>نام کاربری (انگلیسی یا شماره تماس)<input required readOnly={Boolean(editing)} dir="ltr" value={f.username} maxLength={40} onChange={e=>set('username',e.target.value)}/></label><label>نقش<select value={f.role} disabled={Boolean(editing)||me.role!=='admin'} onChange={e=>set('role',e.target.value)}><option value="member">عضو</option>{me.role==='admin'&&<option value="coach">مربی</option>}</select></label></div>
        <label>{editing?'رمز جدید (در صورت نیاز)':'رمز عبور اولیه (حداقل ۱۲ کاراکتر)'}<input type="password" dir="ltr" required={!editing} minLength={12} maxLength={200} autoComplete="new-password" value={f.password} onChange={e=>set('password',e.target.value)}/></label>
        {f.role==='member'&&<div className="ch-form-grid"><label>تاریخ تولد (میلادی)<input type="date" dir="ltr" value={f.birthDate} onChange={e=>set('birthDate',e.target.value)}/></label><label>وزن رده رقابتی (کیلوگرم)<input type="number" min={1} max={500} step="any" value={f.weight} onChange={e=>set('weight',e.target.value)}/></label></div>}
        {editing&&<label className="ch-check"><input type="checkbox" checked={f.disabled} onChange={e=>set('disabled',e.target.checked)}/> غیرفعال کردن حساب (قطع دسترسی)</label>}
        <FormFooter busy={busy} error={error} onClose={()=>{setFormOpen(false);setError('');}} label={editing?'ذخیره حساب':'ایجاد حساب'}/>
      </form>}
  </Modal>;
}
function DetailDialog({c,me,staff,round,onClose,onLogin,onEdit,onCover,onChanged,onState}:{c:Challenge;me:Account|null;staff:boolean;round?:Round;onClose:()=>void;onLogin:()=>void;onEdit:()=>void;onCover:()=>void;onChanged:()=>void;onState:(d:ChallengeState)=>void}) {
  const api=useContext(ChallengeApiContext);
  const [comments,setComments]=useState<Comment[]>([]),[participants,setParticipants]=useState<Participant[]|null>(null),[text,setText]=useState(''),[result,setResult]=useState(c.result),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(Boolean(me));
  const readComments=()=>api<{comments:Comment[]}>(`/events/${c.id}/comments`).then(d=>setComments(d.comments));
  useEffect(()=>{if(me){setLoading(true);readComments().catch(e=>setError(errText(e))).finally(()=>setLoading(false));}},[c.id,me?.id]);
  async function post(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{await api(`/events/${c.id}/comments`,'POST',{body:text});setText('');await readComments();onChanged();}catch(e){setError(errText(e));}finally{setBusy(false);}}
  async function remove(id:string){if(!window.confirm('این نظر حذف شود؟'))return;setBusy(true);setError('');try{await api(`/events/${c.id}/comments/${id}`,'DELETE');await readComments();onChanged();}catch(e){setError(errText(e));}finally{setBusy(false);}}
  async function status(next:Status){if(!window.confirm(next==='cancelled'?'از لغو چالش مطمئن هستید؟':'وضعیت چالش تغییر کند؟'))return;setBusy(true);setError('');try{onState(await api<ChallengeState>(`/events/${c.id}/status`,'POST',{status:next,result}));}catch(e){setError(errText(e));}finally{setBusy(false);}}
  async function showParticipants(){setBusy(true);setError('');try{setParticipants((await api<{participants:Participant[]}>(`/events/${c.id}/participants`)).participants);}catch(e){setError(errText(e));}finally{setBusy(false);}}
  return <Modal title={c.title} onClose={onClose}><div className="ch-detail">
    <ChallengeCover c={c}/>
    <div className="ch-card-top"><span className={'ch-status ch-status-'+c.status}>{c.status==='proposed'&&!round?.open?'در انتظار اعلام نتیجه':STATUS[c.status]}</span><span>{c.organizer} · {c.category}</span></div>
    <p className="ch-preline">{c.description}</p><Bounds c={c}/>
    <dl className="ch-detail-facts"><div><dt>شروع</dt><dd>{fmt(c.startsAt)}</dd></div><div><dt>پایان</dt><dd>{fmt(c.endsAt)}</dd></div><div><dt>مهلت ثبت‌نام</dt><dd>{fmt(c.registrationUntil)}</dd></div>{c.location&&<div><dt>محل</dt><dd>{c.location}</dd></div>}{c.prize&&<div><dt>جایزه</dt><dd>{c.prize}</dd></div>}</dl>
    {c.rules&&<section><h3>قوانین و شیوه داوری</h3><p className="ch-preline">{c.rules}</p></section>}
    {c.result&&<section className="ch-result"><h3>{c.status==='cancelled'?'دلیل لغو':'نتیجه چالش'}</h3><p className="ch-preline">{c.result}</p></section>}
    {staff&&<section className="ch-manage"><h3>مدیریت چالش</h3><div className="ch-button-row">{c.canEdit&&<button className="ch-secondary" onClick={onEdit}>ویرایش مشخصات</button>}<button className="ch-secondary" onClick={onCover}>تغییر عکس چالش</button><button className="ch-secondary" disabled={busy} onClick={showParticipants}>شرکت‌کنندگان ({fa(c.registrations)})</button>{c.status==='registration'&&new Date(c.startsAt)<=new Date()&&<button className="ch-primary" disabled={busy} onClick={()=>status('active')}>آغاز برگزاری</button>}</div>
      {participants&&<div className="ch-participants">{participants.length?participants.map(p=><div key={p.id}><b>{p.name}{p.disabled?' (غیرفعال)':''}</b><small>{fmt(p.joinedAt)}</small></div>):<p>هنوز شرکت‌کننده‌ای ثبت نشده است.</p>}</div>}
      {['active','completed','registration'].includes(c.status)||(c.status==='proposed'&&round?.open)?<div className="ch-form"><label>{c.status==='completed'?'نتیجه و برندگان':c.status==='active'?'نتیجه، برندگان یا دلیل لغو':'دلیل لغو (فقط در صورت لغو)'}<textarea rows={3} maxLength={3000} value={result} onChange={e=>setResult(e.target.value)}/></label><div className="ch-button-row">{['active','completed'].includes(c.status)&&<button className="ch-primary" disabled={busy} onClick={()=>status('completed')}>{c.status==='completed'?'ذخیره نتیجه':'پایان چالش و ثبت نتیجه'}</button>}{c.status!=='completed'&&<button className="ch-danger" disabled={busy||!result.trim()} onClick={()=>status('cancelled')}>لغو چالش</button>}</div></div>:null}
    </section>}
    <section className="ch-discussion"><h3>گفت‌وگو و نظرات ({fa(c.commentCount)})</h3>{error&&<p className="ch-alert" role="alert">{error}</p>}{!me?<div className="ch-empty small"><p>برای مشاهده و ارسال نظرات وارد حساب خود شوید.</p><button className="ch-primary" onClick={onLogin}>ورود</button></div>:<>
      {loading?<p>در حال بارگذاری…</p>:comments.length?<div className="ch-comments">{comments.map(comment=><article key={comment.id}><div><span className="ch-comment-avatar">{comment.author.slice(0,1)}</span><span><b>{comment.author}</b><small>{ROLES[comment.role]} · {fmt(comment.createdAt)}</small></span>{(staff||comment.authorId===me.id)&&<button className="ch-danger ch-small" disabled={busy} onClick={()=>remove(comment.id)}>حذف</button>}</div><p className="ch-preline">{comment.body}</p></article>)}</div>:<p className="ch-muted">اولین نفر برای آغاز گفتگو باشید.</p>}
      {!['cancelled','not_selected'].includes(c.status)&&<form className="ch-form" onSubmit={post}><label>نظر شما<textarea maxLength={1000} rows={3} required value={text} onChange={e=>setText(e.target.value)} placeholder="نظر یا سؤال خود درباره چالش را بنویسید."/></label><button className="ch-primary" disabled={busy||!text.trim()} type="submit">ارسال نظر</button></form>}
    </>}</section>
  </div></Modal>;
}
