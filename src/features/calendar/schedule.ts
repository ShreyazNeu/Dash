export const calendarMin='1000-01-01'
export const calendarMax='9999-12-31'
export const calendarYear=(date:Date)=>date.getFullYear()>=1000&&date.getFullYear()<=9999

export const localClock=(iso?:string)=>iso?new Date(iso).toTimeString().slice(0,5):'09:00'
