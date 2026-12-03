import {state,ui,findCourse,findAssessment} from './state.js';
import {todayISO,dateToISO,parseLocalDate,addDays,formatDate,relativeDate,deadlineStatus,byDueDate,byPlannedDate,formatWorkload,getWorkloadSummary,getWorkloadTotals,getDailyWorkloads,getStudyPlanAction,getPlanningRecommendations} from './planning.js';
// Build DOM nodes using textContent, never inject user-provided HTML.
export function el(tag,cls='',text='') {
    const n=document.createElement(tag); if(cls)n.className=cls; if(text)n.textContent=text; return n;
}
export function button(text,action,id,cls='secondary-button',label='') {
    const n=el('button',cls,text); n.type='button'; n.dataset.action=action;
    if(id!==undefined) n.dataset.id=String(id);
    if(label)n.setAttribute('aria-label',label);
    if(!['nav','previous','next','calendar-today','week','month'].includes(action)) {n.dataset.mutation='';n.disabled=!ui.loaded||ui.saving;}
    return n;
}
const empty=text=>el('p','empty-message',text);
const meta=text=>el('p','muted',text);
const title=(text,tag='h2')=>el(tag,'',text);
function link(text,href) {const n=el('a','text-link',text);n.href=href;return n;}
function section(heading,body,aside) {
    const s=el('section','view-section'), h=el('div','section-heading');h.append(title(heading));if(aside)h.append(aside);s.append(h,body);return s;
}
function disclosure(label,open,callback) {
    const d=el('details','disclosure');d.open=open;d.append(el('summary','',label));
    d.addEventListener('toggle',()=>callback(d.open));return d;
}
function persistOpen(set,key,open){if(open)set.add(key);else set.delete(key);}
function colored(node,code){node.style.setProperty('--course-color',findCourse(code)?.color||'#64748b');return node;}
function completion(record,action) {
    const b=button(record.completed?'✓':'○',action,record.id,'completion-control'+(record.completed?' is-done':''),(record.completed?'Reopen ':'Complete ')+record.title);
    b.setAttribute('aria-pressed',String(!!record.completed));return b;
}
function taskRow(t,{date=false,focus=false}={}) {
    const a=findAssessment(t.assessmentId),row=colored(el('article','item-row study-row'+(t.completed?' completed':'')),a?.course);
    row.append(completion(t,'toggle-task'));
    const info=el('div','item-info');info.append(button(t.title,'edit-task',t.id,'item-title'),meta([a?.course,formatWorkload(t.estimatedDuration),date?formatDate(t.plannedDate):'',t.completed?'Completed':''].filter(Boolean).join(' · ')));row.append(info);
    if(focus&&!t.completed){
        const action=button('Focus','focus-task',t.id,'secondary-button focus-task-action',`Focus on ${t.title}`);
        action.setAttribute('aria-haspopup','dialog');row.append(action);
    }
    return row;
}
function assessmentRow(a,{full=false}={}) {
    const status=deadlineStatus(a),row=colored(el('article','item-row assessment-row'+(a.completed?' completed':'')),a.course);
    row.append(completion(a,'toggle-assessment'));
    const info=el('div','item-info');info.append(button(a.title,'edit-assessment',a.id,'item-title'),meta([a.course,'Due '+relativeDate(a.dueDate),a.priority==='high'||full?a.priority+' priority':'',a.completed?'Completed':''].filter(Boolean).join(' · ')));row.append(info);
    if(status)row.append(el('span','status '+status,status==='overdue'?'Overdue':a.dueDate===todayISO()?'Due today':'Approaching'));
    return row;
}
function listOf(records,make,emptyText) {
    const n=el('div','item-list');if(!records.length)n.append(empty(emptyText));else records.forEach(x=>n.append(make(x)));return n;
}
function studyPlanButton(a,action,primary=false) {
    const label=action.kind==='estimate'?'Add workload estimate':action.kind==='revise'?'Revise study plan':'Suggest study plan';
    return button(label,action.kind==='estimate'?'edit-assessment':'suggest',a.id,primary?'primary-button':'secondary-button',`${label} for ${a.course}: ${a.title}`);
}
function planningRow({assessment:a,kind,summary}) {
    const row=colored(el('article','item-row planning-row'),a.course),info=el('div','item-info');
    info.append(title(a.title,'h3'),meta([a.course,'Due '+relativeDate(a.dueDate),summary?formatWorkload(summary.unscheduled)+' unscheduled':'No workload estimate'].join(' · ')));
    row.append(info,studyPlanButton(a,{kind},kind==='suggest'));return row;
}
export function renderToday(root) {
    const today=todayISO(), tasks=state.plannedTasks.filter(t=>t.plannedDate===today).sort((a,b)=>Number(!!a.completed)-Number(!!b.completed));
    const pending=tasks.filter(t=>!t.completed).reduce((n,t)=>n+t.estimatedDuration,0);
    const plan=listOf(tasks,t=>taskRow(t,{focus:true}),'No study tasks planned for today.');
    if(!tasks.length)plan.append(link('Open Planner','#planner'));
    const due=state.assessments.filter(a=>!a.completed&&a.dueDate<=today).sort(byDueDate);
    const overdue=state.plannedTasks.filter(t=>!t.completed&&t.plannedDate<today).sort(byPlannedDate);
    const attention=el('div','item-list');
    due.forEach(a=>attention.append(assessmentRow(a)));
    overdue.forEach(t=>{const row=taskRow(t,{date:true,focus:true});row.append(el('span','status overdue','Past planned date'));attention.append(row);});
    if(!due.length&&!overdue.length)attention.append(empty('No overdue work or deadlines due today.'));
    const recommendations=getPlanningRecommendations(state.assessments,state.plannedTasks,today);
    const highlighted=new Set(recommendations.map(r=>r.assessment.id));
    const upcoming=state.assessments.filter(a=>!a.completed&&a.dueDate>today).sort(byDueDate).slice(0,3).filter(a=>!highlighted.has(a.id));
    root.append(section("Today's study plan",plan,el('span','muted',formatWorkload(pending)+' left today')),section('Needs attention',attention));
    if(recommendations.length){
        const planning=listOf(recommendations,planningRow,'');
        planning.append(link('View all workload in Planner','#planner'));
        root.append(section('Needs planning',planning));
    }
    if(upcoming.length||!recommendations.length){
        const coming=listOf(upcoming,a=>assessmentRow(a),'No upcoming deadlines.');coming.append(link('View all deadlines in Planner','#planner'));
        root.append(section('Coming up',coming));
    }
}
export function workloadBar(s) {
    const wrapper=el('div','workload-progress'),bar=el('div','workload-bar'),legend=el('p','workload-legend');bar.setAttribute('aria-hidden','true');
    for(const [key,label] of [['completed','Done'],['scheduled','Scheduled'],['unscheduled','Unscheduled']]) {
        const segment=el('span','workload-'+key);segment.style.width=(s.estimated?s[key]/s.estimated*100:0)+'%';bar.append(segment);legend.append(el('span','workload-key '+key,label+': '+formatWorkload(s[key])));
    }
    wrapper.append(bar,legend);return wrapper;
}
function workloadMetrics(s) {
    const grid=el('div','metrics');for(const [key,label] of [['estimated','Estimated'],['completed','Study completed'],['remaining','Remaining'],['unscheduled','Unscheduled']]){const n=el('div','metric');n.append(meta(label),el('strong','',formatWorkload(s[key])));grid.append(n);}return grid;
}
function workloadDetails(a) {
    const n=el('div','assessment-workload');const s=getWorkloadSummary(a,state.plannedTasks);
    if(a.completed)n.append(meta('Assessment completed'));
    else if(!s)n.append(meta('No workload estimate'));
    else n.append(meta(formatWorkload(s.remaining)+' left of '+formatWorkload(s.estimated)+' estimated'),workloadBar(s));
    return n;
}
function renderWorkload() {
    const {totals,missing}=getWorkloadTotals(state.assessments,state.plannedTasks), n=el('div','panel workload-panel');
    n.append(el('p','muted','All active assessments · estimated study time'),el('p','workload-headline',totals.estimated?formatWorkload(totals.unscheduled)+' unscheduled':'No estimated workload'));
    if(totals.estimated)n.append(workloadBar(totals));
    if(missing)n.append(meta(`${missing} active assessment(s) have no estimate and are excluded from totals.`));
    const d=disclosure('Workload details',ui.expandedPlanner.has('workload'),open=>persistOpen(ui.expandedPlanner,'workload',open));
    d.append(workloadMetrics(totals),meta('Scheduled coverage excludes past sessions and sessions on or after the deadline. Completed study time is estimated, not measured.'),title('Assessment breakdown','h3'));
    const active=state.assessments.filter(a=>!a.completed).sort(byDueDate);if(!active.length)d.append(empty('No active assessments.'));
    for(const a of active){const row=colored(el('div','workload-row'),a.course);row.append(title(a.course+' — '+a.title,'h4'),workloadDetails(a));const action=getStudyPlanAction(a,state.plannedTasks);if(action)row.append(studyPlanButton(a,action));d.append(row);}n.append(d);return n;
}
function calendarEntry(a) {
    const status=deadlineStatus(a),n=colored(el('div','calendar-entry deadline '+status+(a.completed?' completed':'')),a.course);
    n.append(button(a.course+': '+a.title,'edit-assessment',a.id,'calendar-title'),el('span','event-meta',a.completed?'Completed':status==='overdue'?'Deadline · overdue':status==='approaching'?'Deadline · approaching':'Deadline'));return n;
}
function calendarTask(t) {
    const a=findAssessment(t.assessmentId),n=colored(el('div','calendar-entry study'+(t.completed?' completed':'')),a?.course),line=el('div','calendar-task-line');
    line.append(completion(t,'toggle-task'),button(t.title,'edit-task',t.id,'calendar-title'));n.append(line,el('span','event-meta',`${a?.course||''} · ${formatWorkload(t.estimatedDuration)}${t.completed?' · Done':''}`));return n;
}
function events(day,date) {
    const assessments=state.assessments.filter(a=>a.dueDate===date),tasks=state.plannedTasks.filter(t=>t.plannedDate===date);
    assessments.forEach(a=>day.append(calendarEntry(a)));tasks.forEach(t=>day.append(calendarTask(t)));return assessments.length+tasks.length;
}
function calendar() {
    const panel=el('div','panel calendar-panel'),tools=el('div','calendar-toolbar'),nav=el('div','calendar-nav'),modes=el('div','calendar-modes');
    const base=dateToISO(ui.calendarDate),weekly=ui.calendarView==='week';
    const start=weekly?addDays(base,-((ui.calendarDate.getDay()+6)%7)):dateToISO(new Date(ui.calendarDate.getFullYear(),ui.calendarDate.getMonth(),1));
    const period=weekly?formatDate(start,{month:'short',day:'numeric'})+' – '+formatDate(addDays(start,6),{month:'short',day:'numeric',year:'numeric'}):formatDate(start,{month:'long',year:'numeric'});
    nav.append(button('←','previous',undefined,'secondary-button','Previous period'),title(period,'h3'),button('→','next',undefined,'secondary-button','Next period'),button('Today','calendar-today'));
    for(const mode of ['week','month']){const b=button(mode[0].toUpperCase()+mode.slice(1),mode,undefined,'secondary-button'+(ui.calendarView===mode?' selected':''));b.setAttribute('aria-pressed',String(ui.calendarView===mode));modes.append(b);}tools.append(nav,modes);panel.append(tools);
    const scroll=el('div',weekly?'week-container':'month-scroll');if(!weekly){scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','Monthly calendar, scroll horizontally on narrow screens');}
    const grid=el('div',weekly?'week-grid':'calendar-grid');
    const first=weekly?start:addDays(start,-parseLocalDate(start).getDay());
    const daily=weekly?getDailyWorkloads(state.plannedTasks,start):null;
    if(!weekly)for(const name of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])grid.append(el('div','calendar-weekday',name));
    for(let i=0;i<(weekly?7:42);i++){
        const date=addDays(first,i),day=el('section','calendar-day'+(date===todayISO()?' current-day':'')+(!weekly&&date.slice(0,7)!==start.slice(0,7)?' outside-month':''));
        day.setAttribute('aria-label',formatDate(date));day.append(title(weekly?formatDate(date,{weekday:'short',month:'short',day:'numeric'}):String(parseLocalDate(date).getDate()),'h4'));
        if(weekly){
            const work=daily.get(date), summary=el('div','day-workload');
            summary.append(el('p','day-workload-total',formatWorkload(work.planned)+' study planned'));
            if(work.planned)summary.append(el('p','day-workload-detail',formatWorkload(work.completed)+' done · '+formatWorkload(work.unfinished)+' unfinished'));
            day.append(summary);
        }
        if(!events(day,date)&&weekly)day.append(meta('No calendar entries'));grid.append(day);
    }
    scroll.append(grid);panel.append(scroll,meta('Deadlines are official due dates. Study tasks are movable work sessions. Select an entry to edit it.'));
    if(weekly)panel.append(meta('Daily study totals include all sessions on their planned date, including completed and past unfinished sessions. Deadlines do not add study time. Durations are estimates.'));
    return panel;
}
export function renderPlanner(root) {
    root.append(section('Calendar',calendar(),button('+ Add','add-planner',undefined,'secondary-button')),section('Workload',renderWorkload()));
    const d=disclosure('All deadlines',ui.expandedPlanner.has('deadlines'),open=>persistOpen(ui.expandedPlanner,'deadlines',open));
    d.append(listOf(state.assessments.filter(a=>!a.completed).sort(byDueDate),a=>assessmentRow(a),'No upcoming deadlines.'));
    const t=disclosure('Upcoming study tasks',ui.expandedPlanner.has('tasks'),open=>persistOpen(ui.expandedPlanner,'tasks',open));
    t.append(listOf(state.plannedTasks.filter(t=>!t.completed&&t.plannedDate>=todayISO()).sort(byPlannedDate),t=>taskRow(t,{date:true}),'No upcoming study tasks.'));
    root.append(d,t);
}
function assessmentDetail(a,searching) {
    const wrapper=el('div','assessment-block');wrapper.append(assessmentRow(a,{full:true}));
    if(!a.completed){const s=getWorkloadSummary(a,state.plannedTasks);if(s)wrapper.append(el('p','compact-workload',formatWorkload(s.remaining)+' remaining · '+formatWorkload(s.unscheduled)+' unscheduled'));else wrapper.append(el('p','compact-workload','No workload estimate'));}
    const action=getStudyPlanAction(a,state.plannedTasks);
    if(action){const actions=el('div','assessment-plan-action');actions.append(studyPlanButton(a,action,action.kind==='suggest'));wrapper.append(actions);}
    const d=disclosure('Assessment details',ui.expandedAssessments.has(a.id),open=>persistOpen(ui.expandedAssessments,a.id,open));
    d.append(workloadDetails(a));const actions=el('div','inline-actions');
    actions.append(button('Edit','edit-assessment',a.id),button('Delete','delete-assessment',a.id,'danger-button'));d.append(actions);wrapper.append(d);return wrapper;
}
function matches(a,q){return [a.title,a.course,findCourse(a.course)?.name,a.dueDate,formatDate(a.dueDate),a.priority,a.completed?'completed':'active'].join(' ').toLowerCase().includes(q);}
export function renderCourseList(root) {
    root.replaceChildren();const query=ui.searchQuery.trim().toLowerCase();let count=0;
    for(const course of state.courses){
        const all=state.assessments.filter(a=>a.course===course.code),shown=all.filter(a=>!query||matches(a,query)).sort((a,b)=>Number(!!a.completed)-Number(!!b.completed)||byDueDate(a,b));
        if(query&&!shown.length)continue;count++;
        const d=colored(disclosure(`${course.code} — ${course.name} · ${all.length} assessment${all.length===1?'':'s'}`,!!query||ui.expandedCourses.has(course.code),open=>{if(!query)persistOpen(ui.expandedCourses,course.code,open);}),course.code);d.classList.add('course-disclosure');
        if(!shown.length)d.append(empty('No assessments in this course.'));
        shown.forEach(a=>d.append(assessmentDetail(a,!!query)));
        const actions=el('div','inline-actions');actions.append(button('+ Assessment','add-assessment',course.code,'primary-button'));
        const manage=disclosure('Manage course',false,()=>{});manage.append(button('Edit course','edit-course',course.code),button('Delete course','delete-course',course.code,'danger-button'));d.append(actions,manage);root.append(d);
    }
    if(!count)root.append(empty(query?'No assessments match your search.':'No courses yet. Add a course to get started.'));
}
export function renderCourses(root) {
    const toolbar=el('div','course-toolbar');const label=el('label','search-label','Search assessments'),input=el('input','search-input');input.type='search';input.id='task-search';input.placeholder='Title, course or deadline';input.value=ui.searchQuery;label.htmlFor=input.id;label.append(input);toolbar.append(label,button('+ Course','add-course',undefined,'primary-button'));
    const list=el('div','course-list');list.id='course-list';renderCourseList(list);input.addEventListener('input',()=>{ui.searchQuery=input.value;renderCourseList(list);});
    const summary=disclosure('Assessment summary',ui.summaryOpen,open=>{ui.summaryOpen=open;});const metrics=el('div','metrics');
    for(const [label,value] of [['Active',state.assessments.filter(a=>!a.completed).length],['Completed',state.assessments.filter(a=>a.completed).length],['High priority',state.assessments.filter(a=>!a.completed&&a.priority==='high').length]]){const n=el('div','metric');n.append(meta(label),el('strong','',String(value)));metrics.append(n);}summary.append(metrics);root.append(toolbar,list,summary);
}
// Calendar navigation only replaces the calendar; workload and disclosures stay intact.
export function renderCalendarOnly(root){const old=root.querySelector('.calendar-panel');if(old)old.replaceWith(calendar());}
