/**
 * One colour per active goal, shared by its ring, legend swatch and progress bar.
 * Every colour keeps >= 3:1 against paper/surface; the legend always names the goal too.
 */
export const GOAL_COLORS = ['#743c52', '#a04e37', '#5f6349', '#86642a', '#34505c'] as const
export const MAX_RINGS = GOAL_COLORS.length

export function goalColor(index: number): string {
  return GOAL_COLORS[index % GOAL_COLORS.length]
}
