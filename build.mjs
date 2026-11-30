import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { runInNewContext } from "node:vm";

const basePath = process.env.SITE_BASE_PATH || "";
const outputDir = process.env.SITE_OUTPUT_DIR || "dist";
const source = readFileSync("The-Best-Burgers-prototype.html", "utf8").replace("/* STOREFRONT_STYLES */", () => readFileSync("storefront.css", "utf8"));
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1];
const nodes = {};
const context = {
  document: {
    getElementById(id) { return nodes[id] ??= {}; },
    addEventListener() {}
  },
  location: { hash: "" }, window: { addEventListener() {} }, URLSearchParams
};
runInNewContext(script, context);
const products = runInNewContext("products", context);
const tabs = runInNewContext("tabs", context);
function url(route) {
  if (route === "home") return "/";
  return "/" + route.replace(/^product\//, "menu/").replace(/^menu\//, "menu/category/").replace(/^status\//, "order/").replace(/^collection(?:\/|$)/, "collections/hits").replace("src=qr","src=packaging");
}
function publicUrl(route) {
  return route.startsWith("product/") ? "/menu/" + route.slice(8) : url(route);
}
function links(markup) {
  return markup.replace(/href="#([^"]+)"/g, (all, route) => route === "main" ? all : 'href="' + basePath + publicUrl(route) + '"');
}
const router = `
const basePath = ${JSON.stringify(basePath)};
const url = ${url.toString()};
const publicUrl = ${publicUrl.toString()};
const toPublic = route => basePath + publicUrl(route);
const path = () => {
  const parts = location.pathname.slice(basePath.length).split("/").filter(Boolean);
  let [page,id] = parts;
  if(page==="menu" && id==="category") id=parts[2];
  else if(page==="menu" && id) page="product";
  if(page==="order") page="status";
  if(page==="collections") page="collection";
  return {page:page||"home",id,params:new URLSearchParams(location.search)};
};
function go(route){ history.pushState({}, "", toPublic(route)); window.dispatchEvent(new Event("popstate")); }
document.addEventListener("click", event=>{
  const a=event.target.closest("a[href]");
  if(!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || a.origin!==location.origin || a.hash) return;
  event.preventDefault();
  history.pushState({}, "", a.href);
  window.dispatchEvent(new Event("popstate"));
});`;
const client = script.replace(/^const path=.*$/m,router).replace(/^function go\(route\)\{if\(location.hash.*$/m,"").replace('"hashchange"','"popstate"').replace('pages[page]():missing("Страница не найдена");','pages[page]():missing("Страница не найдена");\n  for(const a of document.querySelectorAll(\'a[href^="#"]\')){const route=a.getAttribute("href").slice(1); if(route!=="main") a.href=toPublic(route); }\n  document.title=(main.querySelector("h1")?.textContent || "Меню")+" · The Best Burgers";');
mkdirSync(outputDir,{recursive:true});
writeFileSync(outputDir+"/app.js",client);
const routes=["home","menu",...Object.keys(products).map(k=>"product/"+k),...Object.keys(tabs).map(k=>"menu/"+k),"collection","companies","app","cart","address","checkout","account","account/orders","repeat/demo","search"];
for(const route of [...routes,"404"]) {
  context.location.hash="#"+route;
  runInNewContext("render()",context);
  const item=products[route.split("/")[1]];
  const title=(route.startsWith("product/")?item.name:route==="home"?"Твой бургер. Как ты любишь.":route==="companies"?"Кейтеринг":"Меню")+" · The Best Burgers";
  const description=route.startsWith("product/")?item.description:"Меню The Best Burgers, состав блюд и варианты заказа.";
  const pathname=publicUrl(route);
  const html=links(source.replace(/<script>[\s\S]*?<\/script>/, `<script src="${basePath}/app.js" defer></script>`).replace(/<title>.*?<\/title>/,`<title>${title}</title><meta name="description" content="${description}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="https://thebestburger.ru${pathname}">`).replace('<header id="head"></header>',()=>`<header id="head" class="${nodes.head.className}">${nodes.head.innerHTML}</header>`).replace('<main id="main" tabindex="-1"></main>',()=>`<main id="main" tabindex="-1">${nodes.main.innerHTML}</main>`));
  const dir=outputDir+pathname;
  mkdirSync(dir,{recursive:true});
  writeFileSync(dir+"/index.html",html);
  if (route === "404") writeFileSync(outputDir+"/404.html",html);
}
