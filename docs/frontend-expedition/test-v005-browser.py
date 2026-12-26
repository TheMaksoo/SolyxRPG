"""Actual standalone V005 WebGL browser gate; no network or authenticated state.
Run `node build-v005.mjs` then set CHROMIUM_EXECUTABLE and run this file.
Artifacts go to SOLYX_SCREENSHOTS (defaults to ./v005-screenshots)."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
folder=Path(__file__).parent
uri=(folder/'SolyxRPG-Expedition-V005.html').absolute().as_uri()
output=Path(os.environ.get('SOLYX_SCREENSHOTS',str(folder/'v005-screenshots')));output.mkdir(parents=True,exist_ok=True)
def glproof(page):
 return page.evaluate("""() => new Promise(resolve=>requestAnimationFrame(()=>{const c=document.getElementById('world'),gl=c.getContext('webgl'),px=new Uint8Array(4);gl.readPixels(Math.floor(c.width/2),Math.floor(c.height/2),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);resolve({ok:!!gl&&!gl.isContextLost(),error:gl.getError(),rgba:[...px],renderer:gl.getParameter(gl.RENDERER),width:c.width,height:c.height})}))""")
def ready(page):page.wait_for_function("!document.querySelector('#attack').disabled",timeout=45000)
def text(page,node,expected):page.wait_for_function("([node,expected])=>document.querySelector(node).textContent.includes(expected)",arg=[node,expected],timeout=45000)
def click_wait(page,node,notice=None):
 page.locator(node).click(timeout=15000)
 if notice:text(page,'#notice',notice)
 ready(page)
def boot(browser,errors,requests,mobile=False):
 page=browser.new_page(viewport={'width':390,'height':844} if mobile else {'width':1440,'height':900},device_scale_factor=1,has_touch=mobile,is_mobile=mobile)
 page.on('pageerror',lambda err:errors.append(str(err)))
 def handle(route):
  u=route.request.url
  if u.startswith(('http://','https://')):requests.append(u);route.abort()
  else:route.continue_()
 page.route('**/*',handle)
 page.goto(uri,wait_until='load')
 text(page,'#mode','CONNECTED BLENDER WORLD');ready(page)
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 gpu=glproof(page);assert gpu['ok'] and gpu['error']==0 and gpu['rgba'][:3]!=[11,12,12],gpu
 assert page.locator('#hero-tag').is_visible()
 return page,gpu
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 errors=[];requests=[];page,gpu=boot(browser,errors,requests);page.screenshot(path=str(output/'01-meadow-desktop.png'))
 click_wait(page,'#go-forest','requires level 15');assert page.locator('#region-name').inner_text()=='Whispering Meadows'
 click_wait(page,'#go-bridge','Meadow brook crossed');click_wait(page,'#go-gate','requires level 15');click_wait(page,'#go-spawn')
 click_wait(page,'#attack','Meadow Rat defeated');assert page.locator('#hero-level').inner_text()=='14';click_wait(page,'#skill','local Lv 15 gate unlocked');assert page.locator('#hero-level').inner_text()=='15'
 page.locator('#go-forest').click();text(page,'#region-name','Dark Forest');ready(page);assert page.locator('#enemy-name').inner_text()=='Forest Stalker';assert page.locator('#forest-waypoints').is_visible();page.wait_for_timeout(350)
 forest_gpu=glproof(page);assert forest_gpu['ok'] and forest_gpu['error']==0 and forest_gpu['rgba'][:3]!=[11,12,12],forest_gpu
 page.screenshot(path=str(output/'02-forest-arrival-desktop.png'))
 click_wait(page,'#attack','Attack');assert page.locator('#enemy-hp').inner_text()=='207 / 255';assert page.locator('#status-hp').inner_text()=='343 / 380 HP';page.screenshot(path=str(output/'03-forest-battle-desktop.png'))
 page.locator('#auto').click();assert page.locator('#auto').get_attribute('aria-pressed')=='true';page.locator('#auto').click();assert page.locator('#auto').get_attribute('aria-pressed')=='false';ready(page)
 click_wait(page,'#rest','Restored health');assert page.locator('#status-hp').inner_text()=='380 / 380 HP';click_wait(page,'#go-ruins','Ruined keep approach');page.wait_for_timeout(350);page.screenshot(path=str(output/'04-ruins-desktop.png'))
 click_wait(page,'#go-forest-bridge','Forest brook crossed');page.wait_for_timeout(350);page.screenshot(path=str(output/'05-forest-bridge-desktop.png'));click_wait(page,'#go-north')
 page.locator('#open-map').click();page.locator('#region-list button').nth(0).click();assert page.locator('#region-name').inner_text()=='Whispering Meadows' and page.locator('#attack').is_disabled();page.locator('#return-meadow').click();assert page.locator('#region-name').inner_text()=='Dark Forest';ready(page);page.locator('#go-meadow').click();text(page,'#region-name','Whispering Meadows');ready(page);page.close()
 mobile,mobile_gpu=boot(browser,errors,requests,True);assert mobile.locator('#attack').is_visible() and mobile.locator('#go-forest').is_visible();assert not mobile.locator('#cam-left').is_visible();mobile.locator('#camera-toggle').click();assert mobile.locator('#cam-left').is_visible();mobile.locator('#cam-right').click();mobile.locator('#camera-toggle').click();assert not mobile.locator('#cam-left').is_visible()
 click_wait(mobile,'#attack','Meadow Rat defeated');click_wait(mobile,'#skill','local Lv 15 gate unlocked');mobile.locator('#go-forest').click();text(mobile,'#region-name','Dark Forest');ready(mobile);assert mobile.locator('#go-ruins').is_visible() and mobile.locator('#go-forest-bridge').is_visible();assert mobile.evaluate('document.documentElement.scrollWidth<=innerWidth');mobile.wait_for_timeout(350);mobile.screenshot(path=str(output/'06-forest-mobile.png'));mobile.close();browser.close()
 assert not errors,errors;assert not requests,requests
 print('PASS actual desktop/mobile Chromium WebGL two-region scene, locked gate, local level/progression, forest fight/manual/auto, shrine, ruin, second bridge, north/return, map inspect, camera and overflow, no external traffic:',gpu,forest_gpu,mobile_gpu)
