// The shared surface is FP16. UI, protection mask, scene and temporal guides occupy
// disjoint quadrants. The upper left remains transparent until Chromium paints the game UI.
const canvas = document.querySelector('canvas'),
  iframe = document.querySelector('iframe')
const W = innerWidth / 2,
  H = innerHeight / 2
iframe.width = W
iframe.height = H
canvas.width = W * 2
canvas.height = H * 2
const context = canvas.getContext('webgpu')
const state = { frame: 0, mode: -1, sr: 0, nr: 0, reset: 0, fps: 0, error: '', available: false, active: false }
const key = 'xiang.desktop.ngx.1'
let prev = {}
try {
  prev = JSON.parse(localStorage.getItem(key)) || {}
} catch {}
let sequence = 0
const config = {
  reflex: false,
  fg: false,
  rays: 0,
  rr: false,
  mode: 1,
  neural: true,
  structure: 0.45,
  tone: 0.4,
  blend: 0.62,
}
for (const name in config) {
  if (typeof config[name] === 'boolean') {
    if (typeof prev[name] === 'boolean') config[name] = prev[name]
  } else if (
    Number.isFinite(prev[name]) &&
    prev[name] >= 0 &&
    prev[name] <= (name === 'mode' || name === 'rays' ? 2 : 1)
  )
    config[name] = prev[name]
}
if (!Number.isInteger(config.mode)) config.mode = 1
if (!Number.isInteger(config.rays) || config.mode !== 1) config.rays = 0
if (!config.rays) config.rr = false
if (config.fg) config.reflex = true
const size = () => (config.mode === 1 ? [Math.round((W * 2) / 3), Math.round((H * 2) / 3)] : [W, H])
let pipeline,
  uniform,
  params,
  group,
  source,
  guide,
  previousGeometry,
  previousSurface,
  reported = false
