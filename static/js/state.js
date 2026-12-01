// The three server collections are the only academic data source.
export const state = { courses: [], assessments: [], plannedTasks: [] };
export const ui = { activeView: 'today', calendarView: 'week', calendarDate: new Date(),
    searchQuery: '', expandedCourses: new Set(), expandedAssessments: new Set(),
    expandedPlanner: new Set(), summaryOpen: false, loaded: false, saving: false,
    editingAssessmentId: null, editingCourseCode: null, editingTaskId: null };
export const findAssessment = id => state.assessments.find(a => a.id === id);
export const findTask = id => state.plannedTasks.find(t => String(t.id) === String(id));
export const findCourse = code => state.courses.find(c => c.code === code);
const copy = data => JSON.parse(JSON.stringify(data));
function install(data) {
    for (const key of ['courses', 'assessments', 'plannedTasks']) {
        if (!Array.isArray(data[key])) throw new Error('Saved data has an unexpected format.');
    }
    for (const key of Object.keys(state)) state[key] = data[key];
}
async function request(options) {
    const response = await fetch('/api/data', options);
    if (response.status === 401) throw new Error('Your session has expired. Sign in again before making changes.');
    let body;
    try { body = await response.json(); }
    catch { throw new Error('The server returned an unreadable response. Refresh before retrying.'); }
    if (!response.ok) throw new Error(body.error || 'Could not access saved data.');
    return body;
}
export async function loadData() {
    ui.loaded = false;
    install(await request());
    ui.loaded = true;
}
// Save a candidate snapshot before committing it to visible state. Never save after a failed load.
export async function mutate(change) {
    if (!ui.loaded || ui.saving) throw new Error('Data is not ready for another change.');
    ui.saving = true;
    try {
        const candidate = copy(state);
        change(candidate);
        const result = await request({ method: 'PUT', headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content
        }, body: JSON.stringify(candidate) });
        if (!result.success || !result.data) throw new Error('Save could not be confirmed. Refresh before retrying.');
        install(result.data);
    } finally { ui.saving = false; }
}
// IDs remain compatible with the existing string/integer server contract.
export function newId(prefix, records) {
    let id;
    do { id = prefix + (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`); }
    while (records.some(record => String(record.id) === id));
    return id;
}
