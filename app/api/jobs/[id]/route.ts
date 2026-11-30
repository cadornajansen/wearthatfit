import { authenticated, InputError } from "@/lib/backend/http"
import { database, uuid } from "@/lib/backend/store"
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}):Promise<Response>{
  return authenticated(request,async user=>{
    const {id}=await params
    if(!uuid(id)) throw new InputError("Unknown job",404)
    const {data,error}=await database().from("ai_jobs").select("id,kind,outfit_id,status,results,error,reviewed_at").eq("owner_id",user.id).eq("id",id).maybeSingle()
    if(error) throw error
    if(!data) throw new InputError("Unknown job",404)
    return Response.json(data,{headers:{"Cache-Control":"no-store"}})
  })
}
