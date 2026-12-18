import type { Job } from './jobs.ts'
import type { Pt } from '../geo/geo.ts'
type Task = [string, string, string, string, string]
type Shift = {
  role: string
  detail: string
  pay: number
  travel: 'walk' | 'drive' | 'either'
  from: Pt
  to: Pt
  tasks: [Task, Task]
}
// Jobs, stops and prices are fictional game scenarios. They never label a real merchant.
export const dock: Pt = [-135, -126]
export const shifts: Shift[] = [
  {
    role: '外卖配送员',
    detail: '核对尾号，步行或骑共享电动车送餐',
    pay: 18,
    travel: 'either',
    from: [-135, -128],
    to: [-135.7, -101],
    tasks: [
      ['领取餐袋', '尾号 0628 · 备注不加辣', '取 0628 微辣', '取 0628 免辣', '取 0826 免辣'],
      ['交付订单', '收货人指定放前台，尾号 0628', '交到 0628 前台', '交给 0826', '放在路边'],
    ],
  },
  {
    role: '交警',
    detail: '步行巡查，先保障行人过街，再处理路口排队',
    pay: 32,
    travel: 'walk',
    from: [-101.7, 70],
    to: [-101.7, 52],
    tasks: [
      ['疏导行人', '人行横道上还有行人，转弯车正在接近', '让车辆加速', '暂停转弯车辆放行', '示意人群后退'],
      ['疏通队列', '前方出口被占满，排队车已抵达停止线', '让队伍继续进入', '引导占用人行道', '在路口外等候'],
    ],
  },
  {
    role: '出租车司机',
    detail: '驾驶巡游出租车接客，停车结算车费',
    pay: 24,
    travel: 'drive',
    from: [-125.9, -129],
    to: [-126.62, -99],
    tasks: [
      ['接上乘客', '乘客扬招前往本段终点，按表收费', '乘客上车后打表', '提前结束行程', '不打表'],
      ['打印凭条', '本次计价 24 元，乘客支付 50 元', '找零 16 元', '找零 26 元', '找零 36 元'],
    ],
  },
  {
    role: '网约车司机',
    detail: '按预约尾号接人，核实下客点',
    pay: 27,
    travel: 'drive',
    from: [-125.9, -129],
    to: [-126.86, -89],
    tasks: [
      ['核验手机尾号', '平台派单为尾号 3162 的乘客', '接 3126', '接 3612', '接 3162'],
      ['结束行程', '订单已在线支付，乘客已下车', '确认送达', '重复收现金', '再次派单'],
    ],
  },
  {
    role: '商贩',
    detail: '去备货点配货，回摊位为顾客找零',
    pay: 16,
    travel: 'walk',
    from: [-101.7, 70],
    to: [-101.7, 45],
    tasks: [
      ['备货装筐', '顾客预订三份，每份两只，现有一只', '补 5 只', '补 4 只', '补 6 只'],
      ['收款找零', '三份每份 8 元，收到 30 元', '找零 8 元', '找零 4 元', '找零 6 元'],
    ],
  },
  {
    role: '门店销售',
    detail: '柜台接待，按预算配货后核销',
    pay: 23,
    travel: 'walk',
    from: [-101.7, 70],
    to: [-101.7, 60],
    tasks: [
      ['接待顾客', '顾客想要不超过 80 元的蓝色水杯', '蓝杯 95 元', '蓝杯 69 元', '红杯 39 元'],
      ['核销优惠券', '售价 69 元，减免 15 元', '实收 54 元', '实收 64 元', '实收 59 元'],
    ],
  },
]
export const answers = [
  [1, 0],
  [1, 2],
  [0, 1],
  [2, 0],
  [0, 2],
  [1, 0],
]
export function shiftJob(index: number): Job {
  const s = shifts[index]
  return {
    id: 'shift' + index,
    shift: index,
    travel: s.travel,
    name: s.role + ' · 街区班次',
    taxi: index === 2,
    reward: s.pay,
    steps: [
      [...s.from, s.tasks[0][0]],
      [...s.to, s.tasks[1][0]],
    ],
  }
}
export function allows(job: Job, drive: boolean, bike = false) {
  if (job.travel === 'either') return !drive || bike
  return job.travel === 'walk' ? !drive : drive && !bike
}
