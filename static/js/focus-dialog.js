import {createFocusTimer,FOCUS_PRESETS,BREAK_DURATION_MINUTES,formatRemainingTime} from './focus.js';

export function createFocusDialog(dialog,{getTask,describeTask,isSaving,completeTask,restoreFocus}) {
    const $=id=>dialog.querySelector(`#${id}`);
    const timer=createFocusTimer();
    const heading=$('focus-heading'), clock=$('focus-clock'), modeLabel=$('focus-mode');
    const countdown=$('focus-countdown'), feedback=$('focus-status');
    const durations=$('focus-durations'), taskDuration=$('focus-task-duration');
    const toggle=$('focus-toggle'), reset=$('focus-reset'), close=$('close-focus');
    const timerActions=$('focus-timer-actions'), result=$('focus-result');
    const continueButton=$('focus-continue'), completeButton=$('focus-complete-task');
    const breakButton=$('focus-break'), endButton=$('focus-end');
    const message=$('focus-message');
    const presets={...FOCUS_PRESETS};
    let selected='short', mode='focus', updateId=null, taskId=null, opener=null, backdropPressed=false;
    const controls={idle:'Start',running:'Pause',paused:'Resume'};
    const statuses={
        focus:{idle:'Ready to focus.',running:'Focus interval running.',paused:'Focus interval paused.',completed:'Focus interval complete.'},
        break:{idle:'Ready for a break.',running:'Break running.',paused:'Break paused.',completed:'Break complete.'}
    };
    breakButton.textContent=`Take a ${BREAK_DURATION_MINUTES}-minute break`;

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
        const label=statuses[mode][status]+(available?'':' This study task is missing or already complete.');
        if(feedback.textContent!==label)feedback.textContent=label;
        if(clock.dataset.mode!==mode){
            clock.dataset.mode=mode;
            modeLabel.textContent=mode==='focus'?'Focus interval':`${BREAK_DURATION_MINUTES}-minute break`;
        }
        const finished=status==='completed';
        durations.hidden=mode==='break'||finished;
        durations.disabled=durations.hidden||!available||status==='running'||status==='paused';
        for(const button of durations.querySelectorAll('button')){
            const pressed=String(button.dataset.duration===selected);
            if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
        }
        result.hidden=!finished;
        breakButton.hidden=mode==='break';
        if(!isSaving()){
            completeButton.disabled=!available;
            continueButton.disabled=!available;
            breakButton.disabled=!available;
            toggle.disabled=!available&&status==='idle';
        }
        if(finished&&timerActions.contains(document.activeElement))(available?continueButton:endButton).focus();
        timerActions.hidden=finished;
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
        mode='focus';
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
        if(status==='completed'){render();return;}
        if((status==='running'||status==='paused')&&!confirm('Reset this interval? Your timer progress will be lost.')){render();return;}
        clearMessage();
        timer.reset();
        render();
    });
    continueButton.addEventListener('click',()=>{
        if(!canInteract()||timer.getSnapshot().status!=='completed')return;
        if(!availableTask()){render();endButton.focus();return;}
        clearMessage();
        mode='focus';
        timer.reset(presets[selected]);
        render();
        toggle.focus();
    });
    breakButton.addEventListener('click',()=>{
        if(!canInteract()||mode!=='focus'||timer.getSnapshot().status!=='completed')return;
        if(!availableTask()){render();endButton.focus();return;}
        clearMessage();
        mode='break';
        timer.reset(BREAK_DURATION_MINUTES);
        timer.start();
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
    endButton.addEventListener('click',requestClose);
    // Some browser close requests cannot be canceled. Route Escape through
    // the same explicit confirmation path as the close and backdrop controls.
    document.addEventListener('keydown',event=>{
        if(!dialog.open||event.key!=='Escape'||event.defaultPrevented)return;
        event.preventDefault();
        if(!event.repeat)requestClose();
    });
    dialog.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
    function isBackdrop(event) {
        if(event.target!==dialog)return false;
        const rect=dialog.getBoundingClientRect();
        return event.clientX<rect.left||event.clientX>=rect.right||event.clientY<rect.top||event.clientY>=rect.bottom;
    }
    dialog.addEventListener('pointerdown',event=>{backdropPressed=isBackdrop(event);});
    dialog.addEventListener('click',event=>{
        const dismiss=backdropPressed&&isBackdrop(event);
        backdropPressed=false;
        if(dismiss)requestClose();
    });
    dialog.addEventListener('close',()=>{
        if(dialog.open||taskId===null)return;
        stopUpdates();
        timer.reset();
        backdropPressed=false;
        const previousTaskId=taskId, previousOpener=opener;
        taskId=null;
        opener=null;
        restoreFocus(previousOpener,previousTaskId);
    });
    document.addEventListener('visibilitychange',()=>{if(dialog.open)render();});

    return {open};
}
