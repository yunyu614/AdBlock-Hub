(function(global){
  "use strict";
  const KEY="adblock-hub-favorites";
  function normalize(values){
    return [...new Set((Array.isArray(values)?values:[]).filter(value=>typeof value==="string"&&value.trim()))];
  }
  function read(){
    try{
      const raw=global.localStorage.getItem(KEY);
      if(!raw)return [];
      const value=JSON.parse(raw);
      return normalize(value);
    }catch(error){
      return [];
    }
  }
  function write(values){
    try{
      global.localStorage.setItem(KEY,JSON.stringify(normalize(values)));
      return true;
    }catch(error){
      return false;
    }
  }
  function toggle(id){
    if(typeof id!=="string"||!id.trim())return {ok:false,favorites:read(),active:false};
    const values=new Set(read());
    values.has(id)?values.delete(id):values.add(id);
    const favorites=[...values];
    const ok=write(favorites);
    return {ok,favorites:ok?favorites:read(),active:ok&&values.has(id)};
  }
  function mergeKnown(current,incoming,knownIds){
    const known=new Set(normalize(knownIds));
    return normalize([...normalize(current).filter(id=>known.has(id)),...normalize(incoming).filter(id=>known.has(id))]);
  }
  global.GKDFavorites=Object.freeze({key:KEY,read,write,toggle,mergeKnown});
})(window);
