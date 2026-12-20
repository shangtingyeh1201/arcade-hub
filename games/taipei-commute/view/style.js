/** 只作用在 .tc-root 內，不影響大廳與其他遊戲 */
export const CSS = `
.tc-root{--ink:#17181a;--paper:#fbfaf5;--yellow:#ffd21f;--red:#d42c24;--green:#0b8453;--blue:#1268ff;--soft:#5c5f66;--line:#dcd8cb;
  position:absolute;inset:0;overflow:hidden;border-radius:14px;background:#e7e3d8;color:var(--ink);container-type:size;
  font:500 15px/1.45 "PingFang TC","Microsoft JhengHei","Noto Sans TC",system-ui,sans-serif;user-select:none;-webkit-user-select:none;text-align:left}
.tc-root *{box-sizing:border-box}
.tc-root [hidden]{display:none!important}
.tc-root canvas{border:0;box-shadow:none;border-radius:0;max-width:none;max-height:none;background:none}
.tc-root canvas.tc-main{position:absolute;inset:0;width:100%!important;height:100%!important}
.tc-root button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.tc-root button:focus-visible{outline:3px solid var(--blue);outline-offset:2px}

/* HUD */
.tc-hud{position:absolute;inset:0;pointer-events:none}
.tc-card{background:rgba(23,24,26,.9);color:#fff;border-radius:14px}
.tc-nav{position:absolute;left:12px;top:12px;width:min(330px,calc(100% - 420px));min-height:72px;display:grid;grid-template-columns:52px minmax(0,1fr);gap:0 12px;align-items:center;padding:10px 14px 10px 10px}
.tc-nav svg{width:52px;height:52px;border-radius:10px;background:#0b8453;padding:8px}
.tc-nav.hook svg{background:var(--blue)}
.tc-nav b{display:block;font-size:24px;line-height:1.1;font-weight:800;font-variant-numeric:tabular-nums}
.tc-nav span{display:block;font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tc-nav em{display:block;grid-column:1/-1;font-style:normal;font-size:13px;line-height:1.4;color:#9fd0ff;padding:6px 4px 0}
.tc-clock{position:absolute;left:50%;top:12px;transform:translateX(-50%);padding:7px 16px 8px;text-align:center;min-width:164px}
.tc-clock b{display:block;font-size:30px;line-height:1.05;font-weight:800;font-variant-numeric:tabular-nums;color:var(--yellow)}
.tc-clock.late b{color:#ff8a80}
.tc-clock span{font-size:13px;color:#d5d7dc;font-variant-numeric:tabular-nums;white-space:nowrap}
.tc-map{position:absolute;right:12px;top:12px;width:176px;height:176px;border-radius:14px!important;overflow:hidden;border:3px solid var(--ink)!important;pointer-events:auto;background:#eceadf!important}
.tc-map canvas{display:block;width:100%!important;height:100%!important}
.tc-trip{position:absolute;right:12px;top:196px;width:176px;padding:8px 12px;font-size:13px;display:grid;gap:3px}
.tc-trip div{display:flex;justify-content:space-between;gap:8px;white-space:nowrap}
.tc-trip b{font-variant-numeric:tabular-nums}
.tc-jam{display:inline-flex;align-items:center;gap:5px}
.tc-jam i{width:9px;height:9px;border-radius:50%;background:currentColor}
.tc-speed{position:absolute;left:12px;bottom:12px;padding:8px 16px 10px;display:flex;align-items:baseline;gap:6px}
.tc-speed b{font-size:44px;line-height:1;font-weight:800;font-variant-numeric:tabular-nums;min-width:1.15em;text-align:right}
.tc-speed span{font-size:13px;color:#d5d7dc}
.tc-sig{position:absolute;left:176px;bottom:12px;padding:9px 14px;display:flex;align-items:center;gap:9px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.tc-sig i{width:18px;height:18px;border-radius:50%;background:currentColor;flex:none}
.tc-sig span{color:#fff}
.tc-bl{position:absolute;top:50%;font-size:40px;color:#ffab1a;opacity:0;font-weight:900;line-height:1}
.tc-bl.l{left:calc(50% - 120px)}.tc-bl.r{right:calc(50% - 120px)}.tc-bl.on{opacity:1}
.tc-toasts{position:absolute;left:50%;top:96px;transform:translateX(-50%);display:grid;gap:6px;justify-items:center;width:max-content;max-width:calc(100% - 400px)}
.tc-toast{padding:8px 16px;border-radius:10px;font-weight:800;font-size:17px;background:var(--ink);color:#fff;text-align:center;animation:tc-in .18s ease-out}
.tc-toast.bad{background:var(--red)}.tc-toast.good{background:var(--green)}.tc-toast.info{background:var(--blue)}
@keyframes tc-in{from{transform:translateY(-8px) scale(.94);opacity:0}}

/* 觸控 */
.tc-touch{position:absolute;inset:auto 0 0 0;padding:0 10px max(10px,env(safe-area-inset-bottom));display:grid;grid-template-columns:auto 1fr auto;gap:8px;align-items:end;pointer-events:none}
.tc-touch div{display:flex;gap:8px;align-items:end}
.tc-touch .tc-aux{grid-column:1/-1;justify-content:space-between}
.tc-root .tc-touch button{pointer-events:auto;touch-action:none;width:66px;height:66px;border-radius:18px;background:rgba(23,24,26,.74);color:#fff;font-weight:800;font-size:15px;display:grid;place-items:center}
.tc-root .tc-touch .tc-aux button{width:auto;min-width:54px;height:46px;padding:0 12px;border-radius:14px;font-size:14px}
.tc-root .tc-touch button.gas{height:88px;width:72px;background:rgba(11,132,83,.92)}
.tc-root .tc-touch button.brake{background:rgba(212,44,36,.9)}
.tc-root .tc-touch button.on{background:var(--yellow);color:var(--ink)}
.tc-touch svg{width:30px;height:30px}

/* 選單與結算 */
.tc-panel{position:absolute;inset:0;background:var(--paper);display:grid}
.tc-menu{grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.tc-pick{position:relative;overflow:hidden;background:var(--yellow)}
.tc-pick canvas{position:absolute;inset:0;width:100%!important;height:100%!important;touch-action:none;cursor:pointer}
.tc-pick p{position:absolute;left:14px;top:14px;right:70px;margin:0;font-weight:800;font-size:16px;line-height:1.35;pointer-events:none}
.tc-zoom{position:absolute;right:12px;top:12px;display:grid;gap:6px}
.tc-root .tc-zoom button{width:44px;height:44px;border-radius:12px;background:var(--ink);color:#fff;font-size:22px;font-weight:700}
.tc-pick small{position:absolute;left:14px;bottom:10px;font-size:12px;color:#4b3d00}
.tc-form{display:flex;flex-direction:column;min-height:0}
.tc-scroll{flex:1;min-height:0;overflow-y:auto;padding:20px 22px 8px;touch-action:pan-y;overscroll-behavior:contain}
.tc-form h2{margin:0 0 12px;font-size:25px;line-height:1.2;font-weight:900;color:var(--ink)}
.tc-routes{display:grid;gap:8px;margin-bottom:16px}
.tc-root .tc-route{display:grid;grid-template-columns:12px minmax(0,1fr) auto;gap:2px 12px;text-align:left;padding:10px 14px 10px 10px;border-radius:12px;border:2px solid var(--line);background:#fff;align-items:center}
.tc-route i{grid-row:1/3;width:8px;height:100%;min-height:38px;border-radius:4px;justify-self:center}
.tc-route b{font-size:16px;font-weight:800;line-height:1.3}
.tc-route span{grid-column:2/4;font-size:13px;color:var(--soft);line-height:1.4}
.tc-route u{text-decoration:none;font-size:13px;font-weight:700;color:var(--soft);white-space:nowrap}
.tc-root .tc-route[aria-checked=true]{border-color:var(--ink);background:#fff6cf}
.tc-opt{display:grid;grid-template-columns:52px minmax(0,1fr);align-items:center;gap:10px;margin-bottom:10px;font-weight:700}
.tc-seg{display:flex;background:#ebe7da;border-radius:12px;padding:3px}
.tc-root .tc-seg button{flex:1;min-height:40px;border-radius:9px;font-weight:700;font-size:15px;color:#4a4c52;white-space:nowrap}
.tc-root .tc-seg button[aria-checked=true]{background:var(--ink);color:#fff}
.tc-data{display:flex;gap:10px;align-items:center;justify-content:space-between;font-size:13px;color:var(--soft);padding:6px 0 10px}
.tc-root .tc-data button{flex:none;min-height:40px;padding:0 12px;border-radius:10px;border:1.5px solid #b9b4a3;font-weight:700;color:var(--ink)}
.tc-root button:disabled{opacity:.5;cursor:default}
.tc-go{padding:10px 22px 18px;display:grid;gap:8px}
.tc-go p{margin:0;font-size:14px;font-weight:700;color:var(--red)}
.tc-root .tc-btn{min-height:54px;border-radius:14px;background:var(--ink);color:#fff;font-size:18px;font-weight:800;padding:0 18px}
.tc-root .tc-btn:hover{background:#2c2e33}
.tc-root .tc-btn.alt{background:none;border:2px solid #b9b4a3;color:var(--ink);font-size:16px;min-height:48px}
.tc-load{place-items:center;text-align:center;font-weight:700;padding:24px}

.tc-result{background:var(--yellow);place-items:center;overflow-y:auto;padding:16px;touch-action:pan-y}
.tc-timecard{width:min(760px,100%);background:var(--paper);border-radius:10px;padding:22px 24px 20px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:16px 30px}
.tc-stamp{grid-column:1/-1;display:flex;align-items:center;gap:18px;border-bottom:2px dashed #c9c3b0;padding-bottom:14px}
.tc-stamp b{font-size:clamp(38px,9cqw,58px);line-height:1;font-weight:900;font-variant-numeric:tabular-nums;border:4px solid var(--c);color:var(--c);padding:6px 14px 8px;border-radius:10px;transform:rotate(-3deg)}
.tc-stamp div{font-size:20px;font-weight:900;line-height:1.25}
.tc-stamp small{display:block;font-size:14px;font-weight:600;color:var(--soft)}
.tc-bars{display:grid;gap:10px;align-content:start}
.tc-bars em{font-style:normal}
.tc-bars div{display:grid;grid-template-columns:44px 1fr 92px;gap:10px;align-items:center;font-weight:700;font-variant-numeric:tabular-nums}
.tc-bars i{height:14px;border-radius:7px;background:linear-gradient(90deg,var(--ink) var(--p),#e4dfd0 var(--p))}
.tc-bars span{text-align:right;font-size:14px;white-space:nowrap}
.tc-total{font-size:15px;font-weight:700;border-top:2px solid var(--ink);padding-top:10px;display:flex;justify-content:space-between;align-items:baseline}
.tc-total b{font-size:34px;line-height:1;font-weight:900;font-variant-numeric:tabular-nums}
.tc-tix h3{margin:0 0 6px;font-size:16px;font-weight:800;color:var(--ink)}
.tc-tix ul{margin:0;padding:0;list-style:none;max-height:190px;overflow-y:auto}
.tc-tix li{display:grid;grid-template-columns:46px minmax(0,1fr) auto;gap:8px;padding:6px 0;border-bottom:1px solid var(--line);font-size:14px;font-variant-numeric:tabular-nums}
.tc-tix li b{color:var(--red)}
.tc-tix p{margin:0;font-size:14px;color:var(--soft)}
.tc-acts{grid-column:1/-1;display:grid;grid-template-columns:1.6fr 1fr;gap:10px}

@container (max-width:760px){
  .tc-nav{left:8px;top:8px;width:calc(100% - 136px);min-height:64px;grid-template-columns:44px minmax(0,1fr);padding:8px 10px 8px 8px;gap:0 10px}
  .tc-nav svg{width:44px;height:44px;padding:6px}
  .tc-nav b{font-size:21px}.tc-nav span{font-size:14px}
  .tc-map{right:8px;top:8px;width:116px;height:116px}
  .tc-trip{right:8px;top:130px;width:116px;padding:6px 8px;font-size:12px}
  .tc-trip .wide{display:none}
  .tc-clock{left:8px;top:92px;transform:none;padding:5px 12px 6px;text-align:left;min-width:0}
  .tc-nav.hook~.tc-clock{top:118px}
  .tc-clock b{font-size:23px}.tc-clock span{font-size:12px}
  .tc-toasts{top:232px;max-width:calc(100% - 24px)}
  .tc-toast{font-size:15px;padding:7px 13px}
  .tc-menu{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(130px,30%) minmax(0,1fr)}
  .tc-scroll{padding:14px 14px 4px}.tc-form h2{font-size:21px;margin-bottom:10px}
  .tc-go{padding:8px 14px 12px}
  .tc-timecard{grid-template-columns:minmax(0,1fr);padding:16px;gap:14px}
  .tc-stamp{gap:14px}.tc-stamp div{font-size:17px}
  .tc-tix ul{max-height:130px}
}
.tc-root.touch .tc-speed{left:10px;bottom:166px;padding:6px 12px 8px}
.tc-root.touch .tc-speed b{font-size:30px}
.tc-root.touch .tc-speed span{font-size:12px}
.tc-root.touch .tc-sig{left:50%;transform:translateX(-50%);bottom:166px;padding:7px 12px}
@container (max-height:480px){
  .tc-timecard{padding:12px 16px;gap:10px 24px}
  .tc-root.touch .tc-sig{left:130px;transform:none;bottom:90px}
  .tc-nav{width:min(300px,calc(50% - 100px))}
  .tc-root.touch .tc-speed{bottom:84px}
  .tc-map{width:100px;height:100px;top:8px}.tc-trip{top:112px;width:116px;gap:1px;font-size:12px;padding:6px 8px}
  .tc-touch .tc-aux{grid-column:2;grid-row:1;justify-content:center}
  .tc-touch>div:nth-child(3){display:none}
}
@media (prefers-reduced-motion:reduce){.tc-toast{animation:none}}
`;
