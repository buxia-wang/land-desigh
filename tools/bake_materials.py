"""Bake seamless material swatches for the static viewer (NumPy and Pillow)."""
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / 'materials'
N = 512
rng = np.random.default_rng(127)
y, x = np.indices((N, N)) / N
tau = np.pi * 2


def noise(cols, rows):
    grid = rng.normal(0, 1, (rows, cols))
    i, j = (x*cols).astype(int), (y*rows).astype(int)
    u, v = x*cols-i, y*rows-j
    u, v = u*u*(3-2*u), v*v*(3-2*v)
    return ((1-u)*grid[j, i]+u*grid[j, (i+1)%cols])*(1-v) + (
        (1-u)*grid[(j+1)%rows, i]+u*grid[(j+1)%rows, (i+1)%cols])*v


def bake(name, base, tint, height, rough, metres):
    # Height is in metres. Canvas rows run opposite the glTF tangent V axis.
    dx = (np.roll(height,-1,1)-np.roll(height,1,1))*N/(2*metres[0])
    dy = (np.roll(height,-1,0)-np.roll(height,1,0))*N/(2*metres[1])
    n = np.stack((-dx,dy,np.ones_like(dx)),axis=-1)
    n /= np.linalg.norm(n,axis=-1,keepdims=True)
    color = np.array(base)[None,None,:] + tint[...,None]
    for suffix, image in [('color', color), ('normal',(n+1)*127.5), ('rough',255*rough)]:
        Image.fromarray(np.clip(image,0,255).astype('uint8')).save(
            OUT / f'{name}-{suffix}.jpg',quality=91,subsampling=0,optimize=True)


warp = noise(4,5)*.025 + noise(9,12)*.003
# The grain bends around an elliptical knot and continues on both sides.
kx=(x-.34+.5)%1-.5
ky=(y-.57+.5)%1-.5
knot=np.exp(-(kx/.105)**2-(ky/.18)**2)
grain=y+warp+.12*knot
rings=(.5+.5*np.sin(tau*(grain*28+.15*noise(4,10))))**6
pores=np.maximum(0,noise(74,220)-.65)
fiber=noise(13,220)
bake('oak',[181,144,100],8*noise(4,8)-25*rings+6*fiber-18*pores-28*knot,
     .00023*rings-.00033*pores+.00008*fiber,.53+.12*rings+.065*pores,(1.18,.46))

sand=noise(218,218); gravel=np.maximum(0,noise(98,98)-.9)
drag=.5+.5*np.sin(tau*(y*108+.44*noise(5,25)))
bake('concrete',[189,186,177],4*noise(5,5)+5*sand-9*gravel-6*drag,
     .00050*drag+.00043*sand-.0008*gravel,.85+.05*drag+.04*sand,(.70,.70))

chips=noise(155,155); mica=np.maximum(0,noise(202,202)-.95)
bake('stone',[189,186,176],6*noise(11,11)+13*chips-22*mica,
     .00032*chips+.00015*noise(260,260),.72+.08*chips-.13*mica,(.48,.48))

# Alternating thread crossings pick up grazing light in two directions.
warp=np.cos(tau*x*32); weft=np.cos(tau*y*32)
over=np.cos(tau*x*16)*np.cos(tau*y*16)
woven=np.maximum(warp+.48*over,weft-.48*over)
bake('linen',[230,228,219],11*woven+4*noise(28,96),.00016*woven,
     .92-.055*woven,(.045,.045))

peel=noise(124,124)
bake('enamel',[247,248,247],2*peel,.000045*peel,.54+.075*peel,(.095,.095))
brush=noise(6,240)+.28*noise(40,235)
bake('brushed',[231,233,232],5*brush,.000026*brush,.38+.12*brush,(.12,.12))
stucco=noise(95,95)+.42*noise(220,220)
bake('render',[241,238,230],5*stucco,.00068*stucco,.88+.05*stucco,(.28,.28))
edge=np.minimum.reduce([x,1-x,y,1-y])
face=np.clip(edge/.008,0,1)
bake('tile',[191,194,186],5*noise(8,8)+2*noise(180,180)-28*(1-face),
     .0018*face+.00011*noise(180,180),.57+.26*(1-face)+.03*noise(90,90),(.40,.40))
# Longitudinal bark fissures fork around slower variations in the cambium.
drift=noise(8,5)*.028+noise(22,14)*.009
valley=np.exp(-((np.sin(tau*(x+drift)*13))/.31)**2)
flakes=noise(100,30)
bake('bark',[112,99,79],9*flakes+7*noise(16,8)-27*valley,
     -.0025*valley+.0006*flakes,.91+.05*valley,(.65,.85))
grit=noise(200,200)
bake('coating',[243,244,243],2*noise(6,6)+4*grit,
     .00019*grit,.79+.07*grit,(.18,.18))
