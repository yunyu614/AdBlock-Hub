(function(global){
  "use strict";
  async function writeText(value){
    const text=String(value??"");
    if(!text)return false;
    try{
      if(global.isSecureContext&&global.navigator.clipboard?.writeText){
        await global.navigator.clipboard.writeText(text);
        return true;
      }
    }catch(error){}
    let field;
    try{
      field=global.document.createElement("textarea");
      field.value=text;
      field.setAttribute("readonly","");
      field.style.position="fixed";
      field.style.opacity="0";
      field.style.pointerEvents="none";
      global.document.body.appendChild(field);
      field.select();
      return global.document.execCommand("copy");
    }catch(error){
      return false;
    }finally{
      field?.remove();
    }
  }
  global.GKDCopy=Object.freeze({writeText});
})(window);
