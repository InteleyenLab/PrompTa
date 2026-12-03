import os
from PIL import Image, ImageDraw, ImageFont
OUT=os.path.join(os.path.dirname(os.path.abspath(".")),"site")
OUT=r"Z:\.orkas\userWorkSpace\editar-prompta-generador-de-prom\site"
P=(104,72,216); DEEP=(76,47,168); INK=(32,33,58); MUTED=(91,95,118); WASH=(247,246,251); WHITE=(255,255,255); SOFT=(241,236,253); LINE=(216,205,248)
def F(names,size):
    for n in names:
        p=os.path.join(r"C:\Windows\Fonts",n)
        if os.path.exists(p): return ImageFont.truetype(p,size)
    raise SystemExit("font")
B=lambda s:F(["segoeuib.ttf","arialbd.ttf"],s); R=lambda s:F(["segoeui.ttf","arial.ttf"],s)
img=Image.new("RGB",(1200,630),WASH); d=ImageDraw.Draw(img)
d.ellipse([-200,-240,320,280],fill=(238,232,252)); d.ellipse[0] if False else None
d.ellipse([960,450,1340,830],fill=(232,224,249))
d.rounded_rectangle([56,52,1144,578],radius=44,fill=WHITE,outline=(231,228,240),width=2)
x,y,s=112,110,104
d.rounded_rectangle([x,y,x+s,y+s],radius=int(s*0.29),fill=P)
w=max(3,int(s*0.085)); cx=x+s*0.265; cy=y+s*0.5; h=s*0.225
d.line([(cx,cy-h),(cx+s*0.19,cy),(cx,cy+h)],fill=WHITE,width=w,joint="curve")
d.line([(x+s*0.60,y+s*0.705),(x+s*0.755,y+s*0.705)],fill=WHITE,width=w)
d.text((248,120),"Prompta",font=B(86),fill=INK)
d.text((112,268),"De tu solicitud a un prompt",font=B(54),fill=INK)
d.text((112,338),"editable de seis bloques",font=B(54),fill=INK)
d.rounded_rectangle([112,432,690,490],radius=14,fill=SOFT,outline=LINE)
d.text((136,447),"Rol · Tarea · Contexto · Tono · Formato · Límites",font=B(22),fill=DEEP)
d.text((112,522),"Se arma en tu navegador. Sin registro.",font=R(24),fill=MUTED)
img.convert("RGB").convert("P",palette=Image.ADAPTIVE,colors=32).save(os.path.join(OUT,"og_b.png"),"PNG",optimize=True)
print(os.path.getsize(os.path.join(OUT,"og_b.png")))
