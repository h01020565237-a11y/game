/* QA-only shared, render-only idle atlas. Direction: N NE E SE S SW W NW. */
globalThis.JuyeopMotion = (() => {
  const keys = ['summoner','suit','support','runner','octo','stripe','soccer','gyeongchan','fallen_support','jiyoung','daegeon','yungon'];
  const images = new Map();
  function idle(key) {
    if (!keys.includes(key)) return null;
    if (!images.has(key)) {
      const im = new Image();
      im.src = 'assets/qa-motion/'+key+'-idle.webp';
      images.set(key,im);
    }
    const im=images.get(key);
    return im.complete && im.naturalWidth===160 && im.naturalHeight===1280 ? im : null;
  }
  function direction(dir) { return ((Math.round(Number(dir)||0)%8)+8)%8; }
  function sample(key,dir,moving,run) {
    const row=direction(dir), im=!moving&&idle(key);
    return im?{im,row,col:0,cols:1,rows:8,state:'idle'}:{im:run,row,col:0,cols:8,rows:8,state:moving?'run':'legacy-idle'};
  }
  return Object.freeze({keys,idle,direction,sample});
})();
