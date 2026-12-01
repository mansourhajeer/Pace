"""Optional frontend integration check: Chromium + Playwright, mock API, not Flask tests.
Run from project root: python tests/browser_check.py
Requires test-only Playwright, Chromium, Jinja2. No new app dependencies.
"""
from pathlib import Path
from datetime import date, timedelta
import json, copy, os, re, base64
from jinja2 import Environment, FileSystemLoader, select_autoescape
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
TODAY=date.today(); day=lambda n:(TODAY+timedelta(days=n)).isoformat()
DATA={'user_id':'test','courses':[{'code':'SOEN 287','name':'Web Programming','color':'#2563eb'},{'code':'COMP 248','name':'Programming','color':'#0d9488'}], 'assessments':[{'id':'a','title':'Web project','course':'SOEN 287','dueDate':day(4),'priority':'high','completed':False,'estimatedWorkloadMinutes':480},{'id':'b','title':'Old assignment','course':'COMP 248','dueDate':day(-2),'priority':'medium','completed':False},{'id':'c','title':'Completed quiz','course':'COMP 248','dueDate':day(-3),'priority':'low','completed':True}], 'plannedTasks':[{'id':123,'title':'Draft project','assessmentId':'a','plannedDate':day(0),'estimatedDuration':90,'completed':False},{'id':'done','title':'Research','assessmentId':'a','plannedDate':day(-1),'estimatedDuration':120,'completed':True},{'id':'past','title':'Review','assessmentId':'b','plannedDate':day(-1),'estimatedDuration':30,'completed':False}]}
STORE=copy.deepcopy(DATA); FAIL_LOAD=False; FAIL_SAVE=False; PUTS=0
ENV=Environment(loader=FileSystemLoader(ROOT/'templates'),autoescape=select_autoescape());ENV.globals['url_for']=lambda endpoint,filename:'/static/'+filename
def mock_fetch(path, options):
    global STORE, PUTS
    assert path=='/api/data'
    if not options or options.get('method','GET')=='GET':
        return {'status':500 if FAIL_LOAD else 200,'body':{'error':'Load failed'} if FAIL_LOAD else STORE}
    PUTS+=1; data=json.loads(options['body'])
    if FAIL_SAVE:return {'status':500,'body':{'error':'Save failed'}}
    assert options['headers']['X-CSRF-Token']=='test-csrf'
    assert set(data)=={'courses','assessments','plannedTasks'}
    assert all(a['course'] in {c['code'] for c in data['courses']} for a in data['assessments'])
    assert all(t['assessmentId'] in {a['id'] for a in data['assessments']} for t in data['plannedTasks'])
    STORE={'user_id':'test',**data};return {'status':200,'body':{'success':True,'data':STORE}}

# Execute the actual module source in Chromium without a web server or network requests.
def module_url(name, cache):
    if name not in cache:
        source=(ROOT/'static/js'/name).read_text()
        source=re.sub(r"from ['\"]\./([^'\"]+)['\"]",lambda m:'from '+json.dumps(module_url(m.group(1),cache)),source)
        cache[name]='data:text/javascript;base64,'+base64.b64encode(source.encode()).decode()
    return cache[name]

def setup_page(browser,errors,auth=False):
    page=browser.new_page(timezone_id='UTC',viewport={'width':1440,'height':900})
    page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    html=ENV.get_template('auth.html' if auth else 'index.html').render(csrf_token='test-csrf',error=None)
    html=re.sub(r'<link rel="stylesheet"[^>]+>',lambda m:'<style>'+(ROOT/'static/css/styles.css').read_text()+'</style>',html)
    html=re.sub(r'<script type="module"[^>]+></script>','',html)
    page.set_content(html)
    if not auth:
        page.expose_function('mockFetch',mock_fetch)
        page.evaluate("""()=>{window.fetch=async(path,options)=>{const r=await window.mockFetch(path,options||{});return {status:r.status,ok:r.status>=200&&r.status<300,json:async()=>r.body};}}""")
        page.evaluate('async url=>{await import(url);}',module_url('main.js',{}))
    return page

