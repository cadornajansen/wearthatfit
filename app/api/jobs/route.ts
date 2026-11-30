import { authenticated, InputError, jsonBody } from "@/lib/backend/http"
import { checked, database, uuid } from "@/lib/backend/store"
import { prepareAccount } from "@/lib/backend/studio"
export async function POST(request:Request):Promise<Response>{
  return authenticated(request,async user=>{
    const {kind,inputId,requestKey}=await jsonBody(request)
    if(!uuid(inputId)||!uuid(requestKey)||(kind!=="extract"&&kind!=="outfit_image")) throw new InputError("Invalid job")
    const limit=Number(process.env.AI_DAILY_USER_LIMIT)
    const budget=Number(process.env.AI_DAILY_BUDGET_CENTS)
    const cost=Number(process.env[kind==="extract"?"AI_EXTRACT_MAX_CENTS":"AI_OUTFIT_MAX_CENTS"])
    if(![limit,budget,cost].every(n=>Number.isSafeInteger(n)&&n>0)) throw new InputError("AI processing has not been enabled",503)
    await prepareAccount(user)
    const result=await database().rpc("enqueue_studio_job",{p_owner:user.id,p_key:requestKey,p_kind:kind,p_input:inputId,p_daily:limit,p_budget:budget,p_cost:cost})
    if(result.error?.message.includes("limit reached")) throw new InputError("Today's generation allowance has been reached",429)
    return Response.json({id:checked(result)},{status:202})
  })
}
