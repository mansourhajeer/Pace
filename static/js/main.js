import {state,ui,findAssessment,findCourse,findTask,loadData,mutate,newId} from './state.js';
import {todayISO,dateToISO,parseLocalDate,addDays,formatDate,formatWorkload,makeStudySuggestions} from './planning.js';
import {createFocusDialog} from './focus-dialog.js';
import {el,renderToday,renderPlanner,renderCourses,renderCalendarOnly} from './views.js';
const $=id=>document.getElementById(id);
const root=$('view-content'), status=$('app-status');
const assessmentDialog=$('assessment-dialog'),courseDialog=$('course-dialog'),taskDialog=$('planned-task-dialog'),planDialog=$('study-plan-dialog'),choiceDialog=$('add-choice-dialog');
const dialogs=[assessmentDialog,courseDialog,taskDialog,planDialog,choiceDialog];
const focusDialog=$('focus-dialog');
const focusSession=createFocusDialog(focusDialog,{
    getTask:findTask,
    describeTask:task=>[findAssessment(task.assessmentId)?.course,`${formatWorkload(task.estimatedDuration)} estimated`].filter(Boolean).join(' · '),
    isSaving:()=>ui.saving,
    completeTask:id=>saveTaskCompletion(id,true,{feedback:$('focus-message'),dialog:focusDialog}),
    restoreFocus:(opener,id)=>{
        if(opener?.isConnected)opener.focus({preventScroll:true});
        else restoreKey({action:'focus-task',id:String(id)},'toggle-task');
    }
});
let planAssessmentId=null, addFromPlanner=false, returnFocus=null;
const value=id=>$(id).value;
const set=(id,v)=>{$(id).value=v;};
function message(node,text='',error=false){node.textContent=text;node.className='message'+(error?' error-message':'');node.hidden=!text;}
function reportError(node,error){message(node,error.message||String(error),true);}
function lockControls(){document.querySelectorAll('[data-mutation]').forEach(b=>b.disabled=!ui.loaded||ui.saving);$('logout-form').querySelector('button').disabled=ui.saving;}
function focusKey(){const a=document.activeElement;return a?.dataset.action?{action:a.dataset.action,id:a.dataset.id}:null;}
function restoreKey(key,fallbackAction){
    if(!key)return;
    const targets=[...root.querySelectorAll('[data-action]')].filter(n=>n.dataset.id===key.id);
    const node=targets.find(n=>n.dataset.action===key.action)??targets.find(n=>n.dataset.action===fallbackAction);
    if(node&&!node.closest('details:not([open])'))node.focus({preventScroll:true});else $('view-heading').focus({preventScroll:true});
}
function renderApp({focus=false}={}){
    const key=focusKey(),view=ui.activeView;
    for(const a of document.querySelectorAll('[data-view]')){if(a.dataset.view===view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
    const headings={today:'Today',planner:'Planner',courses:'Courses'};
    $('view-heading').textContent=headings[view];document.title='Pace | '+headings[view];
    $('view-subtitle').textContent=view==='today'?formatDate(todayISO(),{weekday:'long',month:'long',day:'numeric',year:'numeric'}):view==='planner'?'Make time for the work ahead.':'Organize your courses and assessments.';
    root.replaceChildren();root.setAttribute('aria-busy',String(!ui.loaded));
    if(ui.loaded)({today:renderToday,planner:renderPlanner,courses:renderCourses}[view])(root);
    lockControls();if(focus)$('view-heading').focus();else restoreKey(key);
}
function viewFromHash(){const hash=location.hash.slice(1);return ({dashboard:'today',workload:'planner',schedule:'planner',deadlines:'planner'})[hash]||(['today','planner','courses'].includes(hash)?hash:'today');}
function navigate(){if(location.hash==='#view-heading')return;const view=viewFromHash();if(ui.activeView!==view){ui.activeView=view;renderApp({focus:true});}}
window.addEventListener('hashchange',navigate);
async function initialize(){ui.activeView=viewFromHash();renderApp();try{await loadData();message(status);renderApp();}catch(error){root.setAttribute('aria-busy','false');reportError(status,error);const link=el('a','text-link',error.message.includes('session')?'Sign in':'Refresh to retry');link.href=error.message.includes('session')?'/auth':location.href;root.append(link);lockControls();}}
// Single save boundary: draft is committed only after the server acknowledges it.
async function commit(change,{feedback=status,dialog=null,success='Changes saved.'}={}){
    if(!ui.loaded||ui.saving)return false;
    message(feedback,'Saving…');
    const request=mutate(change);lockControls();
    for(const d of [...dialogs,focusDialog])d.querySelectorAll('button,input,select').forEach(n=>{if(!n.disabled){n.dataset.saveLock='';n.disabled=true;}});
    try{
        await request;
        if(dialog?.open)dialog.close();
        message(status,success);renderApp();return true;
    }catch(error){
        reportError(feedback,error);if(feedback!==status)reportError(status,error);
        if(error.message.includes('session has expired')){
            const link=el('a','text-link','Sign in again');link.href='/auth';status.append(' ',link);
            if(dialog===focusDialog)feedback.append(' ',link.cloneNode(true));
        }
        return false;}
    finally{for(const n of document.querySelectorAll('[data-save-lock]')){n.disabled=false;delete n.dataset.saveLock;}lockControls();}
}
function saveTaskCompletion(id,completed,{feedback,dialog}={}){
    return commit(d=>{
        const task=d.plannedTasks.find(t=>String(t.id)===String(id));
        if(!task||Boolean(task.completed)===completed)throw new Error('This study task is no longer available for that change.');
        task.completed=completed;
    },{feedback,dialog,success:completed?'Study task completed.':'Study task reopened.'});
}
function showDialog(dialog,focusId){if(!ui.loaded||ui.saving)return;if(!document.activeElement?.closest("dialog"))returnFocus=document.activeElement;dialog.showModal();$(focusId)?.focus();}
for(const dialog of dialogs){
    dialog.addEventListener('cancel',event=>{if(ui.saving)event.preventDefault();});
    dialog.addEventListener('click',event=>{if(event.target===dialog&&!ui.saving)dialog.close();});
    dialog.addEventListener('close',()=>{if(!dialogs.some(d=>d.open)){if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});else $('view-heading').focus({preventScroll:true});}});
}
for(const [id,d] of Object.entries({'close-dialog-button':assessmentDialog,'cancel-button':assessmentDialog,'close-course-dialog':courseDialog,'cancel-course-button':courseDialog,'close-planned-task-dialog':taskDialog,'cancel-planned-task-button':taskDialog,'close-study-plan':planDialog,'cancel-study-plan':planDialog,'close-add-choice':choiceDialog}))$(id).addEventListener('click',()=>{if(!ui.saving)d.close();});
function fillOptions(select,records,label,val,selected='',placeholder=''){
    select.replaceChildren();if(placeholder){const o=el('option','',placeholder);o.value='';select.append(o);}
    for(const record of records){const o=el('option','',label(record));o.value=val(record);select.append(o);}select.value=selected;
}
function openAssessment(id=null,code=''){
    const a=id?findAssessment(id):null;if(id&&!a)return;
    if(!state.courses.length){openCourse();message($('course-message'),'Add a course before creating an assessment.');return;}
    ui.editingAssessmentId=a?.id??null;$('assessment-form').reset();
    fillOptions($('assessment-course'),state.courses,c=>c.code+' — '+c.name,c=>c.code,a?.course||code,'Choose a course');
    $('assessment-date').min=a&&a.dueDate<todayISO()?a.dueDate:todayISO();
    if(a){set('assessment-title',a.title);set('assessment-date',a.dueDate);set('assessment-priority',a.priority);set('assessment-workload',a.estimatedWorkloadMinutes==null?'':a.estimatedWorkloadMinutes/60);}
    // Existing records may contain any integer minute estimate, not just 15-minute multiples.
    $('assessment-workload').step='any';$('assessment-title').maxLength=Math.max(100,a?.title.length||0);
    $('form-heading').textContent=a?'Edit Assessment':'Add an Assessment';$('submit-button').textContent=a?'Save Changes':'Add Assessment';$('cancel-button').hidden=false;message($('form-message'));showDialog(assessmentDialog,'assessment-title');
}
$('assessment-form').addEventListener('submit',async e=>{
    e.preventDefault();const id=ui.editingAssessmentId,a=findAssessment(id),title=value('assessment-title').trim(),course=value('assessment-course'),dueDate=value('assessment-date'),priority=value('assessment-priority'),hours=value('assessment-workload')===''?null:Number(value('assessment-workload')),work=hours===null?null:Math.round(hours*60),feedback=$('form-message');
    if(!title||!findCourse(course)||!dueDate||!['low','medium','high'].includes(priority)){message(feedback,'Please complete all required fields.',true);return;}
    if(hours!==null&&(!Number.isFinite(hours)||hours<.25||hours>100)){message(feedback,'Estimated work must be between 0.25 and 100 hours.',true);return;}
    if(dueDate<todayISO()&&dueDate!==a?.dueDate){message(feedback,'The due date cannot be in the past.',true);return;}
    const fields={title,course,dueDate,priority,estimatedWorkloadMinutes:work};
    const ok=await commit(d=>{if(a)Object.assign(d.assessments.find(x=>x.id===id),fields);else d.assessments.push({id:newId('assessment-',d.assessments),...fields,completed:false});},{feedback,dialog:assessmentDialog,success:a?'Assessment updated.':'Assessment added.'});
    if(ok&&ui.activeView==='courses'){ui.expandedCourses.add(course);renderApp();}
});
function openCourse(code=null){const c=code?findCourse(code):null;if(code&&!c)return;ui.editingCourseCode=c?.code??null;$('course-form').reset();
    $('course-code').maxLength=Math.max(20,c?.code.length||0);$('course-name').maxLength=Math.max(80,c?.name.length||0);
    const colors=$('course-color');colors.querySelectorAll('[data-extra-color]').forEach(o=>o.remove());
    if(c){set('course-code',c.code);set('course-name',c.name);if(![...colors.options].some(o=>o.value===c.color)){const o=el('option','',c.color);o.value=c.color;o.dataset.extraColor='';colors.append(o);}set('course-color',c.color);}
    $('course-form-heading').textContent=c?'Edit Course':'Add a Course';$('save-course-button').textContent=c?'Save Changes':'Add Course';message($('course-message'));showDialog(courseDialog,'course-code');}
