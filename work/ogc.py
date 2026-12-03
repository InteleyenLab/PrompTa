import os
from PIL import Image, ImageDraw, ImageFont
OUT=r"Z:\.orkas\userWorkSpace\editar-prompta-generador-de-prom\site"
P=(104,72,216); WHITE=(255,255,255); LIGHT=(229,220,251)
def F(n,s): return ImageFont.truetype(os.path.join(r"C:\Windows\Fonts",n),s)
B=lambda s:F("segoeuib.ttf",s); R=lambda s:F("segoeui.ttf",s)
img=Image.new("RGB",(1200,630),P); d=ImageDraw.Draw(img)
d.rectangle([0,0,1200,10],fill=(76,47,168))
d.rectangle([0,620,1200,630],fill=(76,47,168))
x,y,s=96,196,132
d.rounded_rectangle([x,y,x+s,y+s],radius=int(s*0.29),fill=WHITE)
w=max(3,int(s*0.085)); cx=x+s*0.265; cy=y+s*0.5; h=s*0.225
d.line([(cx,cy-h),(cx+s*0.19,cy),(cx,cy+h)],fill=P,width=w,joint="curve")
d.line([(x+s*0.60,y+s*0.705),(x+s*0.755,y+s*0.705)],fill=P,width=w)
d.text((272,206),"Prompta",font=B(96),fill=WHITE)
d.text((96,392),"De tu solicitud a un prompt editable",font=R(44),fill=LIGHT)
d.text((96,452),"de seis bloques. Se arma en tu navegador.",font=R(44),fill=LIGHT)
img.convert("RGB").convert("P",palette=Image.ADAPTIVE,colors=16).save(os.path.join(OUT,"og_c.png"),"PNG",optimize=True)
print(os.path.getsize(os.path.join(OUT,"og_c.png")))
