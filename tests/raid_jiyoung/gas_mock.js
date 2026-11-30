// Apps Script 최소 모의 환경
const vm=require('vm'),fs=require('fs');
function makeEnv(file,props,nowRef){
  const sheets={};
  class Range{constructor(sh,r,c,nr,nc){Object.assign(this,{sh,r,c,nr,nc});}
    setValues(v){for(let i=0;i<this.nr;i++){const row=this.sh.rows[this.r-1+i]||(this.sh.rows[this.r-1+i]=[]);for(let j=0;j<this.nc;j++)row[this.c-1+j]=v[i][j];}return this;}
    getValues(){const o=[];for(let i=0;i<this.nr;i++){const row=this.sh.rows[this.r-1+i]||[];o.push(Array.from({length:this.nc},(_,j)=>row[this.c-1+j]===undefined?'':row[this.c-1+j]));}return o;}
    setNumberFormat(){return this;}clearContent(){for(let i=0;i<this.nr;i++){const row=this.sh.rows[this.r-1+i];if(row)for(let j=0;j<this.nc;j++)row[this.c-1+j]='';}return this;}setFontWeight(){return this;}}
  class Sheet{constructor(n){this.name=n;this.rows=[];}getLastRow(){let n=this.rows.length;while(n&&(!this.rows[n-1]||this.rows[n-1].every(x=>x===''||x===undefined)))n--;return n;}
    getLastColumn(){return Math.max(1,...this.rows.map(r=>r?r.length:0));}appendRow(v){this.rows[this.getLastRow()]=v.slice();}getRange(r,c,nr=1,nc=1){return new Range(this,r,c,nr,nc);}setFrozenRows(){}}
  const ss={getSheetByName:n=>sheets[n]||null,insertSheet:n=>(sheets[n]=new Sheet(n)),getUrl:()=>'mock'};
  const pad=n=>String(n).padStart(2,'0');
  const ctx={console,Math,JSON,Date:class extends Date{constructor(...a){if(a.length)super(...a);else super(nowRef.t);}static now(){return nowRef.t;}},
    SpreadsheetApp:{flush(){},openById:()=>ss,getActiveSpreadsheet:()=>ss},
    Utilities:{formatDate(d,tz,f){const k=new Date(d.getTime()+9*3600e3);const Y=k.getUTCFullYear(),M=pad(k.getUTCMonth()+1),D=pad(k.getUTCDate()),h=pad(k.getUTCHours()),m=pad(k.getUTCMinutes());return f==='yyyy-MM-dd'?`${Y}-${M}-${D}`:f==='HHmm'?h+m:`${Y}-${M}-${D}`;},computeDigest:()=>[],getUuid:()=>'x'},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v})},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},ContentService:{createTextOutput:t=>({setMimeType(){return this},t}),MimeType:{JSON:1}}};
  vm.createContext(ctx);vm.runInContext(fs.readFileSync(file,'utf8')+'\n;this.__api={raidAction_,raidSnapshot_,setupRaid_,ensureSheet_};',ctx);
  const api=ctx.__api; for(const n of ['Users','RaidBoss','RaidContributions','RaidAttempts','RaidDailyRewards'])ss.insertSheet(n);
  api.setupRaid_(ss); return {api,ss,sheets};
}
module.exports={makeEnv};