$('course-form').addEventListener('submit',async e=>{
    e.preventDefault();const old=ui.editingCourseCode,code=value('course-code').trim().toUpperCase(),name=value('course-name').trim(),color=value('course-color'),feedback=$('course-message');
    if(!code||!name){message(feedback,'Please complete all required fields.',true);return;}
    if(state.courses.some(c=>c.code!==old&&c.code.toLowerCase()===code.toLowerCase())){message(feedback,'A course with this code already exists.',true);return;}
    const ok=await commit(d=>{if(old){Object.assign(d.courses.find(c=>c.code===old),{code,name,color});d.assessments.forEach(a=>{if(a.course===old)a.course=code;});}else d.courses.push({code,name,color});},{feedback,dialog:courseDialog,success:'Course saved.'});
    if(ok){ui.expandedCourses.delete(old);ui.expandedCourses.add(code);if(ui.activeView==='courses')renderApp();}
});
function openTask(id=null){const t=id!==null?findTask(id):null;if(id!==null&&!t)return;ui.editingTaskId=t?.id??null;$('planned-task-form').reset();
    const options=$('planned-task-assessment');fillOptions(options,state.assessments,a=>a.course+' — '+a.title,a=>a.id,t?.assessmentId||state.assessments[0]?.id||'',state.assessments.length?'':'Add an assessment first');options.disabled=!state.assessments.length;
    $('planned-task-title').maxLength=Math.max(100,t?.title.length||0);set('planned-task-title',t?.title||'');set('planned-task-date',t?.plannedDate||(addFromPlanner?dateToISO(ui.calendarDate):todayISO()));set('planned-task-duration',t?.estimatedDuration||60);
    $('planned-task-heading').textContent=t?'Edit Study Task':'Add a Study Task';$('save-planned-task-button').textContent=t?'Save Changes':'Add Task';$('delete-planned-task-button').hidden=!t;
    message($('planned-task-message'),state.assessments.length?'':'Create an assessment before adding a study task.');showDialog(taskDialog,'planned-task-title');}
