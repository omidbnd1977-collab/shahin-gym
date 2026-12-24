import { useState, useMemo, useEffect, useId } from 'react';
import type { FormEvent } from 'react';
import { readProgress, saveProgress, storageKey, localDate, validDate, validMeasurements, validStrength, upsertMeasurement, pointsFor, isDemoMember, measurements, findGoal, goalKey, makeGoal, upsertGoal, removeGoal, validGoal, attachMissingBaselines } from './progress-data';
import type { Metric, Measurement, Progress, ChartMetric, Point } from './progress-data';
import './fitness-tools.css';
import ProgressGoalPanel from './ProgressGoalPanel';

const fmt = (n: number) => n.toLocaleString('fa-IR', { maximumFractionDigits: 2 });
const faDate = (d: string) => new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(d+'T12:00:00'));
const shortDate = (d: string) => new Intl.DateTimeFormat('fa-IR', { month: 'short', day: 'numeric' }).format(new Date(d+'T12:00:00'));

function TrendChart({points,unit,target}:{points:Point[];unit:string;target?:number}) {
  const gradientId=useId();
  if (!points.length && target===undefined) return <div className="ft-empty"><strong>هنوز داده‌ای برای این بازه ثبت نشده</strong><p>یک رکورد از فرم پایین اضافه کنید.</p></div>;
  const vals=points.map(p=>p.value);
  const scaleValues=target===undefined?vals:[...vals,target];
  const low=Math.min(...scaleValues),high=Math.max(...scaleValues),pad=Math.max((high-low)*.15, .5);
  const min=Math.max(0,low-pad),max=high+pad;
  const start=points.length?Date.parse(points[0].date):0,end=points.length?Date.parse(points[points.length-1].date):0;
  const x=(p:Point)=>points.length===1?52:12+(Date.parse(p.date)-start)/Math.max(1,end-start)*84;
  const yValue=(value:number)=>86-(value-min)/(max-min)*72;
  const y=(p:Point)=>yValue(p.value);
  const ticks=Array.from({length:5},(_,i)=>max-(max-min)*i/4);
  return <div className="ft-chart" role="img" aria-label={`نمودار ${unit}، ${fmt(points.length)} رکورد${points.length?'، اولین '+fmt(vals[0])+'، آخرین '+fmt(vals[vals.length-1]):''}${target!==undefined?'، هدف '+fmt(target)+' '+unit:''}`}>
    <div className="ft-chart-legend"><span><i className="ft-legend-actual"/>رکورد واقعی</span>{target!==undefined&&<span><i className="ft-legend-target"/>خط مرجع هدف فعلی: <b>{fmt(target)} {unit}</b></span>}</div>
    <div className="ft-chart-area" dir="ltr">
      {ticks.map((tick,i)=><div className="ft-chart-gridline" key={i} style={{top:`${14+i*18}%`}}><span>{fmt(tick)}</span></div>)}
      <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#d43c31" stopOpacity=".23"/><stop offset="100%" stopColor="#d43c31" stopOpacity="0"/></linearGradient></defs>
        {points.length>1&&<polygon points={`${x(points[0])*10},270 ${points.map(p=>`${x(p)*10},${y(p)*3}`).join(' ')} ${x(points[points.length-1])*10},270`} fill={`url(#${gradientId})`}/>}
        {target!==undefined&&<line className="ft-target-line" x1="0" x2="1000" y1={yValue(target)*3} y2={yValue(target)*3} stroke="#197681" strokeWidth="2" strokeDasharray="7 6" vectorEffect="non-scaling-stroke"/>}
        {points.length>1&&<polyline points={points.map(p=>`${x(p)*10},${y(p)*3}`).join(' ')} fill="none" stroke="#ba352b" strokeWidth="2.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round"/>}
      </svg>
      {points.map((p,i)=><span className="ft-chart-point" key={p.date} style={{left:x(p)+'%',top:y(p)+'%'}} title={faDate(p.date)+' · '+fmt(p.value)+' '+unit} data-last={i===points.length-1}/>)}
    </div>
    {points.length>0&&<div className="ft-chart-dates" dir="ltr"><span>{shortDate(points[0].date)}</span>{points.length>1&&<span>{shortDate(points[points.length-1].date)}</span>}</div>}
    {!points.length&&<p className="ft-muted">هدف ثبت شده؛ هنوز رکوردی در بازهٔ انتخابی وجود ندارد.</p>}
    {points.length===1&&<p className="ft-muted">برای نمایش روند، یک رکورد در تاریخ دیگری ثبت کنید.</p>}
  </div>;
}

