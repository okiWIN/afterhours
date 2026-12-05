/* v585: dybdekart for 3D-effekten. Modell: Depth Anything V2 Small (Apache-2.0), kjøres lokalt med onnxruntime-web (MIT). Lastes først når 3D slås på.
   v607: alt det tunge (pakke ut modellen, starte motoren, regne ut dybden) skjer i en egen tråd (Web Worker), så appen aldri fryser. Går ikke det, brukes den gamle måten. */
(function(){let P=null,S=null,WK=null,seq=0;const CB=new Map();const base=(()=>{try{const s=document.currentScript&&document.currentScript.src;return s?s.replace(/[^/]*$/,''):'vendor/depth/'}catch(e){return 'vendor/depth/'}})();
  const ld=src=>new Promise((res,rej)=>{const e=document.createElement('script');e.src=src;e.onload=()=>res();e.onerror=()=>rej(new Error('load '+src));document.head.appendChild(e)});
  const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u};
  const cat=a=>{const p=a.map(b64);const n=p.reduce((x,y)=>x+y.length,0),o=new Uint8Array(n);let k=0;p.forEach(x=>{o.set(x,k);k+=x.length});return o};
  const nap=()=>new Promise(r=>setTimeout(r,0));
  /* koden som kjører i tråden */
  const WCODE=`
const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u};
const cat=a=>{const p=a.map(b64);const n=p.reduce((x,y)=>x+y.length,0),o=new Uint8Array(n);let k=0;p.forEach(x=>{o.set(x,k);k+=x.length});return o};
let S=null;
self.onmessage=async e=>{const d=e.data;try{
  if(d.t==='init'){const A=self.__AHD;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
    const mjsU=URL.createObjectURL(new Blob([b64(A.mjs)],{type:'text/javascript'}));const wU=URL.createObjectURL(new Blob([cat(d.w)],{type:'application/wasm'}));ort.env.wasm.wasmPaths={mjs:mjsU,wasm:wU};
    const model=cat(d.m);S=await ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});self.postMessage({id:d.id,ok:true})}
  else if(d.t==='run'){const N=d.n,inp={};inp[S.inputNames[0]]=new ort.Tensor('float32',d.x,[1,3,N,N]);const r=await S.run(inp);const o=new Float32Array(r[S.outputNames[0]].data);self.postMessage({id:d.id,o},[o.buffer])}
}catch(err){self.postMessage({id:d.id,err:String(err&&err.message||err)})}};`;
  const call=(msg,tr)=>new Promise((res,rej)=>{const id=++seq;msg.id=id;CB.set(id,{res,rej});WK.postMessage(msg,tr||[])});
  const startWorker=async(A,onp)=>{const txt=new TextDecoder().decode(b64(A.ortsrc));const u=URL.createObjectURL(new Blob(['var window=self;\n',txt,'\n;',WCODE],{type:'text/javascript'}));
    WK=new Worker(u);WK.onmessage=e=>{const d=e.data,c=CB.get(d.id);if(!c)return;CB.delete(d.id);if(d.err)c.rej(new Error(d.err));else c.res(d)};
    WK.onerror=e=>{CB.forEach(c=>c.rej(new Error('3D worker: '+(e&&e.message||'error'))));CB.clear()};
    const w=A.w,m=A.m;await call({t:'init',w,m});A.w=null;A.m=null;if(onp)onp(1)};
  window.depthInit=(onp)=>{if(P)return P;P=(async()=>{
      /* først: tråd-versjonen */
      try{const fs=['o0.js','w0.js','m0.js','m1.js','m2.js'];for(let i=0;i<fs.length;i++){if(onp)onp(i/fs.length*.9);await ld(base+fs[i]);await nap()}
        await startWorker(window.__AHD,onp);return true}
      catch(e){try{WK&&WK.terminate()}catch(_){}WK=null;console.warn('3D worker failed, using the main thread',e)}
      /* reserve: som før, i hovedtråden */
      const fs=['ort.js','w0.js','m0.js','m1.js','m2.js'];for(let i=0;i<fs.length;i++){if(onp)onp(i/fs.length);await ld(base+fs[i])}
      const A=window.__AHD;const ort=window.ort;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
      const mjsU=URL.createObjectURL(new Blob([b64(A.mjs)],{type:'text/javascript'}));const wasm=cat(A.w);const wU=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));ort.env.wasm.wasmPaths={mjs:mjsU,wasm:wU};
      const model=cat(A.m);A.m=null;A.w=null;S=await ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});if(onp)onp(1);return true})();
    P.catch(()=>{P=null});return P};
  /* bilde (canvas/img) -> dybdekart-canvas 518x518 (lys = nær) */
  const N=518,MEAN=[.485,.456,.406],STD=[.229,.224,.225];let busy=Promise.resolve();
  window.depthOf=src=>{const job=busy.then(async()=>{await window.depthInit();const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');g.drawImage(src,0,0,N,N);const d=g.getImageData(0,0,N,N).data;
      const x=new Float32Array(3*N*N);for(let i=0,j=0;i<N*N;i++,j+=4){x[i]=(d[j]/255-MEAN[0])/STD[0];x[i+N*N]=(d[j+1]/255-MEAN[1])/STD[1];x[i+2*N*N]=(d[j+2]/255-MEAN[2])/STD[2]}
      let o;if(WK){o=(await call({t:'run',x,n:N},[x.buffer])).o}else{const ort=window.ort,inp={};inp[S.inputNames[0]]=new ort.Tensor('float32',x,[1,3,N,N]);const r=await S.run(inp);o=r[S.outputNames[0]].data}
      let mn=1e9,mx=-1e9;for(let i=0;i<o.length;i++){const v=o[i];if(v<mn)mn=v;if(v>mx)mx=v}const k=255/Math.max(1e-6,mx-mn);
      const im=g.createImageData(N,N);for(let i=0,j=0;i<N*N;i++,j+=4){const v=(o[i]-mn)*k;im.data[j]=im.data[j+1]=im.data[j+2]=v;im.data[j+3]=255}g.putImageData(im,0,0);return c});busy=job.catch(()=>{});return job};
})();
