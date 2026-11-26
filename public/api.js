export async function requestAPI(path,data,{fetcher=fetch,timeout=45000}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{
    const response=await fetcher('/api/'+path,{signal:controller.signal,credentials:'same-origin',cache:'no-store',...(data!==undefined?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
    let result;
    try{result=await response.json();}catch{throw Object.assign(new Error('El servidor está iniciando o no respondió correctamente. Reintenta en unos segundos.'),{status:response.status,code:'SERVER_UNAVAILABLE'});}
    if(!response.ok)throw Object.assign(new Error(result.error??'No se pudo completar la solicitud'),{status:response.status,code:result.code});
    return result;
  }catch(error){
    if(controller.signal.aborted)throw Object.assign(new Error('El servidor tardó demasiado en responder. Puedes reintentar sin perder la última partida guardada.'),{code:'REQUEST_TIMEOUT'});
    if(error instanceof TypeError)throw Object.assign(new Error('No se pudo conectar. Revisa tu conexión y vuelve a intentarlo.'),{code:'NETWORK_ERROR'});
    throw error;
  }finally{clearTimeout(timer);}
}