export default function ProgressDashboard({memberId,memberName,assignedExercises=[],exerciseOptions=[],audience='trainer'}:{memberId:string;memberName:string;assignedExercises?:{exerciseId:string;name:string}[];exerciseOptions?:{id:string;name:string}[];audience?:'member'|'trainer'}) {
  const [data,setData] = useState(()=>readProgress(memberId));
  const [metric,setMetric]=useState<ChartMetric>('weight');
  const [range,setRange]=useState(90);
  const [date,setDate]=useState(localDate());
  const [draft,setDraft]=useState<Partial<Record<Metric,string>>>({});
  const [mode,setMode]=useState<'body'|'strength'>('body');
  const options=useMemo(()=>Array.from(new Map([...assignedExercises.map(e=>({id:e.exerciseId,name:e.name})),...exerciseOptions.map(e=>({id:e.id,name:e.name})),...(data.goals??[]).filter(g=>g.metric==='strength'&&g.exerciseId&&g.exerciseName).map(g=>({id:g.exerciseId!,name:g.exerciseName!})),...data.strength.map(e=>({id:e.exerciseId,name:e.name}))].map(e=>[e.id,e])).values()),[assignedExercises,exerciseOptions,data.strength,data.goals]);
  const [exerciseId,setExerciseId]=useState(()=>data.strength[0]?.exerciseId??data.goals?.find(g=>g.metric==='strength')?.exerciseId??assignedExercises[0]?.exerciseId??exerciseOptions[0]?.id??'');
  const [load,setLoad]=useState('');
  const [reps,setReps]=useState('');
  const [feedback,setFeedback]=useState('');
  const [error,setError]=useState(false);
  const [deleteTarget,setDeleteTarget]=useState<{type:'body'|'strength';id:string}|null>(null);
  useEffect(()=>{
    const refresh=(e:StorageEvent)=>{if(e.key===storageKey(memberId))setData(readProgress(memberId));};
    // Keep example dates stable once a demo account is opened; never initialize real member data with examples.
    if (isDemoMember(memberId)) {
      try {
        const raw=localStorage.getItem(storageKey(memberId));
        if(raw===null||(raw&&JSON.parse(raw).goals===undefined)) {
          const seeded=readProgress(memberId);saveProgress(memberId,seeded);setData(seeded);
        }
      } catch { /* the demo can still be viewed if storage is unavailable */ }
    }
    window.addEventListener('storage',refresh);
    return()=>window.removeEventListener('storage',refresh);
  },[memberId]);
  const points=pointsFor(data,metric,exerciseId,range);
  const latest=points[points.length-1],first=points[0];
  const allPoints=pointsFor(data,metric,exerciseId,0);
  const activeGoal=findGoal(data,metric,exerciseId);
  const metricLabel=metric==='strength'?(options.find(e=>e.id===exerciseId)?.name??'وزنهٔ تمرینی'):measurements.find(m=>m.key===metric)!.label;
  const unit=metric==='strength'?'کیلوگرم':measurements.find(m=>m.key===metric)!.unit;
  const delta=latest&&first?latest.value-first.value:0;
  const goalLabel=(g:NonNullable<Progress['goals']>[number])=>g.metric==='strength'?(options.find(e=>e.id===g.exerciseId)?.name??g.exerciseName??'وزنهٔ تمرینی'):measurements.find(m=>m.key===g.metric)!.label;
  const selectGoal=(g:NonNullable<Progress['goals']>[number])=>{setMetric(g.metric);if(g.metric==='strength'&&g.exerciseId)setExerciseId(g.exerciseId);};
  const persist=(next:Progress)=>{try {const normalized=attachMissingBaselines(next);saveProgress(memberId,normalized);setData(normalized);return true;}catch{return false;}};
  const commit=(next:Progress,message:string)=>{const saved=persist(next);setError(!saved);setFeedback(saved?message:'ذخیره‌سازی در این مرورگر ممکن نشد. دوباره تلاش کنید.');return saved;};
  const saveTarget=(target:number,reviewDate?:string)=>{
    const current=readProgress(memberId);
    const goal=makeGoal(current,metric,exerciseId,target,reviewDate,localDate(),metric==='strength'?metricLabel:undefined);
    return validGoal(goal)&&persist(upsertGoal(current,goal));
  };
  const deleteGoal=()=>persist(removeGoal(readProgress(memberId),metric,exerciseId));
  const submit=(e:FormEvent)=>{e.preventDefault();setError(true);
    if(!validDate(date)){setFeedback('تاریخ معتبر و غیرآینده انتخاب کنید.');return;}
    const current=readProgress(memberId);
    if(mode==='body'){
      const values=Object.fromEntries(Object.entries(draft).filter(([,v])=>v?.trim()).map(([k,v])=>[k,Number(v)])) as Measurement['values'];
      if(!validMeasurements(values)){setFeedback('حداقل یک اندازهٔ معتبر وارد کنید؛ بازهٔ مجاز در کنار ورودی‌ها مشخص است.');return;}
      if(commit({...current,measurements:upsertMeasurement(current.measurements,{date,values})},'اندازه‌ها ذخیره شدند.')){setDraft({});setMetric(measurements.find(m=>values[m.key]!==undefined)!.key);setRange(0);}
    }else{
      const exercise=options.find(e=>e.id===exerciseId);
      if(!exercise||load.trim()===''||reps.trim()===''||!validStrength(Number(load),Number(reps))){setFeedback('حرکت، وزنهٔ معتبر و تعداد تکرار صحیح را وارد کنید.');return;}
      if(commit({...current,strength:[...current.strength,{id:globalThis.crypto?.randomUUID?.()??`record-${Date.now()}-${Math.random().toString(36).slice(2)}`,date,exerciseId,name:exercise.name,load:Number(load),reps:Number(reps)}]},'رکورد تمرین ثبت شد.')){setLoad('');setReps('');setMetric('strength');setRange(0);}
    }
  };
  const remove=()=>{if(!deleteTarget)return;const current=readProgress(memberId);commit(deleteTarget.type==='body'?{...current,measurements:current.measurements.filter(r=>r.date!==deleteTarget.id)}:{...current,strength:current.strength.filter(r=>r.id!==deleteTarget.id)},'رکورد حذف شد.');setDeleteTarget(null);};
  return <section className="fitness-tools ft-progress" dir="rtl">
    <div className="ft-progress-head"><div><p className="ft-kicker">پایش عملکرد</p><h2>{audience==='member'?'پیشرفت من':'پیشرفت '+memberName}</h2><p>تغییرات بدنی و رکوردهای تمرینی را بر اساس تاریخ دنبال کنید.</p></div><span className="ft-chip">ذخیره در همین مرورگر</span></div>
    <p className="ft-note">{isDemoMember(memberId)?'این پرونده دارای داده‌های نمونه است؛ برای آزمایش از آن استفاده کنید.':'نسخهٔ نمایشی؛ اطلاعات فقط در همین مرورگر نگهداری می‌شود. از ثبت اطلاعات واقعی خودداری کنید.'}</p>
    <div className="ft-stat-grid">
      <article><span>آخرین مقدار در بازه</span><strong>{latest?fmt(latest.value):'—'} <small>{unit}</small></strong><p>{latest?faDate(latest.date):'بدون رکورد'}</p></article>
      <article><span>تغییر در بازه</span><strong>{points.length>1?(delta>0?'+':'')+fmt(delta):'—'} <small>{unit}</small></strong><p>نسبت به اولین رکورد</p></article>
      <article><span>روزهای ثبت‌شده</span><strong>{fmt(points.length)}</strong><p>در بازهٔ انتخابی</p></article>
    </div>
    <div className="ft-panel ft-chart-panel"><div className="ft-panel-heading"><h3>روند پیشرفت</h3><div className="ft-segments" aria-label="بازه زمانی">{[[30,'۳۰ روز'],[90,'۹۰ روز'],[0,'همه']].map(([value,label])=><button type="button" key={value} aria-pressed={range===value} onClick={()=>setRange(Number(value))}>{label}</button>)}</div></div>
      <div className="ft-metric-filters">{measurements.map(m=><button key={m.key} type="button" aria-pressed={metric===m.key} onClick={()=>setMetric(m.key)}>{m.label}{findGoal(data,m.key)&&<span className="ft-goal-dot" aria-label="هدف ثبت‌شده"/>}</button>)}<button type="button" aria-pressed={metric==='strength'} onClick={()=>setMetric('strength')}>وزنهٔ تمرینی{data.goals?.some(g=>g.metric==='strength')&&<span className="ft-goal-dot" aria-label="هدف ثبت‌شده"/>}</button></div>
      {metric==='strength'&&<label className="ft-label">حرکت (بیشترین وزنهٔ ثبت‌شده هر روز)<select value={exerciseId} onChange={e=>setExerciseId(e.target.value)}>{options.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>}
      {!!data.goals?.length&&<div className="ft-saved-goals" aria-label="انتخاب هدف‌های ثبت‌شده"><span>هدف‌های ثبت‌شده</span><div>{data.goals.map(g=><button type="button" key={goalKey(g.metric,g.exerciseId)} aria-pressed={goalKey(g.metric,g.exerciseId)===goalKey(metric,exerciseId)} onClick={()=>selectGoal(g)}>{goalLabel(g)} <b>{fmt(g.target)} {g.metric==='strength'?'کیلوگرم':measurements.find(m=>m.key===g.metric)!.unit}</b></button>)}</div></div>}
      <div className="ft-goal-chart-layout"><ProgressGoalPanel key={goalKey(metric,exerciseId)} title={audience==='member'?'هدف من':'هدف ورزشکار'} metric={metric} metricLabel={metricLabel} unit={unit} points={allPoints} goal={activeGoal} disabled={metric==='strength'&&!exerciseId} onSave={saveTarget} onRemove={deleteGoal}/>
      <TrendChart points={points} unit={unit} target={activeGoal?.target}/></div>
    </div>
    <div className="ft-record-layout"><div className="ft-panel"><div className="ft-panel-heading"><h3>ثبت رکورد جدید</h3></div><div className="ft-segments ft-form-mode"><button type="button" aria-pressed={mode==='body'} onClick={()=>{setMode('body');setFeedback('');}}>اندازه‌های بدن</button><button type="button" aria-pressed={mode==='strength'} onClick={()=>{setMode('strength');setFeedback('');}}>رکورد تمرین</button></div>
      <form className="ft-form" onSubmit={submit}><label className="ft-label">تاریخ<input type="date" required min="1900-01-01" max={localDate()} value={date} onChange={e=>setDate(e.target.value)}/></label>
        {mode==='body'?<><p className="ft-muted">فقط اندازه‌های موردنظر را وارد کنید. ثبت در تاریخ یکسان، همان اندازهٔ قبلی را به‌روزرسانی می‌کند.</p><div className="ft-form-grid">{measurements.map(m=><label className="ft-label" key={m.key}>{m.label} <small>{m.unit} · {fmt(m.min)} تا {fmt(m.max)}</small><input type="number" step="0.1" min={m.min} max={m.max} inputMode="decimal" value={draft[m.key]??''} onChange={e=>setDraft({...draft,[m.key]:e.target.value})} placeholder="اختیاری"/></label>)}</div></>:<><label className="ft-label">حرکت<select value={exerciseId} required onChange={e=>setExerciseId(e.target.value)}>{options.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label><div className="ft-form-grid"><label className="ft-label">وزنه (کیلوگرم)<input type="number" min="0" max="1000" step=".1" required value={load} onChange={e=>setLoad(e.target.value)} placeholder="۰ برای وزن بدن"/></label><label className="ft-label">تکرار<input type="number" min="1" max="500" step="1" required value={reps} onChange={e=>setReps(e.target.value)} placeholder="مثلاً ۸"/></label></div></>}
        <button className="ft-primary" type="submit">ذخیره رکورد</button>{feedback&&<p role={error?'alert':'status'} className={error?'ft-error':'ft-success'}>{feedback}</p>}
      </form></div>
      <div className="ft-panel"><div className="ft-panel-heading"><h3>سوابق ثبت‌شده</h3><span className="ft-muted">{fmt(data.measurements.length+data.strength.length)} رکورد</span></div>
      <div className="ft-history">{mode==='body'?data.measurements.slice().reverse().map(row=><article key={row.date}><div><b>{faDate(row.date)}</b><p>{measurements.filter(m=>row.values[m.key]!==undefined).map(m=>m.label+': '+fmt(row.values[m.key]!)).join(' · ')}</p></div><button type="button" className="ft-delete" onClick={()=>setDeleteTarget({type:'body',id:row.date})} aria-label={'حذف رکورد '+faDate(row.date)}>حذف</button></article>):data.strength.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(row=><article key={row.id}><div><b>{row.name}</b><p>{faDate(row.date)} · {fmt(row.load)} کیلو · {fmt(row.reps)} تکرار</p></div><button type="button" className="ft-delete" onClick={()=>setDeleteTarget({type:'strength',id:row.id})} aria-label={'حذف رکورد '+row.name+' '+faDate(row.date)}>حذف</button></article>)}
      {(mode==='body'?data.measurements.length:data.strength.length)===0&&<div className="ft-empty">هنوز رکوردی ثبت نشده است.</div>}</div>
      {deleteTarget&&<div className="ft-delete-confirm" role="alert"><p>این رکورد حذف شود؟</p><button type="button" className="ft-primary" onClick={remove}>تأیید حذف</button><button type="button" className="ft-secondary" onClick={()=>setDeleteTarget(null)}>انصراف</button></div>}
      </div>
    </div>
  </section>;
}
