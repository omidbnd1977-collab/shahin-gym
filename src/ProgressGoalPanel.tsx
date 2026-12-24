import { useState } from 'react';
import type { FormEvent } from 'react';
import { goalStatus, localDate, validGoalValue, validReviewDate, parseGoalAmount } from './progress-data';
import type { ChartMetric, Point, ProgressGoal } from './progress-data';

const fmt = (n: number) => n.toLocaleString('fa-IR', { maximumFractionDigits: 2 });
const faDate = (d: string) => new Intl.DateTimeFormat('fa-IR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d+'T12:00:00'));

type Props = {
  goal?: ProgressGoal;
  metric: ChartMetric;
  metricLabel: string;
  unit: string;
  points: Point[];
  title: string;
  disabled?: boolean;
  onSave: (target: number, reviewDate?: string) => boolean;
  onRemove: () => boolean;
};

export default function ProgressGoalPanel({goal,metric,metricLabel,unit,points,title,disabled,onSave,onRemove}:Props) {
  const [editing,setEditing]=useState(false);
  const [confirmRemoval,setConfirmRemoval]=useState(false);
  const [amount,setAmount]=useState('');
  const [reviewDate,setReviewDate]=useState('');
  const [notice,setNotice]=useState('');
  const [error,setError]=useState(false);
  const status=goal?goalStatus(goal,points):null;
  const latest=points[points.length-1];
  const open=()=>{
    setAmount(goal?String(goal.target):'');
    setReviewDate(goal?.reviewDate??'');
    setNotice('');setError(false);setConfirmRemoval(false);setEditing(true);
  };
  const submit=(event:FormEvent)=>{
    event.preventDefault();
    const target=parseGoalAmount(amount);
    setError(true);setNotice('');
    if(!amount.trim()||!validGoalValue(metric,target)){setNotice('مقدار هدف را به‌صورت عدد معتبر وارد کنید.');return;}
    if(reviewDate&&(!validReviewDate(reviewDate)||reviewDate<localDate())){
      // An existing past review date can remain when the value is unchanged.
      if(!(goal?.target===target&&goal.reviewDate===reviewDate)){
        setNotice('تاریخ بررسی را برای امروز یا آینده انتخاب کنید یا آن را خالی بگذارید.');return;
      }
    }
    if(!onSave(target,reviewDate||undefined)){setNotice('هدف ذخیره نشد. دوباره تلاش کنید.');return;}
    setEditing(false);setError(false);setNotice('هدف ثبت شد و روی نمودار نمایش داده می‌شود.');
  };
  const remove=()=>{
    if(!onRemove()){setError(true);setNotice('حذف هدف انجام نشد. دوباره تلاش کنید.');return;}
    setConfirmRemoval(false);setError(false);setNotice('هدف حذف شد؛ سوابق پیشرفت محفوظ هستند.');
  };
  return <section className="ft-goal" aria-label={title}>
    <div className="ft-goal-heading">
      <div className="ft-goal-title">
        <span className="ft-goal-mark" aria-hidden="true">◎</span>
        <div><h4>{title}</h4><p>{metricLabel}</p></div>
      </div>
      {!editing&&!disabled&&<button type="button" className={goal?'ft-secondary ft-goal-action':'ft-primary ft-goal-action'} onClick={open}>{goal?'ویرایش هدف':'تعیین هدف'}</button>}
    </div>
    {disabled?<p className="ft-muted">برای تعیین هدف، از فهرست بالا یک حرکت انتخاب کنید.</p>:goal&&status?<div className="ft-goal-summary">
      <div className="ft-goal-values">
        <div><span>آخرین رکورد (کل دوره)</span><strong>{latest?fmt(latest.value):'—'} <small>{unit}</small></strong></div>
        <div className="ft-goal-target-value"><span>مقدار هدف</span><strong>{fmt(goal.target)} <small>{unit}</small></strong></div>
        <div><span>{status.state==='maintenance'?'فاصله از هدف':'باقی‌مانده تا هدف'}</span><strong>{status.remaining===null?'—':fmt(status.remaining)} <small>{unit}</small></strong></div>
      </div>
      {status.percent!==null?<div className="ft-goal-track-block">
        <div className="ft-goal-track-heading"><span>مسیر طی‌شده از مقدار اولیه</span><b>{fmt(Math.round(status.percent))}٪</b></div>
        <div className="ft-goal-track" role="progressbar" aria-label="درصد مسیر از مقدار اولیه تا هدف" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.percent)}><span style={{width:status.percent+'%'}}/></div>
        <div className="ft-goal-track-labels"><span>مبنا: {fmt(status.baseline!.value)} {unit}</span><span>هدف: {fmt(goal.target)} {unit}</span></div>
      </div>:<p className="ft-muted">{status.state==='awaiting'?'با ثبت اولین رکورد، مقدار اولیه برای مقایسه مشخص می‌شود.':status.state==='maintenance'?'هدف برابر مقدار اولیه است؛ فاصله از مقدار هدف نمایش داده می‌شود.':'آخرین رکورد برابر مقدار هدف است.'}</p>}
      <div className="ft-goal-meta">
        <span className="ft-goal-state" data-state={status.state}>{status.state==='matched'?'آخرین رکورد مطابق هدف':status.state==='passed'?'عبور از مقدار هدف':status.state==='awaiting'?'در انتظار رکورد':status.state==='maintenance'?'پایش مقدار هدف':'در حال پایش'}</span>
        {goal.reviewDate&&<span className="ft-goal-review">بررسی با مربی: {faDate(goal.reviewDate)}{goal.reviewDate<localDate()?' · زمان بررسی گذشته است':''}</span>}
        {!editing&&!confirmRemoval&&<button type="button" className="ft-goal-remove" onClick={()=>{setNotice('');setConfirmRemoval(true);}}>حذف هدف</button>}
      </div>
      <p className="ft-goal-foot">درصد پیشرفت نسبت به مبنای ثبت هدف محاسبه می‌شود؛ آخرین رکورد از کل سوابق است.</p>
    </div>:<p className="ft-goal-empty">یک مقدار هدف شخصی ثبت کنید تا خط آن روی نمودار نمایش داده شود و فاصلهٔ خود را تا آن ببینید.</p>}
    {editing&&<form className="ft-goal-form" onSubmit={submit}>
      <div className="ft-goal-form-fields">
        <label className="ft-label">مقدار هدف ({unit})<input autoFocus type="text" inputMode="decimal" required value={amount} onChange={e=>setAmount(e.target.value)} placeholder="مقدار موردنظر"/></label>
        <label className="ft-label">تاریخ بررسی با مربی <small>اختیاری؛ موعد اجباری رسیدن به هدف نیست</small><input type="date" value={reviewDate} onChange={e=>setReviewDate(e.target.value)}/></label>
      </div>
      <p className="ft-muted">{goal?'تغییر مقدار هدف، مبنای مقایسه را به آخرین رکورد تغییر می‌دهد. ':'مبنای مقایسه هنگام ثبت هدف، آخرین رکورد شماست. '}مقدار هدف را متناسب با شرایط خود و با نظر مربی یا متخصص تعیین کنید.</p>
      <div className="ft-goal-form-actions"><button type="submit" className="ft-primary">ذخیرهٔ هدف</button><button type="button" className="ft-secondary" onClick={()=>{setEditing(false);setNotice('');}}>انصراف</button></div>
    </form>}
    {confirmRemoval&&<div className="ft-delete-confirm" role="alert"><p>هدف این شاخص حذف شود؟ رکوردها حذف نمی‌شوند.</p><button type="button" className="ft-primary" onClick={remove}>تأیید حذف هدف</button><button type="button" className="ft-secondary" onClick={()=>setConfirmRemoval(false)}>انصراف</button></div>}
    {notice&&<p role={error?'alert':'status'} className={error?'ft-error':'ft-success'}>{notice}</p>}
  </section>;
}
