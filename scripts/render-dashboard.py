# Renders dashboard.png from REAL API data of a running Hub, v2 console layout.
# Honest status: PIL render (headless Chromium blocked on this VM); every
# number shown comes from the live API response, nothing illustrative.
import json, os, urllib.request
from PIL import Image, ImageDraw, ImageFont
B=os.environ.get('NIKA_URL','http://127.0.0.1:18319')
def get(p):
    with urllib.request.urlopen(B+p,timeout=5) as r: return json.load(r)
ov=get('/api/overview'); props=get('/api/proposals')['proposals']
W,H=1600,1000
im=Image.new('RGB',(W,H),(6,10,19)); d=ImageDraw.Draw(im)
def font(sz,bold=False):
    f='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
    try: return ImageFont.truetype(f,sz)
    except Exception: return ImageFont.load_default()
PANEL=(13,20,36); LINE=(27,38,64); TXT=(231,236,246); MUT=(147,160,187); DIM=(95,109,138)
CY=(64,214,234); VI=(168,152,250); AM=(239,183,101); OK=(79,208,160); ERR=(242,119,144)
# top bar
d.rectangle([0,0,W,60],fill=(8,12,22)); d.line([0,60,W,60],fill=LINE)
try:
    logo=Image.open(os.path.join(os.path.dirname(__file__),'..','public','logo-dark.png')).convert('RGBA')
    logo.thumbnail((190,34)); im.paste(logo,(24,13),logo)
except Exception:
    d.text((24,18),'NIKA AI HUB',font=font(18,True),fill=TXT)
x=250
for g in ['Command','Capacity','Routing','Clients','Trust & System']:
    d.text((x,20),g,font=font(15,g=='Command'),fill=TXT if g=='Command' else MUT)
    if g=='Command': d.line([x,59,x+86,59],fill=CY,width=2)
    x+= {'Command':110,'Capacity':105,'Routing':95,'Clients':85,'Trust & System':140}[g]
d.rounded_rectangle([880,13,1180,47],9,outline=LINE,fill=PANEL)
d.text((896,21),'Search providers, models, clients…',font=font(13),fill=DIM)
paused=ov.get('external_routing_paused')
pills=[('External paused' if paused else 'Healthy',ERR if paused else OK),
       (f"Paid ceiling  ${ov['paid_ceiling_usd']}",AM),(f"Proposals  {ov['proposals']}",VI)]
x=1200
for label,col in pills:
    w=24+len(label)*8
    d.rounded_rectangle([x,14,x+w,46],16,outline=LINE,fill=PANEL)
    d.ellipse([x+12,26,x+19,33],fill=col); d.text((x+26,21),label,font=font(13),fill=TXT); x+=w+10
# sub tabs
d.rectangle([0,61,W,105],fill=(10,16,29)); d.line([0,105,W,105],fill=LINE)
x=28
for p in ['Command Center','Live Traffic','Insights']:
    if p=='Command Center': d.rounded_rectangle([x-10,70,x+128,97],7,fill=(18,27,48),outline=(39,53,90))
    d.text((x,75),p,font=font(14,p=='Command Center'),fill=TXT if p=='Command Center' else MUT); x+=160
d.text((1120,76),'Live console · real Hub data · loopback · no telemetry',font=font(12),fill=DIM)
if paused:
    d.rounded_rectangle([28,118,W-28,158],12,fill=(60,22,32),outline=ERR)
    d.text((46,129),'■ All external routing is paused. Only local models answer until you resume.',font=font(14,True),fill=(255,211,219))
    top=176
else: top=130
d.text((28,top),'Command Center',font=font(27,True),fill=TXT)
d.text((28,top+38),'Is the power plant healthy, what capacity do I have, and what needs my decision?',font=font(15),fill=MUT)
tiles=[('HUB HEALTH','External paused' if paused else 'Healthy','Local only until resumed' if paused else 'Loopback · real data'),
       ('NIKA STUDIO · CLIENT #1','Paired' if ov.get('studio',{}).get('enabled') else 'Not paired',f"last seen {ov.get('studio',{}).get('last_seen') or 'Unknown'}"),
       ('PAID CEILING',f"${ov['paid_ceiling_usd']:.2f}",'Never silent paid'),
       ('DECISIONS WAITING',str(ov['proposals']),'Discovery proposals')]
x=28; ty=top+78
for k,v,s in tiles:
    d.rounded_rectangle([x,ty,x+372,ty+104],14,fill=PANEL,outline=LINE)
    d.text((x+20,ty+16),k,font=font(12),fill=MUT)
    d.text((x+20,ty+42),v,font=font(22,True),fill=TXT)
    d.text((x+20,ty+74),s,font=font(13),fill=MUT); x+=388
# ledger
ly=ty+124
d.rounded_rectangle([28,ly,1030,ly+430],14,fill=PANEL,outline=LINE)
d.text((48,ly+18),'Capacity ledger',font=font(16,True),fill=TXT)
d.text((700,ly+20),'pool-deduplicated · one account per provider',font=font(12),fill=DIM)
lines=ov['ledger']['lines']; mx=max([1]+[float(l['amount'] or 0) for l in lines])
yy=ly+56
for l in lines:
    d.line([48,yy-8,1010,yy-8],fill=LINE)
    d.text((48,yy),l['line'],font=font(13),fill=DIM)
    d.text((92,yy),str(l['name'])[:38],font=font(15),fill=TXT)
    d.text((92,yy+20),f"{l['type']} · {l['unit']}",font=font(12),fill=DIM)
    d.rounded_rectangle([560,yy+8,560+220,yy+15],4,fill=(26,36,64))
    bw=int(220*float(l['amount'] or 0)/mx)
    if bw: d.rounded_rectangle([560,yy+8,560+bw,yy+15],4,fill=VI if l['line']=='L3' else CY)
    d.text((820,yy),f"{l['amount']} {l['unit']}",font=font(14,True),fill=TXT)
    yy+=46
d.text((48,yy+2),'Stocks and flows are never added together.',font=font(12),fill=DIM)
# decision inbox
d.rounded_rectangle([1050,ly,1572,ly+430],14,fill=PANEL,outline=LINE)
d.text((1070,ly+18),'Decision inbox',font=font(16,True),fill=TXT)
d.text((1450,ly+20),'awaiting owner',font=font(12),fill=DIM)
yy=ly+58
if not props:
    d.text((1070,yy),'No proposals waiting.',font=font(14),fill=MUT)
    d.text((1070,yy+24),'Discovery proposes verified models here.',font=font(13),fill=DIM)
for p in props[:6]:
    d.line([1070,yy-8,1552,yy-8],fill=LINE)
    d.text((1070,yy),str(p['display_name'])[:30],font=font(15,True),fill=TXT)
    d.text((1070,yy+22),f"{p['provider']} · reliability {p['score']}/100",font=font(12),fill=DIM)
    d.rounded_rectangle([1430,yy,1510,yy+26],13,outline=CY)
    d.text((1446,yy+5),str(p['capacity_class'])[:10],font=font(11),fill=CY)
    yy+=58
out=os.path.expanduser('~/workspace/your_files/nika-ai-hub/dashboard.png')
os.makedirs(os.path.dirname(out),exist_ok=True); im.save(out); print(out,os.path.getsize(out))
