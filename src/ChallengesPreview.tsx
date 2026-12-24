import { useEffect, useState } from 'react';
import Challenges, { ChallengeApiContext } from './Challenges';
import { demoApi, setDemoRole, resetDemo, type DemoRole } from './challenges-demo-api';
import './challenges-preview.css';

export default function ChallengesPreview({onExit}:{onExit:()=>void}) {
  const [role,setRole]=useState<DemoRole>('member');
  const [key,setKey]=useState(0);
  useEffect(()=>()=>{resetDemo();},[]);
  const choose=(r:DemoRole)=>{setDemoRole(r);setRole(r);setKey(k=>k+1);};
  return <>
    <aside className="preview-tools" dir="rtl" aria-label="کنترل پیش‌نمایش">
      <div className="preview-heading"><span className="preview-tag">پیش‌نمایش آزمایشی</span><p>تمام داده‌ها نمونه‌اند. اطلاعات واقعی یا رمز عبور خود را وارد نکنید؛ تغییرات به سرور ارسال نمی‌شوند و با خروج از پیش‌نمایش حذف می‌شوند.</p></div>
      <div className="preview-actions"><span>نمایش به‌عنوان:</span>{([['member','عضو'],['coach','مربی'],['admin','ادمین'],['guest','مهمان']] as [DemoRole,string][]).map(([v,n])=><button key={v} aria-pressed={role===v} onClick={()=>choose(v)}>{n}</button>)}<button className="reset" onClick={()=>{resetDemo();setRole('member');setKey(k=>k+1)}}>بازنشانی نمونه</button></div>
    </aside>
    <ChallengeApiContext.Provider value={demoApi}><Challenges key={key} onExit={onExit} demo/></ChallengeApiContext.Provider>
  </>;
}
