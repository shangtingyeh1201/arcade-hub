/** 介面樣式。顏色取自馬路：柏油黑、標線黃、路緣紅、省道盾牌藍 */
export const CSS = `
.tr{--ink:#f3f4f2;--dim:#a9b0b6;--yel:#ffc61a;--red:#e2231a;--blue:#1657b8;--bg:#0d1012;--pane:rgba(13,16,18,.84);--line:rgba(255,255,255,.14);
 --din:"Bahnschrift","DIN Alternate","Roboto Condensed","Arial Narrow","Noto Sans TC","Microsoft JhengHei",sans-serif;
 position:relative;width:100%;height:100%;overflow:hidden;border-radius:14px;background:var(--bg);color:var(--ink);font-size:14px;line-height:1.5;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none;container:racer/size}
.tr [hidden]{display:none!important}
.tr canvas.tr-view{position:absolute;inset:0;width:100%!important;height:100%!important;max-width:none;max-height:none;border:0;border-radius:0;box-shadow:none;object-fit:fill}
.tr button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0;text-align:left;min-height:0}
.tr button:focus-visible{outline:2px solid #fff;outline-offset:3px}
.tr h1,.tr h2,.tr p,.tr dl,.tr dd,.tr ol{margin:0;padding:0}
.tr-go{display:block;min-height:52px!important;padding:0 28px!important;border-radius:6px;background:var(--yel)!important;color:#14130c!important;font-size:18px!important;font-weight:800;text-align:center!important;letter-spacing:.06em;transition:filter .15s,transform .1s}
.tr-go:hover{filter:brightness(1.08)}.tr-go:active{transform:translateY(1px)}
.tr-back{min-height:52px!important;padding:0 20px!important;border-radius:6px;background:rgba(255,255,255,.09)!important;font-size:16px!important;font-weight:700;text-align:center!important}
.tr-back:hover{background:rgba(255,255,255,.17)!important}
.tr-note{color:var(--dim)}
.tr-shield{flex:none;display:block;width:44px;height:44px}.tr-shield svg{display:block;width:100%;height:100%;font-family:var(--din)}

/* 載入 */
.tr-load{position:absolute;inset:0;z-index:6;display:grid;place-content:center;justify-items:center;gap:14px;background:var(--bg);text-align:center;padding:24px}
.tr-load strong{font-size:22px}.tr-load span{color:var(--dim)}
.tr-load .bar{width:min(300px,70vw);height:8px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.16) 0 22px,transparent 22px 34px)}
.tr-load .bar i{display:block;height:100%;width:100%;background:repeating-linear-gradient(90deg,var(--yel) 0 22px,transparent 22px 34px);clip-path:inset(0 calc(100% - var(--p,0)*100%) 0 0);transition:clip-path .25s}

/* 車庫 */
.tr-garage{position:absolute;inset:0;display:grid;grid-template:"head parts" auto "stats parts" 1fr "cars parts" auto/minmax(0,1fr) 352px;pointer-events:none}
.tr-garage::before{content:"";grid-area:stats/parts-start/cars/parts-start;grid-column:1;grid-row:2/4;background:linear-gradient(transparent,rgba(8,10,12,.72) 75%);pointer-events:none}
.tr-garage>*{pointer-events:auto}
.tr-head{grid-area:head;padding:22px 28px;pointer-events:none!important}
.tr-head h1{display:flex;align-items:baseline;gap:12px;font-size:34px;font-weight:900;line-height:1.1;letter-spacing:.02em}
.tr-head small{font-size:17px;font-weight:700;color:var(--yel)}
.tr-stats{grid-area:stats;align-self:end;width:min(330px,100%);padding:0 28px 18px;pointer-events:none!important}
.tr-stats .tr-note{margin-bottom:10px;color:var(--ink);text-shadow:0 1px 6px #000}
.tr-bars{display:grid;grid-template-columns:auto 1fr;gap:8px 12px;align-items:center}
.tr-bars dt{font-weight:700}
.tr-bars dd{display:grid;grid-template-columns:1fr 76px;gap:10px;align-items:center}
.tr-bars span{display:block;height:9px;background:rgba(255,255,255,.17);transform:skewX(-20deg);overflow:hidden}
.tr-bars i{display:block;height:100%;background:var(--yel);transform-origin:0 50%;transform:scaleX(var(--v,0));transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.tr-bars b{font-family:var(--din);font-size:16px;white-space:nowrap}
.tr-cars{grid-area:cars;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:0 20px 20px 28px}
.tr .tr-car{padding:11px 14px;border-radius:6px;background:var(--pane);border-bottom:4px solid transparent;min-width:0}
.tr-car strong{display:block;font-size:17px;line-height:1.3;white-space:nowrap}.tr-car small{display:block;color:var(--dim);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tr .tr-car:hover{background:rgba(34,39,43,.92)}
.tr .tr-car[aria-pressed=true]{background:var(--ink);color:#14171a;border-bottom-color:var(--red)}.tr-car[aria-pressed=true] small{color:#565d63}
.tr-parts{grid-area:parts;display:flex;flex-direction:column;min-height:0;background:var(--pane);padding:18px}
.tr-tabs{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid var(--line);margin-bottom:12px}
.tr .tr-tabs button{min-height:44px;text-align:center;font-size:16px;font-weight:700;color:var(--dim);border-bottom:3px solid transparent;margin-bottom:-1px}
.tr .tr-tabs button:hover{color:var(--ink)}
.tr .tr-tabs button[aria-selected=true]{color:var(--ink);border-bottom-color:var(--yel)}
.tr-options{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;touch-action:pan-y;margin-bottom:14px}
.tr .tr-item{display:grid;grid-template-columns:1fr;gap:1px;padding:11px 14px;border-radius:6px;background:rgba(255,255,255,.055);box-shadow:inset 0 0 0 1px transparent}
.tr .tr-item:hover{background:rgba(255,255,255,.11)}
.tr .tr-item[aria-pressed=true]{background:rgba(255,198,26,.13);box-shadow:inset 0 0 0 2px var(--yel)}
.tr-item strong{font-size:16px}.tr-item small{color:var(--dim);font-size:13px}
.tr-item .fx{display:flex;flex-wrap:wrap;gap:2px 12px;margin-top:3px}
.tr-item em{font-style:normal;font-size:13px;font-weight:700;color:#d5dade}.tr-item .up{color:#6fdd8b}.tr-item .down{color:#ff9384}
.tr-paint strong{display:block;margin:4px 0 8px;font-size:16px}
.tr-paint .chips{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:10px}
.tr .tr-chip{aspect-ratio:1;border-radius:6px;background:var(--c);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
.tr .tr-chip[aria-pressed=true]{box-shadow:0 0 0 2px var(--bg),0 0 0 5px var(--yel)}

/* 選賽道 */
.tr-select{position:absolute;inset:0;display:grid;grid-template-columns:minmax(260px,350px) minmax(0,1fr);background:rgba(13,16,18,.93)}
.tr-tracks{display:flex;flex-direction:column;gap:8px;padding:22px 0 22px 22px;overflow-y:auto;touch-action:pan-y}
.tr .tr-track{display:grid;grid-template-columns:auto 1fr 60px;gap:12px;align-items:center;flex:1;min-height:84px;padding:10px 14px;border-radius:6px 0 0 6px;background:rgba(255,255,255,.05)}
.tr .tr-track:hover{background:rgba(255,255,255,.1)}
.tr .tr-track[aria-pressed=true]{background:#1d2225;box-shadow:inset 4px 0 0 var(--yel)}
.tr-track strong{display:block;font-size:17px;line-height:1.35}.tr-track small{color:var(--dim);font-size:13px}
.tr-track .art{color:#8d969d}.tr-track[aria-pressed=true] .art{color:var(--yel)}.tr-track svg{display:block;width:100%}
.tr-detail{display:grid;grid-template:"map about" 1fr "map sets" auto "foot foot" auto "credit credit" auto/minmax(0,1.1fr) minmax(300px,1fr);gap:18px 30px;padding:26px 28px 12px;min-height:0;background:#1d2225;overflow-y:auto;touch-action:pan-y}
.tr-map{grid-area:map;display:flex;flex-direction:column;min-height:0;gap:12px}
.tr-map .plan{flex:1;min-height:0;width:100%}.tr-map .hill{height:54px;width:100%;flex:none}
.tr-map path{fill:none;stroke-linejoin:round;stroke-linecap:round}.tr-map .edge{stroke:#0b0d0f;stroke-width:15}.tr-map .lane{stroke:#59636b;stroke-width:11}.tr-map .mid{stroke:var(--yel);stroke-width:1.6}
.tr-map .fill{fill:#2c3439}.tr-map .top{stroke:#8d989f;stroke-width:2;vector-effect:non-scaling-stroke}
.tr-about{grid-area:about;align-self:end}
.tr-about h2{font-size:29px;font-weight:900;line-height:1.25}.tr-about .road{color:var(--yel);font-weight:700;margin-bottom:8px}
.tr-facts{display:grid;grid-template-columns:repeat(4,auto);grid-template-rows:auto auto;grid-auto-flow:column;gap:0 22px;margin:14px 0 10px!important;justify-content:start}
.tr-facts dt{color:var(--dim);font-size:13px}.tr-facts dd{font-size:18px;font-weight:800}
.tr-best{color:var(--dim)}
.tr-sets{grid-area:sets;display:grid;gap:10px}
.tr-set{display:grid;grid-template-columns:68px 1fr;align-items:center;gap:10px}.tr-set>span{font-weight:700}.tr-set[hidden]{display:none}
.tr-seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;background:rgba(0,0,0,.32);border-radius:6px;padding:3px}
.tr .tr-seg button{min-height:40px;text-align:center;border-radius:4px;color:var(--dim);font-weight:700;font-size:15px}
.tr .tr-seg button:hover{color:var(--ink)}.tr .tr-seg button[aria-pressed=true]{background:var(--ink);color:#14171a}
.tr-foot{grid-area:foot;display:grid;grid-template-columns:auto 1fr;gap:10px;justify-self:end;width:min(430px,100%)}
.tr-credit{grid-area:credit;color:#7f888f;font-size:12px;text-align:right}

/* 比賽 */
.tr-hud{position:absolute;inset:0;pointer-events:none;font-family:var(--din)}
.tr-hud>*{position:absolute}
.tr-mini{left:16px;top:14px;width:clamp(110px,17cqh,170px);aspect-ratio:1}
.tr-mini svg{width:100%;height:100%;overflow:visible;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6))}
.tr-mini path{fill:none;stroke-linejoin:round;stroke-linecap:round}.tr-mini .edge{stroke:rgba(8,10,12,.72);stroke-width:6.5}.tr-mini .lane{stroke:#fff;stroke-width:2.6}
.tr-mini .ai{fill:#2f8bff;stroke:#fff;stroke-width:.9}.tr-mini .me{fill:#ff2a1f;stroke:#fff;stroke-width:1.5}
.tr-top{left:50%;top:14px;transform:translateX(-50%);display:grid;grid-template-columns:auto auto 176px;gap:3px 26px;padding:8px 22px 10px;background:rgba(12,15,17,.72);border-radius:8px;white-space:nowrap}
.tr-top small{display:block;font-size:12.5px;line-height:1.2;color:#c4cacf}.tr-top b{font-weight:700}
.tr-top .rank span{display:flex;align-items:baseline;gap:5px}.tr-top .rank b{font-size:36px;line-height:1;display:inline-block;min-width:21px}.tr-top .rank i{font-style:normal;font-size:19px;color:#c4cacf}
.tr-top .lap b,.tr-top .time b{display:block;font-size:26px;line-height:1.38}.tr-top .lap{min-width:66px}
.tr-top .time b{font-variant-numeric:tabular-nums}
.tr-top .rank b{transform-origin:0 50%}.tr-top.up .rank b{animation:tr-gain .9s}.tr-top.down .rank b{animation:tr-lose .9s}
@keyframes tr-pop{0%{transform:scale(1.7)}100%{transform:none}}@keyframes tr-gain{0%{transform:scale(1.32);color:#7be495}60%{color:#7be495}100%{transform:none}}@keyframes tr-lose{0%{transform:scale(1.32);color:#ff9384}60%{color:#ff9384}100%{transform:none}}
.tr-fuel{grid-column:1/-1;display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:center;font-weight:700;font-size:14px;line-height:1}
.tr-fuel div{height:9px;background:rgba(255,255,255,.2);transform:skewX(-24deg);overflow:hidden}
.tr-fuel i{display:block;height:100%;transform-origin:0 50%;background:linear-gradient(90deg,#ff4b2b,#ffc61a 26%,#38c6ff 60%)}
.tr-fuel.on i{background:#fff}.tr-fuel.on{color:#8fe0ff}
.tr-cluster{right:18px;bottom:14px;display:flex;align-items:flex-end;gap:14px}
.tr-tools{display:grid;gap:8px;pointer-events:auto}
.tr .tr-tool{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:38px;padding:0 12px;border-radius:6px;background:rgba(12,15,17,.72);font-size:14px;font-weight:700}
.tr .tr-tool:hover{background:rgba(48,55,60,.9)}
.tr .tr-brake{cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;box-shadow:inset 0 0 0 2px #ff5a47}.tr .tr-brake.on{background:var(--red)}
.tr .tr-home.sure{background:#c8201b}
.tr kbd{font:700 12px var(--din);padding:1px 6px;border-radius:3px;background:rgba(255,255,255,.2)}
.tr-dial{position:relative;width:210px;height:185px;text-align:center}
.tr-dial svg{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 1px 4px rgba(0,0,0,.55))}
.tr-dial path{fill:none;stroke-width:9}.tr-dial .rail{stroke:rgba(12,15,17,.7);stroke-width:13}.tr-dial .red{stroke:#d3271c;stroke-dasharray:0 211 41 400}.tr-dial .rev{stroke:#fff;stroke-dasharray:251.3 400;stroke-dashoffset:251.3}
.tr-dial .kmh{position:absolute;left:0;right:0;top:56px;font-size:62px;line-height:1;font-weight:700;text-shadow:0 2px 8px rgba(0,0,0,.65);font-variant-numeric:tabular-nums}
.tr-dial small{position:absolute;left:0;right:0;top:117px;font-size:15px;text-shadow:0 1px 4px #000}
.tr-dial .gear{position:absolute;left:50%;top:141px;transform:translateX(-50%);min-width:34px;padding:0 9px;border-radius:5px;background:var(--yel);color:#15130b;font-size:25px;line-height:36px}
.tr-drift{left:50%;top:128px;transform:translate(-50%,-6px);font-size:23px;font-weight:700;color:#8fe0ff;text-shadow:0 2px 8px rgba(0,0,0,.8);opacity:0;transition:opacity .2s,transform .2s;font-variant-numeric:tabular-nums}
.tr-drift.show{opacity:1;transform:translate(-50%,0)}
.tr-toast{left:50%;top:166px;transform:translateX(-50%)}
.tr-toast span{display:block;padding:7px 18px;border-radius:6px;background:rgba(12,15,17,.8);font-size:19px;font-weight:700;white-space:nowrap}.tr-toast .good{color:#8df0a5}.tr-toast .bad{color:#ffa294}
.tr-warn{left:50%;bottom:17%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:7px 18px;border-radius:6px;background:rgba(12,15,17,.8);font-size:19px;font-weight:700;opacity:0;transition:opacity .15s;white-space:nowrap}
.tr-warn.show{opacity:1}.tr-warn.bad{background:var(--red)}.tr-warn.turn{background:var(--yel);color:#15130b;bottom:auto;top:32%}.tr-warn.brake{background:var(--red);color:#fff}
.tr-warn.turn::before,.tr-warn.right::after{content:"";width:13px;height:22px;background:currentColor;clip-path:polygon(0 0,45% 0,100% 50%,45% 100%,0 100%,55% 50%)}
.tr-warn.right::before{display:none}.tr-warn.left::before{transform:scaleX(-1)}
.tr-big{left:0;right:0;top:27%;text-align:center}
.tr-big strong{display:inline-block;font-size:clamp(90px,24cqh,190px);line-height:1;font-weight:700;color:#fff;text-shadow:0 5px 26px rgba(0,0,0,.6);animation:tr-count .8s cubic-bezier(.15,.9,.3,1) both}
.tr-big .go{color:#5cf07f}.tr-big .word{font-family:inherit;font-size:clamp(48px,13cqh,96px);animation:tr-pop .45s both}
@keyframes tr-count{0%{transform:scale(1.9);opacity:0}28%{opacity:1}100%{transform:none}}

/* 點火 */
.tr-ready{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:16px;padding:0 16px 26px;pointer-events:none;text-align:center;background:linear-gradient(transparent 55%,rgba(8,10,12,.72))}
.tr-ready>*{pointer-events:auto}
.tr .tr-ignite{width:148px;height:148px;border-radius:50%;display:grid;place-content:center;gap:3px;text-align:center;background:radial-gradient(circle at 50% 32%,#3a4046,#15181b 72%);box-shadow:0 0 0 6px #0b0d0f,0 0 0 10px var(--red),0 14px 34px rgba(0,0,0,.6);font-family:var(--din);transition:transform .12s,box-shadow .2s}
.tr .tr-ignite:hover{box-shadow:0 0 0 6px #0b0d0f,0 0 0 12px #ff4a3d,0 14px 34px rgba(0,0,0,.6)}.tr .tr-ignite:active{transform:scale(.96)}
.tr-ignite small{font-size:15px;font-weight:700;letter-spacing:.14em}.tr-ignite strong{font-size:30px;line-height:1.05;letter-spacing:.05em}.tr-ignite span{font-size:13px;color:#d3d8dc}
.tr-ready p{font-size:16px;font-weight:700;text-shadow:0 1px 6px #000}
.tr-keys{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 16px;padding:8px 16px;border-radius:8px;background:rgba(12,15,17,.72);font-size:15px;font-weight:700}.tr-keys span{display:flex;align-items:center;gap:6px}.tr .tr-keys kbd{font-size:14px;padding:2px 7px}
.tr-ready nav{display:flex;gap:10px}.tr-ready .tr-back{min-height:42px!important;font-size:15px!important;background:rgba(12,15,17,.72)!important}

/* 成績 */
.tr-result{position:absolute;right:0;top:0;bottom:0;width:min(470px,100%);padding:26px 28px;display:flex;flex-direction:column;gap:12px;background:rgba(13,16,18,.93);overflow-y:auto;touch-action:pan-y;animation:tr-in .35s cubic-bezier(.2,.8,.2,1) both}
@keyframes tr-in{0%{transform:translateX(40px);opacity:0}}
.tr-result header{display:flex;gap:14px;align-items:center}.tr-result h2{font-size:32px;font-weight:900;line-height:1.15}.tr-result header p,.tr-result .lap{color:var(--dim)}
.tr-result .tr-shield{width:58px;height:58px}
.tr-result .time{display:flex;align-items:center;gap:14px}.tr-result .time b{font:700 46px/1.1 var(--din);font-variant-numeric:tabular-nums}.tr-result .time em{font-style:normal;font-weight:800;padding:3px 10px;border-radius:4px;background:var(--red)}
.tr-result .score{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:8px;padding:12px 0;border-block:1px solid var(--line)}
.tr-result .score span{display:block;color:var(--dim);font-size:13px}.tr-result .score b{font:700 19px var(--din)}.tr-result .score .sum b{font-size:29px;line-height:1.05;color:var(--yel)}
.tr-result ol{list-style:none;display:grid}
.tr-result li{display:grid;grid-template-columns:22px auto 1fr auto;gap:10px;align-items:baseline;padding:7px 10px;border-radius:4px;font-size:15px}
.tr-result li b,.tr-result time{font-family:var(--din);font-variant-numeric:tabular-nums}.tr-result li span{font-weight:700}.tr-result li small{color:var(--dim)}
.tr-result .me{background:var(--ink);color:#14171a}.tr-result .me small{color:#565d63}
.tr-result footer{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:auto;padding-top:8px}.tr-result footer .tr-go{grid-column:1/-1;order:-1}

/* 觸控 */
.tr-touch{position:absolute;inset:auto 0 0;height:0}
.tr-wheel{position:absolute;left:12px;bottom:14px;width:154px;height:154px;touch-action:none}
.tr-wheel svg{width:100%;height:100%;transition:transform .06s linear;pointer-events:none;filter:drop-shadow(0 2px 6px rgba(0,0,0,.5))}
.tr-wheel .edge{fill:none;stroke:rgba(255,255,255,.42);stroke-width:1.5}.tr-wheel .rim{fill:rgba(12,15,17,.28);stroke:rgba(20,24,27,.86);stroke-width:13}.tr-wheel .spoke{fill:none;stroke:rgba(20,24,27,.86);stroke-width:11}.tr-wheel .hub{fill:rgba(20,24,27,.92);stroke:rgba(255,255,255,.35);stroke-width:1.5}.tr-wheel .mark{fill:var(--red)}
.tr-pedals{position:absolute;right:12px;bottom:14px;display:grid;grid-template:"hand nitro" 62px "brake gas" 96px/74px 74px;gap:10px;touch-action:none}
.tr-pedal{display:grid;place-items:center;border-radius:10px;background:rgba(12,15,17,.66);box-shadow:inset 0 0 0 2px rgba(255,255,255,.34);font-size:16px;font-weight:800;touch-action:none}
.tr-pedal.hand{grid-area:hand}.tr-pedal.nitro{grid-area:nitro;color:#9ee4ff;box-shadow:inset 0 0 0 2px #38c6ff}.tr-pedal.brake{grid-area:brake;color:#ffb0a6;box-shadow:inset 0 0 0 2px #ff6a5c}.tr-pedal.gas{grid-area:gas;box-shadow:inset 0 0 0 2px var(--yel);color:#ffdf80}
.tr-pedal.on{background:var(--ink);color:#14171a}
.tr.touch .tr-cluster{bottom:202px;right:12px;flex-direction:column;align-items:flex-end;gap:8px}
.tr.touch .tr-dial{width:150px;height:132px}.tr.touch .tr-dial .kmh{top:38px;font-size:47px}.tr.touch .tr-dial small{top:84px;font-size:13px}.tr.touch .tr-dial .gear{top:103px;font-size:19px;line-height:27px}
.tr.touch .tr-tools{order:2;display:flex}.tr.touch .tr-tool{min-height:42px}

@container racer (max-width:1080px) and (min-width:761px){
 .tr-garage{grid-template-columns:minmax(0,1fr) 312px}.tr-cars{grid-template-columns:1fr 1fr}
 .tr-detail{gap:14px 20px;padding:18px 20px 8px;grid-template-columns:minmax(0,.8fr) minmax(290px,1fr)}.tr-select{grid-template-columns:270px 1fr}.tr-track{grid-template-columns:auto 1fr!important}.tr-track .art{display:none}
}
@container racer (max-height:620px) and (min-width:761px){
 .tr-head{padding:14px 22px}.tr-head h1{font-size:26px}.tr-stats{padding:0 22px 10px}.tr-stats .tr-note{display:none}.tr-cars{padding:0 14px 12px 22px}.tr-parts{padding:12px 14px}.tr .tr-item{padding:7px 12px}.tr-go,.tr-back{min-height:44px!important}
 .tr-about h2{font-size:23px}.tr-about .tr-note{display:none}.tr-facts{margin:6px 0!important}.tr .tr-seg button{min-height:33px}.tr-sets{gap:6px}.tr .tr-track{min-height:64px}.tr-credit{display:none}
 .tr-dial{transform:scale(.8);transform-origin:100% 100%}.tr .tr-ignite{width:112px;height:112px}.tr-ignite strong{font-size:23px}
 .tr-drift{top:112px}.tr-toast{top:142px}
}
@container racer (max-width:760px){
 .tr-garage{grid-template:"head" auto "stats" 1fr "cars" auto "parts" auto/minmax(0,1fr)}
 .tr-head{padding:12px 16px}.tr-head h1{font-size:25px;gap:8px}.tr-head small{font-size:15px}
 .tr-stats{width:100%;padding:0 16px 8px}.tr-stats .tr-note{display:none}.tr-bars{grid-template-columns:auto 1fr auto 1fr;gap:4px 8px}.tr-bars dd{grid-template-columns:1fr auto;gap:6px}.tr-bars b{font-size:13px}.tr-bars dt{font-size:13px}
 .tr-cars{display:flex;overflow-x:auto;padding:0 12px 10px;gap:6px;touch-action:pan-x;scrollbar-width:none}.tr .tr-car{flex:1 0 auto;padding:7px 12px}.tr-car strong{font-size:15px}.tr-car small{display:none}
 .tr-parts{padding:4px 12px 12px;height:292px}.tr-tabs{margin-bottom:8px}.tr-options{margin-bottom:10px;gap:6px}.tr .tr-item{padding:6px 10px;align-content:start}.tr-item small{display:none}.tr-item strong{font-size:14.5px}.tr-item .fx{margin:0;gap:0 9px}.tr-item em{font-size:12px}
 .tr-options:has(.tr-item){display:grid;grid-template-columns:1fr 1fr;align-content:start}.tr-options:has(.tr-item) .tr-item{min-height:74px}
 .tr-paint{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:center}.tr-paint strong{margin:0;width:64px;font-size:14px}.tr-paint .chips{margin:0}
 .tr-select{grid-template:auto 1fr/minmax(0,1fr)}
 .tr-tracks{flex-direction:row;overflow-x:auto;padding:12px;gap:8px;touch-action:pan-x;scrollbar-width:none}.tr .tr-track{flex:0 0 172px;grid-template-columns:auto 1fr;min-height:66px;border-radius:6px;padding:8px 10px;gap:9px}.tr .tr-track[aria-pressed=true]{box-shadow:inset 0 -4px 0 var(--yel)}.tr-track .art{display:none}.tr-track strong{font-size:14.5px}.tr-track small{display:none}.tr-track .tr-shield{width:34px;height:34px}
 .tr-detail{grid-template:"map" minmax(150px,1fr) "about" auto "sets" auto "foot" auto "credit" auto/minmax(0,1fr);gap:10px;padding:12px 16px 8px}
 .tr-map .hill{height:32px}.tr-map{gap:4px}.tr-about h2{font-size:21px}.tr-about .road{margin-bottom:2px;font-size:13px}.tr-facts{margin:6px 0 4px!important}.tr-facts dd{font-size:15px}.tr-sets{gap:6px}.tr .tr-seg button{min-height:36px;font-size:14px}.tr-foot{width:100%;justify-self:stretch;position:sticky;bottom:0;background:#1d2225;padding:4px 0}.tr-credit{text-align:left;font-size:11px}
 .tr-mini{left:8px;top:8px;width:92px}
 .tr-top{left:auto;right:8px;top:8px;transform:none;grid-template-columns:auto auto 1fr;gap:2px 12px;padding:6px 12px 8px}.tr-top small{font-size:11px}.tr-top .rank b{font-size:26px;min-width:15px}.tr-top .rank i{font-size:14px}.tr-top .lap{min-width:44px}.tr-top .lap b,.tr-top .time b{font-size:18px;line-height:1.5}.tr-top .time{min-width:94px}
 .tr-dial{width:150px;height:132px}.tr-dial .kmh{top:38px;font-size:47px}.tr-dial small{top:84px;font-size:13px}.tr-dial .gear{top:103px;font-size:19px;line-height:27px}
 .tr-drift{top:108px;font-size:20px}.tr-toast{top:140px}.tr-toast span{font-size:16px}.tr-warn{font-size:16px}
 .tr-result{padding:16px}.tr-result .time b{font-size:36px}.tr-result .score .sum b{font-size:24px}.tr-result .score b{font-size:16px}.tr-result li{padding:5px 8px;gap:8px;font-size:14px}.tr-result li small{font-size:12px}
 .tr-ready{padding-bottom:20px}.tr-ready p{font-size:14.5px}
 .tr.touch .tr-cluster{display:contents}.tr.touch .tr-dial{position:absolute;right:8px;top:92px;width:122px;height:107px}.tr.touch .tr-dial .kmh{top:31px;font-size:39px}.tr.touch .tr-dial small{top:69px;font-size:12px}.tr.touch .tr-dial .gear{top:84px;font-size:16px;line-height:23px}
 .tr.touch .tr-tools{position:absolute;left:8px;top:112px;display:grid}
 .tr.touch .tr-toast{top:208px}.tr.touch .tr-warn.turn{top:36%}.tr.touch .tr-big{top:33%}
}
@container racer (max-height:480px){
 .tr.touch .tr-cluster{display:contents}.tr.touch .tr-dial{position:absolute;right:12px;top:8px;width:122px;height:107px}.tr.touch .tr-dial .kmh{top:31px;font-size:39px}.tr.touch .tr-dial small{top:69px;font-size:12px}.tr.touch .tr-dial .gear{top:84px;font-size:16px;line-height:23px}
 .tr.touch .tr-tools{position:absolute;left:50%;bottom:6px;top:auto;transform:translateX(-50%);display:flex;order:0;gap:8px}.tr.touch .tr-tool{min-height:36px}
 .tr.touch .tr-hud:has(.tr-toast span) .tr-warn{opacity:0}
 .tr-wheel{width:138px;height:138px}.tr-pedals{grid-template:"hand nitro" 54px "brake gas" 78px/72px 72px;gap:8px}
 .tr-toast{top:104px}.tr-drift{top:84px}
}
.tr.calm .tr-hud>*,.tr.calm .tr-touch{visibility:hidden}
@media (prefers-reduced-motion:reduce){.tr *{animation:none!important;transition:none!important}}
`;
