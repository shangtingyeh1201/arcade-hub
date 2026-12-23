export const CSS = `
.ts{position:absolute;inset:0;overflow:hidden;background:#1b2436;color:#fff;font-family:"Microsoft JhengHei","PingFang TC","Noto Sans TC",system-ui,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;--ink:#15181f;--taxi:#ffc21a;--bad:#ff5a4d;--good:#25d98a}
.ts{container-type:size}
.ts *{box-sizing:border-box}
.ts.paused .ts-hud,.ts.paused .ts-pad,.ts.paused .ts-tools{visibility:hidden}
.ts canvas.ts-view{position:absolute;inset:0;width:100%!important;height:100%!important;display:block}
.ts button{font:inherit;color:inherit;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ts button:focus-visible{outline:3px solid #fff;outline-offset:2px}
.ts [hidden]{display:none!important}
.ts canvas{border:0;box-shadow:none;border-radius:0;max-width:none;max-height:none;background:none}

.ts-hud{position:absolute;inset:0;pointer-events:none;text-shadow:0 1px 3px rgba(0,0,0,.7)}
.ts-top{position:absolute;top:14px;right:16px;text-align:right;display:grid;gap:2px;justify-items:end}
.ts-money{font-size:30px;font-weight:900;line-height:1.1;color:#b9f5c9;font-variant-numeric:tabular-nums}
.ts-clock{font-size:20px;font-weight:800;font-variant-numeric:tabular-nums}
.ts-stars{font-size:24px;letter-spacing:2px;line-height:1.1;color:rgba(255,255,255,.28);text-shadow:none}
.ts-stars b{font-weight:400;color:var(--taxi)}
.ts-stars.hide b{animation:ts-blink .7s steps(2) infinite}
@keyframes ts-blink{50%{opacity:.25}}
.ts-map{position:absolute;left:16px;bottom:16px;width:196px}
.ts-map canvas{display:block;width:196px;height:150px;border-radius:16px;box-shadow:0 0 0 3px rgba(21,24,31,.75)}
.ts-hp{height:7px;margin-top:8px;border-radius:4px;background:rgba(21,24,31,.75);overflow:hidden}
.ts-hp i{display:block;height:100%;background:var(--good);transform-origin:left;border-radius:4px}
.ts-street{margin-top:5px;font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ts-speed{position:absolute;right:20px;bottom:18px;text-align:right}
.ts-speed strong{font-size:52px;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
.ts-speed span{font-size:15px;font-weight:700;margin-left:5px}
.ts-speed em{display:block;font-style:normal;font-size:14px;font-weight:700}
.ts-speed .ts-gear{display:inline-block;min-width:34px;margin-right:10px;padding:0 7px;border-radius:8px;background:rgba(21,24,31,.75);color:var(--taxi);font-size:30px;font-weight:900;line-height:40px;text-align:center;vertical-align:8px;text-shadow:none}
.ts-rev{width:210px;height:9px;margin:0 0 6px auto;border-radius:5px;background:rgba(21,24,31,.75);overflow:hidden}
.ts:not(.touch) .ts-rev{display:none}
.ts-rev i{display:block;height:100%;background:linear-gradient(90deg,#25d98a,#25d98a 60%,var(--taxi) 85%);transform-origin:left}
.ts-rev i.red{background:var(--bad)}
.ts-alert{position:absolute;left:50%;top:92px;transform:translateX(-50%);padding:5px 14px;border-radius:999px;font-size:15px;font-weight:800;white-space:nowrap;text-shadow:none;background:#b92d22}
.ts-alert[data-kind=stop]{background:#1f56c4}
.ts-alert[data-kind=search]{background:rgba(21,24,31,.86);color:var(--taxi)}
.ts-light{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:6px;vertical-align:-2px;box-shadow:0 0 0 2px rgba(21,24,31,.7)}
.ts-job{position:absolute;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:14px;padding:9px 16px;border-radius:12px;background:rgba(21,24,31,.82);text-shadow:none;max-width:min(560px,calc(100% - 340px))}
.ts-job div{min-width:0}
.ts-job small{display:block;font-size:13px;color:#c5cad4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ts-job strong{display:block;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ts-job b{font-size:26px;font-weight:900;color:var(--taxi);font-variant-numeric:tabular-nums}
.ts-job b.low{color:var(--bad)}
.ts-prompt{position:absolute;left:50%;bottom:17%;transform:translateX(-50%);padding:8px 14px;border-radius:10px;background:rgba(21,24,31,.82);font-size:16px;font-weight:700;white-space:nowrap;text-shadow:none}
.ts-prompt kbd{display:inline-block;min-width:24px;padding:1px 7px;margin-right:8px;border-radius:6px;background:#fff;color:var(--ink);font:900 14px/22px system-ui,sans-serif;text-align:center}
.ts-dot{position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:rgba(255,255,255,.75);box-shadow:0 0 0 1px rgba(0,0,0,.35)}
.ts-toasts{position:absolute;left:50%;top:max(21%,134px);transform:translateX(-50%);display:grid;gap:6px;justify-items:center;width:min(92%,520px)}
.ts-toast{padding:7px 14px;border-radius:9px;background:rgba(21,24,31,.86);font-size:17px;font-weight:700;text-align:center;text-shadow:none;animation:ts-in .18s ease-out}
.ts-toast.bad{background:#b92d22}
.ts-toast.good{background:#0c7d4c}
.ts-toast.cop{background:#1f56c4}
.ts-toast.big{font-size:27px;font-weight:900;padding:12px 24px}
@keyframes ts-in{from{opacity:0;transform:translateY(8px)}}
.ts-say{position:absolute;left:0;top:0;padding:4px 10px;border-radius:10px;background:#fff;color:var(--ink);font-size:14px;font-weight:700;white-space:nowrap;text-shadow:none;will-change:transform}
.ts-talk{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);width:min(600px,calc(100% - 440px));min-width:340px;padding:14px 16px;border-radius:14px;background:rgba(21,24,31,.92);text-shadow:none;pointer-events:auto;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.ts-talk header{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ts-talk header strong{font-size:18px}
.ts-talk .chip{padding:2px 9px;border-radius:999px;background:rgba(255,255,255,.14);font-size:13px;font-weight:700;color:#fff}
.ts-talk p{margin:9px 0 12px;font-size:18px;line-height:1.5}
.ts-talk .opts{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.ts-talk .opts button{min-height:42px;padding:7px 11px;border-radius:9px;background:rgba(255,255,255,.1);font-size:15px;font-weight:700;text-align:left}
.ts-talk .opts button:hover{background:rgba(255,255,255,.2)}
.ts-talk .opts button:disabled{opacity:.4;cursor:default}
.ts-talk .opts kbd{display:inline-block;min-width:20px;margin-right:8px;padding:0 5px;border-radius:5px;background:#fff;color:var(--ink);font:900 12px/20px system-ui,sans-serif;text-align:center}
.ts-hurt{position:absolute;inset:0;opacity:0;background:radial-gradient(circle,transparent 45%,rgba(190,20,10,.75))}
.ts-arrest{position:absolute;left:50%;top:60%;width:200px;margin-left:-100px;text-align:center;font-weight:900;font-size:17px}
.ts-arrest i{display:block;height:8px;margin-top:6px;border-radius:4px;background:var(--bad);transform-origin:left}

.ts-pad{position:absolute;inset:0;pointer-events:none;display:none}
.ts.touch.play .ts-pad{display:block}
.ts-pad>*{pointer-events:auto}
.ts-pad{--k:1}
.ts-stick{position:absolute;left:calc(20px*var(--k));bottom:calc(26px*var(--k));width:calc(128px*var(--k));aspect-ratio:1;border-radius:50%;background:rgba(21,24,31,.36);box-shadow:inset 0 0 0 3px rgba(255,255,255,.35)}
.ts-stick i{position:absolute;left:29%;top:29%;width:42%;height:42%;border-radius:50%;background:rgba(255,255,255,.85)}
.ts-pad button{position:absolute;right:calc(var(--x)*var(--k));bottom:calc(var(--y)*var(--k));width:calc(var(--d)*var(--k));height:calc(var(--d)*var(--k));--d:66px;border-radius:50%;background:rgba(21,24,31,.55);box-shadow:inset 0 0 0 2px rgba(255,255,255,.4);font-size:16px;font-weight:800;padding:0}
.ts-pad button.on{background:var(--taxi);color:var(--ink)}
.ts-pad .p-a{--x:14px;--y:100px;--d:80px}
.ts-pad .p-b{--x:21px;--y:22px}
.ts-pad .p-c,.ts-pad .p-e{--x:106px;--y:62px;background:rgba(255,194,26,.92);color:var(--ink)}
.ts-pad .p-d{--x:106px;--y:140px}
.ts-pad .p-f{--x:21px;--y:192px}
.ts-pad .p-g{--x:106px;--y:140px}
.ts-pad .p-h{--x:21px;--y:192px}
@container (max-width:350px){.ts-pad{--k:.84}}
.ts-tools{position:absolute;top:104px;right:16px;display:flex;gap:8px;pointer-events:auto}
.ts-tools button{height:44px;padding:0 14px;border-radius:10px;background:rgba(21,24,31,.75);font-size:15px;font-weight:700}
.ts:not(.touch) .ts-tools{top:14px;left:16px;right:auto}
.ts:not(.touch) .ts-top{grid-template-columns:auto auto;column-gap:14px;align-items:center}
.ts:not(.touch) .ts-stars{grid-area:1/1}
.ts:not(.touch) .ts-money{grid-area:1/2}
.ts:not(.touch) .ts-clock{grid-area:2/1/auto/span 2}
.ts.touch .ts-map{left:12px;top:12px;bottom:auto;width:118px;pointer-events:auto}
.ts.touch .ts-map canvas{width:100%;height:96px}
.ts-map button{position:absolute;left:0;top:0;width:100%;height:96px;padding:0;border-radius:16px;background:none}
.ts-map button span{position:absolute;right:5px;bottom:5px;padding:2px 7px;border-radius:7px;background:rgba(21,24,31,.82);font-size:12px;font-weight:700;text-shadow:none}
.ts.touch .ts-street{font-size:13px}
.ts.touch .ts-dot{display:none}
.ts.touch .ts-speed{right:auto;left:50%;bottom:auto;top:12px;transform:translateX(-50%);text-align:center}
.ts.touch .ts-speed strong{font-size:36px}
.ts.touch .ts-prompt{bottom:30%}

.ts-panel{position:absolute;inset:0;display:flex;background:linear-gradient(90deg,rgba(15,18,26,.9),rgba(15,18,26,.62) 46%,rgba(15,18,26,.05) 78%);overflow:auto;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.28) transparent}
.ts-menu{width:min(520px,100%);margin:auto 0;padding:26px 34px;display:grid;gap:18px}
.ts-menu h1{margin:0;font-size:46px;font-weight:900;line-height:1.05;letter-spacing:1px}
.ts-menu h1+p{margin:8px 0 0;font-size:16px;line-height:1.6;color:#d5dae3}
.ts-menu h2{margin:0 0 8px;font-size:15px;font-weight:700;color:#aeb6c4}
.ts-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ts-opt{padding:10px 13px;border-radius:10px;background:rgba(255,255,255,.1);text-align:left;min-height:48px}
.ts-opt strong{display:block;font-size:17px}
.ts-opt small{display:block;margin-top:2px;font-size:13px;line-height:1.4;color:#c5cad4}
.ts-opt:hover{background:rgba(255,255,255,.17)}
.ts-opt[aria-pressed=true]{background:var(--taxi);color:var(--ink)}
.ts-opt[aria-pressed=true] small{color:#4b3b09}
.ts-go{height:58px;border-radius:12px;background:var(--bad)!important;color:#fff;font-size:21px!important;font-weight:900!important}
.ts-go:hover{filter:brightness(1.08)}
.ts-go:disabled{filter:grayscale(.7);cursor:default}
.ts-keys{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:5px 12px;font-size:14px;color:#d5dae3;align-items:center}
.ts-keys b{font-weight:800;color:#fff}
.ts-menu footer{font-size:12px;color:#aeb6c4}
.ts-menu .err{margin:0;color:#ffb4ab;font-weight:700}
.ts-load{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:14px;background:#151b29;font-size:18px;font-weight:700}
.ts-load i{display:block;width:240px;height:8px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden}
.ts-load i::after{content:"";display:block;height:100%;width:calc(var(--p,0)*100%);background:var(--taxi)}

.ts-metro{position:absolute;inset:0;display:flex;flex-direction:column;background:#1b1f27}
.ts-metro header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;background:#15181f}
.ts-metro header>div{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px}
.ts-metro header strong{font-size:24px;font-weight:900}
.ts-metro .codes{display:flex;gap:6px}
.ts-metro .codes i{padding:2px 9px;border-radius:6px;background:#fff;box-shadow:inset 0 -4px 0 var(--c);color:var(--ink);font:800 14px/24px system-ui,sans-serif}
.ts-metro .x{flex:none;height:46px;padding:0 18px;border-radius:10px;background:#2c323e;font-size:16px;font-weight:700}
.ts-metro .list{flex:1;overflow:auto;padding:6px 20px 24px;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.3) transparent}
.ts-metro h2{display:flex;align-items:center;gap:10px;margin:16px 0 8px;font-size:17px;font-weight:800}
.ts-metro h2::before{content:"";width:30px;height:8px;border-radius:4px;background:var(--c)}
.ts-metro .poor{margin:12px 0 0;padding:12px 14px;border-radius:10px;background:#4a3a12;color:#ffe3a0;font-size:15px;font-weight:700}
.ts-metro .stops{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:8px}
.ts-metro .stops button{display:grid;gap:2px;min-height:56px;padding:8px 12px;border-radius:10px;background:#2c323e;text-align:left}
.ts-metro .stops button:hover:not(:disabled){background:#3a4252}
.ts-metro .stops button:disabled{opacity:.5;cursor:default}
.ts-metro .stops strong{font-size:16px}
.ts-metro .stops small{font-size:13px;color:#c5ccd8}
.ts-big{position:absolute;inset:0;background:#1b1f27}
.ts-big canvas{position:absolute;inset:0;width:100%;height:100%;cursor:crosshair;touch-action:none}
.ts-big nav{position:absolute;left:12px;right:12px;bottom:14px;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;pointer-events:none}
.ts-big nav button{pointer-events:auto;height:46px;padding:0 16px;border-radius:10px;background:#15181f;box-shadow:0 0 0 2px rgba(255,255,255,.2);font-size:15px;font-weight:700}
.ts-big p{position:absolute;top:12px;left:12px;right:12px;margin:0 auto;width:fit-content;max-width:calc(100% - 24px);padding:7px 14px;border-radius:9px;background:rgba(21,24,31,.88);font-size:14px;font-weight:700;text-align:center;pointer-events:none}

.ts-result{width:min(460px,calc(100% - 28px));margin:auto;padding:28px;border-radius:18px;background:#15181f;display:grid;gap:16px;text-align:center}
.ts-result h1{margin:0;font-size:24px}
.ts-result .sum{font-size:54px;font-weight:900;color:#b9f5c9;line-height:1;font-variant-numeric:tabular-nums}
.ts-result dl{margin:0;display:grid;grid-template-columns:1fr auto;gap:8px 16px;font-size:16px;text-align:left}
.ts-result dd{margin:0;font-weight:800;text-align:right;font-variant-numeric:tabular-nums}

@media (min-width:900px){.ts:not(.touch) .ts-job{max-width:min(560px,calc(100% - 520px))}}
@media (max-width:640px){
  .ts-talk{left:10px;right:10px;bottom:196px;transform:none;width:auto;min-width:0;padding:11px 12px}
  .ts-talk p{font-size:16px;margin:7px 0 9px}
  .ts-talk .opts button{min-height:40px;font-size:14px}
  .ts-panel{background:rgba(15,18,26,.72)}
  .ts-menu{padding:18px 18px 24px;gap:14px}
  .ts-menu h1{font-size:36px}
  .ts-opt{padding:9px 11px}
  .ts-job{top:152px;left:12px;right:12px;transform:none;max-width:none;justify-content:space-between;padding:8px 12px}
  .ts-money{font-size:24px}
  .ts-clock{font-size:17px}
  .ts-stars{font-size:19px}
  .ts-top{right:12px}
  .ts-toasts{top:max(29%,250px)}
  .ts-toast{font-size:15px}
  .ts-toast.big{font-size:21px}
  .ts.touch .ts-speed{left:auto;right:12px;top:92px;transform:none;text-align:right}
  .ts.touch .ts-talk{bottom:16px}
  .ts.touch .ts-rev{width:104px;height:6px;margin-bottom:3px}
  .ts.touch .ts-gear{min-width:24px;margin-right:6px;padding:0 5px;font-size:19px;line-height:26px;vertical-align:5px}
  .ts-alert{top:214px;font-size:14px}
}
@media (max-height:500px){
  .ts-menu{padding:14px 22px;gap:11px}
  .ts-menu h1{font-size:30px}
  .ts.touch .ts-prompt{bottom:22%}
}
@container (max-width:350px){
  .ts.touch .ts-map{width:104px}
  .ts.touch .ts-map canvas,.ts-map button{height:84px}
  .ts-money{font-size:22px}
  .ts-clock{font-size:15px}
  .ts-stars{font-size:17px}
  .ts.touch .ts-speed strong{font-size:32px}
}
/* 手機橫向：高度很矮，按鈕縮小、丟東西移到第二排、時速放到下方中央 */
@container (max-height:360px){
  .ts-pad{--k:.76}
  .ts-pad .p-f{--x:106px;--y:140px}
  .ts-pad .p-h{--x:198px;--y:22px}
  .ts.touch .ts-rev{width:120px;height:5px;margin:0 auto 2px}
  .ts.touch .ts-gear{min-width:24px;margin-right:6px;padding:0 5px;font-size:18px;line-height:24px;vertical-align:4px}
  .ts-alert{top:66px;font-size:13px;padding:3px 11px}
  .ts-toasts{top:98px}
  .ts.touch .ts-map{width:96px}
  .ts.touch .ts-map canvas,.ts-map button{height:68px}
  .ts.touch .ts-hp{margin-top:6px}
  .ts.touch .ts-street{margin-top:3px}
  .ts.touch .ts-money{font-size:22px}
  .ts.touch .ts-clock{font-size:15px}
  .ts.touch .ts-stars{font-size:17px}
  .ts.touch .ts-speed{left:50%;right:auto;top:auto;bottom:10px;transform:translateX(-50%);text-align:center}
  .ts.touch .ts-speed strong{font-size:32px}
  .ts.touch .ts-job{top:12px;left:50%;right:auto;transform:translateX(-50%);max-width:calc(100% - 320px);padding:6px 12px}
  .ts.touch .ts-talk{left:50%;right:auto;bottom:10px;transform:translateX(-50%);width:min(420px,calc(100% - 320px));min-width:0;max-height:calc(100% - 20px);overflow:auto}
  .ts.touch .ts-talk p{font-size:15px;margin:6px 0 8px}
  .ts-hud:has(.ts-talk:not([hidden])) .ts-job{visibility:hidden}
}
@media (prefers-reduced-motion:reduce){.ts-toast,.ts-stars.hide b{animation:none}}
`;
