"""Headless browser checks for web/index.html (needs: pip install playwright; a Chrome/Chromium path in CHROME)."""
import os,sys
from playwright.sync_api import sync_playwright
CHROME=os.environ.get('CHROME','/usr/bin/google-chrome')
URL='file://'+os.path.abspath(os.path.join(os.path.dirname(__file__),'..','web','index.html'))
def names(pg,k,ns):
    pg.click(f'[data-act=setK][data-k="{k}"]')
    for i,n in enumerate(ns):
        pg.fill(f'#opt{i}',n); pg.dispatch_event(f'#opt{i}','change')
    pg.wait_for_timeout(700)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(URL)
    # 1. known-wrong placements are avoided (4 options, WCCWW)
    names(pg,4,['gold','tools','silk','elixir'])
    pg.fill('#typed','WCCWW'); pg.click('[data-act=typed]'); pg.click('[data-act=analyze]'); pg.wait_for_timeout(1500)
    g=pg.inner_text('.guess').split('\n'); assert 'Elixir' in g and 'Tools' in g and 'Silk' in g, g
    print('ok known-wrong avoided')
    # 2. stock: parse k suffix, placements shown, opener charged
    pg.click('[data-act=newgame]'); names(pg,5,['gp','tools','steel','scrolls','silk'])
    pg.fill('[data-f=have][data-i="2"]','5.5k'); pg.fill('[data-f=cost][data-i="2"]','990')
    assert '5.6 placements' in pg.inner_text('#plc2'), pg.inner_text('#plc2')
    pg.fill('#typed','WCWNC'); pg.click('[data-act=typed]'); pg.click('[data-act=analyze]'); pg.wait_for_timeout(1500)
    assert pg.input_value('[data-f=have][data-i="2"]')=='4510', pg.input_value('[data-f=have][data-i="2"]')
    print('ok stock charged:',pg.input_value('[data-f=have][data-i="2"]'))
    # 3. new encounter clears stock
    pg.click('[data-act=newgame]'); assert pg.input_value('[data-f=have][data-i="2"]')==''
    print('ok stock cleared on new encounter')
    print('errors:',errs); assert not errs
    b.close()
