// The visible game tab owns creation. Mobile browsers may suspend the opener.
export function launchGame(options,browser=window){
  const request={...options,creationId:crypto.randomUUID()};
  // A unique query forces navigation when reusing an existing named game tab.
  const url='/play?start='+request.creationId+'#new='+encodeURIComponent(JSON.stringify(request));
  let child;try{child=browser.open(url,'tacticreaction-game');}catch{}
  if(!child||child.closed){browser.location.assign(url);return;}
  try{child.focus();}catch{}
}
export function pendingGame(browser=window){
  if(browser.location.hash.startsWith('#new=')){
    const options=JSON.parse(decodeURIComponent(browser.location.hash.slice(5)));
    if(!options||typeof options!=='object'||!Number.isInteger(options.rows)||!Number.isInteger(options.cols)||typeof options.creationId!=='string')throw new Error('La configuración de la partida no es válida. Vuelve al inicio.');
    // External links cannot silently replace the visitor's saved game.
    let internal=false;try{internal=new URL(browser.document.referrer).origin===browser.location.origin;}catch{}
    options.requireConfirmation=!internal;
    try{browser.sessionStorage.setItem('reaction-pending-game',JSON.stringify(options));}catch{}
    browser.history.replaceState(null,'','/play');
    return options;
  }
  try{return JSON.parse(browser.sessionStorage.getItem('reaction-pending-game')??'null');}catch{return null;}
}
export function clearPendingGame(){try{sessionStorage.removeItem('reaction-pending-game');}catch{}}
