import numpy as np
from PIL import Image
from pathlib import Path
import sys
p=Path('artifacts/rtx/live/proof')
for i in ['0','1','2']:
    def load(ext):
        return np.fromfile(p/(i+'.'+ext),'<f2').astype('f4').reshape(1080,1920,4)[:,:,:3]
    a=load('rgb')
    b=load('result')
    print(i, b.min(), b.max(), b.mean(), 'MAD', np.abs(a-b).mean(), 'changed',np.mean(np.abs(a-b)>.01))
    assert np.isfinite(b).all() and b.std()>.02
    if i=='2':
        c=np.concatenate([a[:,480:1440],b[:,480:1440]],axis=1)
        Image.fromarray(np.uint8(np.clip(c,0,1)*255)).resize((1000,563)).save(p/(sys.argv[1]+'.jpg'),quality=93)
        b.astype('<f2').tofile(p/(sys.argv[1]+'.f16'))
