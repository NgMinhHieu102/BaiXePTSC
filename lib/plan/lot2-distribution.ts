/** Full-size border symbols; the 52 displaced bikes are split evenly into C1/C2. */
export const LOT2_MID_PER_ROW = [53, 63, 70, 70, 70] as const
export const LOT2_BORDER_COUNTS = { TR: 60, BV: 18, PR: 30, LT1: 25, LT2: 15, MCL: 16, MCR: 64 } as const
export const LOT2_MID_TOTAL = LOT2_MID_PER_ROW.reduce((sum,n)=>sum+n*2,0)
export const LOT2_BORDER_TOTAL = Object.values(LOT2_BORDER_COUNTS).reduce((sum,n)=>sum+n,0)
export const LOT2_CANOPY_TOTAL = 320
export const LOT2_RELOCATED = 52
