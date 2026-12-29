/** 大廳的遊戲區最寬 1000 像素；賽車需要更寬的視野，開啟時放寬，離開時還原 */
export function widen(container) {
  const { style } = container;
  const old = style.maxWidth || '';
  style.maxWidth = 'min(100%, 195vh)';
  return () => { style.maxWidth = old; };
}