function upload(gpu, color, motion, geometry, surface, stampData) {
  if (!pipeline) {
    context.configure({ device: gpu, format: 'rgba16float', alphaMode: 'premultiplied', colorSpace: 'srgb' })
    const module = gpu.createShaderModule({
      code: `
    @group(0) @binding(0) var world:texture_2d<f32>;
    @group(0) @binding(1) var guides:texture_2d<f32>;
    @group(0) @binding(3) var geom:texture_2d<f32>;
    @group(0) @binding(4) var base:texture_2d<f32>;
    struct Data {a:vec4f,b:vec4f,c:vec4f};
    @group(0) @binding(2) var<uniform> stampData:Data;
    @vertex fn vs(@builtin(vertex_index) id:u32)->@builtin(position) vec4f {
       let corner=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
       return vec4f(corner[id],0,1);
    }
    @fragment fn fs(@builtin(position) pixel:vec4f)->@location(0) vec4f {
      let extent=vec2i(${W},${H});
      let pos=vec2i(pixel.xy);
      let xy=pos%extent;
      let dims=vec2i(textureDimensions(world));
      if(pos.y<extent.y) {
        if(pos.x<extent.x){return vec4f(0);}
        if(xy.y==0 && xy.x<8){
          switch xy.x{
            case 0:{return vec4f(.5,.25,.75,1);}
            case 1:{return vec4f(stampData.a.x/255.,stampData.a.yz+.5,1);}
            case 2:{return vec4f(stampData.a.w,stampData.b.x*.5,stampData.b.y,1);}
            case 3:{return vec4f(stampData.b.zw,stampData.c.x,1);}
            case 4:{return vec4f(stampData.c.y/4.,stampData.c.z/4000.,stampData.c.w/4.,1);}
            default:{return vec4f(0,0,0,1);}
          }
        }
        let xySrc=clamp((xy*dims)/extent,vec2i(0),dims-1);
        let n=textureLoad(geom,xySrc,0);
        let flags=u32(round(max(n.z,0.)))%512u;
        if(dims.x>=extent.x){
          let k=array<f32,4>(0.,.16,.4,1.);
          return vec4f(k[flags>>7u],0,0,1);
        }
        let nz=sqrt(max(0.,1.-dot(n.xy,n.xy)))*select(1.,-1.,n.z>=512.);
        let v=vec3f(n.xy,nz)/max(.0001,dot(abs(n.xy),vec2f(1))+abs(nz));
        let oct=select(v.xy,(1.-abs(v.yx))*select(vec2f(-1),vec2f(1),v.xy>=vec2f(0)),v.z<0.);
        return vec4f(f32(flags)/511.,oct*.5+.5,1.);
      }
      if(pos.y>=extent.y+dims.y){
        let uv=vec2i(pos.x%dims.x,pos.y-extent.y-dims.y+(pos.x/dims.x)*(dims.y/2));
        if(pos.x<2*dims.x && uv.y<dims.y){return vec4f(sqrt(clamp(textureLoad(base,uv,0).rgb,vec3f(0),vec3f(1))),1.);}
        return vec4f(0,0,0,1);
      }
      if(any(xy>=dims)){return vec4f(0,0,0,1);}
      if(pos.x<extent.x){
        let c=clamp(textureLoad(world,xy,0).rgb,vec3f(0),vec3f(250));
        return vec4f(c/(c+1.),1.);
      }
      let g=textureLoad(guides,xy,0);
      let mv=clamp(vec2f(-.5,.5)*g.xy*vec2f(dims),vec2f(-4095),vec2f(4095));
      let z=log2(1.+clamp(g.z,0.,4000.))/12.;
      return vec4f(.5+sign(mv)*log2(1.+abs(mv))/24.,z,1.);
    }`,
    })
    pipeline = gpu.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'vs' },
      fragment: { module, entryPoint: 'fs', targets: [{ format: 'rgba16float' }] },
    })
    uniform = gpu.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    params = new Float32Array(12)
  }
  if (source !== color || guide !== motion || previousSurface !== surface || previousGeometry !== geometry) {
    previousGeometry = geometry
    previousSurface = surface
    source = color
    guide = motion
    group = gpu.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 3, resource: geometry.createView() },
        { binding: 4, resource: surface.createView() },
        { binding: 0, resource: color.createView() },
        { binding: 1, resource: motion.createView() },
        { binding: 2, resource: { buffer: uniform } },
      ],
    })
  }
  params.set(stampData)
  gpu.queue.writeBuffer(uniform, 0, params)
  const encoder = gpu.createCommandEncoder(),
    pass = encoder.beginRenderPass({
      colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }],
    })
  pass.setPipeline(pipeline)
  pass.setBindGroup(0, group)
  pass.draw(3)
  pass.end()
  gpu.queue.submit([encoder.finish()])
  if (!reported) {
    reported = true
    console.log('surface', W, H, color.width, color.height, color.format, motion.format)
  }
}
window.xiangLink = {
  pads: { active: false, slots: [] },
  rumble: (slot, low, high, ms) => host.rumble(slot, low, high, ms),
  options: config,
  begin(playing) {
    // The SDK needs frame markers and Sleep even with the low-latency option off.
    if (state.reflexCap) host.begin(sequence, playing && (config.reflex || config.fg))
  },
  pose(data) {
    host.pose([sequence++, ...data])
  },
  size,
  state,
  upload,
  save() {
    localStorage.setItem(key, JSON.stringify(config))
  },
  capture: (on) => host.action(on ? 'capture' : 'release'),
  fullscreen: () => host.action('fullscreen'),
  quit: () => host.action('quit'),
}
host.pads((packet) => {
  const old = window.xiangLink.pads
  window.xiangLink.pads = packet
  const f = iframe.contentWindow
  if (!f) return
  if (old.active !== packet.active) f.dispatchEvent(new f.Event(packet.active ? 'focus' : 'blur'))
  if (old.slots.map((s) => s[0]).join() !== packet.slots.map((s) => s[0]).join())
    f.dispatchEvent(new f.Event('pad-legend'))
  // Preserve discrete edges even when press and release fall within one rendered frame.
  // Analog values remain sampled at simulation time.
  if (
    packet.active &&
    (old.slots.length !== packet.slots.length ||
      packet.slots.some((slot, i) => {
        const prev = old.slots[i]
        return (
          !prev ||
          slot[0] !== prev[0] ||
          slot[1] !== prev[1] ||
          [2, 3].some((t) => slot[t] > 132 !== prev[t] > 132)
        )
      }))
  )
    f.dispatchEvent(new f.Event('xiang-pad-edge'))
})
host.look((movementX, movementY) => {
  const f = iframe.contentWindow
  if (f.document.body.dataset.page !== 'play' || f.document.body.dataset.device !== 'keyboard') return
  f.document.getElementById('world')?.dispatchEvent(
    new f.PointerEvent('pointermove', {
      pointerType: 'mouse',
      bubbles: true,
      movementX,
      movementY,
    }),
  )
})
host.status((data) => {
  Object.assign(state, data)
})
iframe.src = '/index.html'
iframe.onload = () => {
  iframe.focus()
}
