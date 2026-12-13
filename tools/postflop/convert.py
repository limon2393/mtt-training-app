import json, base64, struct, glob, os, re
OUT='/home/claude/mtt-pro/data/solver'; os.makedirs(OUT, exist_ok=True)
def keymap(actions, kind, pot):
    keys=[]; labels=[]
    bets=[a for a in actions if a.startswith('Bet(')]
    for a in actions:
        m=re.match(r'(\w+)(?:\((\d+)\))?', a); name, amt = m.group(1), m.group(2)
        if name=='Check': keys.append('check'); labels.append('Check')
        elif name=='Fold': keys.append('fold'); labels.append('Fold')
        elif name=='Call': keys.append('call'); labels.append('Call')
        elif name=='AllIn': keys.append('jam'); labels.append('All-in')
        elif name=='Raise': keys.append('raise'); labels.append(f'Raise to {int(amt)/10:g}bb')
        elif name=='Bet':
            pct=round(int(amt)/pot*100)
            if kind=='cbet': k='bet' if a==bets[0] and len(bets)>1 else ('big' if len(bets)>1 else 'bet')
            else: k='bet'
            keys.append(k); labels.append(f'Bet {pct}%')
    return keys, labels
def enc(node, kind, pot):
    n=len(node['hands']); A=len(node['actions'])
    keys, labels = keymap(node['actions'], kind, pot)
    w=node['w']; mx=max(w) or 1
    buf=bytearray()
    for h in range(n):
        buf.append(int(round(w[h]/mx*255)))
        for a in range(A): buf.append(int(round(max(0,min(1,node['s'][a*n+h]))*200)))
        for a in range(A): buf += struct.pack('<h', int(round(max(-327,min(327,node['ev'][a*n+h]/10))*100)))
    return {'keys':keys, 'labels':labels, 'hands':''.join(node['hands']), 'b':base64.b64encode(bytes(buf)).decode()}
index=[]
for f in sorted(glob.glob('/home/claude/nash/solved/*.json')):
    d=json.load(open(f)); name=os.path.basename(f)[:-5]
    pt, agg, cal, board = name.split('_')
    P=d['pot']; S=d['stack']
    nodes={'cbet':enc(d['ip'],'cbet',P)}
    bets=[k for k in d['vs']]
    for k in bets:
        amt=int(re.search(r'\((\d+)\)',k).group(1)); pct=round(amt/P*100)
        nodes['vc%d'%pct]={**enc(d['vs'][k],'vc',P), 'bet':amt/10, 'pct':pct}
    turns=[]
    small=[a for a in d['ip']['actions'] if a.startswith('Bet(')]
    b1=int(re.search(r'\((\d+)\)',small[0]).group(1)) if small else 0
    for i,t in enumerate(d.get('turns',[])):
        Pt=P+2*b1
        tn={'card':t['card'], 'pot':Pt/10, 'expl':t.get('expl'), 'barrel':enc(t['barrel'],'barrel',Pt)}
        if 'rcall' in t:
            tb=[a for a in t['barrel']['actions'] if a.startswith('Bet(')]
            b2=int(re.search(r'\((\d+)\)',tb[0]).group(1)) if tb else round(Pt*0.66); Pr=Pt+2*b2; rb=min(round(Pr*0.75), S-b1-b2)
            tn['river']=t['river']; tn['rpot']=Pr/10; tn['rbet']=rb/10; tn['rcall']=enc(t['rcall'],'rcall',Pr)
        turns.append(tn)
    spot={'id':name,'pt':pt,'agg':agg,'cal':cal,'board':[board[i:i+2] for i in range(0,6,2)],'pot':P/10,'stack':S/10,'expl':d['expl'],'b1':b1/10,'nodes':nodes,'turns':turns}
    json.dump(spot, open(f'{OUT}/{name}.json','w'), separators=(',',':'))
    index.append({'id':name,'pt':pt,'agg':agg,'cal':cal,'board':spot['board'],'expl':d['expl'],'n':len(turns)})
json.dump(index, open(f'{OUT}/index.json','w'), separators=(',',':'))
print(len(index), 'spots;', sum(os.path.getsize(f'{OUT}/{x["id"]}.json') for x in index)//1024, 'KB')
