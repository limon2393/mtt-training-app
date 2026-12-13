import json, glob, asyncio, os, sys
from playwright.async_api import async_playwright
JS = r'''async () => {
  const idx = await solvIndex(); const out = [];
  for (const it of idx){
    const s = await solvLoad(it.id);
    const base = {scen:'post', pt:s.pt, agg:s.agg, cal:s.cal, stack:40};
    const agg = (N, filt) => { const a = {}; let t = 0; N.comboF.forEach(v => { if (!v.inRange) return; t += v.w; for (const k in v.f) a[k] = (a[k]||0) + v.w * v.f[k]; }); for (const k in a) a[k] = Math.round(a[k] / t * 1000) / 10; return a; };
    const eagg = b => { const a = {}; let t = 0; b.comboF.forEach(v => { if (!v.inRange) return; t += v.w; for (const k in v.f) a[k] = (a[k]||0) + v.w * v.f[k]; }); for (const k in a) a[k] = Math.round(a[k] / t * 1000) / 10; return a; };
    const overlap = (N, b) => { let t = 0, o = 0; N.comboF.forEach((v, key) => { if (!v.inRange) return; const e = b.comboF.get(key); if (!e) return; t += v.w; let m = 0; for (const k in v.f) m += Math.min(v.f[k], e.f[k] || 0); o += v.w * m; }); return Math.round(o / t * 1000) / 10; };
    const row = {id:it.id};
    { const b = built({tid:'p_cbet', ...base, dec:'cbet', board:s.board}); row.cbet = {solver:agg(s.dec.cbet), engine:eagg(b), overlap:overlap(s.dec.cbet, b)}; }
    for (const k of Object.keys(s.dec).filter(k => k.startsWith('vc'))){ const b = built({tid:'p_vcbet', ...base, dec:'vcbet', board:s.board, bet:s.dec[k].pct}); row[k] = {solver:agg(s.dec[k]), engine:eagg(b), overlap:overlap(s.dec[k], b)}; }
    s.turns.forEach((t, i) => {
      const N = s.dec['barrel' + i]; const b = built({tid:'p_barrel', ...base, dec:'barrel', board:[...s.board, t.card], flopSize:'small'});
      row['barrel' + i] = {solver:agg(N), engine:eagg(b)};
      if (t.rcall){ const R = s.dec['rcall' + i]; const b2 = built({tid:'p_rcall', ...base, dec:'rcall', board:[...s.board, t.card, t.river], bet:75}); row['rcall' + i] = {solver:agg(R), engine:eagg(b2)}; }
    });
    out.push(row);
  }
  return out;
}'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page()
        await pg.route('https://fonts.**', lambda r: r.abort())
        await pg.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(body='', content_type='application/javascript'))
        await pg.route('**/js/config.js', lambda r: r.fulfill(body="window.APP_CONFIG={supabaseUrl:'',supabaseAnonKey:''};", content_type='application/javascript'))
        await pg.goto('http://localhost:8765/'); await pg.wait_for_timeout(400)
        r = await pg.evaluate(JS)
        json.dump(r, open(sys.argv[1] if len(sys.argv)>1 else '/home/claude/nash/compare.json','w'))
        await b.close()
asyncio.run(main())
# summary
r=json.load(open(sys.argv[1] if len(sys.argv)>1 else '/home/claude/nash/compare.json'))
def tot(d, keys): return sum(d.get(k,0) for k in keys)
rows={'cbet':[], 'vc33':[], 'vc75':[], 'barrel':[], 'rcall':[]}
for x in r:
    for k,v in x.items():
        if k=='id': continue
        base=k.rstrip('0123456789') if not k.startswith('vc') else k
        rows.setdefault(base,[]).append((x['id'],v))
for node, lst in rows.items():
    if not lst: continue
    print(f'== {node} ({len(lst)})')
    if node=='cbet':
        sb=[tot(v['solver'],['bet','big','jam']) for _,v in lst]; eb=[tot(v['engine'],['bet','big','jam']) for _,v in lst]
        sbig=[tot(v['solver'],['big','jam']) for _,v in lst]; ebig=[tot(v['engine'],['big','jam']) for _,v in lst]
        print(' bet%% solver %.1f engine %.1f | big%% solver %.1f engine %.1f | overlap %.1f' % (sum(sb)/len(sb), sum(eb)/len(eb), sum(sbig)/len(sbig), sum(ebig)/len(ebig), sum(v['overlap'] for _,v in lst)/len(lst)))
        for (i,v),a,c in zip(lst,sb,eb): print('   %-22s bet s%5.1f e%5.1f  big s%5.1f e%5.1f ov %5.1f' % (i, a, c, tot(v['solver'],['big','jam']), tot(v['engine'],['big','jam']), v['overlap']))
    elif node.startswith('vc') or node=='rcall':
        f=lambda d,k: d.get(k,0)
        print(' fold s %.1f e %.1f | raise s %.1f e %.1f %s' % (sum(f(v['solver'],'fold') for _,v in lst)/len(lst), sum(f(v['engine'],'fold') for _,v in lst)/len(lst), sum(tot(v['solver'],['raise','jam']) for _,v in lst)/len(lst), sum(tot(v['engine'],['raise','jam']) for _,v in lst)/len(lst), ('| overlap %.1f' % (sum(v.get('overlap',0) for _,v in lst)/len(lst))) if node!='rcall' else ''))
    else:
        print(' bet s %.1f e %.1f' % (sum(tot(v['solver'],['bet','big','jam']) for _,v in lst)/len(lst), sum(tot(v['engine'],['bet','big','jam']) for _,v in lst)/len(lst)))
