/** Catalog-driven, fully composed identities; no client-supplied paths or
 * mix-and-match fallback. Different authored cels share the same legal pivots. */
export type AppearanceArt = {portrait:string;walk:string;walk_columns:number;idle_column:number;walk_sequence:number[];strike:string;punch:string;kick:string;dodge:string;posture:string;horse:string;flying_sword:string};
export type AppearancePreset = {id:string;name:string;body_id:string;sex:"male"|"female";age_style:"young"|"adult"|"elder";hair_id:string;hair_name:string;outfit_id:string;outfit_name:string;animation_variant:string;art:AppearanceArt};
export type AppearanceImages = Record<"portrait"|"walk"|"strike"|"punch"|"kick"|"dodge"|"posture"|"horse"|"flying_sword",HTMLImageElement>;
const keys=["portrait","walk","strike","punch","kick","dodge","posture","horse","flying_sword"] as const;
export function appearanceWalk(preset:AppearancePreset,moving:boolean,t:number){
 const a=preset.art;
 return moving?a.walk_sequence[Math.floor(Math.max(0,t)/105)%a.walk_sequence.length]:a.idle_column;
}
export function appearanceDimensions(preset:AppearancePreset,key:typeof keys[number]):[number,number]{
 return key==="portrait"?[96,112]:key==="walk"?[preset.art.walk_columns*32,160]:key==="posture"?[64,160]:key==="horse"||key==="flying_sword"?[384,384]:[256,256];
}
export function validAppearancePreset(p:AppearancePreset):boolean{
 if(!p?.id||!p.art||!["male","female"].includes(p.sex)||!["young","adult","elder"].includes(p.age_style)||![3,4].includes(p.art.walk_columns)||!Number.isInteger(p.art.idle_column)||p.art.idle_column<0||p.art.idle_column>=p.art.walk_columns||!p.art.walk_sequence.length)return false;
 if(!p.art.walk_sequence.every(n=>Number.isInteger(n)&&n>=0&&n<p.art.walk_columns))return false;
 return keys.every(k=>typeof p.art[k]==="string"&&/^[a-zA-Z0-9_/-]+\.png$/.test(p.art[k]));
}
export class AppearanceLibrary {
 private loaded=new Map<string,AppearanceImages>();
 private pending=new Map<string,Promise<AppearanceImages>>();
 private pinned="";
 pin(id:string){this.pinned=id;}
 get(id:string){return this.loaded.get(id);}
 async load(preset:AppearancePreset,protectedId?:string):Promise<AppearanceImages>{
  if(!validAppearancePreset(preset))throw Error("Diện mạo không hợp lệ.");
  const id=preset.id,existing=this.loaded.get(id);if(existing)return existing;
  const job=this.pending.get(id);if(job)return job;
  const loading=(async()=>{
   const entries=await Promise.all(keys.map(async key=>{
    const image=new Image(),[w,h]=appearanceDimensions(preset,key);
    await new Promise<void>((resolve,reject)=>{
     image.onload=()=>image.naturalWidth===w&&image.naturalHeight===h?resolve():reject(Error("Sai kích thước ảnh "+key));
     image.onerror=()=>reject(Error("Không tải được ảnh "+key));image.src="assets/"+preset.art[key];
    });
    return [key,image] as const;
   }));
   const result=Object.fromEntries(entries) as AppearanceImages;
   this.loaded.set(id,result);
   // Active identity never evicted while selecting a preview.
   for(const old of this.loaded.keys()){if(this.loaded.size<=4)break;if(old!==id&&old!==protectedId&&old!==this.pinned)this.loaded.delete(old);}
   return result;
  })();
  this.pending.set(id,loading);try{return await loading;}finally{this.pending.delete(id);}
 }
}
export const appearanceSex={male:"Nam",female:"Nữ"} as const;
export const appearanceAge={young:"Trẻ",adult:"Trưởng thành",elder:"Lão thành"} as const;
