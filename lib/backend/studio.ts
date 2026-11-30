import type { User } from "@supabase/supabase-js"
import { studioWardrobe, legacyWardrobe, type Garment } from "@/lib/studio-wardrobe"
import { checked, database } from "./store"
import type { PublicPost, StudioData, StudioJob, SavedOutfit } from "./types"

export const catalog = [...studioWardrobe,...legacyWardrobe]
const catalogMap = new Map(catalog.map(g=>[g.id,g]))
type GarmentRow = {id:string;catalog_key:string|null;asset_id:string|null;name:string;slot:Garment["slot"];style:Garment["style"]}
export function asGarment(row:GarmentRow): Garment {
  const art = row.catalog_key ? catalogMap.get(row.catalog_key)?.art : {kind:"photo" as const,src:"/api/media/"+row.asset_id}
  if (!art) throw new Error("Unknown sample garment")
  return {id:row.id,name:row.name,style:row.style,slot:row.slot,art}
}
export async function prepareAccount(user:User): Promise<void> {
  const db=database()
  // Ignore conflicts so repeat logins preserve the creator's edited profile.
  const handle="wear_"+user.id.replaceAll("-","").slice(0,24)
  const profile=await db.from("profiles").upsert({id:user.id,handle,display_name:handle},{onConflict:"id",ignoreDuplicates:true})
  if(profile.error) throw new Error(profile.error.message)
  const seeds=studioWardrobe.map(g=>({owner_id:user.id,catalog_key:g.id,name:g.name,slot:g.slot,style:g.style}))
  const seeded=await db.from("garments").upsert(seeds,{onConflict:"owner_id,catalog_key",ignoreDuplicates:true})
  if(seeded.error) throw new Error(seeded.error.message)
}
export async function catalogGarment(owner:string,key:string):Promise<Garment> {
  const piece=catalogMap.get(key)
  if(!piece) throw new Error("Unknown sample piece")
  const db=database()
  const row=checked(await db.from("garments").upsert({owner_id:owner,catalog_key:key,name:piece.name,slot:piece.slot,style:piece.style},{onConflict:"owner_id,catalog_key"}).select().single())
  return asGarment(row as GarmentRow)
}
export const postFields="id,author_id,caption,cover_asset_id,thumbnail_id,published_snapshot,parent_post_id,published_at,profiles!posts_author_id_fkey(handle,display_name)"
export async function livePost(id:string): Promise<PublicPost|null> {
  const {data,error}=await database().from("posts").select(postFields).eq("id",id).is("withdrawn_at",null).maybeSingle()
  if(error) throw new Error(error.message)
  return data as unknown as PublicPost|null
}
export async function loadStudio(user:User, reference:PublicPost|null, sample:string[]):Promise<StudioData> {
  await prepareAccount(user)
  const selected=await Promise.all(sample.map(key=>catalogGarment(user.id,key)))
  const db=database()
  const [items,fits,jobs,profile]=await Promise.all([
    db.from("garments").select("*").eq("owner_id",user.id).order("name"),
    db.from("outfits").select("id,remixed_from_post_id,outfit_items(garment_id,slot)").eq("owner_id",user.id).eq("archived",false).order("created_at",{ascending:false}),
    db.from("ai_jobs").select("id,kind,outfit_id,status,results,error,reviewed_at").eq("owner_id",user.id).order("created_at",{ascending:false}).limit(100),
    db.from("profiles").select("handle").eq("id",user.id).single()
  ])
  const wardrobe=checked(items).map(row=>asGarment(row as GarmentRow))
  const byId=new Map(wardrobe.map(g=>[g.id,g]))
  const saved:SavedOutfit[]=checked(fits).map(f=>{
    const parts=f.outfit_items.map(i=>byId.get(i.garment_id)!)
    return {id:f.id,parent:f.remixed_from_post_id,top:parts.find(g=>g.slot==="top")!,pants:parts.find(g=>g.slot==="pants")!}
  })
  return {wardrobe,saved,jobs:checked(jobs) as StudioJob[],handle:checked(profile).handle,userId:user.id,reference,
    initialFit:{top:selected.find(g=>g.slot==="top")??wardrobe.find(g=>g.slot==="top")!,pants:selected.find(g=>g.slot==="pants")??wardrobe.find(g=>g.slot==="pants")!}}
}
