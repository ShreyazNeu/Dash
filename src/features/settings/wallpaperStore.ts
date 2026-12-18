import Dexie from 'dexie'

// Same browser database and table as existing installations; no schema change.
const media=new Dexie('vos.wallpaper')
media.version(1).stores({images:'id'})
export const wallpapers=media.table<{id:string;blob:Blob},string>('images')
