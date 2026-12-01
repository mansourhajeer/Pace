import test from 'node:test';
import assert from 'node:assert/strict';
import {getDailyWorkloads,getWorkloadSummary,makeStudySuggestions} from '../static/js/planning.js';
const start='2026-11-30';
const task=(plannedDate,estimatedDuration,completed=false,assessmentId='a')=>({plannedDate,estimatedDuration,completed,assessmentId});
const zero={planned:0,completed:0,unfinished:0};
test('empty week includes seven distinct local dates and independent zero totals',()=>{
    const days=getDailyWorkloads([],start);
    assert.deepEqual([...days.keys()],['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06']);
    for(const day of days.values())assert.deepEqual(day,zero);
    assert.notEqual(days.get(start),days.get('2026-12-01'));
});
test('combines full durations across courses and separates completed and unfinished',()=>{
    const tasks=[task(start,90,true),task(start,120,false,'b'),task(start,30)];
    const before=structuredClone(tasks);
    assert.deepEqual(getDailyWorkloads(tasks,start).get(start),{planned:240,completed:90,unfinished:150});
    assert.deepEqual(tasks,before);
});
test('includes exact first and last dates and excludes neighboring dates',()=>{
    const days=getDailyWorkloads([task('2026-11-29',60),task(start,10),task('2026-12-06',15),task('2026-12-07',60)],start);
    assert.equal(days.get(start).planned,10);assert.equal(days.get('2026-12-06').planned,15);
    assert.equal([...days.values()].reduce((sum,d)=>sum+d.planned,0),25);
});
test('calendar occupancy includes past, after-deadline, missing-estimate and completed-assessment sessions',()=>{
    const tasks=[task(start,80),task('2026-12-02',70),task(start,30,true,'completed'),task(start,45,false,'missing-estimate')];
    const a={id:'a',dueDate:'2026-12-01',estimatedWorkloadMinutes:15,completed:false};
    const days=getDailyWorkloads(tasks,start);
    assert.deepEqual(days.get(start),{planned:155,completed:30,unfinished:125});
    assert.equal(days.get('2026-12-02').planned,70);
    assert.deepEqual(getWorkloadSummary(a,tasks,'2026-12-01'),{estimated:15,completed:0,remaining:15,scheduled:0,unscheduled:15});
});
test('completion and reopening change the split, not the total; moving or deleting changes totals',()=>{
    const tasks=[task(start,55)];
    assert.deepEqual(getDailyWorkloads(tasks,start).get(start),{planned:55,completed:0,unfinished:55});
    tasks[0].completed=true;
    assert.deepEqual(getDailyWorkloads(tasks,start).get(start),{planned:55,completed:55,unfinished:0});
    tasks[0].completed=false;tasks[0].plannedDate='2026-12-01';
    const days=getDailyWorkloads(tasks,start);assert.deepEqual(days.get(start),zero);assert.equal(days.get('2026-12-01').unfinished,55);
    tasks.pop();assert.deepEqual(getDailyWorkloads(tasks,start).get('2026-12-01'),zero);
});
test('local week crosses daylight saving boundary and year boundary',()=>{
    assert.deepEqual([...getDailyWorkloads([],'2026-10-30',5).keys()],['2026-10-30','2026-10-31','2026-11-01','2026-11-02','2026-11-03']);
    assert.deepEqual([...getDailyWorkloads([],'2026-12-30',4).keys()],['2026-12-30','2026-12-31','2027-01-01','2027-01-02']);
});
test('existing suggestions still cover remaining minutes and stay before deadline',()=>{
    const a={id:'a',title:'Final',dueDate:'2026-12-07',estimatedWorkloadMinutes:360};
    const result=makeStudySuggestions(a,[task(start,60,true)],'2026-12-01');
    assert.equal(result.suggestions.reduce((sum,t)=>sum+t.estimatedDuration,0),300);
    assert.ok(result.suggestions.every(t=>t.estimatedDuration<=90&&t.plannedDate<a.dueDate));
});