$('planned-task-form').addEventListener('submit',async e=>{
    e.preventDefault();const id=ui.editingTaskId,t=id===null?null:findTask(id),title=value('planned-task-title').trim(),assessmentId=value('planned-task-assessment'),plannedDate=value('planned-task-date'),estimatedDuration=Number(value('planned-task-duration')),feedback=$('planned-task-message');
    if(!title||!findAssessment(assessmentId)||!plannedDate||!Number.isInteger(estimatedDuration)||estimatedDuration<5||estimatedDuration>1440){message(feedback,'Enter a task, choose an assessment, and provide a duration from 5 to 1440 minutes.',true);return;}
    await commit(d=>{const fields={title,assessmentId,plannedDate,estimatedDuration};if(t)Object.assign(d.plannedTasks.find(x=>String(x.id)===String(id)),fields);else d.plannedTasks.push({id:newId('task-',d.plannedTasks),...fields,completed:false});},{feedback,dialog:taskDialog,success:'Study task saved.'});
});
$('delete-planned-task-button').addEventListener('click',()=>{const t=findTask(ui.editingTaskId);if(t)commit(d=>{d.plannedTasks=d.plannedTasks.filter(x=>String(x.id)!==String(t.id));},{feedback:$('planned-task-message'),dialog:taskDialog,success:'Study task deleted.'});});
function openPlan(id){const a=findAssessment(id);if(!a)return;const result=makeStudySuggestions(a,state.plannedTasks);if(result.error){message(status,result.error,true);return;}
    planAssessmentId=id;const list=$('study-plan-suggestions');list.replaceChildren();message($('study-plan-message'));
    result.suggestions.forEach((s,i)=>{const row=el('fieldset','suggestion-row'),legend=el('legend','',`Session ${i+1}`),check=el('input');check.type='checkbox';check.checked=true;const include=el('label','check-label','Include this session');include.prepend(check);row.append(legend,include);
        for(const [field,label,type,v] of [['title','Study task title','text',s.title],['plannedDate','Date','date',s.plannedDate],['estimatedDuration','Duration (minutes)','number',s.estimatedDuration]]){const l=el('label','form-field',label),input=el('input');input.type=type;input.value=v;input.dataset.field=field;if(field==='title')input.maxLength=200;if(field==='plannedDate'){input.min=todayISO();input.max=addDays(a.dueDate,-1);}if(field==='estimatedDuration'){input.min=5;input.max=1440;input.step=1;}l.append(input);row.append(l);}list.append(row);});
    showDialog(planDialog,'accept-study-plan');
}
$('accept-study-plan').addEventListener('click',async()=>{
    const a=findAssessment(planAssessmentId),feedback=$('study-plan-message');if(!a||a.completed){message(feedback,'Cannot apply a plan to a completed or missing assessment.',true);return;}
    const accepted=[];for(const row of $('study-plan-suggestions').children){if(!row.querySelector('input[type=checkbox]').checked)continue;const title=row.querySelector('[data-field=title]').value.trim(),plannedDate=row.querySelector('[data-field=plannedDate]').value,estimatedDuration=Number(row.querySelector('[data-field=estimatedDuration]').value);
        if(!title||title.length>200||!plannedDate||plannedDate<todayISO()||plannedDate>=a.dueDate||!Number.isInteger(estimatedDuration)||estimatedDuration<5||estimatedDuration>1440){message(feedback,'Check each selected task: title, date before deadline, and duration from 5 to 1440 minutes are required.',true);return;}accepted.push({title,plannedDate,estimatedDuration,assessmentId:a.id,completed:false});}
    if(!accepted.length){message(feedback,'Select at least one study session to add.',true);return;}
    const count=state.plannedTasks.filter(t=>t.assessmentId===a.id&&!t.completed).length;
    if(count&&!confirm(`This will replace ${count} unfinished study task(s) for this assessment, including manually created tasks. Completed tasks will be preserved. Continue?`))return;
    await commit(d=>{d.plannedTasks=d.plannedTasks.filter(t=>t.assessmentId!==a.id||t.completed);for(const t of accepted)d.plannedTasks.push({id:newId('task-',d.plannedTasks),...t});},{feedback,dialog:planDialog,success:`${accepted.length} study task(s) added to your calendar.`});
});
function openAdd(planner=false){addFromPlanner=planner;showDialog(choiceDialog,'choose-assessment');}
$('open-add-menu').addEventListener('click',()=>openAdd(ui.activeView==='planner'));
$('choose-assessment').addEventListener('click',()=>{const origin=returnFocus;choiceDialog.close();openAssessment();returnFocus=origin;});
$('choose-study-task').addEventListener('click',()=>{const origin=returnFocus;choiceDialog.close();openTask();returnFocus=origin;});
root.addEventListener('click',async e=>{
    const b=e.target.closest('button[data-action]');if(!b)return;const {action,id}=b.dataset;
    if(['previous','next','calendar-today','week','month'].includes(action)){
        if(action==='week'||action==='month')ui.calendarView=action;
        else if(action==='calendar-today')ui.calendarDate=parseLocalDate(todayISO());
        else{const delta=action==='next'?1:-1;if(ui.calendarView==='month')ui.calendarDate.setMonth(ui.calendarDate.getMonth()+delta,1);else ui.calendarDate.setDate(ui.calendarDate.getDate()+delta*7);}
        renderCalendarOnly(root);restoreKey({action,id});return;
    }
    if(!ui.loaded||ui.saving)return;
    const a=findAssessment(id),t=findTask(id);
    switch(action){
        case 'add-planner':openAdd(true);break;
        case 'add-course':openCourse();break;
        case 'edit-course':openCourse(id);break;
        case 'add-assessment':openAssessment(null,id);break;
        case 'edit-assessment':openAssessment(id);break;
        case 'edit-task':openTask(id);break;
        case 'focus-task':if(ui.activeView==='today')focusSession.open(id,b);break;
        case 'suggest':openPlan(id);break;
        case 'delete-course':{
            const count=state.assessments.filter(a=>a.course===id).length;if(count){message(status,`This course has ${count} assessment(s). Reassign or delete them before deleting the course.`,true);return;}
            if(confirm(`Delete the course ${id}?`))await commit(d=>{d.courses=d.courses.filter(c=>c.code!==id);},{success:'Course deleted.'});break;}
        case 'delete-assessment':if(a&&confirm(`Delete “${a.title}” and all its linked study tasks?`))await commit(d=>{d.assessments=d.assessments.filter(x=>x.id!==id);d.plannedTasks=d.plannedTasks.filter(x=>x.assessmentId!==id);},{success:'Assessment deleted.'});break;
        case 'toggle-assessment':if(a){const done=!a.completed,count=state.plannedTasks.filter(t=>t.assessmentId===id&&!t.completed).length;
            if(done&&count&&!confirm(`Completing this assessment will remove ${count} unfinished study task(s). Completed tasks will be preserved. Undo will not restore removed tasks. Continue?`))return;
            await commit(d=>{d.assessments.find(x=>x.id===id).completed=done;if(done)d.plannedTasks=d.plannedTasks.filter(x=>x.assessmentId!==id||x.completed);},{success:done?'Assessment completed.':'Assessment reopened.'});}break;
        case 'toggle-task':if(t)await saveTaskCompletion(id,!t.completed);break;
    }
});
initialize();
