export type Habit = {id:string; title:string; createdAt:string; updatedAt:string; archivedAt?:string}
export type HabitCompletion = {id:string; habitId:string; date:string; completedAt:string}
