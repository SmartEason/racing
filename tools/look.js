/* 外觀檢查：await look() 載入工具後可用 sheet([...])。lk(清單,欄數) 會先關掉首次說明 */
window.lk=async(L,c=2)=>{document.querySelector('#intro').classList.remove('on');G.busy=1;for(const q of L)if(q.bike&&!q.skin)q.skin=Garage.skin(q.bike);return sheet(L,c)};
