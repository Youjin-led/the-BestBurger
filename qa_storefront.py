import subprocess,tempfile,urllib.request,json,time,websocket
from pathlib import Path
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
 browser=subprocess.Popen([r'C:\Program Files\Google\Chrome\Application\chrome.exe','--headless=new','--disable-background-networking','--remote-debugging-port=0','--remote-allow-origins=http://localhost','--user-data-dir='+profile,'about:blank'],stderr=subprocess.DEVNULL)
 try:
  portfile=Path(profile)/'DevToolsActivePort'
  for i in range(100):
   if portfile.exists():break
   time.sleep(.1)
  port=portfile.read_text().splitlines()[0]
  tab=json.load(urllib.request.urlopen('http://127.0.0.1:'+port+'/json/list'))[0]
  ws=websocket.create_connection(tab['webSocketDebuggerUrl'],origin='http://localhost',timeout=10)
  seq=0
  def call(method,**params):
   global seq
   seq+=1;ws.send(json.dumps(dict(id=seq,method=method,params=params)))
   while True:
    event=json.loads(ws.recv())
    if event.get('id')==seq:return event['result']
  def js(code):
   result=call('Runtime.evaluate',expression=code,returnByValue=True)
   if 'exceptionDetails' in result:raise RuntimeError(str(result['exceptionDetails']).encode('ascii','backslashreplace'))
   return result['result'].get('value')
  call('Page.navigate',url='http://127.0.0.1:4173/')
  for i in range(100):
   if js('typeof render')=='function':break
   time.sleep(.1)
  for width in [320,390,768,1536]:
   call('Emulation.setDeviceMetricsOverride',width=width,height=900,deviceScaleFactor=1,mobile=False)
   assert js('document.documentElement.scrollWidth<=innerWidth'),width
  js('document.querySelector("[data-action=quick]").click()')
  assert js('count()===1 && subtotal()===390')
  js('go("product/smash"); document.querySelector("[name=cheese]").click();document.querySelector("#add-product").click()')
  assert js('count()===2 && subtotal()===820 && state.cart.length===2')
  js('go("checkout");document.querySelector("[name=address]").value="ул. Бургерная, 10";document.querySelector("[name=slot]").value="soon";document.querySelector("[data-form=quote]").requestSubmit()')
  assert js('state.zone.fee===149')
  js('document.querySelector("[name=name]").value="Тест";document.querySelector("[name=phone]").value="+79000000000";document.querySelector("[data-form=pay]").requestSubmit()')
  assert js('state.orders[0].total===969 && count()===0')
  print('4 widths, cart variants, quote and checkout OK')
 finally:browser.terminate();browser.wait()
