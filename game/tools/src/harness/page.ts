import type { GameData } from '@alive/data';
import { chartsOf, safe } from './charts.ts';
import type { Summary } from './summary.ts';

/** The colours and shapes of the charts, in light and dark. */
export const CHART_CSS = `
:root{color-scheme:light dark;--bg:light-dark(#fff,#191919);--ink:light-dark(#191919,#efefef);--soft:light-dark(#666,#9c9c9c);--grid:light-dark(#e7e7e7,#303030);--base:light-dark(#c2c2c2,#474747);--data:light-dark(#257de0,#338ced)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 Inter,system-ui,"Segoe UI",sans-serif}
main{max-width:1000px;margin:auto;padding:20px 16px 48px}
h1{font-size:28px;line-height:1.15;margin:0 0 6px}h2{font-size:19px;line-height:1.25;margin:0 0 4px}
p{margin:0 0 14px;color:var(--soft);max-width:68ch}section{margin-top:40px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:18px 24px;margin:24px 0 0}
.tiles dt{color:var(--soft);font-size:14px}.tiles dd{margin:0;font-size:28px;line-height:1.2;font-weight:600}.tiles p{font-size:14px;margin:0;overflow-wrap:anywhere}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:0 40px}
.plot{padding-left:44px}.unit{color:var(--soft);font-size:13px;margin:0 0 12px -44px}.area{position:relative;height:280px;margin-bottom:26px}
.line{position:absolute;left:0;right:0;border-top:1px solid var(--grid)}.line:first-child{border-color:var(--base)}.line b{position:absolute;right:100%;top:-10px;padding-right:8px;font:13px/20px inherit;font-weight:400;font-size:13px;color:var(--soft);font-variant-numeric:tabular-nums;font-style:normal}
svg{position:absolute;inset:0;width:100%;height:100%}polygon{fill:var(--data);opacity:.16}polyline{fill:none;stroke:var(--data);stroke-width:2;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
.year{position:absolute;top:0;bottom:0}.year b{position:absolute;top:100%;left:50%;transform:translateX(-50%);padding-top:5px;font-weight:400;font-size:13px;color:var(--soft)}
u{position:absolute;left:50%;width:12px;height:12px;margin:-6px;border-radius:50%;background:var(--data);border:2px solid var(--bg);pointer-events:none}.year u{opacity:0}.year:last-child u,.year:hover u,.year:focus-visible u{opacity:1}
.year:hover::before,.year:focus-visible::before{content:"";position:absolute;top:0;bottom:0;left:50%;border-left:1px solid var(--base)}
.foot{color:var(--soft);font-size:13px;text-align:center}
.row{display:grid;grid-template-columns:190px 1fr;gap:12px;align-items:center;font-size:14px;line-height:1.3}.row>span{text-align:right}.row small{display:block;color:var(--soft);font-size:13px}
.row>div{position:relative;height:32px}.mark{position:absolute;top:0;bottom:0;border-left:1px solid var(--grid)}
.span{position:absolute;top:4px;bottom:4px;margin:0 -12px;padding:0 12px;box-sizing:content-box;z-index:1}.all{position:absolute;top:15px;border-top:2px solid var(--data);opacity:.55}.most{position:absolute;top:12px;height:8px;min-width:4px;border-radius:4px;background:var(--data);opacity:.4;pointer-events:none}.row u{top:50%}
.row em{position:absolute;left:8px;top:6px;font-style:normal;color:var(--soft);background:var(--bg);padding-right:6px;z-index:1}.never>span{color:var(--soft)}
.plan{position:absolute;top:4px;bottom:4px;border-radius:4px;background:repeating-linear-gradient(45deg,var(--soft) 0 1px,transparent 1px 6px);border:1px solid var(--soft)}.key{font-size:13px;margin:8px 0 0;display:flex;align-items:center;gap:8px}.key .plan{position:static;width:24px;height:14px}
.axis>div{height:20px}.axis .row,.axis b{font-weight:400;font-size:13px;color:var(--soft)}.axis b{position:absolute;transform:translateX(-50%)}
.heat .row>div{display:flex;gap:2px}.heat i,.heat .axis b{flex:1;position:static;transform:none;text-align:center;white-space:nowrap}.heat .row{margin-bottom:2px}.heat i{border-radius:3px;background:color-mix(in srgb,var(--data) var(--part),light-dark(#f3f3f3,#262626))}
.bars .row{grid-template-columns:130px 1fr}.bars i{position:absolute;left:0;top:7px;height:18px;min-width:2px;border-radius:0 4px 4px 0;background:var(--data)}.bars .row>div{display:flex;align-items:center}.bars i{position:static}.bars b{font-weight:400;padding-left:8px;white-space:nowrap}
[data-tip]:hover{filter:brightness(1.08)}.heat i:hover{outline:2px solid var(--ink);outline-offset:-1px}:focus-visible{outline:2px solid var(--ink);outline-offset:2px;border-radius:3px}
details{margin-top:12px}summary{cursor:pointer;padding:8px 0;color:var(--soft);font-size:14px}.scroll{overflow-x:auto}table{border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:6px 20px 6px 0;border-bottom:1px solid var(--grid);font-variant-numeric:tabular-nums}th{color:var(--soft);font-weight:500}
#tip{position:fixed;z-index:9;pointer-events:none;max-width:280px;padding:8px 12px;border-radius:8px;background:var(--bg);border:1px solid var(--base);box-shadow:0 4px 14px #0003;font-size:13px;color:var(--soft)}#tip div:first-child{font-weight:600;font-size:15px;color:var(--ink)}[hidden]{display:none!important}
@media(max-width:600px){.row{grid-template-columns:112px 1fr;gap:10px;font-size:13px}.bars .row{grid-template-columns:96px 1fr}.area{height:230px}.axis b,.year b{font-size:12px}}
`;

/** Shows what a mark stands for beside the pointer, and the same for the keyboard. */
export const CHART_SCRIPT = `{
const box=document.createElement('div');box.id='tip';box.hidden=true;document.body.append(box);
const show=(mark,x,y)=>{box.replaceChildren(...mark.dataset.tip.split('\\n').map((line)=>{const row=document.createElement('div');row.textContent=line;return row}));box.hidden=false;
const{width,height}=box.getBoundingClientRect();box.style.left=Math.max(8,Math.min(x+14,innerWidth-width-8))+'px';box.style.top=(y-height-14<8?y+18:y-height-14)+'px'};
addEventListener('pointermove',(e)=>{const mark=e.target.closest?.('[data-tip]');if(mark)show(mark,e.clientX,e.clientY);else box.hidden=true});
addEventListener('focusin',(e)=>{if(!e.target.matches('[data-tip]:focus-visible'))return;const at=e.target.getBoundingClientRect();show(e.target,at.left+at.width/2,at.top)});
addEventListener('focusout',()=>{box.hidden=true});addEventListener('scroll',()=>{box.hidden=true},true)}`;

/** The charts as a whole page in one file, which opens in any browser without internet. */
export function pageOf(summary: Summary, title: string, data: GameData): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Many games at once</title><style>${CHART_CSS}</style></head>
<body><main><h1>Many games at once</h1><p>${safe(title)}</p>
${chartsOf(summary, data)}
</main><script>${CHART_SCRIPT}</script></body></html>
`;
}
