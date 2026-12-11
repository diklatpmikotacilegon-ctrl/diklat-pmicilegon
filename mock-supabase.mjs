import http from "node:http";
const tanggal = ["2026-11-10","2026-11-11","2026-11-12","2026-11-14"];
const peserta = Array.from({length:16}, (_,i)=>({
  id:`66666666-6666-6666-6666-0000000000${String(i+1).padStart(2,"0")}`,
  full_name:`Peserta ${i+1}`, reg_no:`KSR-${String(i+1).padStart(3,"0")}`,
}));
const kap = peserta.flatMap(p=>tanggal.flatMap(d=>["pengetahuan","sikap","keterampilan"].map(a=>({
  registration_id:p.id, date:d, aspect:a, score:80,
}))));
const KONTEKS = { ok:true, task:{id:"t1"}, scope: process.env.SCOPE || "kap",
  kegiatan_id:"55555555-5555-5555-5555-000000000001",
  kegiatan:{id:"55555555-5555-5555-5555-000000000001", name:"Diklat Dasar KSR", batch:"Angkatan 2026", start_date:"2026-11-10"},
  peserta, starts_at:null, expires_at:null, registration_id:null, assignee_name:"Uji" };
http.createServer((req,res)=>{
  req.resume();
  res.setHeader("content-type","application/json");
  console.log("REQ", req.method, req.url);
  if(req.url.includes("assessment_task_context")) return res.end(JSON.stringify(KONTEKS));
  if(req.url.includes("task_read_scores")) return res.end(JSON.stringify({ok:true,rows:kap}));
  res.end("null");
}).listen(9997,"127.0.0.1",()=>console.log("mock 9997"));
