import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const server = createServer(async (req,res) => {
  const path = new URL(req.url,"http://localhost").pathname;
  let page = /^[a-zA-Z0-9/_-]*$/.test(path) ? path : "/404";
  let status = 200;
  if (/^\/(order|save|repeat)\/[\w-]+$/.test(path)) page="/404";
  try {
    let body;
    if(path==="/app.js") body=await readFile(new URL("./dist/app.js",import.meta.url));
    else {
      try { body=await readFile(new URL("./dist"+page+"/index.html",import.meta.url)); }
      catch {status=404;body=await readFile(new URL("./dist/404/index.html",import.meta.url));}
    }
    res.writeHead(status,{"Content-Type":(path==="/app.js"?"text/javascript":"text/html")+"; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex"});res.end(body);
  } catch {res.writeHead(500);res.end();}
});
server.listen(Number(process.env.PORT||4173),"127.0.0.1");
