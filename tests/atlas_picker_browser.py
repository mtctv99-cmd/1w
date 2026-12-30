"""Real Chromium on actual offline atlas bundle/HTTP assets: no mock data, DOM or network."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json, threading, os
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
D=json.loads((ROOT/'web/local-atlas.json').read_text())
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'web')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/world-map.html'

try:
  with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=["--no-sandbox"],**({"executable_path":os.environ["CHROMIUM_PATH"]} if "CHROMIUM_PATH" in os.environ else {}))
    for w,h,mobile in [(1366,768,False),(390,844,True),(844,390,True)]:
      page=browser.new_page(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile)
      errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
      page.goto(url)
      if any(z['id']=='thanh_ha_tran' for z in D['zones']):
        page.locator('#query').fill('Thanh Hà Trấn')
        page.locator('#results button').first.click()
        assert 'Đã mở một khu' in page.locator('#detail').inner_text()
        assert 'Khu chợ Đông' in page.locator('#detail').inner_text()
        page.get_by_role('button',name='Xem địa đồ địa phương').click()
      else: page.locator('#spawn').click()
      page.wait_for_function("document.querySelector('#localCanvas').dataset.cameraScale")
      assert page.locator('#localZone option').evaluate_all('(opts)=>opts.map(o=>o.value)')==[z['id'] for z in D['zones']]
      assert page.locator('#localZone option').evaluate_all('(opts)=>opts.map(o=>o.textContent)')==[z['name'] for z in D['zones']]
      for z in D['zones']:
        page.locator('#localZone').select_option(z['id'])
        page.wait_for_timeout(80)
        x,y=map(float,page.locator('#localCanvas').evaluate("(c)=>[c.dataset.cameraWorldX,c.dataset.cameraWorldY]"))
        ox,oy=z['origin_px'];zw,zh=z['size_px']
        assert ox<=x<=ox+zw and oy<=y<=oy+zh,(w,h,z['id'],x,y)
      # Zoom into actual world at native scale even after adding distant zones.
      for _ in range(24):page.locator('#localIn').click()
      page.wait_for_timeout(100)
      scale=float(page.locator('#localCanvas').get_attribute('data-camera-scale'))
      assert scale>=1.999,(w,h,scale)
      assert int(page.locator('#localCanvas').get_attribute('data-ground-wanted'))<=6
      assert int(page.locator('#localCanvas').get_attribute('data-ground-pending'))<=2
      page.locator('#localBack').click()
      assert page.locator('#localAtlas').is_hidden()
      assert page.url==url and not errors,errors
      print(f'PASS actual Chromium {w}x{h}: {len(D["zones"])} real local-zone choices, native scale {scale:.3f}, streaming cap and map back')
      page.close()
    browser.close()
finally:
  server.shutdown()
