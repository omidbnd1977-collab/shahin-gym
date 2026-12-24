export const measurements = [
  { key: 'weight', label: 'وزن بدن', unit: 'کیلوگرم', min: 15, max: 400 },
  { key: 'waist', label: 'دور کمر', unit: 'سانتی‌متر', min: 25, max: 250 },
  { key: 'chest', label: 'دور سینه', unit: 'سانتی‌متر', min: 25, max: 250 },
  { key: 'arm', label: 'دور بازو', unit: 'سانتی‌متر', min: 8, max: 100 },
] as const;
export type Metric = typeof measurements[number]['key'];
export type Measurement = { date: string; values: Partial<Record<Metric, number>> };
export type Strength = { id: string; date: string; exerciseId: string; name: string; load: number; reps: number };
export type Progress = { measurements: Measurement[]; strength: Strength[] };
export const emptyProgress = (): Progress => ({ measurements: [], strength: [] });
export const storageKey = (id: string) => 'shahin-progress-v1:' + encodeURIComponent(id);
export const isDemoMember = (id: string) => ['sample-1', 'sample-2', 'sample-3', 'sample-preview'].includes(id);
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function validDate(date: string, today = localDate()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today || date < '1900-01-01') return false;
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
export function pointsFor(data: Progress, metric: Metric | 'strength', exerciseId: string, range: number, today = localDate()) {
  const from = range ? dayOffset(1-range,today) : '';
  if (metric === 'strength') {
    const days = new Map<string, number>();
    for (const row of data.strength) if (row.exerciseId === exerciseId && row.date >= from && row.date <= today) days.set(row.date, Math.max(days.get(row.date) ?? 0,row.load));
    return [...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,value])=>({date,value}));
  }
  return data.measurements.filter(x=>x.date>=from&&x.date<=today&&typeof x.values[metric]==='number').sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({date:x.date,value:x.values[metric]!}));
}
export function demoProgress(id: string, today = localDate()): Progress {
  const weight = id === 'sample-2' ? 64 : id === 'sample-3' ? 91 : 78;
  return { measurements: [-56,-42,-28,-14,-7,0].map((days,i)=>({ date:dayOffset(days,today), values:{weight:weight+[0,.3,.1,.7,.5,.9][i],waist:82+[0,-.5,0,-1,-1.2,-1][i],chest:97+[0,.5,.4,1,1.3,1.5][i],arm:32+[0,0,.2,.3,.5,.6][i]} })), strength: [-49,-35,-21,-7].map((days,i)=>({id:'demo-'+i,date:dayOffset(days,today),exerciseId:'bench-press',name:'پرس سینه هالتر',load:40+i*2.5,reps:8})) };
}
export function readProgress(id: string): Progress {
  try {
    const raw = localStorage.getItem(storageKey(id));
    if (raw === null) return isDemoMember(id) ? demoProgress(id) : emptyProgress();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.measurements) || !Array.isArray(parsed.strength)) return emptyProgress();
    return {measurements: parsed.measurements.filter((r:Measurement)=>r && validDate(r.date) && r.values && validMeasurements(r.values)),strength:parsed.strength.filter((r:Strength)=>r&&typeof r.id==='string'&&typeof r.exerciseId==='string'&&typeof r.name==='string'&&validDate(r.date)&&validStrength(r.load,r.reps))};
  } catch { return emptyProgress(); }
}
export function saveProgress(id: string, data: Progress) { localStorage.setItem(storageKey(id),JSON.stringify(data)); }
