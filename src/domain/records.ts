import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {
    "key": "x1",
    "label": "起点横坐标",
    "type": "number",
    "unit": "px",
    "min": -3000,
    "max": 3000,
    "step": 1
  },
  {
    "key": "y1",
    "label": "起点纵坐标",
    "type": "number",
    "unit": "px",
    "min": -3000,
    "max": 3000,
    "step": 1
  },
  {
    "key": "x2",
    "label": "终点横坐标",
    "type": "number",
    "unit": "px",
    "min": -3000,
    "max": 3000,
    "step": 1
  },
  {
    "key": "y2",
    "label": "终点纵坐标",
    "type": "number",
    "unit": "px",
    "min": -3000,
    "max": 3000,
    "step": 1
  },
  {
    "key": "weight",
    "label": "置信权重",
    "type": "number",
    "unit": "",
    "min": 0.1,
    "max": 10,
    "step": 0.1
  }
]

/**
 * 街角写生样例：墙角在 x=392 附近，左右两面墙的同向延线分别收敛到
 * 同一条水平线 y≈150 上的两个消失点。102-6 为石材缺角导致描线偏低的
 * 超差线；102-12 / 102-13 是分不清侧面的短线，标记为「侧面待定」，
 * 演算时保留在校稿单上但不参与任一面拟合。
 */
export const seedRecords: Item[] = [
  {
    "id": "102-1",
    "name": "左墙檐口上缘",
    "group": "街角左墙",
    "face": "left",
    "note": "沿左墙檐口向左收束，终点贴近墙角。",
    "values": { "x1": 44, "y1": 112, "x2": 392, "y2": 74, "weight": 1 }
  },
  {
    "id": "102-2",
    "name": "左墙檐口下缘",
    "group": "街角左墙",
    "face": "left",
    "note": "檐口下沿与上缘同方向。",
    "values": { "x1": 44, "y1": 124, "x2": 392, "y2": 98, "weight": 1 }
  },
  {
    "id": "102-3",
    "name": "左墙二层窗上沿",
    "group": "街角左墙",
    "face": "left",
    "note": "窗框上沿，手绘端点略有抖动。",
    "values": { "x1": 44, "y1": 159, "x2": 392, "y2": 168, "weight": 1 }
  },
  {
    "id": "102-4",
    "name": "左墙二层窗台下缘",
    "group": "街角左墙",
    "face": "left",
    "note": "窗台下缘与窗上沿平行。",
    "values": { "x1": 44, "y1": 175, "x2": 392, "y2": 200, "weight": 1 }
  },
  {
    "id": "102-5",
    "name": "左墙首层窗台下缘",
    "group": "街角左墙",
    "face": "left",
    "note": "从窗框左端描到墙角。",
    "values": { "x1": 44, "y1": 209, "x2": 392, "y2": 268, "weight": 1 }
  },
  {
    "id": "102-6",
    "name": "左墙石栏压顶",
    "group": "街角左墙",
    "face": "left",
    "note": "石材缺角导致外端描线偏低，置信权重调低，需回原稿复核。",
    "values": { "x1": 44, "y1": 278, "x2": 392, "y2": 330, "weight": 0.5 }
  },
  {
    "id": "102-7",
    "name": "右墙檐口上缘",
    "group": "街角右墙",
    "face": "right",
    "note": "沿右墙檐口向右收束。",
    "values": { "x1": 660, "y1": 110, "x2": 392, "y2": 70, "weight": 1 }
  },
  {
    "id": "102-8",
    "name": "右墙檐口下缘",
    "group": "街角右墙",
    "face": "right",
    "note": "右墙檐口下沿。",
    "values": { "x1": 660, "y1": 122, "x2": 392, "y2": 94, "weight": 1 }
  },
  {
    "id": "102-9",
    "name": "右墙二层窗上沿",
    "group": "街角右墙",
    "face": "right",
    "note": "右侧窗框上沿。",
    "values": { "x1": 660, "y1": 160, "x2": 392, "y2": 170, "weight": 1 }
  },
  {
    "id": "102-10",
    "name": "右墙首层窗台下缘",
    "group": "街角右墙",
    "face": "right",
    "note": "从墙角向右窗框收束。",
    "values": { "x1": 660, "y1": 211, "x2": 392, "y2": 272, "weight": 1 }
  },
  {
    "id": "102-11",
    "name": "右下台阶踏面",
    "group": "街角右墙",
    "face": "right",
    "note": "取一级台阶踏面边缘。",
    "values": { "x1": 660, "y1": 247, "x2": 392, "y2": 344, "weight": 1 }
  },
  {
    "id": "102-12",
    "name": "墙角残檐短笔",
    "group": "街角杂线",
    "face": "uncertain",
    "note": "墙角附近一截残檐，长度短，无法判断归左墙还是右墙；保留待讲师定面。",
    "values": { "x1": 306, "y1": 84, "x2": 352, "y2": 78, "weight": 1 }
  },
  {
    "id": "102-13",
    "name": "窗间墙短描",
    "group": "街角杂线",
    "face": "uncertain",
    "note": "窗间墙上的短描，方向接近水平线，分不出侧面；不删除、不凑数。",
    "values": { "x1": 430, "y1": 205, "x2": 448, "y2": 202, "weight": 1 }
  }
]