def run():
    global FAIL_LOAD,FAIL_SAVE
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']); errors=[];page=setup_page(browser,errors)
        def nav(name):page.get_by_role('navigation').get_by_role('link',name=name).click();expect(page.locator('#view-heading')).to_have_text(name)
        def loaded():expect(page.locator('#open-add-menu')).to_be_enabled()
        def saved(text):expect(page.locator('#app-status')).to_have_text(text)
        def course(code):return page.locator('.course-disclosure').filter(has=page.locator('summary',has_text=code))
        def open_course(code):
            c=course(code)
            if c.get_attribute('open') is None:c.locator(':scope > summary').click()
            return c
        def assessment(name):return page.locator('.assessment-block').filter(has=page.get_by_role('button',name=name,exact=True))
        def details(name):
            a=assessment(name); d=a.locator('details');
            if d.get_attribute('open') is None:d.locator('summary').click()
            return a
        loaded();expect(page.get_by_role('button',name='Draft project',exact=True)).to_be_visible();expect(page.get_by_text('Past planned date')).to_be_visible();expect(page.get_by_text('1h 30m left today')).to_be_visible()
        page.get_by_role('button',name='Complete Draft project').click();saved('Study task completed.');assert STORE['plannedTasks'][0]['completed']
        page.get_by_role('button',name='Reopen Draft project').click();saved('Study task reopened.')
        nav('Planner');expect(page.get_by_role('button',name='Week',exact=True)).to_have_attribute('aria-pressed','true');page.get_by_role('button',name='Month',exact=True).click();expect(page.locator('.calendar-day')).to_have_count(42);page.get_by_role('button',name='Next period').click();page.get_by_role('button',name='Today',exact=True).click();page.get_by_role('button',name='Week',exact=True).click();expect(page.locator('.calendar-day')).to_have_count(7)
        page.get_by_text('Workload details',exact=True).click();expect(page.get_by_text('Assessment breakdown')).to_be_visible()
        nav('Courses');page.locator('#task-search').fill('Old assignment');expect(page.get_by_role('button',name='Old assignment',exact=True)).to_be_visible();expect(page.get_by_role('button',name='Web project',exact=True)).to_have_count(0);page.locator('#task-search').fill('')
        c=open_course('SOEN 287');c.get_by_role('button',name='+ Assessment',exact=True).click();expect(page.locator('#assessment-course')).to_have_value('SOEN 287');page.locator('#assessment-title').fill('New exam');page.locator('#assessment-date').fill(day(9));page.locator('#assessment-workload').fill('2');page.locator('#submit-button').click();saved('Assessment added.');assert len(STORE['assessments'])==4
        # Failed save keeps original state and form inputs.
        FAIL_SAVE=True;details('New exam').get_by_role('button',name='Edit',exact=True).click();page.locator('#assessment-title').fill('Unsaved exam');page.locator('#submit-button').click();expect(page.locator('#form-message')).to_have_text('Save failed');expect(page.locator('#assessment-title')).to_have_value('Unsaved exam');assert any(a['title']=='New exam' for a in STORE['assessments']);page.locator('#cancel-button').click();FAIL_SAVE=False
        # Course rename cascades, and populated course cannot be deleted.
        c=open_course('SOEN 287');c.get_by_text('Manage course',exact=True).click();c.get_by_role('button',name='Edit course').click();page.locator('#course-code').fill('SOEN 288');page.locator('#save-course-button').click();saved('Course saved.');assert next(a for a in STORE['assessments'] if a['id']=='a')['course']=='SOEN 288'
        c=open_course('SOEN 288');c.get_by_text('Manage course',exact=True).click();c.get_by_role('button',name='Delete course').click();expect(page.locator('#app-status')).to_contain_text('Reassign or delete');assert len(STORE['courses'])==2
        # Suggest plan preserves done and unrelated sessions, replaces unfinished only on acceptance.
        details('Web project').get_by_role('button',name='Suggest Study Plan').click();expect(page.locator('.suggestion-row')).to_have_count(4);page.locator('#cancel-study-plan').click();assert any(t['id']==123 for t in STORE['plannedTasks'])
        details('Web project').get_by_role('button',name='Suggest Study Plan').click();page.locator('.suggestion-row').first.locator('input[type=checkbox]').uncheck();page.locator('#accept-study-plan').click();expect(page.locator('#app-status')).to_contain_text('3 study task(s)');assert {t['id'] for t in STORE['plannedTasks']} >= {'done','past'};assert all(t['id']!=123 for t in STORE['plannedTasks'])
        page.get_by_role('button',name='Complete Web project',exact=True).click();saved('Assessment completed.');assert [t['id'] for t in STORE['plannedTasks'] if t['assessmentId']=='a']==['done'];page.get_by_role('button',name='Reopen Web project',exact=True).click();saved('Assessment reopened.')
        # Manual task CRUD and persistence after reload.
        nav('Today');page.locator('#open-add-menu').click();page.locator('#choose-study-task').click();page.locator('#planned-task-title').fill('Manual session');page.locator('#planned-task-assessment').select_option('a');page.locator('#planned-task-duration').fill('35');page.locator('#save-planned-task-button').click();saved('Study task saved.');page.get_by_role('button',name='Manual session',exact=True).click();page.locator('#planned-task-duration').fill('40');page.locator('#save-planned-task-button').click();saved('Study task saved.');page.close();page=setup_page(browser,errors);loaded();expect(page.get_by_role('button',name='Manual session',exact=True)).to_be_visible();page.get_by_role('button',name='Manual session',exact=True).click();page.locator('#delete-planned-task-button').click();saved('Study task deleted.')
        nav('Courses');open_course('SOEN 288');details('New exam').get_by_role('button',name='Delete',exact=True).click();saved('Assessment deleted.');assert len(STORE['assessments'])==3
        page.get_by_role('button',name='+ Course',exact=True).click();page.locator('#course-code').fill('TEST 100');page.locator('#course-name').fill('Test course');page.locator('#save-course-button').click();saved('Course saved.');c=open_course('TEST 100');c.get_by_text('Manage course',exact=True).click();c.get_by_role('button',name='Delete course').click();saved('Course deleted.')
        # Responsive overflow checks across all views and month mode.
        for width in [320,375,768,1024,1440]:
            page.set_viewport_size({'width':width,'height':900})
            for view in ['Today','Planner','Courses']:
                nav(view);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(width,view)
                if view=='Planner':page.get_by_role('button',name='Month',exact=True).click();assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(width,'Month');page.get_by_role('button',name='Week',exact=True).click()
        page.go_back();expect(page.locator('#view-heading')).to_have_text('Planner');page.go_forward();expect(page.locator('#view-heading')).to_have_text('Courses')
        # Auth template tabs: no claim about real authentication.
        page.close();page=setup_page(browser,errors,auth=True);expect(page.get_by_role('heading',name='Pace',exact=True)).to_be_visible();page.get_by_role('link',name='Create account').click();expect(page.locator('#register-tab')).to_have_attribute('aria-current','page');page.get_by_role('link',name='Log in').click();expect(page.locator('#login-tab')).to_have_attribute('aria-current','page')
        FAIL_LOAD=True;before=PUTS;page.close();page=setup_page(browser,errors);expect(page.locator('#app-status')).to_have_text('Load failed');expect(page.locator('#open-add-menu')).to_be_disabled();assert PUTS==before
        assert not errors,errors
        browser.close();print('PASS: Chromium offline mock-API workflows, responsive widths, navigation, auth tabs, failed saves/load, no page errors.')
if __name__=='__main__':run()
