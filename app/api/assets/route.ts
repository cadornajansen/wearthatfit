import { storeImage } from "@/lib/backend/images"
import { authenticated, InputError } from "@/lib/backend/http"
export async function POST(request:Request):Promise<Response>{
  return authenticated(request,async user=>{
    const kind=new URL(request.url).searchParams.get("kind")
    if(kind!=="source" && kind!=="garment" && kind!=="avatar") throw new InputError("Unknown image type")
    const reader=request.body?.getReader()
    if(!reader) throw new InputError("Choose a photo")
    const chunks:Uint8Array[]=[]
    let length=0
    while(true){
      const {done,value}=await reader.read()
      if(done) break
      length+=value.length
      if(length>8*1024*1024){await reader.cancel();throw new InputError("Image must be under 8 MB",413)}
      chunks.push(value)
    }
    const id=await storeImage(user.id,kind,Buffer.concat(chunks))
    return Response.json({id})
  })
}
