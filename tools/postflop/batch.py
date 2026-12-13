import json, subprocess, os, time
R=json.load(open('ranges.json'))
BIN='/home/claude/solver/postflop-solver/target/release/examples/mtt'
spots=[]
bu=['AhKd2c','Ah7d2c','Ad9d5c','KhQd6c','Kh8d4c','Ks9s3d','QsJs9d','QhTd4c','Jh8d3c','JsTs7d','Th9d6c','9s8s4d','8h7d5c','7s6s3d','6h5d2c','7h7d2c','Ks8s3s','As5s4d']
for b in bu: spots.append(('srp_BU_BB',b))
for b in ['AhKd2c','Kh8d4c','QsJs9d','Jh8d3c','7s6s3d']: spots.append(('srp_CO_BB',b))
for b in ['Ah7d2c','KhQd6c','Th9d6c','8h7d5c','QsQd8s']: spots.append(('srp_UTG_BB',b))
for b in ['AhKd2c','Kh8d4c','9s8s4d','6h5d2c']: spots.append(('3bp_BU_CO',b))
os.makedirs('solved', exist_ok=True)
for key,b in spots:
    out=f'solved/{key}_{b}.json'
    if os.path.exists(out): continue
    d=R[key]
    t=time.time()
    r=subprocess.run([BIN, d['cal'], d['agg'], b, str(round(d['pot']*10)), str(round(d['behind']*10)), '33%, 75%', '3x', out, '0.015'], capture_output=True, text=True)
    print(key, b, r.stdout.strip(), r.stderr.strip()[-200:], round(time.time()-t), flush=True)
print('ALL DONE', flush=True)
