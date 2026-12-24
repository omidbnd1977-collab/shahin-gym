import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createChallengeApi } from '../server/challenge-api.mjs';

const future=(days)=>new Date(Date.now()+days*86400000).toISOString();
const credentials={username:'admin.test',password:'test-admin-password-123!'};
const accountPassword='test-member-password-123!';
async function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'shahin-test-'));
  const path=join(dir,'test.sqlite');
  const app=createChallengeApi({path,adminUsername:credentials.username,adminPassword:credentials.password,secure:false});
  const server=createServer((req,res)=>app.middleware(req,res,()=>{res.writeHead(404);res.end();}));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin=`http://127.0.0.1:${server.address().port}`;
  t.after(async()=>{server.closeAllConnections();server.close();await once(server,'close');app.close();rmSync(dir,{recursive:true,force:true});});
  function client() {
    let cookie='';
    return async (p='',method='GET',body,expected=200,customOrigin=origin)=>{
      const response=await fetch(origin+'/api/challenges'+p,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(method!=='GET'?{Origin:customOrigin}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:JSON.stringify(body)});
      const value=await response.json();
      assert.equal(response.status,expected,JSON.stringify(value));
      const newCookie=response.headers.get('set-cookie');
      if(newCookie)cookie=newCookie.split(';')[0];
      return value;
    };
  }
  async function login(username,password=accountPassword){const c=client();await c('/login','POST',{username,password});return c;}
  async function makeAccount(admin,username,weight=75,birthDate='2000-01-01',role='member'){
    await admin('/accounts','POST',{username,password:accountPassword,name:'عضو '+username,role,weight,birthDate});
    return login(username);
  }
  const admin=await login(credentials.username,credentials.password);
  return {path,origin,client,admin,login,makeAccount};
}
const eventData=(extra={})=>({title:'رقابت مهارتی',description:'تکنیک صحیح با نظارت مربی',category:'مهارتی',level:'همه سطوح',rules:'کار گروهی',location:'باشگاه',prize:'',startsAt:future(5),endsAt:future(6),registrationUntil:future(4),capacity:1,minAge:18,maxAge:40,minWeight:60,maxWeight:85,roundId:null,...extra});

test('roles, shared unique round vote, deadline, and winner selection',async t=>{
  const {path,client,admin,makeAccount}=await fixture(t);
  const guest=client();
  await guest('/rounds','POST',{title:'دوره',deadline:future(2)},401);
  const a=await makeAccount(admin,'member.a'), b=await makeAccount(admin,'member.b');
  const coach=await makeAccount(admin,'coach.a',null,null,'coach');
  await a('/events','POST',eventData(),403);
  await coach('/accounts','POST',{username:'coach.b',password:accountPassword,name:'مربی',role:'coach'},403);
  await admin('/rounds','POST',{title:'دوره',deadline:future(2)},403,'https://evil.example');
  let s=await coach('/rounds','POST',{title:'دوره',deadline:future(2)});
  const r=s.rounds[0].id;
  s=await admin('/events','POST',eventData({roundId:r,title:'چالش اول'}));
  const first=s.challenges.find(x=>x.title==='چالش اول').id;
  s=await coach('/events','POST',eventData({roundId:r,title:'چالش دوم'}));
  const second=s.challenges.find(x=>x.title==='چالش دوم').id;
  await guest('/events/'+first+'/vote','POST',{},401);
  await a('/events/'+first+'/vote','POST',{});
  await a('/events/'+first+'/vote','POST',{});
  await a('/events/'+second+'/vote','POST',{});
  await b('/events/'+second+'/vote','POST',{});
  s=await guest();
  assert.equal(s.me,null);
  assert.equal(s.challenges.find(x=>x.id===first).votes,0);
  assert.equal(s.challenges.find(x=>x.id===second).votes,2);
  assert.equal(s.challenges.find(x=>x.id===second).voted,false);
  await coach('/rounds/'+r+'/select','POST',{eventId:second},409);
  await coach('/events/'+second,'PATCH',eventData({roundId:r}),409);
  const db=new DatabaseSync(path);db.prepare('UPDATE rounds SET deadline=? WHERE id=?').run(future(-1),r);db.close();
  await a('/events/'+first+'/vote','POST',{},409);
  await coach('/rounds/'+r+'/select','POST',{eventId:first},409);
  s=await coach('/rounds/'+r+'/select','POST',{eventId:second});
  assert.equal(s.challenges.find(x=>x.id===first).status,'not_selected');
  assert.equal(s.challenges.find(x=>x.id===second).status,'registration');
  assert.equal(s.rounds[0].winnerId,second);
});

