import test from 'node:test';
import assert from 'node:assert/strict';
import {getStudyPlanAction,getPlanningRecommendations,makeStudySuggestions} from '../static/js/planning.js';
const today='2026-12-01';
const a=(id,fields={})=>({id,title:id,dueDate:'2026-12-09',priority:'medium',estimatedWorkloadMinutes:120,completed:false,...fields});
const t=(assessmentId,estimatedDuration,plannedDate=today,completed=false)=>({assessmentId,estimatedDuration,plannedDate,completed});
const rec=(as,ts=[])=>getPlanningRecommendations(as,ts,today);
test('unplanned exam has direct suggestion and exact uncovered minutes',()=>{
 const exam=a('exam',{estimatedWorkloadMinutes:360});
 const [r]=rec([exam]);assert.equal(r.kind,'suggest');assert.equal(r.summary.unscheduled,360);
 assert.equal(makeStudySuggestions(exam,[],today).suggestions.length,4);
});
test('partial coverage uses revision, full coverage is omitted but manually revisable',()=>{
 const exam=a('exam');const tasks=[t('exam',30,today,true),t('exam',40)];
 const [r]=rec([exam],tasks);assert.equal(r.kind,'revise');assert.equal(r.summary.unscheduled,50);
 tasks.push(t('exam',50));assert.equal(rec([exam],tasks).length,0);assert.equal(getStudyPlanAction(exam,tasks,today).kind,'revise');
});
test('past and deadline-day unfinished sessions do not cover future work but must be replaced',()=>{
 const exam=a('exam');const [r]=rec([exam],[t('exam',60,'2026-11-30'),t('exam',60,'2026-12-09')]);
 assert.equal(r.kind,'revise');assert.equal(r.summary.unscheduled,120);
});
test('completed, overdue, due today, and fewer than five uncovered minutes are not surfaced',()=>{
 const as=[a('done',{completed:true}),a('late',{dueDate:'2026-11-30'}),a('due',{dueDate:today}),a('worked'),a('small'),a('covered')];
 const tasks=[t('worked',120,today,true),t('small',116),t('covered',120)];
 assert.deepEqual(rec(as,tasks),[]);assert.equal(getStudyPlanAction(as[3],tasks,today),null);
 assert.equal(getStudyPlanAction(a('nearly'),[t('nearly',116,today,true)],today),null);
});
test('missing estimates are actionable but lower ranked than known gaps',()=>{
 const as=[a('missing',{estimatedWorkloadMinutes:null,dueDate:'2026-12-02'}),a('known')];
 const result=rec(as);assert.deepEqual(result.map(r=>r.kind),['suggest','estimate']);assert.equal(result[1].summary,null);
});
test('maximum three, ordered by due date then priority and gap, input unchanged',()=>{
 const as=[a('low',{priority:'low'}),a('high-small',{priority:'high',estimatedWorkloadMinutes:60}),a('early',{dueDate:'2026-12-02'}),a('high-large',{priority:'high',estimatedWorkloadMinutes:180})];
 const before=structuredClone(as);assert.deepEqual(rec(as).map(r=>r.assessment.id),['early','high-large','high-small']);assert.deepEqual(as,before);
});
