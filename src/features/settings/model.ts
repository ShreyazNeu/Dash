type Json = string|number|boolean|null|Json[]|{[key:string]:Json}
export type Setting = {key:string; value:Json}
