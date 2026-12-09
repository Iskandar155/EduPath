// MySQL filesort can exhaust sort_buffer_size when SELECT * includes large
// JSON snapshots. Even SELECT id can filesort the JSON when WHERE inspects it.
// Fetch only filtered scalar keys WITHOUT ORDER BY, order them in memory, then
// retrieve the requested snapshots. Keep ownership/filter constraints in BOTH
// queries. The large immutable snapshot is never a MySQL filesort operand.
export async function orderedRecommendations(db,{where,include,take}={}){
 const keys=await db.recommendation.findMany({where,select:{id:true,createdAt:true}});
 keys.sort((a,b)=>new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime()||b.id-a.id);
 const ids=take==null?keys:keys.slice(0,take);
 if(!ids.length)return [];
 const rows=await db.recommendation.findMany({where:{AND:[where||{},{id:{in:ids.map(r=>r.id)}}]},...(include?{include}:{})});
 const byId=new Map(rows.map(r=>[r.id,r]));
 return ids.map(r=>byId.get(r.id)).filter(Boolean);
}
export async function latestRecommendation(db,options){return (await orderedRecommendations(db,{...options,take:1}))[0]||null;}
