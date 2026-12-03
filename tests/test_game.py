"""Chromium regression tests; pip install -r tests/requirements.txt; playwright install chromium."""
from pathlib import Path
import json, math, os, shutil, sys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML=(ROOT/'index.html').read_text(encoding='utf-8')
results=[]
def check(name,cond):
    results.append({'name':name,'pass':bool(cond)})
    print(('PASS' if cond else 'FAIL'),name,flush=True)
def content(manual=False, storage=None, extra=''):
    html=HTML
    if manual:
        html=html.replace("new URLSearchParams(location.search).get('test')==='1'",'true').replace('requestAnimationFrame(frame);','')
    if storage is not None:
        extra='window.__testStorage='+json.dumps(storage)+''';Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem(k){return Object.hasOwn(window.__testStorage,k)?window.__testStorage[k]:null},setItem(k,v){window.__testStorage[k]=String(v)},removeItem(k){delete window.__testStorage[k]}}});'''+extra
    return html.replace('<head>','<head><script>'+extra+'</script>',1) if extra else html
def touch_point(locator, pointer=1, x=None, y=None):
    bounds=locator.bounding_box()
    return {'id':pointer,'x':bounds['x']+(bounds['width']/2 if x is None else x),
            'y':bounds['y']+(bounds['height']/2 if y is None else y)}

def touch(client, kind, *points):
    client.send('Input.dispatchTouchEvent', {'type':kind,'touchPoints':list(points)})

def moved(point, x, y):
    return {**point,'x':point['x']+x,'y':point['y']+y}

def steer(page, client, origin, dx, dy):
    point=moved(origin,dx,dy)
    touch(client,'touchMove',point)
    # Chromium may align pointermove delivery with the next animation frame.
    scale=min(1,23/(math.hypot(dx,dy) or 1))
    page.wait_for_function("""([x,y]) => {
        const style = document.querySelector('#joystick').style;
        return Math.abs(parseFloat(style.getPropertyValue('--stick-x')) - x) < 1 &&
               Math.abs(parseFloat(style.getPropertyValue('--stick-y')) - y) < 1;
    }""",arg=[dx*scale,dy*scale],timeout=3000)
    return point