test('registration eligibility, capacity, comments, account disabling, and lifecycle',async t=>{
  const {path,client,admin,makeAccount}=await fixture(t);
  const guest=client();
  const a=await makeAccount(admin,'eligible.a');
  const b=await makeAccount(admin,'eligible.b',65);
  const young=await makeAccount(admin,'too.young',70,'2020-01-01');
  const heavy=await makeAccount(admin,'weight.category',90);
  const unknown=await makeAccount(admin,'unknown.info',null,null);
  let s=await admin('/events','POST',eventData({minAge:40,maxAge:18}),400);
  assert.ok(s.error);
  s=await admin('/events','POST',eventData());
  const id=s.challenges[0].id;
  await young('/events/'+id+'/register','POST',{},403);
  await heavy('/events/'+id+'/register','POST',{},403);
  await unknown('/events/'+id+'/register','POST',{},403);
  await a('/events/'+id+'/register','POST',{});
  s=await a('/events/'+id+'/register','POST',{});
  assert.equal(s.challenges[0].registrations,1);
  assert.equal(s.challenges[0].joined,true);
  await b('/events/'+id+'/register','POST',{},409);
  await a('/events/'+id+'/participants','GET',undefined,403);
  const {participants}=await admin('/events/'+id+'/participants');
  assert.equal(participants.length,1);
  assert.equal(participants[0].username,'eligible.a');
  assert.equal('weight' in participants[0],false);
  await a('/events/'+id+'/register','DELETE',{});
  await b('/events/'+id+'/register','POST',{});
  await guest('/events/'+id+'/comments','GET',undefined,401);
  await b('/events/'+id+'/comments','POST',{body:'سلام؛ این چالش عالیه.'});
  const {comments}=await a('/events/'+id+'/comments');
  assert.equal(comments.length,1);
  assert.equal('username' in comments[0],false);
  await a('/events/'+id+'/comments/'+comments[0].id,'DELETE',undefined,403);
  await admin('/events/'+id+'/comments/'+comments[0].id,'DELETE');
  assert.equal((await a('/events/'+id+'/comments')).comments.length,0);
  await admin('/events/'+id+'/status','POST',{status:'active'},409);
  const db=new DatabaseSync(path);
  db.prepare('UPDATE events SET starts_at=?,registration_until=? WHERE id=?').run(future(-0.2),future(-0.3),id);db.close();
  await a('/events/'+id+'/register','POST',{},409);
  await admin('/events/'+id+'/status','POST',{status:'active'});
  s=await admin('/events/'+id+'/status','POST',{status:'completed',result:'نتیجه داوری ثبت شد.'});
  assert.equal(s.challenges[0].status,'completed');
  assert.equal(s.challenges[0].result,'نتیجه داوری ثبت شد.');
  const {accounts}=await admin('/accounts');
  const member=accounts.find(x=>x.username==='eligible.b');
  await admin('/accounts/'+member.id,'PATCH',{name:member.name,birthDate:member.birthDate,weight:member.weight,disabled:true,password:''});
  assert.equal((await b()).me,null);
  await b('/events/'+id+'/comments','POST',{body:'نظر'},401);
});

test('database reopens with shared records and bootstrap credentials are not reset',async t=>{
  const {path,admin}=await fixture(t);
  await admin('/events','POST',eventData({title:'چالش ذخیره شده'}));
  const db=new DatabaseSync(path);
  assert.equal(db.prepare('SELECT title FROM events').get().title,'چالش ذخیره شده');
  const record=db.prepare("SELECT password FROM users WHERE role='admin'").get();
  assert.notEqual(record.password,credentials.password);
  assert.equal(record.password.split(':').length,2);
  db.close();
  const reopened=createChallengeApi({path,secure:false});
  reopened.close();
});

