import { createClient } from "@supabase/supabase-js";
import { mkdir, writeFile } from "node:fs/promises";
const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {auth:{persistSession:false}});
async function rows(table, select) {
  const all=[];
  for(let offset=0;;offset+=500) {
    const {data,error}=await client.from(table).select(select).order("id").range(offset,offset+499);
    if(error) throw new Error(table+": "+error.message);
    all.push(...data);
    if(data.length<500) return all;
  }
}
const products=await rows("products","id,title,artist,status,visible_in_main_list,featured,featured_order");
const images=await rows("product_images","id,product_id,storage_path,sort_order");
const files=[];
const pending=[""];
while(pending.length){
  const folder=pending.shift();
  for(let offset=0;;offset+=100){
    const {data,error}=await client.storage.from("product-images").list(folder,{limit:100,offset,sortBy:{column:"name",order:"asc"}});
    if(error)throw new Error("Storage: "+error.message);
    for(const entry of data){
      const path=[folder,entry.name].filter(Boolean).join("/");
      if(entry.id)files.push({path,bytes:Number.isFinite(Number(entry.metadata?.size))?Number(entry.metadata.size):null,mime:entry.metadata?.mimetype??"unknown"});
      else pending.push(path);
    }
    if(data.length<100)break;
  }
}
const byPath=new Map(files.map(f=>[f.path,f]));
const byProduct=new Map(products.map(p=>[p.id,p]));
const publicProducts=products.filter(p=>p.visible_in_main_list && ["published","reserved","sold"].includes(p.status));
const publicIds=new Set(publicProducts.map(p=>p.id));
const coverImages=publicProducts.flatMap(p=>images.filter(i=>i.product_id===p.id).sort((a,b)=>a.sort_order-b.sort_order||a.id.localeCompare(b.id)).slice(0,1));
const summarize=paths=>{
 const unique=[...new Set(paths)];
 const found=unique.map(p=>byPath.get(p)).filter(Boolean);
 return {count:unique.length,found:found.length,bytes:found.reduce((n,f)=>n+(f.bytes??0),0),unknownSizes:found.filter(f=>f.bytes===null).length,missing:unique.filter(p=>!byPath.has(p))};
};
const refs=new Set(images.map(i=>i.storage_path));
const thumbs=files.filter(f=>/\.thumb-v1-(640|160|1200)\.webp$/.test(f.path));
const byFormat={};
for(const f of files){const k=f.mime;byFormat[k]??={count:0,bytes:0};byFormat[k].count++;byFormat[k].bytes+=f.bytes??0;}
const catalogPaths=coverImages.map(i=>byPath.has(i.storage_path+".thumb-v1-640.webp")?i.storage_path+".thumb-v1-640.webp":i.storage_path);
const biggest=images.map(i=>({...byPath.get(i.storage_path),product:byProduct.get(i.product_id)?.title,artist:byProduct.get(i.product_id)?.artist,public:publicIds.has(i.product_id)})).filter(i=>i.path).sort((a,b)=>b.bytes-a.bytes).slice(0,10);
const featured = publicProducts.filter(p=>p.featured && p.status==="published").sort((a,b)=>(a.featured_order??999)-(b.featured_order??999)).slice(0,5);
const featuredCovers = coverImages.filter(i=>featured.some(p=>p.id===i.product_id));
const report={featuredOriginals:summarize(featuredCovers.map(i=>i.storage_path)),featuredWebp:summarize(featuredCovers.map(i=>i.storage_path+".thumb-v1-1200.webp")),at:new Date().toISOString(),host:new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname,products:products.length,publicProducts:publicProducts.length,totalStorage:summarize(files.map(f=>f.path)),allGalleryOriginals:summarize([...refs]),publicGalleryOriginals:summarize(images.filter(i=>publicIds.has(i.product_id)).map(i=>i.storage_path)),catalogOriginalCovers:summarize(coverImages.map(i=>i.storage_path)),catalogWithAvailableThumbnails:summarize(catalogPaths),thumbnails:summarize(thumbs.map(f=>f.path)),unreferencedNonThumbnails:summarize(files.filter(f=>!refs.has(f.path)&&!thumbs.includes(f)).map(f=>f.path)),byFormat,biggest,example:files.find(f=>f.path==="d41a92ec-f796-4901-9bc4-ae84a72e5c62/d65ffedb-0712-48a1-8dff-8028a6e392f1.jpeg")};
await mkdir(".local/image-audit",{recursive:true});
await writeFile(".local/image-audit/report.json",JSON.stringify(report,null,2));
await writeFile(".local/image-audit/inventory.json",JSON.stringify(files,null,2));
console.log(JSON.stringify(report,null,2));
