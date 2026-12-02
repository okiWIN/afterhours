/* v585: dybdekart for 3D-effekten. Modell: Depth Anything V2 Small (Apache-2.0), kjøres lokalt med onnxruntime-web (MIT). Lastes først når 3D slås på */
(function(){let P=null,S=null;const base=(()=>{try{const s=document.currentScript&&document.currentScript.src;return s?s.replace(/[^/]*$/,''):'vendor/depth/'}catch(e){return 'vendor/depth/'}})();
  const ld=src=>new Promise((res,rej)=>{const e=document.createElement('script');e.src=src;e.onload=()=>res();e.onerror=()=>rej(new Error('load '+src));document.head.appendChild(e)});
  const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u};
  const cat=a=>{const p=a.map(b64);const n=p.reduce((x,y)=>x+y.length,0),o=new Uint8Array(n);let k=0;p.forEach(x=>{o.set(x,k);k+=x.length});return o};
  window.depthInit=(onp)=>{if(P)return P;P=(async()=>{const fs=['ort.js','w0.js','m0.js','m1.js','m2.js'];for(let i=0;i<fs.length;i++){if(onp)onp(i/fs.length);await ld(base+fs[i])}
      const A=window.__AHD;const ort=window.ort;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
      const mjsU=URL.createObjectURL(new Blob([b64(A.mjs)],{type:'text/javascript'}));const wasm=cat(A.w);const wU=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));ort.env.wasm.wasmPaths={mjs:mjsU,wasm:wU};
      const model=cat(A.m);A.m=null;A.w=null;S=await ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});if(onp)onp(1);return true})();
    P.catch(()=>{P=null});return P};
  /* bilde (canvas/img) -> dybdekart-canvas 518x518 (lys = nær) */
  const N=518,MEAN=[.485,.456,.406],STD=[.229,.224,.225];let busy=Promise.resolve();
  window.depthOf=src=>{const job=busy.then(async()=>{await window.depthInit();const c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');g.drawImage(src,0,0,N,N);const d=g.getImageData(0,0,N,N).data;
      const x=new Float32Array(3*N*N);for(let i=0,j=0;i<N*N;i++,j+=4){x[i]=(d[j]/255-MEAN[0])/STD[0];x[i+N*N]=(d[j+1]/255-MEAN[1])/STD[1];x[i+2*N*N]=(d[j+2]/255-MEAN[2])/STD[2]}
      const ort=window.ort,inp={};inp[S.inputNames[0]]=new ort.Tensor('float32',x,[1,3,N,N]);const r=await S.run(inp);const o=r[S.outputNames[0]].data;
      let mn=1e9,mx=-1e9;for(let i=0;i<o.length;i++){const v=o[i];if(v<mn)mn=v;if(v>mx)mx=v}const k=255/Math.max(1e-6,mx-mn);
      const im=g.createImageData(N,N);for(let i=0,j=0;i<N*N;i++,j+=4){const v=(o[i]-mn)*k;im.data[j]=im.data[j+1]=im.data[j+2]=v;im.data[j+3]=255}g.putImageData(im,0,0);return c});busy=job.catch(()=>{});return job};
})();
