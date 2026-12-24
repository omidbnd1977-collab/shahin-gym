export const measurements = [
  { key: 'weight', label: 'وزن بدن', unit: 'کیلوگرم', min: 15, max: 400 },
  { key: 'waist', label: 'دور کمر', unit: 'سانتی‌متر', min: 25, max: 250 },
  { key: 'chest', label: 'دور سینه', unit: 'سانتی‌متر', min: 25, max: 250 },
  { key: 'arm', label: 'دور بازو', unit: 'سانتی‌متر', min: 8, max: 100 },
] as const;
export type Metric = typeof measurements[number]['key'];
export type Measurement = { date: string; values: Partial<Record<Metric, number>> };
export type Strength = { id: string; date: string; exerciseId: string; name: string; load: number; reps: number };
export type ChartMetric = Metric | 'strength';
export type Point = { date: string; value: number };
export type ProgressGoal = { metric: ChartMetric; exerciseId?: string; exerciseName?: string; target: number; setOn: string; baseline?: Point; reviewDate?: string };
export type Progress = { measurements: Measurement[]; strength: Strength[]; goals?: ProgressGoal[] };
export const emptyProgress = (): Progress => ({ measurements: [], strength: [] });
export const storageKey = (id: string) => 'shahin-progress-v1:' + encodeURIComponent(id);
export const isDemoMember = (id: string) => ['sample-1', 'sample-2', 'sample-3', 'sample-preview'].includes(id);
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function validDate(date: string, today = localDate()) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today || date < '1900-01-01') return false;
  const parsed = new Date(date+'T12:00:00');
  return !Number.isNaN(parsed.getTime()) && localDate(parsed) === date;
}
export function dayOffset(days: number, today = localDate()) {
  const d = new Date(today+'T12:00:00'); d.setDate(d.getDate()+days); return localDate(d);
}
export function validMeasurements(values: Partial<Record<Metric, number>>) {
  const keys = Object.keys(values);
  return keys.length > 0 && keys.every(key => {
    const m = measurements.find(x => x.key === key);
    const v = values[key as Metric];
    return !!m && typeof v === 'number' && Number.isFinite(v) && v >= m.min && v <= m.max;
  });
}
export function validStrength(load: number, reps: number) {
  return Number.isFinite(load) && load >= 0 && load <= 1000 && Number.isInteger(reps) && reps >= 1 && reps <= 500;
}
export function upsertMeasurement(rows: Measurement[], row: Measurement) {
  return [...rows.filter(x => x.date !== row.date), { date: row.date, values: { ...rows.find(x=>x.date===row.date)?.values, ...row.values } }].sort((a,b)=>a.date.localeCompare(b.date));
}
export function pointsFor(data: Progress, metric: ChartMetric, exerciseId: string, range: number, today = localDate()) {
  const from = range ? dayOffset(1-range,today) : '';
  if (metric === 'strength') {
    const days = new Map<string, number>();
    for (const row of data.strength) if (row.exerciseId === exerciseId && row.date >= from && row.date <= today) days.set(row.date, Math.max(days.get(row.date) ?? 0,row.load));
    return [...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,value])=>({date,value}));
  }
  return data.measurements.filter(x=>x.date>=from&&x.date<=today&&typeof x.values[metric]==='number').sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({date:x.date,value:x.values[metric]!}));
}
// A goal is a member-entered reference value, not a medical recommendation.
export function parseGoalAmount(input: string): number {
  const normalized = input.trim().replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace('٫','.');
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) ? Number(normalized) : NaN;
}
export function validGoalValue(metric: ChartMetric, value: number) {
  return metric === 'strength' ? Number.isFinite(value) && value >= 0 && value <= 1000 : validMeasurements({ [metric]: value });
}
export function goalKey(metric: ChartMetric, exerciseId = '') {
  return metric === 'strength' ? 'strength:' + exerciseId : metric;
}
export function findGoal(data: Progress, metric: ChartMetric, exerciseId = '') {
  return data.goals?.find(g => goalKey(g.metric, g.exerciseId) === goalKey(metric, exerciseId));
}
export function validReviewDate(value: string) {
  return validDate(value, '9999-12-31');
}
export function validGoal(goal: ProgressGoal, today = localDate()) {
  return !!goal && (goal.metric === 'strength' || measurements.some(m => m.key === goal.metric))
    && (goal.metric !== 'strength' || (typeof goal.exerciseId === 'string' && goal.exerciseId.length > 0 && goal.exerciseId.length <= 160))
    && (goal.exerciseName === undefined || (typeof goal.exerciseName === 'string' && goal.exerciseName.length <= 160))
    && validGoalValue(goal.metric, goal.target) && validDate(goal.setOn, today)
    && (goal.reviewDate === undefined || (validReviewDate(goal.reviewDate) && goal.reviewDate >= goal.setOn))
    && (goal.baseline === undefined || (!!goal.baseline && validDate(goal.baseline.date, today) && validGoalValue(goal.metric, goal.baseline.value)));
}
export function upsertGoal(data: Progress, goal: ProgressGoal): Progress {
  return { ...data, goals: [...(data.goals ?? []).filter(g => goalKey(g.metric, g.exerciseId) !== goalKey(goal.metric, goal.exerciseId)), goal] };
}
export function removeGoal(data: Progress, metric: ChartMetric, exerciseId = ''): Progress {
  return { ...data, goals: (data.goals ?? []).filter(g => goalKey(g.metric, g.exerciseId) !== goalKey(metric, exerciseId)) };
}
export function makeGoal(data: Progress, metric: ChartMetric, exerciseId: string, target: number, reviewDate?: string, today = localDate(), exerciseName?: string): ProgressGoal {
  const prior = findGoal(data, metric, exerciseId);
  // Editing only the check-in date keeps the original baseline and progress.
  const goal = prior?.target === target ? { ...prior, ...(exerciseName ? {exerciseName} : {}), reviewDate } : {
    metric, ...(metric === 'strength' ? { exerciseId, ...(exerciseName ? {exerciseName} : {}) } : {}), target, setOn: today,
    baseline: pointsFor(data, metric, exerciseId, 0, today).slice(-1)[0], reviewDate
  };
  return goal;
}
export function attachMissingBaselines(data: Progress, today = localDate()): Progress {
  if (!data.goals?.some(g => !g.baseline)) return data;
  return { ...data, goals: data.goals.map(g => {
    if (g.baseline) return g;
    const points = pointsFor(data, g.metric, g.exerciseId ?? '', 0, today);
    // A first real record provides the starting reference when the goal preceded any records.
    const baseline = points.filter(p => p.date <= g.setOn).slice(-1)[0] ?? points[0];
    return baseline ? { ...g, baseline } : g;
  }) };
}
const precision = (value: number) => Math.round(value * 100) / 100;
export function goalStatus(goal: ProgressGoal, points: Point[]) {
  const baseline = goal.baseline ?? points.filter(p => p.date <= goal.setOn).slice(-1)[0] ?? points[0];
  const latest = points[points.length - 1];
  if (!baseline || !latest) return { baseline, latest, remaining: null, percent: null, state: 'awaiting' as const };
  const path = goal.target - baseline.value;
  const gap = precision(goal.target - latest.value);
  if (precision(path) === 0) return { baseline, latest, remaining: Math.abs(gap), percent: null, state: gap === 0 ? 'matched' as const : 'maintenance' as const };
  const remaining = precision(Math.max(0, gap * Math.sign(path)));
  const percent = Math.max(0, Math.min(100, precision((latest.value - baseline.value) / path * 100)));
  return { baseline, latest, remaining, percent, state: gap === 0 ? 'matched' as const : remaining === 0 ? 'passed' as const : 'tracking' as const };
}
export function demoProgress(id: string, today = localDate()): Progress {
  const weight = id === 'sample-2' ? 64 : id === 'sample-3' ? 91 : 78;
  return { measurements: [-56,-42,-28,-14,-7,0].map((days,i)=>({ date:dayOffset(days,today), values:{weight:weight+[0,.3,.1,.7,.5,.9][i],waist:82+[0,-.5,0,-1,-1.2,-1][i],chest:97+[0,.5,.4,1,1.3,1.5][i],arm:32+[0,0,.2,.3,.5,.6][i]} })), strength: [-49,-35,-21,-7].map((days,i)=>({id:'demo-'+i,date:dayOffset(days,today),exerciseId:'bench-press',name:'پرس سینه هالتر',load:40+i*2.5,reps:8})),
    goals: [{metric:'weight',target:weight+2,setOn:dayOffset(-56,today),baseline:{date:dayOffset(-56,today),value:weight},reviewDate:dayOffset(14,today)}, {metric:'strength',exerciseId:'bench-press',exerciseName:'پرس سینه هالتر',target:50,setOn:dayOffset(-49,today),baseline:{date:dayOffset(-49,today),value:40}}] };

}
export function readProgress(id: string): Progress {
  try {
    const raw = localStorage.getItem(storageKey(id));
    if (raw === null) return isDemoMember(id) ? demoProgress(id) : emptyProgress();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.measurements) || !Array.isArray(parsed.strength)) return emptyProgress();
    const result: Progress = {measurements: parsed.measurements.filter((r:Measurement)=>r && validDate(r.date) && r.values && validMeasurements(r.values)),strength:parsed.strength.filter((r:Strength)=>r&&typeof r.id==='string'&&typeof r.exerciseId==='string'&&typeof r.name==='string'&&validDate(r.date)&&validStrength(r.load,r.reps))};
    if (Array.isArray(parsed.goals)) {
      result.goals = [...new Map<string, ProgressGoal>(parsed.goals.filter((g:ProgressGoal)=>validGoal(g)).map((g:ProgressGoal)=>[goalKey(g.metric,g.exerciseId),g])).values()];
    } else if (isDemoMember(id)) {
      // Only a named demo account receives example targets when migrating earlier demo records.
      result.goals = (demoProgress(id).goals ?? []).flatMap(g => {
        const baseline = pointsFor(result,g.metric,g.exerciseId??'',0)[0];
        return baseline ? [{...g,baseline,setOn:baseline.date,reviewDate:undefined}] : [];
      });
    }
    return result;
  } catch { return emptyProgress(); }
}
export function saveProgress(id: string, data: Progress) { localStorage.setItem(storageKey(id),JSON.stringify(data)); }
