// Offline Chrome/Edge check of the real frontend with mocked API responses.
import assert from 'node:assert/strict';

const [executable] = Deno.args;
if (!executable) throw new Error('Pass the path to Chrome or Edge.');
const profile = await Deno.makeTempDir({ prefix: 'pace-browser-' });
const browser = new Deno.Command(executable, { args: [
    '--headless', '--no-first-run', '--disable-background-networking',
    `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'
], stdout: 'null', stderr: 'null' }).spawn();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
    let port, startupError;
    for (let i = 0; i < 100 && !port; i++) {
        try { port = (await Deno.readTextFile(`${profile}/DevToolsActivePort`)).match(/^\d+/)?.[0]; }
        catch (error) { startupError = error; }
        if (!port) await sleep(50);
    }
    assert.ok(port, `Browser did not start its DevTools endpoint: ${startupError ?? 'missing port'}`);
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        socket.addEventListener('open', resolve, { once: true });
        socket.addEventListener('error', reject, { once: true });
    });

    const pending = new Map(), exceptions = [], confirmations = [], answers = [];
    let commandId = 0;
    function send(method, params = {}) {
        const id = ++commandId;
        return new Promise((resolve, reject) => {
            pending.set(id, { resolve, reject });
            socket.send(JSON.stringify({ id, method, params }));
        });
    }
    socket.addEventListener('message', ({ data }) => {
        const { id, method, params, result, error } = JSON.parse(data);
        if (pending.has(id)) {
            const { resolve, reject } = pending.get(id);
            pending.delete(id);
            if (error) reject(new Error(error.message)); else resolve(result);
        }
        if (method === 'Runtime.exceptionThrown') exceptions.push(params.exceptionDetails);
        if (method === 'Page.javascriptDialogOpening') {
            confirmations.push(params.message);
            send('Page.handleJavaScriptDialog', { accept: answers.shift() ?? false });
        }
    });
    async function evaluate(expression) {
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
    }
    const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
    const text = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).textContent`);
    const isOpen = () => evaluate(`document.querySelector('#focus-dialog').open`);
    const active = () => evaluate('document.activeElement.id');
    async function key(key, code, virtualKey) {
        const params = { key, code, windowsVirtualKeyCode: virtualKey };
        const down = key === 'Enter' ? { type: 'keyDown', text: '\r', unmodifiedText: '\r' } : { type: 'rawKeyDown' };
        await send('Input.dispatchKeyEvent', { ...params, ...down });
        await send('Input.dispatchKeyEvent', { ...params, type: 'keyUp' });
    }
    async function mouse(x, y, releaseX = x, releaseY = y) {
        const params = { button: 'left', clickCount: 1 };
        await send('Input.dispatchMouseEvent', { ...params, x, y, type: 'mousePressed' });
        await send('Input.dispatchMouseEvent', { ...params, x: releaseX, y: releaseY, type: 'mouseReleased' });
    }
    async function viewport(width, height) {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    }
    const root = new URL('../', import.meta.url);
    const read = path => Deno.readTextFile(new URL(path, root));
    const moduleCache = new Map();
    async function moduleUrl(name) {
        if (!moduleCache.has(name)) {
            let source = await read(`static/js/${name}`);
            for (const match of source.matchAll(/from ['"]\.\/([^'"]+)['"]/g)) {
                source = source.replace(match[0], `from '${await moduleUrl(match[1])}'`);
            }
            moduleCache.set(name, 'data:text/javascript;base64,' + btoa(String.fromCharCode(...new TextEncoder().encode(source))));
        }
        return moduleCache.get(name);
    }
    await send('Page.enable');
    await send('Runtime.enable');
    await viewport(1440, 900);
    const css = await read('static/css/styles.css');
    const html = (await read('templates/index.html'))
        .replace(/<link rel="stylesheet"[^>]+>/, () => `<style>${css}</style>`)
        .replace(/<script type="module"[^>]+><\/script>/, '')
        .replaceAll('{{ csrf_token }}', 'test-csrf');
    await evaluate(`document.open(); document.write(${JSON.stringify(html)}); document.close(); true`);
    await evaluate(`{
        const realNow = performance.now.bind(performance);
        let time = 1234, realStart = null;
        Object.defineProperty(performance, 'now', { value: () => time + (realStart === null ? 0 : realNow() - realStart) });
        window.useRealTime = () => { realStart = realNow(); };
        const intervals = new Set();
        const set = window.setInterval, clear = window.clearInterval;
        window.setInterval = (...args) => { const id = set(...args); intervals.add(id); return id; };
        window.clearInterval = id => { intervals.delete(id); clear(id); };
        window.intervalCount = () => intervals.size;
        window.advance = ms => { time += ms; document.dispatchEvent(new Event('visibilitychange')); };
    }`);
    const advance = ms => evaluate(`advance(${ms})`);
    const intervals = () => evaluate('intervalCount()');

    async function waitFor(expression) {
        for (let i = 0; i < 100; i++) {
            if (await evaluate(expression)) return;
            await sleep(20);
        }
        assert.fail(`Timed out waiting for ${expression}`);
    }
    await evaluate(`(async () => {
        const {todayISO,addDays} = await import('${await moduleUrl('planning.js')}');
        const today=todayISO();
        window.store={
            courses:[{code:'TEST 100',name:'Test course',color:'#2563eb'}],
            assessments:[{id:'exam',course:'TEST 100',title:'Exam',dueDate:addDays(today,7),priority:'medium',estimatedWorkloadMinutes:240,completed:false}],
            plannedTasks:[
                {id:0,title:'Draft project',assessmentId:'exam',plannedDate:today,estimatedDuration:35,completed:false},
                {id:'past',title:'Past reading',assessmentId:'exam',plannedDate:addDays(today,-1),estimatedDuration:50,completed:false},
                {id:'done',title:'Finished reading',assessmentId:'exam',plannedDate:today,estimatedDuration:15,completed:true}
            ]
        };
        window.puts=[];
        window.failure=0;
        window.holdSave=false;
        window.fetch=async (path, options) => {
            if (path !== '/api/data') throw new Error('Unexpected request: '+path);
            if (!options) return Response.json(store);
            if (options.method !== 'PUT' || options.headers['X-CSRF-Token'] !== 'test-csrf') throw new Error('Unexpected save request');
            const draft=JSON.parse(options.body);
            puts.push(draft);
            if (holdSave) await new Promise(resolve => { window.releaseSave=resolve; });
            if (failure) return Response.json({error:'Save failed'},{status:failure});
            window.store=draft;
            return Response.json({success:true,data:store});
        };
        await import('${await moduleUrl('main.js')}');
        window.academicState=(await import('${await moduleUrl('state.js')}')).state;
    })()`);
    const focusFor = id => `button[data-action="focus-task"][data-id="${id}"]`;
    await waitFor(`document.querySelector('${focusFor(0)}')`);
    assert.equal(await evaluate(`Boolean(document.querySelector('${focusFor('done')}'))`), false);
    assert.equal(await evaluate(`Boolean(document.querySelector('${focusFor('past')}'))`), true);
    await click(focusFor(0));
    assert.equal(await active(), 'focus-heading');
    assert.equal(await text('#focus-task-title'), 'Draft project');
    assert.equal(await text('#focus-task-detail'), 'TEST 100 · 35 min estimated');
    assert.equal(await text('#focus-countdown'), '25:00');
    await key('Tab', 'Tab', 9);
    assert.equal(await active(), 'close-focus');
    await click('[data-duration="long"]');
    assert.equal(await text('#focus-countdown'), '50:00');
    await click('#focus-task-duration');
    await evaluate(`document.querySelector('#focus-task-duration').focus()`);
    await key('Tab', 'Tab', 9);
    assert.equal(await active(), 'focus-toggle');
    await key('Enter', 'Enter', 13);
    assert.equal(await intervals(), 1);
    assert.equal(await evaluate(`document.querySelector('#focus-countdown').getAttribute('aria-live')`), 'off');
    await evaluate(`{
        window.statusChanges=0;
        new MutationObserver(records=>window.statusChanges+=records.length).observe(document.querySelector('#focus-status'),{childList:true});
    }`);
    await click(focusFor('past'));
    assert.equal(await text('#focus-task-title'), 'Draft project');
    await advance(61001);
    assert.equal(await text('#focus-countdown'), '33:59');
    assert.equal(await evaluate('statusChanges'), 0);
    await click('#focus-toggle');
    assert.equal(await intervals(), 0);
    await advance(600000);
    assert.equal(await text('#focus-countdown'), '33:59');
    await click('#focus-toggle');
    await key('Escape', 'Escape', 27);
    assert.equal(await isOpen(), true);
    assert.equal(confirmations.length, 1);
    await advance(35 * 60000 - 61001);
    assert.equal(await text('#focus-countdown'), '00:00');
    assert.equal(await text('#focus-status'), 'Focus interval complete.');
    assert.equal(await active(), 'focus-continue');
    assert.equal(await intervals(), 0);
    assert.equal(await evaluate('puts.length'), 0);
    assert.equal(await text('#focus-break'), 'Take a 5-minute break');
    for (let cycle = 0; cycle < 2; cycle++) {
        await click('#focus-break');
        assert.equal(await text('#focus-mode'), '5-minute break');
        assert.equal(await text('#focus-countdown'), '05:00');
        assert.equal(await intervals(), 1);
        await advance(1000);
        await click('#focus-break'); // Ignore a repeated or stale break action.
        assert.equal(await text('#focus-countdown'), '04:59');
        assert.equal(await intervals(), 1);
        await advance(299000);
        assert.equal(await text('#focus-status'), 'Break complete.');
        assert.equal(await intervals(), 0);
        assert.equal(await text('#focus-task-title'), 'Draft project');
        assert.equal(await evaluate('puts.length'), 0);
        await click('#focus-continue');
        assert.equal(await text('#focus-mode'), 'Focus interval');
        assert.equal(await text('#focus-countdown'), '35:00');
        assert.equal(await intervals(), 0);
        await click('#focus-toggle');
        await advance(35 * 60000);
    }
    await click('#focus-complete-task'); // confirmation rejected
    assert.equal(await evaluate('puts.length'), 0);
    await evaluate('window.failure=500');
    answers.push(true);
    await click('#focus-complete-task');
    await waitFor(`document.querySelector('#focus-message').textContent==='Save failed'`);
    assert.equal(await isOpen(), true);
    assert.equal(await evaluate('store.plannedTasks[0].completed'), false);
    await evaluate('window.failure=401');
    answers.push(true);
    await click('#focus-complete-task');
    await waitFor(`document.querySelector('#focus-message a')?.getAttribute('href')==='/auth'`);
    assert.equal(await isOpen(), true);
    assert.equal(await evaluate('academicState.plannedTasks[0].completed'), false);
    await evaluate('window.failure=0; window.holdSave=true');
    answers.push(true);
    await click('#focus-complete-task');
    await waitFor(`typeof window.releaseSave==='function'`);
    const putCount = await evaluate('puts.length');
    const confirmCount = confirmations.length;
    await click('#focus-complete-task');
    await key('Escape', 'Escape', 27);
    assert.equal(await isOpen(), true, 'Escape must not close a dialog while completion is saving');
    assert.equal(confirmations.length, confirmCount);
    assert.equal(await evaluate('puts.length'), putCount);
    assert.equal(await evaluate('academicState.plannedTasks[0].completed'), false);
    await evaluate('window.holdSave=false; releaseSave()');
    await waitFor(`document.activeElement.dataset.action==='toggle-task'&&document.activeElement.dataset.id==='0'`);
    assert.equal(await isOpen(), false);
    assert.equal(await evaluate('store.plannedTasks[0].completed'), true);
    assert.equal(await evaluate('store.plannedTasks[1].completed || store.assessments[0].completed'), false);
    assert.equal(await evaluate('store.plannedTasks[0].estimatedDuration'), 35);
    await click('button[data-action="toggle-task"][data-id="0"]');
    await waitFor(`document.querySelector('${focusFor(0)}')`);
    assert.equal(await evaluate('store.plannedTasks[0].completed'), false);
    await click(focusFor('past'));
    assert.equal(await text('#focus-task-title'), 'Past reading');
    for (const [width, height] of [[320, 420], [375, 640], [768, 640], [1440, 900]]) {
        await viewport(width, height);
        assert.equal(await evaluate(`(() => { const d = document.querySelector('#focus-dialog'); const r = d.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && d.scrollWidth <= d.clientWidth && document.documentElement.scrollWidth <= innerWidth; })()`), true, `dialog overflow at ${width}x${height}`);
    }
    const [insideX, insideY] = await evaluate(`(() => { const r=document.querySelector('#focus-dialog').getBoundingClientRect(); return [r.left+5,r.top+5]; })()`);
    await mouse(insideX, insideY, 5, 5);
    assert.equal(await isOpen(), true);
    await mouse(5, 5);
    assert.equal(await isOpen(), false);
    await waitFor(`document.activeElement.matches('${focusFor('past')}')`);
    assert.equal(await intervals(), 0);
    await click(focusFor('past'));
    await click('#focus-toggle');
    await advance(25 * 60000);
    await click('#focus-end');
    await waitFor(`document.activeElement.matches('${focusFor('past')}')`);
    assert.equal(await isOpen(), false);
    assert.equal(await evaluate('store.plannedTasks[1].completed'), false);

    // Closing, resetting and changing views must not leak intervals or the task association.
    await click(focusFor('past'));
    await click('#focus-toggle');
    await advance(59000);
    await click('#focus-reset'); // reject reset
    assert.equal(await text('#focus-countdown'), '24:01');
    answers.push(true);
    await click('#focus-reset');
    assert.equal(await text('#focus-countdown'), '25:00');
    assert.equal(await intervals(), 0);
    await click('#focus-toggle');
    await mouse(5, 5); // reject abandonment from backdrop
    assert.equal(await isOpen(), true);
    assert.equal(await intervals(), 1);
    await click('#focus-toggle');
    assert.equal(await intervals(), 0);
    await evaluate(`location.hash='#planner'`);
    await waitFor(`document.querySelector('#view-heading').textContent==='Planner'`);
    assert.equal(await isOpen(), true);
    await evaluate(`location.hash='#today'`);
    await waitFor(`document.querySelector('${focusFor('past')}')`);
    answers.push(true);
    await key('Escape', 'Escape', 27);
    await waitFor(`document.activeElement.matches('${focusFor('past')}')`);
    assert.equal(await isOpen(), false);
    assert.equal(await intervals(), 0);

    // Model a task disappearing or becoming completed while the dialog holds its ID.
    const beforeStale = await evaluate('puts.length');
    for (const change of [
        `academicState.plannedTasks=academicState.plannedTasks.filter(task=>task.id!=='past')`,
        `academicState.plannedTasks.find(task=>task.id==='past').completed=true`
    ]) {
        await click(focusFor('past'));
        await click('#focus-toggle');
        await evaluate(change);
        await advance(25 * 60000 + 1000);
        assert.match(await text('#focus-status'), /missing or already complete/);
        for (const id of ['focus-complete-task', 'focus-break', 'focus-continue']) {
            assert.equal(await evaluate(`document.getElementById('${id}').disabled`), true);
            await click('#' + id);
        }
        await click('#focus-end');
        await waitFor(`document.activeElement.matches('${focusFor('past')}')`);
        await click(focusFor('past'));
        assert.equal(await isOpen(), false);
        assert.equal(await intervals(), 0);
        await evaluate('academicState.plannedTasks=structuredClone(store.plannedTasks)');
    }
    assert.equal(await evaluate('puts.length'), beforeStale);

    // Use the real monotonic clock while another tab is foregrounded and this one is suspended.
    await click(focusFor(0));
    await evaluate(`useRealTime(); window.startedAt=performance.now(); document.querySelector('#focus-toggle').click()`);
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    await send('Target.activateTarget', { targetId });
    await waitFor('document.hidden');
    await send('Page.setWebLifecycleState', { state: 'frozen' });
    await sleep(1300);
    await send('Page.setWebLifecycleState', { state: 'active' });
    await send('Page.bringToFront');
    await send('Target.closeTarget', { targetId });
    await waitFor(`!document.hidden && document.querySelector('#focus-countdown').textContent!=='25:00'`);
    const [countdownSeconds, expectedSeconds] = await evaluate(`(() => {
        const [minutes, seconds]=document.querySelector('#focus-countdown').textContent.split(':').map(Number);
        return [minutes*60+seconds, Math.ceil((1500000-(performance.now()-startedAt))/1000)];
    })()`);
    assert.ok(Math.abs(countdownSeconds - expectedSeconds) <= 1);
    assert.equal(await intervals(), 1);
    await advance(25 * 60000);
    await click('#close-focus');
    await waitFor(`document.activeElement.matches('${focusFor(0)}')`);
    assert.equal(await intervals(), 0);

    // Existing assessment completion still preserves completed tasks and removes unfinished ones.
    await evaluate(`location.hash='#courses'`);
    await waitFor(`document.querySelector('.course-disclosure')`);
    await click('.course-disclosure > summary');
    answers.push(true);
    await click('button[data-action="toggle-assessment"][data-id="exam"]');
    await waitFor('store.assessments[0].completed');
    assert.deepEqual(await evaluate('store.plannedTasks.map(task=>task.id)'), ['done']);
    await click('button[data-action="toggle-assessment"][data-id="exam"]');
    await waitFor('!store.assessments[0].completed');
    assert.deepEqual(await evaluate('store.plannedTasks.map(task=>task.id)'), ['done']);
    assert.deepEqual(exceptions, []);
    console.log('PASS: Chromium Focus timing (including suspend/resume), keyboard/backdrop and responsive layout');
    console.log('PASS: task association, stale tasks, break cycles, navigation/focus restoration, save locking/401/500 and academic completion');
} finally {
    socket?.close();
    try { browser.kill(); } catch (error) { if (!(error instanceof Deno.errors.NotFound)) throw error; }
    await browser.status;
    for (let i = 0; i < 20; i++) {
        try { await Deno.remove(profile, { recursive: true }); break; }
        catch (error) { if (i === 19) console.warn(`Temporary browser profile could not be removed: ${error.message}`); else await sleep(100); }
    }
}
