// Pure planning helpers: no DOM, network, or saved preferences.
export function dateToISO(date) {
    return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
export function parseLocalDate(value) {
    const [y,m,d] = value.split('-').map(Number);
    const date = new Date(0); date.setFullYear(y,m-1,d); date.setHours(0,0,0,0); return date;
}
export const todayISO = () => dateToISO(new Date());
export function addDays(value, days) {
    const date = parseLocalDate(value); date.setDate(date.getDate()+days); return dateToISO(date);
}
export const dayDifference = (a,b) => Math.round((parseLocalDate(a)-parseLocalDate(b))/86400000);
export const formatDate = (value, options={year:'numeric',month:'long',day:'numeric'}) => parseLocalDate(value).toLocaleDateString('en-CA', options);
export function relativeDate(value, today=todayISO()) {
    const days = dayDifference(value,today);
    return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : formatDate(value,{month:'short',day:'numeric',year:'numeric'});
}
export function deadlineStatus(assessment,today=todayISO()) {
    if (assessment.completed) return '';
    const days=dayDifference(assessment.dueDate,today);
    return days<0?'overdue':days<=3?'approaching':'';
}
export const byDueDate = (a,b) => a.dueDate.localeCompare(b.dueDate);
export const byPlannedDate = (a,b) => a.plannedDate.localeCompare(b.plannedDate);
export function getCompletedWorkload(id,tasks) {
    return tasks.filter(t=>t.assessmentId===id && t.completed).reduce((sum,t)=>sum+t.estimatedDuration,0);
}
export function getRemainingWorkload(a,tasks) {
    return Math.max(0,(a.estimatedWorkloadMinutes||0)-getCompletedWorkload(a.id,tasks));
}
export function getScheduledWorkload(a,tasks,today=todayISO()) {
    if(a.completed) return 0;
    return tasks.filter(t=>t.assessmentId===a.id && !t.completed && t.plannedDate>=today && t.plannedDate<a.dueDate).reduce((sum,t)=>sum+t.estimatedDuration,0);
}
export function getWorkloadSummary(a,tasks,today=todayISO()) {
    if(!a.estimatedWorkloadMinutes) return null;
    const estimated=a.estimatedWorkloadMinutes;
    const completed=Math.min(estimated,getCompletedWorkload(a.id,tasks));
    const remaining=getRemainingWorkload(a,tasks);
    const scheduled=Math.min(remaining,getScheduledWorkload(a,tasks,today));
    return {estimated,completed,remaining,scheduled,unscheduled:remaining-scheduled};
}
export function getWorkloadTotals(assessments,tasks,today=todayISO()) {
    const totals={estimated:0,completed:0,remaining:0,scheduled:0,unscheduled:0};
    let missing=0;
    for(const a of assessments.filter(a=>!a.completed)) {
        const s=getWorkloadSummary(a,tasks,today);
        if(!s) missing++; else for(const key of Object.keys(totals)) totals[key]+=s[key];
    }
    return {totals,missing};
}
// Action eligibility follows the existing suggestion constraints. A revision
// replaces every unfinished linked session, including past/manual sessions.
export function getStudyPlanAction(a,tasks,today=todayISO()) {
    if(a.completed || a.dueDate<=today) return null;
    const summary=getWorkloadSummary(a,tasks,today);
    if(!summary) return {kind:'estimate',summary:null};
    if(summary.remaining<5) return null;
    const hasUnfinished=tasks.some(t=>t.assessmentId===a.id&&!t.completed);
    return {kind:hasUnfinished?'revise':'suggest',summary};
}
// Small actionable queue, not a second calendar. Known gaps precede missing
// estimates; due date, priority, then gap break ties. No capacity judgment.
export function getPlanningRecommendations(assessments,tasks,today=todayISO(),limit=3) {
    const priority={high:0,medium:1,low:2};
    return assessments.flatMap(assessment=>{
        const action=getStudyPlanAction(assessment,tasks,today);
        if(!action || (action.summary && action.summary.unscheduled<5)) return [];
        return [{assessment,...action}];
    }).sort((a,b)=>Number(a.kind==='estimate')-Number(b.kind==='estimate')
        || byDueDate(a.assessment,b.assessment)
        || priority[a.assessment.priority]-priority[b.assessment.priority]
        || (b.summary?.unscheduled||0)-(a.summary?.unscheduled||0)
        || a.assessment.id.localeCompare(b.assessment.id)).slice(0,limit);
}
// Calendar occupancy, not capped assessment coverage. Include every stored
// session on its planned date, even past or after a deadline.
export function getDailyWorkloads(tasks,start,days=7) {
    const result=new Map();
    for(let i=0;i<days;i++) result.set(addDays(start,i),{planned:0,completed:0,unfinished:0});
    for(const task of tasks) {
        const day=result.get(task.plannedDate);
        if(!day) continue;
        day.planned+=task.estimatedDuration;
        day[task.completed?'completed':'unfinished']+=task.estimatedDuration;
    }
    return result;
}
export function formatWorkload(minutes) {
    const h=Math.floor(minutes/60), m=minutes%60;
    return h?`${h}h${m?' '+m+'m':''}`:`${m} min`;
}
export function makeStudySuggestions(a,tasks,today=todayISO()) {
    if(a.completed) return {error:'This assessment is already completed.'};
    if(!a.estimatedWorkloadMinutes) return {error:'Add an estimated workload to this assessment first.'};
    const work=getRemainingWorkload(a,tasks);
    if(work===0) return {error:'You have already completed the estimated workload for this assessment.'};
    if(work<5) return {error:'Less than five minutes of estimated work remain. No additional session is required.'};
    const days=dayDifference(a.dueDate,today);
    if(days<1) return {error:'There are no available study days before this deadline.'};
    const count=Math.ceil(work/90), base=Math.floor(work/count), extra=work%count;
    return {suggestions:Array.from({length:count},(_,i)=>({
        id:'suggestion-'+i,title:(a.title+' — Study session '+(i+1)).slice(0,200),
        plannedDate:addDays(today,Math.floor((i+1)*days/(count+1))),
        estimatedDuration:base+(i<extra?1:0),selected:true
    }))};
}