test('cancelling an unfinalized voting round keeps the recorded tally and closes actions',async t=>{
  const {admin,makeAccount}=await fixture(t);
  const a=await makeAccount(admin,'cancel.vote');
  let s=await admin('/rounds','POST',{title:'دوره لغوشونده',deadline:future(2)});
  const round=s.rounds[0].id;
  s=await admin('/events','POST',eventData({roundId:round}));
  const id=s.challenges[0].id;
  await a('/events/'+id+'/vote','POST',{});
  s=await admin('/rounds/'+round+'/cancel','POST',{reason:'تغییر برنامه باشگاه'});
  assert.equal(s.rounds[0].open,false);
  assert.ok(s.rounds[0].cancelledAt);
  assert.equal(s.challenges[0].status,'cancelled');
  assert.equal(s.challenges[0].votes,1);
  await a('/events/'+id+'/vote','DELETE',{},409);
});


test('staff covers are bounded, public raster images and independent of existing registrations',async t=>{
  const {path,origin,client,admin,makeAccount}=await fixture(t);
  const guest=client();
  const member=await makeAccount(admin,'photo.member');
  const coach=await makeAccount(admin,'photo.coach',null,null,'coach');
  // Valid small 40×20 JPEG fixture, not user data.
  const jpg='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAAUACgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAYH/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8Am4CZa6AAAAAAAAAA/9k=';
  const image='data:image/jpeg;base64,'+jpg;
  await guest('/events','POST',eventData({coverImage:image}),401);
  await member('/events','POST',eventData({coverImage:image}),403);
  await admin('/events','POST',eventData({coverImage:'data:image/svg+xml;base64,PHN2Zz4='}),400);
  assert.equal((await admin()).challenges.length,0);
  let s=await coach('/events','POST',eventData({coverImage:image}));
  const event=s.challenges[0], id=event.id, oldUrl=event.coverUrl;
  assert.ok(oldUrl.startsWith('/api/challenges/events/'+id+'/cover?v='));
  assert.equal('coverImage' in event,false);
  const response=await fetch(origin+oldUrl);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'image/jpeg');
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(Buffer.from(await response.arrayBuffer()).toString('base64'),jpg);
  await member('/events/'+id+'/register','POST',{});
  await guest('/events/'+id+'/cover','PATCH',{coverImage:null},401);
  await member('/events/'+id+'/cover','PATCH',{coverImage:null},403);
  await admin('/events/'+id+'/cover','PATCH',{coverImage:image},403,'https://evil.example');
  await admin('/events/'+id+'/cover','PATCH',{coverImage:'https://example.com/image.jpg'},400);
  await admin('/events/'+id+'/cover','PATCH',{coverImage:'data:image/jpeg;base64,AAAA'},400);
  const oversizedFrame=Buffer.from(jpg,'base64');
  const sof=oversizedFrame.indexOf(Buffer.from([0xff,0xc0]));
  oversizedFrame.writeUInt16BE(6000,sof+7);
  await admin('/events/'+id+'/cover','PATCH',{coverImage:'data:image/jpeg;base64,'+oversizedFrame.toString('base64')},400);
  await admin('/events/'+id+'/cover','PATCH',{coverImage:'data:image/jpeg;base64,'+'A'.repeat(420000)},413);
  await admin('/events/'+id+'/cover','PATCH',{},400);
  await admin('/events/'+id,'PATCH',eventData({title:'تغییر غیرمجاز'}),409);
  s=await admin('/events/'+id+'/cover','PATCH',{coverImage:image});
  assert.notEqual(s.challenges[0].coverUrl,oldUrl);
  assert.equal(s.challenges[0].registrations,1);
  assert.equal(s.challenges[0].title,event.title);
  const db=new DatabaseSync(path);
  assert.equal(Buffer.from(db.prepare('SELECT jpeg FROM event_covers WHERE event_id=?').get(id).jpeg).toString('base64'),jpg);
  db.close();
  const reopened=createChallengeApi({path,secure:false});reopened.close();
  s=await coach('/events/'+id+'/cover','PATCH',{coverImage:null});
  assert.equal(s.challenges[0].coverUrl,null);
  assert.equal(s.challenges[0].registrations,1);
  assert.equal((await fetch(origin+oldUrl)).status,404);
});
