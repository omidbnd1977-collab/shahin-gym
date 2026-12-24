import { useEffect, useState } from 'react';
import type { ChallengeState } from './challenges-types';

export type ChallengeActivity = { count: number; mode: 'live' | 'demo' | 'unknown' };
const quiet: ChallengeActivity = { count: 0, mode: 'unknown' };

// A current registration/event or an open poll is actionable; archived, expired,
// cancelled and undecided closed polls should never advertise a live challenge.
export function countCurrentChallenges(data: Pick<ChallengeState,'rounds'|'challenges'>, time = Date.now()) {
  const openRounds = new Set(data.rounds.filter(r => r.open && !r.winnerId && !r.cancelledAt && Date.parse(r.deadline)>time).map(r=>r.id));
  return data.challenges.filter(c => Date.parse(c.endsAt)>time && (
    c.status==='active' || c.status==='registration' || (c.status==='proposed' && c.roundId!==null && openRounds.has(c.roundId))
  )).length;
}

export function useChallengeActivity(): ChallengeActivity {
  const [activity,setActivity]=useState<ChallengeActivity>(quiet);
  useEffect(()=>{
    let mounted=true, controller:AbortController|undefined;
    async function refresh(){
      if(document.hidden)return;
      controller?.abort();
      const current=new AbortController(); controller=current;
      const timeout=window.setTimeout(()=>current.abort(),12000);
      try {
        const response=await fetch('/api/challenges',{signal:current.signal,credentials:'same-origin',cache:'no-store'});
        let data:ChallengeState, mode:ChallengeActivity['mode']='live';
        if(response.ok){ data=await response.json(); }
        else if(response.status===503 && (await response.json()).code==='CHALLENGES_NOT_CONFIGURED'){
          // The current public deployment explicitly offers the temporary demo.
          // Never present demo events as real events or mask other server errors.
          const {demoApi}=await import('./challenges-demo-api');
          data=await demoApi<ChallengeState>(); mode='demo';
        } else { throw new Error('Challenge status unavailable'); }
        if(!Array.isArray(data.challenges)||!Array.isArray(data.rounds))throw new Error('Invalid challenge status');
        if(mounted && controller===current && !current.signal.aborted)setActivity({count:countCurrentChallenges(data),mode});
      } catch {
        if(mounted && controller===current)setActivity(quiet);
      } finally {window.clearTimeout(timeout);}
    }
    void refresh();
    const timer=window.setInterval(refresh,30000);
    const onVisible=()=>{if(!document.hidden)void refresh();};
    document.addEventListener('visibilitychange',onVisible);
    window.addEventListener('focus',onVisible);
    window.addEventListener('hashchange',onVisible);
    window.addEventListener('shahin:challenges-updated',onVisible);
    return()=>{mounted=false;controller?.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('focus',onVisible);window.removeEventListener('hashchange',onVisible);window.removeEventListener('shahin:challenges-updated',onVisible);};
  },[]);
  return activity;
}
