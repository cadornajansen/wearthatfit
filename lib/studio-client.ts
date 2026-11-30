import type {Garment} from "./studio-wardrobe"
export async function readResponse<T>(response:Response):Promise<T> {
  if(!response.ok){
    const data=await response.json().catch(()=>null)
    throw new Error(data?.error ?? "Request failed. Please try again.")
  }
  return response.json() as Promise<T>
}
export async function studioAction<T>(action:string,fields:Record<string,unknown>):Promise<T> {
  return readResponse(await fetch("/api/studio",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...fields})}))
}
export async function uploadImage(blob:Blob,kind:"source"|"garment"|"avatar"):Promise<string>{
  const {id}=await readResponse<{id:string}>(await fetch("/api/assets?kind="+kind,{method:"POST",body:blob}))
  return id
}
export async function saveLocalPiece(piece:Garment):Promise<Garment>{
  if(piece.art.kind!=="photo") return studioAction("catalog",{key:piece.id})
  const blob=await (await fetch(piece.art.src)).blob()
  const assetId=await uploadImage(blob,"garment")
  return studioAction("garment",{assetId,name:piece.name,slot:piece.slot,style:piece.style})
}
export function message(error:unknown):string{return error instanceof Error?error.message:"Please try again."}
