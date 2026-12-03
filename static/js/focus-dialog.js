import {createFocusTimer,FOCUS_PRESETS,formatRemainingTime} from './focus.js';

export function createFocusDialog(dialog,{getTask,describeTask,isSaving,completeTask,restoreFocus}) {
    const $=id=>dialog.querySelector(`#${id}`);
    const timer=createFocusTimer();
    const heading=$('focus-heading'), countdown=$('focus-countdown'), feedback=$('focus-status');
    const durations=$('focus-durations'), taskDuration=$('focus-task-duration');
    const toggle=$('focus-toggle'), reset=$('focus-reset'), close=$('close-focus');
    const result=$('focus-result'), continueButton=$('focus-continue'), completeButton=$('focus-complete-task');
    const message=$('focus-message');
    const presets={...FOCUS_PRESETS};
    let selected='short', updateId=null, taskId=null, opener=null;
    const controls={idle:'Start',running:'Pause',paused:'Resume'};
    const statuses={idle:'Ready to focus.',running:'Focus interval running.',paused:'Focus interval paused.',completed:'Focus interval complete.'};

    function availableTask(id=taskId) {
        const task=getTask(id);
        return task&&!task.completed?task:null;
    }
    const canInteract=()=>dialog.open&&!isSaving();

    function stopUpdates() {
        if(updateId!==null)clearInterval(updateId);
        updateId=null;
    }
    function render() {
        if(!dialog.open){stopUpdates();return;}
        const {status,remainingMs}=timer.getSnapshot();
        const time=formatRemainingTime(remainingMs);
        if(countdown.textContent!==time)countdown.textContent=time;
        const available=Boolean(availableTask());
        const label=statuses[status]+(available?'':' This study task is missing or already complete.');
        if(feedback.textContent!==label)feedback.textContent=label;
        durations.disabled=!available||status==='running'||status==='paused';
        for(const button of durations.querySelectorAll('button')){
            const pressed=String(button.dataset.duration===selected);
            if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
        }
        const finished=status==='completed';
        result.hidden=!finished;
        if(!isSaving()){
            completeButton.disabled=!available;
            continueButton.disabled=!available;
            toggle.disabled=!available&&status==='idle';
        }
        if(finished&&document.activeElement===toggle)(available?continueButton:close).focus();
        toggle.hidden=finished;
        if(!finished&&toggle.textContent!==controls[status])toggle.textContent=controls[status];
        if(status==='running'){
            if(updateId===null)updateId=setInterval(render,250);
        }else stopUpdates();
    }
    function requestClose() {
        if(!canInteract())return;
        const {status}=timer.getSnapshot();
        if((status==='running'||status==='paused')&&!confirm('End this focus session? Your timer progress will be lost.')){render();return;}
        stopUpdates();
        dialog.close();
    }
    function open(id,trigger) {
        if(dialog.open||isSaving())return false;
        const task=availableTask(id);
        if(!task)return false;
        taskId=task.id;
        opener=trigger;
        const {estimatedDuration}=task;
        const hasDuration=Number.isInteger(estimatedDuration)&&estimatedDuration>=5&&estimatedDuration<=1440;
        presets.task=hasDuration?estimatedDuration:null;
        taskDuration.hidden=!hasDuration;
        if(hasDuration)taskDuration.textContent=`Full task · ${estimatedDuration} min`;
        $('focus-task-title').textContent=task.title;
        $('focus-task-detail').textContent=describeTask(task);
        $('focus-task').hidden=false;
        clearMessage();
        selected='short';
        timer.reset(presets[selected]);
        dialog.showModal();
        render();
        heading.focus();
        return true;
    }

    function clearMessage() {
        message.textContent='';
        message.hidden=true;
    }

    durations.addEventListener('click',event=>{
        const button=event.target.closest('button[data-duration]');
        if(!canInteract()||!button||button.hidden||!presets[button.dataset.duration])return;
        if(!availableTask()||durations.disabled){render();return;}
        clearMessage();
        selected=button.dataset.duration;
        timer.reset(presets[selected]);
        render();
    });
    toggle.addEventListener('click',()=>{
        if(!canInteract())return;
        const {status}=timer.getSnapshot();
        if(status==='idle'&&availableTask())timer.start();
        if(status==='running')timer.pause();
        if(status==='paused')timer.resume();
        render();
    });
    reset.addEventListener('click',()=>{
        if(!canInteract())return;
        const {status}=timer.getSnapshot();
        if((status==='running'||status==='paused')&&!confirm('Reset this interval? Your timer progress will be lost.')){render();return;}
        clearMessage();
        timer.reset();
        render();
    });
    continueButton.addEventListener('click',()=>{
        if(!canInteract()||timer.getSnapshot().status!=='completed')return;
        if(!availableTask()){render();close.focus();return;}
        clearMessage();
        timer.reset();
        render();
        toggle.focus();
    });
    completeButton.addEventListener('click',async()=>{
        if(!canInteract()||timer.getSnapshot().status!=='completed')return;
        if(!availableTask()){render();close.focus();return;}
        if(!confirm('Mark this study task complete?'))return;
        const saved=await completeTask(taskId);
        if(!saved&&dialog.open){
            render();
            if(!dialog.contains(document.activeElement))(completeButton.disabled?close:completeButton).focus();
        }
    });
    close.addEventListener('click',requestClose);
    dialog.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
    dialog.addEventListener('click',event=>{
        if(event.target!==dialog)return;
        const rect=dialog.getBoundingClientRect();
        if(event.clientX<rect.left||event.clientX>=rect.right||event.clientY<rect.top||event.clientY>=rect.bottom)requestClose();
    });
    dialog.addEventListener('close',()=>{
        if(dialog.open)return;
        stopUpdates();
        restoreFocus(opener,taskId);
        taskId=null;
        opener=null;
    });
    document.addEventListener('visibilitychange',()=>{if(dialog.open)render();});

    return {open};
}
