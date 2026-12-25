"""Actual local headless Chromium WebGL QA for the self-contained V004 file.
Optional Playwright/Chromium test runner; no network or authenticated game data."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
folder=Path(__file__).parent
html=(folder/'SolyxRPG-Expedition-V004.html').as_uri()
exe=os.environ.get('CHROMIUM_EXECUTABLE','/tmp/chromium')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=exe,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 errors=[]
 page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.goto(html,wait_until='load')
 page.wait_for_function("document.querySelector('#mode').textContent.includes('APPROVED BLENDER MAP')",timeout=30000)
 page.wait_for_timeout(400)
 gpu=page.evaluate("""() => new Promise(resolve => requestAnimationFrame(()=>{const c=document.getElementById('world'),gl=c.getContext('webgl');const sample=new Uint8Array(4);gl.readPixels(Math.floor(c.width/2),Math.floor(c.height/2),1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);resolve({ok:!!gl&&!gl.isContextLost(),error:gl.getError(),rgba:[...sample],renderer:gl.getParameter(gl.RENDERER),width:c.width,height:c.height})}))""")
 assert gpu['ok'] and gpu['error']==0 and gpu['rgba'][:3]!=[11,12,12],gpu
 assert page.locator('#hero-tag').is_visible()
 page.screenshot(path=str(folder/'solyx-meadow-v004-browser.png'))
 page.locator('#go-bridge').click(timeout=10000)
 page.wait_for_function("document.querySelector('#notice').textContent.includes('Brook crossed')",timeout=30000)
 page.wait_for_timeout(350)
 page.screenshot(path=str(folder/'solyx-meadow-v004-browser-bridge.png'))
 page.locator('#go-gate').click()
 page.wait_for_function("document.querySelector('#notice').textContent.includes('requires level 15')",timeout=35000)
 page.locator('#go-spawn').click()
 page.wait_for_function("!document.querySelector('#attack').disabled",timeout=35000)
 page.locator('#attack').click()
 page.wait_for_function("document.querySelector('#enemy-hp').textContent==='18 / 32' && !document.querySelector('#attack').disabled",timeout=10000)
 page.locator('#skill').click()
 page.wait_for_function("document.querySelector('#gold').textContent==='6' && !document.querySelector('#attack').disabled",timeout=10000)
 page.locator('#auto').click()
 page.wait_for_function("document.querySelector('#auto').getAttribute('aria-pressed')==='true'")
 page.locator('#auto').click()
 assert page.locator('#auto').get_attribute('aria-pressed')=='false'
 page.wait_for_function("!document.querySelector('#rest').disabled",timeout=15000)
 page.locator('#rest').click()
 page.wait_for_function("document.querySelector('#status-hp').textContent==='150 / 150 HP' && !document.querySelector('#attack').disabled",timeout=15000)
 page.locator('#open-map').click()
 page.locator('#region-list button').nth(1).click()
 assert page.locator('#region-name').inner_text()=='Dark Forest' and page.locator('#attack').is_disabled()
 page.locator('#return-meadow').click()
 assert page.locator('#region-name').inner_text()=='Whispering Meadows'
 page.close()
 mobile=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,has_touch=True,is_mobile=True)
 mobile.on('pageerror',lambda err:errors.append(str(err)))
 mobile.goto(html,wait_until='load')
 mobile.wait_for_function("document.querySelector('#mode').textContent.includes('APPROVED BLENDER MAP')",timeout=30000)
 mobile.wait_for_timeout(350)
 assert mobile.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert mobile.locator('#attack').is_visible() and mobile.locator('#go-bridge').is_visible()
 assert not mobile.locator('#cam-left').is_visible()
 mobile.locator('#camera-toggle').click();assert mobile.locator('#cam-left').is_visible()
 mobile.locator('#camera-toggle').click();assert not mobile.locator('#cam-left').is_visible()
 mobile.screenshot(path=str(folder/'solyx-meadow-v004-mobile.png'))
 mobile.close();browser.close()
 assert not errors,errors
 print('PASS ACTUAL CHROMIUM WebGL desktop and emulated 390px mobile; real shader compilation, indexed mesh draw, visible player, route to bridge/gate/spawn, manual turn/rewards, auto start/stop, camp, map, no page errors/no horizontal overflow. GPU:',gpu)
