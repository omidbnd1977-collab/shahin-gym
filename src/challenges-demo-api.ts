import type { Account, Challenge, ChallengeState, Comment, Participant, Role, Round, Status } from './challenges-types';
export type DemoRole = Role | 'guest';
const date = (d:number) => new Date(Date.now()+d*86400000).toISOString();
const id = () => crypto.randomUUID();
const person = (key:string,name:string,role:Role,birthDate:string|null=null, weight:number|null=null):Account => ({id:key,username:key,name,role,birthDate,weight,disabled:0});
const seedAccounts = () => [person('manager-demo','مدیر آزمایشی','admin'),person('coach-demo','مربی آزمایشی','coach'),person('member-demo','عضو آزمایشی','member','2000-06-15',72),person('member-example-2','عضو نمونه دوم','member','1999-02-01',81),person('member-example-3','عضو نمونه سوم','member','2002-01-01',69)];
const seedRounds = ():Round[] => [{id:'next-month',title:'انتخاب چالش هفته آینده',deadline:date(6),winnerId:null,cancelledAt:null,open:true},{id:'closed-round',title:'انتخاب رقابت گروهی',deadline:date(-1),winnerId:null,cancelledAt:null,open:false}];
const event = (id:string,title:string,description:string,category:string,level:string,more:Partial<Challenge>={}):Challenge => ({
 id,title,description,category,level,location:'سالن اصلی باشگاه',rules:'تمام حرکات با تکنیک صحیح و زیر نظر مربی داوری می‌شوند. گرم‌کردن و توقف در صورت ناراحتی ضروری است.',prize:'مدال یادبود باشگاه',startsAt:date(12),endsAt:date(13),registrationUntil:date(10),capacity:20,minAge:18,maxAge:null,minWeight:null,maxWeight:null,roundId:'next-month',status:'proposed',result:'',organizer:'مربی آزمایشی',coverUrl:null,votes:0,registrations:0,commentCount:0,voted:false,joined:false,eligibility:null,canEdit:true,...more,
});
const seedEvents = () => [
 event('pullup','چالش مهارت بارفیکس','مسابقه دوستانه اجرای بارفیکس با تکنیک صحیح و نظارت مربی.','قدرتی','متوسط',{votes:18,canEdit:false,minAge:18,minWeight:60,maxWeight:85}),
 event('endurance','چالش استقامت گروهی','رقابت تیمی با ایستگاه‌های تمرین متناسب با سطح آمادگی هر نفر.','استقامت','همه سطوح',{votes:12,canEdit:false,maxAge:45}),
 event('squat','چالش تکنیک اسکوات','امتیاز بر اساس کیفیت حرکت، کنترل و فرم صحیح در سطح انتخابی.','مهارتی','مبتدی',{votes:9,canEdit:false}),
 event('rope','چالش طناب‌زنی مهارتی','رقابت دوستانه اجرای الگوهای ساده طناب‌زنی؛ امتیاز برای هماهنگی و تکنیک، با استراحت کافی و نظارت مربی.','مهارتی','همه سطوح',{votes:14,maxAge:50,capacity:18,prize:'لوح تقدیر مهارت'}),
 event('team-one','رقابت هماهنگی تیمی','چالش همکاری و هماهنگی گروهی با داوری مربیان.','گروهی','همه سطوح',{roundId:'closed-round',votes:15,canEdit:false}),
 event('team-two','چالش ایستگاه‌های مهارتی','هر تیم مهارت خود را در چند ایستگاه به نمایش می‌گذارد.','مهارتی','متوسط',{roundId:'closed-round',votes:10,canEdit:false}),
 event('reg','مسابقه مهارت و تعادل','ثبت‌نام در رویداد مهارت و تعادل به همراه راهنمایی مربی.','آمادگی جسمانی','همه سطوح',{roundId:null,status:'registration',capacity:12,registrations:2,canEdit:false,minWeight:50,maxWeight:85,startsAt:date(8),endsAt:date(9),registrationUntil:date(7)}),
 event('plank','چالش کنترل و ثبات مرکزی','ارزیابی کنترل بدن و اجرای صحیح پلانک در زمان کوتاه و متناسب با آمادگی فرد؛ کیفیت حرکت مهم‌تر از رکورد زمانی است.','قدرتی','مبتدی',{roundId:null,status:'registration',capacity:16,minAge:18,maxAge:55,startsAt:date(9),endsAt:date(9.2),registrationUntil:date(8),prize:'مدال یادبود و جلسه آموزش تکنیک'}),
 event('dumbbell','چالش تکنیک دمبل – رده وزنی','مسابقه اجرای کنترل‌شده حرکات دمبل با وزنه متناسب با توان هر ورزشکار و امتیازدهی مربی بر اساس فرم صحیح.','قدرتی','متوسط',{roundId:null,status:'registration',capacity:10,minAge:20,minWeight:80,maxWeight:95,startsAt:date(11),endsAt:date(11.2),registrationUntil:date(10),prize:'لوح تقدیر برتر رده وزنی'}),
 event('relay','چالش تقویت روحیه تیمی شاهین','تیم‌ها در ایستگاه‌های مهارتی سبک همکاری می‌کنند؛ امتیاز بر اساس هماهنگی، اجرای صحیح و مشارکت همه اعضا است.','گروهی','همه سطوح',{roundId:null,status:'registration',capacity:24,minAge:18,startsAt:date(15),endsAt:date(15.2),registrationUntil:date(13),prize:'تقدیر از تیم برتر'}),
 event('active','چالش حضور منظم','شرکت‌کنندگان در جلسات برنامه‌ریزی‌شده و متناسب با خود حضور پیدا می‌کنند.','گروهی','همه سطوح',{roundId:null,status:'active',startsAt:date(-2),endsAt:date(3),registrationUntil:date(-3),registrations:2,canEdit:false,capacity:16}),
 event('archived','رقابت مهارتی پاییز','نمونه‌ای از نمایش نتیجه پس از پایان یک چالش.','مهارتی','متوسط',{roundId:null,status:'completed',startsAt:date(-30),endsAt:date(-29),registrationUntil:date(-31),registrations:2,canEdit:false,result:'رتبه اول: شرکت‌کننده نمونه اول • تقدیر از همه شرکت‌کنندگان.'}),
];
let accounts = seedAccounts(), rounds = seedRounds(), challenges = seedEvents();
let meId:string|null = 'member-demo';
let comments:Record<string,Comment[]> = {};
let votes:Record<string,Record<string,string>> = {};
let joins:Record<string,string[]> = {};
function seedInteractions(){
 comments={pullup:[{id:'sample1',body:'پیشنهاد خوبیه؛ کاش دسته‌بندی سطح آمادگی هم داشته باشیم.',createdAt:date(-0.2),author:'عضو نمونه دوم',role:'member',authorId:'member-example-2'},{id:'sample2',body:'داوری بر اساس تکنیک صحیح خواهد بود.',createdAt:date(-0.1),author:'مربی آزمایشی',role:'coach',authorId:'coach-demo'}]};
 comments.rope=[{id:'sample3',body:'پیشنهاد خوبیه؛ سطح مبتدی هم داشته باشه.',createdAt:date(-0.2),author:'عضو نمونه سوم',role:'member',authorId:'member-example-3'}];
 votes={};joins={plank:['member-example-2'],dumbbell:['member-example-2'],relay:['member-example-3'],reg:['member-example-2','member-example-3'],active:['member-example-2','member-example-3'],archived:['member-example-2','member-example-3']};
}
seedInteractions();
export function setDemoRole(role:DemoRole) {meId=role==='guest'?null:role==='admin'?'manager-demo':role==='coach'?'coach-demo':'member-demo'}
export function resetDemo(){accounts=seedAccounts();rounds=seedRounds();challenges=seedEvents();seedInteractions();setDemoRole('member')}
const getMe=()=>accounts.find(a=>a.id===meId&&!a.disabled)??null;
function voteCount(c:Challenge){ return c.votes+Object.values(votes[c.roundId??'']??{}).filter(x=>x===c.id).length; }
function eligible(c:Challenge,a:Account|null) {
 if(!a||a.role!=='member')return null;
 const bd=a.birthDate?new Date(a.birthDate):null, at=new Date(c.startsAt);
 const age=bd ? at.getFullYear()-bd.getFullYear()-(at.getMonth()<bd.getMonth()||(at.getMonth()===bd.getMonth()&&at.getDate()<bd.getDate())?1:0) : null;
 if((c.minAge!==null||c.maxAge!==null)&&age===null)return 'تاریخ تولد وارد نشده است.';
 if(age!==null&&((c.minAge!==null&&age<c.minAge)||(c.maxAge!==null&&age>c.maxAge)))return 'شرایط سنی این چالش را ندارید.';
 if((c.minWeight!==null||c.maxWeight!==null)&&a.weight===null)return 'رده وزنی ثبت نشده است.';
 if(a.weight!==null&&((c.minWeight!==null&&a.weight<c.minWeight)||(c.maxWeight!==null&&a.weight>c.maxWeight)))return 'رده وزنی شما برای این چالش مناسب نیست.';
 return null;
}
function state():ChallengeState {
 const me=getMe();
 return structuredClone({me,rounds:rounds.map(r=>({...r,open:!r.cancelledAt&&!r.winnerId&&new Date(r.deadline)>new Date()})),challenges:challenges.map(c=>({...c,votes:voteCount(c),registrations:(joins[c.id]??[]).length,commentCount:(comments[c.id]??[]).length,voted:!!me&&votes[c.roundId??'']?.[me.id]===c.id,joined:!!me&&(joins[c.id]??[]).includes(me.id),eligibility:eligible(c,me),canEdit:(c.status==='proposed'||c.status==='registration')&&voteCount(c)===0&&!(joins[c.id]??[]).length}))});
}
function deny(message:string):never {throw new Error(message)}
function readCover(value:unknown):string|null {
 if(value===null)return null;
 if(typeof value!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)||value.length>409623)deny('تصویر معتبر نیست یا حجم آن زیاد است.');
 let bytes:string;
 try{bytes=atob(value.slice('data:image/jpeg;base64,'.length));}catch{deny('تصویر معتبر نیست.');}
 if(bytes.length<20||bytes.length>300*1024||bytes.charCodeAt(0)!==255||bytes.charCodeAt(1)!==216||bytes.charCodeAt(bytes.length-2)!==255||bytes.charCodeAt(bytes.length-1)!==217)deny('تصویر معتبر نیست.');
 return value;
}
function validateEvent(b:any){
 if(!b.title?.trim()||!b.description?.trim())deny('عنوان و توضیحات لازم است.');
 if(!(new Date(b.startsAt)<new Date(b.endsAt)&&new Date(b.registrationUntil)<new Date(b.startsAt)))deny('تاریخ‌ها را بررسی کنید.');
 if(b.minAge!=null&&b.maxAge!=null&&b.minAge>b.maxAge)deny('حداقل سن نباید بیشتر از حداکثر سن باشد.');
 if(b.minWeight!=null&&b.maxWeight!=null&&b.minWeight>b.maxWeight)deny('حداقل وزن نباید بیشتر از حداکثر وزن باشد.');
}
export async function demoApi<T>(path='',method='GET',body?:unknown):Promise<T>{
 const b=(body??{}) as any;
 const me=getMe(), staff=me?.role==='admin'||me?.role==='coach';
 const as=(v:unknown)=>structuredClone(v) as T, updated=()=>as(state());
 const [group,item,action,detail]=path.split('/').filter(Boolean);
 if(!group)return updated();
 if(group==='login'){deny('این نسخه آزمایشی است؛ از کلید انتخاب نقش بالای صفحه استفاده کنید.')}
 if(group==='logout'){meId=null;return as({ok:true})}
 if(group==='password'){if(!me)deny('ابتدا وارد حساب نمونه شوید.'); if((b.password??'').length<12)deny('رمز باید حداقل ۱۲ کاراکتر باشد.');return as({ok:true})}
 if(group==='accounts'){
  if(!staff)deny('ویژه کارکنان باشگاه');
  if(method==='GET')return as({accounts:me.role==='admin'?accounts:accounts.filter(a=>a.role==='member')});
  if(method==='POST'){
    if(accounts.some(a=>a.username===b.username))deny('نام کاربری تکراری است.');
    if(me.role==='coach'&&b.role!=='member')deny('مربی فقط حساب عضو می‌سازد.');
    if((b.password??'').length<12)deny('رمز نمونه باید حداقل ۱۲ کاراکتر باشد.');
    accounts.push({...person(id(),b.name,b.role,b.birthDate,b.weight),username:b.username});return as({ok:true});
  }
  if(method==='PATCH'){
    const a=accounts.find(a=>a.id===item);if(!a||a.role==='admin'||(me.role==='coach'&&a.role!=='member'))deny('حساب قابل ویرایش نیست.');
    Object.assign(a,{name:b.name,birthDate:b.birthDate,weight:b.weight,disabled:b.disabled?1:0});return as({ok:true});
  }
 }
 if(group==='rounds'){
  if(!staff)deny('ویژه کارکنان باشگاه');
  if(method==='POST'&&!item){if(new Date(b.deadline)<=new Date())deny('مهلت رأی‌گیری باید در آینده باشد.');rounds.push({id:id(),title:b.title,deadline:b.deadline,winnerId:null,cancelledAt:null,open:true});return updated()}
  const r=rounds.find(r=>r.id===item);if(!r)deny('دوره پیدا نشد.');
  if(action==='cancel'){if(!b.reason?.trim())deny('دلیل لغو را بنویسید.');r.cancelledAt=date(0);challenges.filter(c=>c.roundId===r.id&&c.status==='proposed').forEach(c=>{c.status='cancelled';c.result=b.reason});return updated()}
  if(action==='select'){
   if(new Date(r.deadline)>new Date())deny('رأی‌گیری هنوز باز است.');
   const c=challenges.find(c=>c.id===b.eventId&&c.roundId===r.id);if(!c)deny('گزینه پیدا نشد.');
   r.winnerId=c.id;challenges.filter(e=>e.roundId===r.id).forEach(e=>e.status=e.id===c.id?'registration':'not_selected');return updated()
  }
 }
 if(group==='events'){
  if(!item&&method==='POST'){if(!staff)deny('ویژه کارکنان باشگاه');validateEvent(b);const {coverImage,...fields}=b;challenges.push(event(id(),b.title,b.description,b.category,b.level,{...fields,coverUrl:coverImage===undefined?null:readCover(coverImage),status:b.roundId?'proposed':'registration',organizer:me.name}));return updated()}
  const c=challenges.find(c=>c.id===item);if(!c)deny('چالش پیدا نشد.');
  if(!action&&method==='PATCH'){if(!staff)deny('ویژه کارکنان باشگاه');validateEvent(b);if(voteCount(c)>0||(joins[c.id]??[]).length>0)deny('چالش دارای رأی یا ثبت‌نام است.');const {coverImage,...fields}=b;const coverUrl=coverImage===undefined?c.coverUrl:readCover(coverImage);Object.assign(c,{...fields,coverUrl});return updated()}
  if(action==='cover'&&method==='PATCH'){if(!staff)deny('ویژه کارکنان باشگاه');c.coverUrl=readCover(b.coverImage);return updated()}
  if(action==='vote'){
    if(me?.role!=='member')deny('با حالت عضو وارد شوید.');
    const r=rounds.find(r=>r.id===c.roundId);
    if(!r||new Date(r.deadline)<=new Date()||r.winnerId||r.cancelledAt||c.status!=='proposed')deny('رأی‌گیری پایان یافته است.');
    votes[r.id]??={};if(method==='DELETE')delete votes[r.id][me.id];else votes[r.id][me.id]=c.id;return updated();
  }
  if(action==='register'){
    if(me?.role!=='member')deny('با حالت عضو وارد شوید.');
    if(c.status!=='registration'||new Date(c.registrationUntil)<=new Date())deny('مهلت ثبت‌نام پایان یافته است.');
    const list=joins[c.id]??=[];
    if(method==='DELETE')joins[c.id]=list.filter(x=>x!==me.id);
    else if(!list.includes(me.id)){const why=eligible(c,me);if(why)deny(why);if(c.capacity!=null&&list.length>=c.capacity)deny('ظرفیت تکمیل است.');list.push(me.id)}
    return updated();
  }
  if(action==='comments'){
    if(!me)deny('با حساب نمونه وارد شوید.');
    const list=comments[c.id]??=[];
    if(method==='GET')return as({comments:list});
    if(method==='POST'){if(!b.body?.trim())deny('متن نظر را بنویسید.');list.push({id:id(),body:b.body,author:me.name,authorId:me.id,role:me.role,createdAt:date(0)});return as({ok:true})}
    if(method==='DELETE'){const match=list.find(x=>x.id===detail);if(!match||(!staff&&match.authorId!==me.id))deny('امکان حذف نیست.');comments[c.id]=list.filter(x=>x.id!==detail);return as({ok:true})}
  }
  if(action==='participants'){if(!staff)deny('ویژه کارکنان باشگاه');const participants:Participant[]=(joins[c.id]??[]).map(uid=>accounts.find(x=>x.id===uid)).filter((a):a is Account=>!!a).map(a=>({id:a.id,name:a.name,username:a.username,joinedAt:date(-1),disabled:a.disabled??0}));return as({participants})}
  if(action==='status'){if(!staff)deny('ویژه کارکنان باشگاه');c.status=b.status as Status;c.result=b.result??'';return updated()}
 }
 return deny('این عملکرد در پیش‌نمایش در دسترس نیست.');
}
