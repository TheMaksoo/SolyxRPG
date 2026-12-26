"""Built Vue application test using disposable HTTP API fixtures; no real backend/player/network."""
import os, json, threading, functools, copy
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[2]
manifest = json.loads((ROOT/'public/build/manifest.json').read_text())
app = manifest['resources/js/app.js']
styles = [*app.get('css', []), manifest['resources/css/app.css']['file']]
html = ('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">'
        + ''.join(f'<link rel="stylesheet" href="/build/{s}">' for s in styles)
        + f'<div id="app"></div><script type="module" src="/build/{app["file"]}"></script>').encode()
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] in ('/','/landing','/battle','/expedition'):
            self.send_response(200); self.send_header('Content-Type','text/html'); self.end_headers(); self.wfile.write(html)
        else: super().do_GET()
    def log_message(self,*args): pass
server = ThreadingHTTPServer(('127.0.0.1',0), functools.partial(Handler,directory=str(ROOT/'public')))
threading.Thread(target=server.serve_forever,daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
character = {'id':9,'name':'Rowan','level':1,'base_class':'warrior','hp':50,'hp_max':50,'mana':10,'mana_max':10,'energy':100,'energy_max':100,'current_zone_id':1,'zone':{'id':1,'key':'whispering_meadows','name':'Whispering Meadows','danger':'safe','glyph':'🌾'},'tutorial_seen':True,'inventory':[],'skills':[],'gold':0,'xp':0,'account_gems':0}
stats={'eff_hp_max':50,'eff_mana_max':10,'eff_energy_max':100,'eff_atk':10,'eff_def':5,'xp_max':100}
user = {'id':7,'name':'Synthetic user','role':'player','vip_tier':'none','ads_removed':True,'character':character,'characters':[character],'preferences':{'animate_combat':False,'reduce_motion':True}}
battle = {'id':321,'status':'active','character_hp':50,'monster_hp':8,'monster_hp_max':12,'grade':'common','monster':{'id':2,'key':'wild_boar','name':'Wild Boar','glyph':'🐗','hp':8,'atk':1,'min_level':1,'role':'brute'},'battle_monsters':[],'battle_companions':[],'log_json':['A fixture encounter.'],'player_statuses':[],'monster_statuses':[],'speed_order':[]}
def run(browser, width, enabled, guest=False, forest=False):
    character_local=copy.deepcopy(character); battle_local=copy.deepcopy(battle); user_local=copy.deepcopy(user)
    if forest:
        character_local.update(level=15, current_zone_id=2, zone={'id':2,'key':'dark_forest','name':'Dark Forest','danger':'dangerous','glyph':'🌲'})
        battle_local['monster'].update(key='shadow_wolf',name='Shadow Wolf')
    user_local.update(character=character_local,characters=[character_local])
    if width>=600:
        user_local['preferences'].update(animate_combat=True,reduce_motion=False)
    context=browser.new_context(viewport={'width':width,'height':820},service_workers='block',has_touch=(width<600))
    page=context.new_page(); writes=[]; errors=[]; foreign=[]; gate_requests=[]; assets=[]; state={'battle':None}
    page.on('pageerror', lambda e: errors.append(str(e)))
    def route(r):
        req=r.request; u=urlparse(req.url)
        if u.netloc != urlparse(base).netloc:
            foreign.append(req.url); r.abort(); return
        path=u.path
        if not path.startswith('/api/'):
            if path.startswith('/build/assets/'): assets.append(path)
            r.continue_(); return
        status=200; data={}
        if req.method=='POST' and path in ('/api/battle/walk','/api/battle/321/action','/api/character/save-tick'):
            writes.append((path,req.post_data_json if req.post_data else None))
        if path=='/api/me':
            status=401 if guest else 200
            data={'user':user_local,'feature_access':{'battle':True,'world_map':True}} if not guest else {'message':'Unauthenticated'}
        elif path=='/api/expedition/access':
            gate_requests.append(1); data={'enabled':enabled}
        elif path=='/api/character':
            data={'character':character_local,'stats':stats,'regen_per_tick':0,'mana_regen_per_tick':0,'energy_regen_per_tick':0}
        elif path=='/api/battle/active': data={'battle':state['battle'],'dungeon_run':None}
        elif path=='/api/battle/walk':
            state['battle']=copy.deepcopy(battle_local); data={'battle':state['battle'],'grade':{'label':'Common'}}
        elif path=='/api/battle/321/action' and state['battle']['monster_hp']==8:
            state['battle'].update(monster_hp=4,character_hp=47)
            data={'battle':state['battle'],'events':[]}
        elif path=='/api/battle/321/action':
            state['battle']=None
            # CombatService refreshes character stats without the zone relation.
            turn_character = {k:v for k,v in character_local.items() if k != 'zone'}
            finished={**battle_local,'status':'won','monster_hp':0}
            data={'battle':finished,'result':{'outcome':'won','xp':11,'gold':7,'monster_loot_dropped':[],'character':{**turn_character,'xp':11,'gold':7},'stats':stats},'events':[]}
        elif path=='/api/character/save-tick': data={'hp':50,'mana':10,'energy':100}
        elif path=='/api/auto-battle': data={'active':False,'seconds_remaining':0,'costs':{},'gems':0}
        elif path=='/api/inbox': data={'items':[]}
        elif path=='/api/announcements': data={'announcements':[]}
        # A response without jobs must not break the top bar on the classic
        # redirect or while entering the mobile Expedition.
        elif path=='/api/crafting/queue':
            data = {} if not enabled else {'jobs':None} if width < 600 else {'jobs':[]}
        elif path=='/api/trade-skills/cooldowns': data={'cooldowns':[]}
        elif path=='/api/pvp/queue/status': data={'status':'idle'}
        elif path=='/api/zones': data={'zones':[{'zone':character_local['zone'],'unlocked':True}]}
        elif path=='/api/chat/world': data={'messages':[]}
        elif path=='/api/stats/public': data={'players_active_hour':0}
        elif path=='/api/changelog/current': data={'version':'fixture'}
        elif req.method not in ('GET','HEAD'): status=403; data={'message':'No fixture write permitted'}
        r.fulfill(status=status,content_type='application/json',body=json.dumps(data))
    page.route('**/*',route)
    page.route_web_socket('**/*',lambda ws: None)  # Keep sockets mocked and disconnected from upstream.
    if enabled and width>=600:
        page.goto(base+'/battle',wait_until='domcontentloaded')
        page.get_by_role('link',name='Enter 3D Expedition (preview)').click()
        page.wait_for_url('**/expedition')
    else:
        page.goto(base+'/expedition',wait_until='domcontentloaded')
    if guest:
        page.wait_for_url('**/landing'); assert not gate_requests
    elif not enabled:
        page.wait_for_url('**/battle'); expect(page.get_by_role('heading',name='Battle',exact=True)).to_be_visible(timeout=20000)
        assert page.get_by_label('Expedition preview').count()==0
        assert not any('/battle/' in p for p,_ in writes)
    else:
        expect(page.get_by_role('heading',name='Expedition',exact=True)).to_be_visible(timeout=20000)
        scene=page.get_by_label('Expedition preview')
        expect(scene.get_by_text('3D terrain',exact=True)).to_be_visible(timeout=45000)
        assert page.locator('canvas[aria-label="3D expedition world"]').evaluate('(c)=>!!c.getContext("webgl")')
        for stem in ('whispering-meadows.glb','dark-forest.glb','warrior.glb','shadow_wolf.glb','wild_boar.glb'):
            assert any(stem in asset for asset in assets), (stem,assets)
        primary = page.locator('.action-dock .btn-attack:not(.btn-tame)') if width<=768 else scene.locator('.scene-primary')
        if width<=768:
            expect(scene.locator('.scene-primary')).to_be_hidden()
            expect(primary).to_be_visible()
        landmark='Firewatch Shrine' if forest else 'Meadow camp'
        scene.get_by_role('button',name=landmark,exact=True).click()
        expect(scene.locator('.controls [aria-current]')).to_have_text(landmark)
        expect(scene.locator('.landmarks').get_by_text(landmark)).to_be_visible(timeout=12000)
        if os.environ.get('SOLYX_SCREENSHOT_DIR'):
            out=Path(os.environ['SOLYX_SCREENSHOT_DIR']); out.mkdir(parents=True,exist_ok=True)
            page.wait_for_timeout(2100 if width>=600 else 100)
            scene.locator('.connected-world').screenshot(path=str(out / f"trail-{width}-{forest}.png"))
        # No scene motion may invoke gameplay endpoints.
        scene.get_by_role('button',name='Forest bridge' if forest else 'Meadow bridge',exact=True).click()
        if not forest:
            expect(scene.get_by_role('button',name='Forest · Lv 15')).to_be_disabled()
        else:
            expect(scene.get_by_role('button',name='Ruined keep')).to_be_enabled()
            scene.get_by_role('button',name='Meadow gate').click()
            expect(scene.get_by_text('This proposed cross-region waypoint is not a travel command.',exact=False)).to_be_visible()
        scene.get_by_role('button',name='Camera reset').click()
        assert not any('/battle/' in p for p,_ in writes), writes
        primary.click()
        expect(scene.locator('.enemy strong')).to_have_text('Shadow Wolf' if forest else 'Wild Boar')
        expect(scene.locator('.landmarks')).to_have_count(0)
        expect(scene.get_by_label('Hero health')).to_have_attribute('max','50')
        expect(scene.get_by_label('Enemy health')).to_have_attribute('value','8')
        expect(scene.get_by_label('Enemy health')).to_have_attribute('max','12')
        expect(scene.get_by_role('button',name='Meadow gate')).to_have_count(0)
        scene.get_by_role('button',name='Camera reset').click()
        scene.evaluate("s => s.scrollIntoView({block:'start',behavior:'instant'})")
        if width<600:
            reset=scene.get_by_role('button',name='Camera reset')
            expect(reset).to_be_in_viewport()
            reset.click(trial=True,timeout=5000)
        if os.environ.get('SOLYX_SCREENSHOT_DIR'):
            out=Path(os.environ['SOLYX_SCREENSHOT_DIR']); out.mkdir(parents=True,exist_ok=True)
            cookie=page.get_by_role('button',name='Got it',exact=True)
            if cookie.is_visible(): cookie.click()
            page.wait_for_timeout(450)
            if width<600:
                page.screenshot(path=str(out / f"Solyx-mobile-{'forest' if forest else 'meadow'}.png"))
            scene.locator('.connected-world').screenshot(path=str(out / f"Solyx-{width}-{'forest' if forest else 'meadow'}-battle.png"))
        assert len([p for p,_ in writes if p=='/api/battle/walk'])==1
        terrain = scene.locator('canvas').element_handle()
        primary.click()
        expect(scene.get_by_label('Hero health')).to_have_attribute('value','47')
        expect(scene.get_by_label('Enemy health')).to_have_attribute('value','4')
        primary.click()
        expect(scene.get_by_text('Server result: won. See the reward breakdown below.')).to_be_visible()
        assert [x for x in writes if x[0]=='/api/battle/321/action']==2*[('/api/battle/321/action',{'type':'attack','target_monster_id':None})]
        expect(scene.get_by_role('button',name='Flee battle')).to_have_count(0)
        victory = scene.locator('.scene-victory')
        expect(scene.get_by_label('Enemy health')).to_have_count(0)
        expect(scene.get_by_role('button',name='Meadow gate')).to_be_visible()
        expect(victory).to_have_text('VictoryXP +11Gold +7')
        assert terrain.evaluate('c => c.isConnected && !c.getContext("webgl").isContextLost()')
        expect(page.get_by_text('+7 Gold',exact=True)).to_be_visible()
        if width<600:
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), page.evaluate('document.documentElement.scrollWidth')
        if os.environ.get('SOLYX_SCREENSHOT_DIR'):
            out=Path(os.environ['SOLYX_SCREENSHOT_DIR']); out.mkdir(parents=True,exist_ok=True)
            scene.screenshot(path=str(out / f"expedition-{width}-{'forest' if forest else 'meadow'}-synthetic.png"))
        primary.click()
        expect(scene.get_by_role('button',name='Flee battle')).to_be_visible()
        expect(victory).to_have_count(0)
        assert terrain.evaluate('c => c.isConnected')
        assert len([p for p,_ in writes if p=='/api/battle/walk'])==2
        page.get_by_role('link',name='Return to classic battle').click()
        page.wait_for_url('**/battle')
        expect(page.get_by_role('heading',name='Battle',exact=True)).to_be_visible()
    assert not errors, errors
    assert all(urlparse(url).netloc!=urlparse(base).netloc for url in foreign)
    context.close()
    print(f'PASS width={width} fixture enabled={enabled} guest={guest} forest={forest} gameplay writes={[(p,v) for p,v in writes if "/battle/" in p]} external requests blocked={len(foreign)}')
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('SOLYX_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for width,enabled,guest,forest in ((1360,False,False,False),(1360,True,False,False),(390,True,False,False),(1360,True,False,True),(390,True,False,True),(390,False,True,False)):
            run(browser,width,enabled,guest,forest)
        browser.close()
finally: server.shutdown()