JS=r'''() => {
 const t=__inkTest, out=[];const ok=(name,pass)=>out.push({name,pass:!!pass});const snap=()=>t.snapshot();const step=n=>t.step(n);const press=(k,n=1)=>{t.keys.add(k);t.pressed.add(k);step(n);t.keys.delete(k);};const reset=()=>t.start();
 ok('renderer initializes',!!t&&(snap().primitives>0||snap().vertices>0));document.querySelector('#primary').click();ok('start button',snap().state==='play');
 ok('10 stages in HUD',t.stageData().length===10&&document.querySelector('#stageTotal').textContent==='10');
 press('ArrowRight',30);ok('horizontal movement',snap().player.x>3);press('ArrowDown',12);ok('depth movement',snap().player.z>.4);press('Space',12);ok('jump rises',snap().player.y>.45);step(60);ok('jump lands',snap().player.y===0);
 reset();t.place(3.7,-.7);press('KeyE');ok('pick up staff',snap().player.weapon==='staff'&&snap().player.uses===12);press('KeyL',16);ok('weapon durability decreases',snap().player.uses===11);step(40);
 reset();let id=t.spawn('grunt',2.25,0);t.enemy(id).cool=9;press('KeyJ',14);ok('punch hits enemy',t.enemy(id).hp<35&&snap().score>0&&snap().combo>0);ok('normal hit earns focus',snap().focus>0);step(30);press('KeyK',40);ok('kick defeats enemy',snap().kills===1);
 reset();id=t.spawn('grunt',2.05,0);t.enemy(id).cool=0;step(20);ok('enemy attacks player',snap().player.hp<100);
 reset();id=t.spawn('grunt',2.05,0);t.enemy(id).cool=0;press('KeyQ',20);ok('guard reduces damage',snap().player.hp>=97&&snap().player.hp<100);ok('guard earns focus',snap().focus>=12);
 reset();press('ShiftLeft',6);ok('dodge moves and invulnerability',snap().player.dodge>0&&snap().player.x>1.4);t.pause();let x=snap().player.x;press('ArrowRight',15);ok('pause freezes movement',snap().state==='pause'&&snap().player.x===x);t.pause();ok('resume',snap().state==='play');
 reset();t.place(4.1,0);step(1);ok('wave triggers and gate locks',snap().wave===1&&snap().gate!==null&&snap().enemies.length===2);
 reset();t.place(2,0);let l=t.spawn('grunt',.8,0),r=t.spawn('grunt',3.2,0),far=t.spawn('brute',7,0);for(let id of [l,r,far])t.enemy(id).cool=100;press('KeyR',20);ok('special needs full gauge',snap().focus===0&&t.enemy(l).hp===35&&t.enemy(r).hp===35);t.setFocus(100);ok('special ready HUD',document.querySelector('#special').classList.contains('charged'));press('KeyR',27);ok('special hits both sides',t.enemy(l).hp===0&&t.enemy(r).hp===0);ok('special outside radius unaffected',t.enemy(far).hp===74);ok('special consumes gauge without self-refill',snap().focus===0);
 reset();t.place(2,0);id=t.spawn('sentinel',3.1,0);let e=t.enemy(id);e.cool=.6;step(1);ok('sentinel guards',e.guard);press('KeyJ',15);ok('sentinel front guard mitigates',e.hp>=62&&e.hp<65);reset();t.place(2,0);id=t.spawn('runner',7,0);e=t.enemy(id);let old=e.x;step(30);ok('runner pursues quickly',old-e.x>1.2);
 reset();let stages=t.stageData();for(let i=0;i<stages.length;i++){
   const st=stages[i];for(let x of [4.1,13.1,22.1,st.length-9.9]){t.place(x,0);step(1);for(let e of snap().enemies){if(!e.dead){t.enemy(e.id).inv=0;t.enemy(e.id).guard=false;}}t.finishWave();step(8);}
   ok('stage '+(i+1)+' waves cleared',snap().cleared===4&&snap().gate===null);t.place(st.length-5.4,0);step(1);let b=snap().enemies.find(e=>e.boss&&!e.dead);ok('stage '+(i+1)+' boss spawns',snap().state==='play'&&snap().bossMade&&!!b);if(!b)break;
   e=t.enemy(b.id);e.hp=Math.floor(e.max*.5);e.cool=9;let speed=e.speed;step(5);ok('stage '+(i+1)+' boss phase II',e.enraged&&e.speed>speed&&document.querySelector('#bossName').textContent.endsWith('II'));e.inv=0;e.guard=false;t.finishWave();step(8);ok('stage '+(i+1)+' clear',snap().state===(i===stages.length-1?'win':'clear'));
   if(i<stages.length-1){let key=['vital','power','skill'][i%3];let before=snap().upgrades[key];let max=snap().player.max;let btn=document.querySelector('[data-upgrade='+key+']');btn.click();ok('stage '+(i+1)+' reward selection',btn.getAttribute('aria-pressed')==='true');document.querySelector('#primary').click();let n=snap();ok('next stage '+(i+2),n.state==='play'&&n.stage===i+1&&n.upgrades[key]===before+1&&n.checkpoint.stage===i+1&&n.checkpoint.upgrades[key]===before+1&&(key!=='vital'||n.player.max===max+15));}
 }
 ok('checkpoint cleared on victory',snap().state==='win'&&snap().checkpoint===null);ok('best score updates',snap().best>=snap().score&&snap().score>0);t.action();ok('restart resets score stage growth',snap().score===0&&snap().stage===0&&snap().state==='play'&&snap().player.max===100&&snap().upgrades.power===0);
 return {out,renderer:snap().renderer};
}'''
with sync_playwright() as p:
    exe=os.environ.get('CHROMIUM_PATH') or shutil.which('chromium')
    b=p.chromium.launch(executable_path=exe or None,headless=True,args=['--no-sandbox','--disable-gpu'])
    pg=b.new_page(viewport={'width':1280,'height':800});errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.set_content(content(manual=True,storage={}))
    res=pg.evaluate(JS)
    for x in res['out']:check(x['name'],x['pass'])
    check('deterministic runtime errors absent',not errors);print('Renderer:',res['renderer'],flush=True);pg.close()
    key='ink-fist-checkpoint-v12';record={'version':1,'stage':6,'score':12345,'kills':31,'hp':112,'weapon':'blade','uses':7,'focus':67,'upgrades':{'vital':2,'power':3,'skill':1}}
    pg=b.new_page();pg.set_content(content(manual=True,storage={key:json.dumps(record)}));check('saved stage shown on title',pg.locator('#continueRun').is_visible() and '07' in pg.locator('#continueRun').inner_text());pg.locator('#continueRun').click();s=pg.evaluate('__inkTest.snapshot()');check('resume stage score and kills',s['stage']==6 and s['score']==12345 and s['kills']==31 and s['state']=='play');check('resume HP weapon focus growth',s['player']['hp']==112 and s['player']['max']==130 and s['player']['weapon']=='blade' and s['player']['uses']==7 and s['focus']==67 and s['upgrades']['power']==3)
    pg.evaluate("__inkTest.place(2,0);let id=__inkTest.spawn('grunt',3.1,0);__inkTest.enemy(id).cool=99;__inkTest.keys.add('KeyJ');__inkTest.step(15);__inkTest.keys.delete('KeyJ')");check('power upgrade applied to actual attack',pg.evaluate('__inkTest.snapshot().enemies[0].hp')==18);pg.evaluate('__inkTest.start();__inkTest.pause()');pg.locator('#returnMenu').click();check('return title retains checkpoint',pg.locator('#continueRun').is_visible());pg.locator('#continueRun').click();check('return title resume',pg.evaluate('__inkTest.snapshot().state')=='play');pg.close()
    pg=b.new_page();pg.set_content(content(manual=True,storage={key:'{"version":1,"stage":999}'}));check('invalid save ignored',pg.locator('#continueRun').is_hidden());pg.close()
    cases=[('normal',''),('WebGL context throws',"var native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(t==='webgl')throw new Error('blocked WebGL');return native.call(this,t,...a)};"),('WebGL shader failure',"var native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(t==='webgl')return {createShader(){throw new Error('simulated shader failure')}};return native.call(this,t,...a)};"),('missing ResizeObserver','window.ResizeObserver=undefined;'),('blocked audio and storage',"Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked storage')}});window.AudioContext=function(){throw new Error('blocked audio')};window.webkitAudioContext=undefined;"),('mobile tap','')]
    for name,js in cases:
        mobile=name=='mobile tap';pg=b.new_page(viewport={'width':390 if mobile else 1100,'height':844 if mobile else 760},has_touch=mobile);errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.set_content(content(extra=js));check(name+' initialized',pg.locator('html').get_attribute('data-ink-status')=='ready' and pg.locator('#primary').is_enabled());check(name+' no normal harness',pg.evaluate('typeof window.__inkTest')=='undefined')
        if mobile:pg.locator('#primary').tap(timeout=3000)
        else:pg.locator('#primary').click(timeout=3000)
        check(name+' clicked start',pg.locator('#overlay').is_hidden() and not errs)
        if mobile:
            client=pg.context.new_cdp_session(pg)
            origin=touch_point(pg.locator('#joystick'))
            touch(client,'touchStart',origin)
            steer(pg,client,origin,40,0)
        else:pg.keyboard.down('ArrowRight')
        pg.wait_for_timeout(1400)
        if mobile:touch(client,'touchEnd')
        else:pg.keyboard.up('ArrowRight')
        check(name+' live movement/wave',pg.locator('#objective').text_content()=='적을 모두 물리치세요' and not errs)
        if not mobile:pg.keyboard.press('KeyP');check(name+' pause',pg.locator('#primary').text_content().startswith('계속하기'));pg.locator('#primary').click();check(name+' resume',pg.locator('#overlay').is_hidden())
        pg.close()
    pg=b.new_page(viewport={'width':390,'height':844},has_touch=True)
    pg.set_content(content(manual=True,storage={}))
    pg.locator('#primary').tap()
    client=pg.context.new_cdp_session(pg)
    joystick=pg.locator('#joystick')
    origin=touch_point(joystick,x=22,y=34)
    guard=touch_point(pg.locator('.actions [data-key=KeyQ]'),2)
    punch=touch_point(pg.locator('.actions [data-key=KeyJ]'),3)
    snap=lambda: pg.evaluate('__inkTest.snapshot().player')
    step=lambda n: pg.evaluate('(n) => __inkTest.step(n)',n)
    touch(client,'touchStart',origin)
    step(8)
    check('joystick touch starts neutral off center',snap()['x']==1.1 and snap()['z']==0)
    steer(pg,client,origin,0,-40)
    step(8)
    check('joystick upward moves into the arena',snap()['x']==1.1 and snap()['z']<-.2)
    steer(pg,client,origin,42,42)
    step(8)
    check('joystick diagonal moves right and down',snap()['x']>1.4 and snap()['z']>-.2)
    before=snap()
    steer(pg,client,origin,-32,0)
    step(8)
    check('joystick steering reverses while held outside the pad',
          snap()['x']<before['x'] and snap()['z']==before['z'] and snap()['face']==-1)
    before=snap()
    steer(pg,client,origin,4,2)
    step(8)
    check('returning stick to its dead zone stops movement',snap()['x']==before['x'] and snap()['z']==before['z'])
    right=steer(pg,client,origin,42,0)
    touch(client,'touchStart',right,guard)
    before=snap()
    step(8)
    check('touch guard and movement work together',snap()['x']>before['x'] and snap()['guard'])
    touch(client,'touchCancel')
    before=snap()
    step(8)
    check('touch cancellation clears stick and guard',
          snap()['x']==before['x'] and not snap()['guard'] and not pg.locator('.joystick.active, .controls .held').count())
    touch(client,'touchStart',origin)
    steer(pg,client,origin,42,0)
    touch(client,'touchStart',right,punch)
    before=snap()
    step(8)
    check('touch punch works while moving',snap()['x']>before['x'] and snap()['attack']=='punch')
    touch(client,'touchEnd')
    step(30)
    before=snap()
    step(8)
    check('touch release stops movement and repeated attacks',
          snap()['x']==before['x'] and snap()['attack'] is None and not pg.locator('.joystick.active, .controls .held').count())
    pg.keyboard.down('KeyQ')
    touch(client,'touchStart',guard)
    touch(client,'touchEnd')
    step(1)
    check('releasing touch guard preserves the held keyboard guard',snap()['guard'])
    pg.keyboard.up('KeyQ')
    step(1)
    check('releasing the keyboard guard ends guard',not snap()['guard'])
    touch(client,'touchStart',origin)
    steer(pg,client,origin,42,0)
    pg.keyboard.press('KeyP')
    pg.keyboard.press('KeyP')
    touch(client,'touchMove',moved(origin,48,0))
    before=snap()
    step(8)
    check('pause clears held touch input before resuming',snap()['x']==before['x'] and not pg.locator('.joystick.active').count())
    touch(client,'touchEnd')
    pg.close()
    for w,h in [(320,568),(360,780),(390,844),(667,375),(844,390),(768,1024),(1280,800)]:
        mobile=w<850
        pg=b.new_page(viewport={'width':w,'height':h},has_touch=mobile)
        pg.set_content(content(manual=True,storage={}))
        pg.locator('#primary').click()
        layout=pg.evaluate("""() => {
          const boxes = [...document.querySelectorAll('.controls button')]
            .filter(button => button.getClientRects().length).map(button => button.getBoundingClientRect());
          const stick = document.querySelector('#joystick').getBoundingClientRect();
          return {fits: document.documentElement.scrollWidth <= innerWidth &&
              boxes.every(r => r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight),
            touch: boxes.length === 8 && boxes.every(r => r.width >= 44 && r.height >= 44 && r.left > stick.right),
            stick: stick.width > 0};
        }""")
        check(f'{w}x{h} controls fit',layout['fits'])
        check(f'{w}x{h} appropriate movement controls',layout['stick']==mobile and (not mobile or layout['touch']))
        pg.close()
    pg=b.new_page();pg.set_content(HTML);pg.keyboard.press('Enter');check('Enter start',pg.locator('#overlay').is_hidden());pg.evaluate("window.dispatchEvent(new Event('blur'))");check('focus loss does not repause',pg.locator('#overlay').is_hidden());pg.close()
    pg=b.new_page();pg.set_content(content(extra='HTMLCanvasElement.prototype.getContext=function(){return null};'));check('renderer failure explicitly reported',pg.locator('html').get_attribute('data-ink-status')=='failed' and pg.locator('#error').is_visible());pg.close()
    pg=b.new_page();pg.set_content(HTML.replace("'use strict';", "'use strict';\nconst = ;",1));check('engine parse failure explicitly reported',pg.locator('html').get_attribute('data-ink-status')=='failed' and pg.locator('#error').is_visible());pg.close();b.close()
print('RESULT',sum(v['pass'] for v in results),'/',len(results),flush=True)
if os.environ.get('TEST_RESULTS'):Path(os.environ['TEST_RESULTS']).write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
sys.exit(0 if all(v['pass'] for v in results) else 1)
