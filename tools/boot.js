/* 開發用：一次載入所有測試工具。await boot() */
window.boot=async()=>{for(const f of['devtest','simtest','uptest','ridertest','npctest','knocktest','hittest','mirrortest','shots','look','refview','live'])await new Promise(ok=>{const s=document.createElement('script');s.src='/tools/'+f+'.js?'+Math.random();s.onload=ok;document.head.append(s)});document.querySelector('#intro').classList.remove('on')};
