from pathlib import Path
import numpy as np
from PIL import Image
root = Path('artifacts/rtx')
for i in range(3):
    name = str(i)
    src = root/'probe'
    dst = root/'live/proof'
    dst.mkdir(exist_ok=True, parents=True)
    c = np.fromfile(src/(name+'.dlss'),'<f2').astype('f4').reshape(1080,1920,4)
    x = np.maximum(0,c[:,:,:3])
    c[:,:,:3]=np.clip(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0,1)**(1/2.2)
    c[:,:,3]=1
    c.astype('<f2').tofile(dst/(name+'.rgb'))
    a = np.fromfile(src/(name+'.motion'),'<f2').astype('f4').reshape(720,1280,4)
    np.clip(3400/(3400-.14)*(1-.14/np.maximum(.14,a[:,:,2])),0,1).astype('<f4').tofile(dst/(name+'.depth'))
    (np.clip(a[:,:,:2],-2,2)*[-640,360]).astype('<f2').tofile(dst/(name+'.mv'))
    if i==2: Image.fromarray(np.uint8(c[:,:,:3]*255)).save(dst/'input.jpg',quality=95)
