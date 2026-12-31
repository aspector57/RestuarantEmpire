/* Reads the packed shapes, pictures and motion that tools/build-linked.py puts in the page. Without them the game draws itself with view.js. */
const artFile=(name)=>{
 const text=document.getElementById?.(name)?.textContent;
 if(!text||typeof atob!=='function'||!renderer.capabilities?.isWebGL2)return null;
 const raw=atob(text.trim()),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 const head=new DataView(bytes.buffer).getUint32(0,true),base=4+head;
 return {index:JSON.parse(new TextDecoder().decode(bytes.subarray(4,base))),
  get:([at,size],Type=Uint8Array)=>new Type(bytes.buffer,base+at,size/Type.BYTES_PER_ELEMENT)};
};
// Pictures arrive a moment after the shapes; a plain color stands in until then.
const picturesLeft=new Set();
function picture(bytes,color=true,repeat=false){
 const tex=new T.Texture();tex.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;tex.flipY=true;tex.anisotropy=8;
 if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
 const img=new Image(),url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
 picturesLeft.add(tex);
 img.onload=()=>{tex.image=img;tex.needsUpdate=true;URL.revokeObjectURL(url);picturesLeft.delete(tex)};
 img.src=url;return tex;
}
