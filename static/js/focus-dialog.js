import {createFocusTimer,FOCUS_PRESETS,formatRemainingTime} from './focus.js';

export function createFocusDialog(dialog) {
    const $=id=>dialog.querySelector(`#${id}`);
    const timer=createFocusTimer();
    const heading=$('focus-heading'), countdown=$('focus-countdown'), feedback=$('focus-status');
    const durations=$('focus-durations'), taskDuration=$('focus-task-duration');
    const toggle=$('focus-toggle'), reset=$('focus-reset');
    const presets={...FOCUS_PRESETS};
    let selected='short', updateId=null;
    const controls={idle:'Start',running:'Pause',paused:'Resume'};
    const statuses={idle:'Ready to focus.',running:'Focus interval running.',paused:'Focus interval paused.',completed:'Focus interval complete.'};

    function stopUpdates() {
        if(updateId!==null)clearInterval(updateId);
        updateId=null;
    }
    function render() {
        if(!dialog.open){stopUpdates();return;}
        const {status,remainingMs}=timer.getSnapshot();
        const time=formatRemainingTime(remainingMs);
        if(countdown.textContent!==time)countdown.textContent=time;
        if(feedback.textContent!==statuses[status])feedback.textContent=statuses[status];
        durations.disabled=status==='running'||status==='paused';
        for(const button of durations.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.duration===selected));
        if(status==='completed'&&document.activeElement===toggle)reset.focus();
        toggle.hidden=status==='completed';
        if(!toggle.hidden&&toggle.textContent!==controls[status])toggle.textContent=controls[status];
        if(status==='running'){
            if(updateId===null)updateId=setInterval(render,250);
        }else stopUpdates();
    }
    function requestClose() {
        if(!dialog.open)return;
        const {status}=timer.getSnapshot();
        if((status==='running'||status==='paused')&&!confirm('End this focus session? Your timer progress will be lost.')){render();return;}
        stopUpdates();
        dialog.close();
    }
    function open({title='',detail='',estimatedDuration}={}) {
        if(dialog.open)return false;
        const hasDuration=Number.isInteger(estimatedDuration)&&estimatedDuration>0&&estimatedDuration<=1440;
        presets.task=hasDuration?estimatedDuration:null;
        taskDuration.hidden=!hasDuration;
        if(hasDuration)taskDuration.textContent=`Full task · ${estimatedDuration} min`;
        $('focus-task-title').textContent=title;
        $('focus-task-detail').textContent=detail;
        $('focus-task').hidden=!title;
        selected='short';
        timer.reset(presets[selected]);
        dialog.showModal();
        render();
        heading.focus();
        return true;
    }

    durations.addEventListener('click',event=>{
        const button=event.target.closest('button[data-duration]');
        if(!dialog.open||durations.disabled||!button||button.hidden||!presets[button.dataset.duration])return;
        selected=button.dataset.duration;
        timer.reset(presets[selected]);
        render();
    });
    toggle.addEventListener('click',()=>{
        if(!dialog.open)return;
        const {status}=timer.getSnapshot();
        if(status==='idle')timer.start();
        if(status==='running')timer.pause();
        if(status==='paused')timer.resume();
        render();
    });
    reset.addEventListener('click',()=>{
        if(!dialog.open)return;
        const {status}=timer.getSnapshot();
        if((status==='running'||status==='paused')&&!confirm('Reset this interval? Your timer progress will be lost.')){render();return;}
        timer.reset();
        render();
    });
    $('close-focus').addEventListener('click',requestClose);
    dialog.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
    dialog.addEventListener('click',event=>{
        if(event.target!==dialog)return;
        const rect=dialog.getBoundingClientRect();
        if(event.clientX<rect.left||event.clientX>=rect.right||event.clientY<rect.top||event.clientY>=rect.bottom)requestClose();
    });
    dialog.addEventListener('close',()=>{if(!dialog.open)stopUpdates();});
    document.addEventListener('visibilitychange',()=>{if(dialog.open)render();});

    return {open};
}
