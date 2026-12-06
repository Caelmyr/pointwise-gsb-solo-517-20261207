import {docks,field,fields,rail} from './stock.mjs';
import {flux} from './loop.mjs';
import {adopt,advanceManual,advanceOrder,completed,currentPosition,evaluate,readyForOrder,setLimits,start,terminalCurrent} from './order.mjs';
import {judgment,measure,mount} from './receiver.mjs';
import {pack,seal,unpack} from './archive.mjs';
import {art,dockCSV,image,railCSV} from './evidence.mjs';

const el=id=>document.getElementById(id);
const text=(id,value)=>{el(id).textContent=value;};
const fixed=value=>Number(value.toFixed(6)).toString();
const set=(id,enabled)=>{el(id).disabled=!enabled;};
let run=newRun('opposed'), source=null, receipt=null;

function newRun(key){
  return start(key,globalThis.crypto?.randomUUID?.()??`rail-${Date.now()}-${Math.random().toString(36).slice(2)}`);
}
function announce(message,error=false){
  text('status',message); el('status').classList.toggle('error',error);
}
function action(callback,message=''){
  try{callback();render();announce(message);}catch(error){announce(error.message,true);}
}
function table(id,values){
  const rows=values.map(row=>{
    const tr=document.createElement('tr');
    tr.append(...row.map(value=>{
      const td=document.createElement('td');td.textContent=typeof value==='number'?fixed(value):value;return td;
    }));
    return tr;
  });
  el(id).replaceChildren(...rows);
}
function displayImage(canvas,physical){
  canvas.getContext('2d').putImageData(new ImageData(image(run,physical,field(run.key).right),art.width,art.height),0,0);
}
function renderRail(){
  const position=currentPosition(run);
  const rec=run.rows.at(-1);
  text('position',field(run.key).label);
  text('x',position);text('flux',fixed(flux(run.key,position)));text('current',fixed(terminalCurrent(run)));text('heat',rec?fixed(rec.heat):'—');
  set('move-1',!run.choice&&position<rail.exit);set('move-2',!run.choice&&position+2<=rail.exit&&run.rows.length>0);set('manual-r',!run.choice&&run.rows.length>0&&position<rail.exit);
  displayImage(el('map'),true);
  table('strokes',run.rows.map((r,i)=>[i+1,r.move,r.flux,r.mean,r.heat,r.stored,r.work]));
}
function candidateCard(item){
  const row=document.createElement('div');row.className='route';
  const content=document.createElement('div');
  const title=document.createElement('strong');title.textContent=`R${item.resistance} · ${item.moves.join(' + ')}`;
  const info=document.createElement('span');info.textContent=`${item.clocks} clocks · peak ${fixed(item.peak)} · exit ${fixed(item.terminal)}`;
  content.append(title,info);
  const button=document.createElement('button');button.type='button';button.textContent=`Adopt ${item.id}`;
  button.onclick=()=>action(()=>{run=adopt(run,item.id);},'Order adopted. Run its first physical stroke.');
  row.append(content,button);return row;
}
function renderOrder(){
  const ready=readyForOrder(run);
  const result=ready?evaluate(run):null;
  const choice=run.choice;
  const done=completed(run);
  text('order-state',choice?choice.id:ready?'Ready to compare':'Awaiting first stroke');
  let note='Mount Right opposed and move one unit at resistance 2.';
  if(result) note=result.frontier.length?`${result.feasible.length} eligible of ${result.count} physical routes.`:'No route meets all three limits. The original first stroke is still on the rail.';
  if(choice) note=done?'All adopted strokes are complete.':`${run.rows.length-1} of ${choice.clocks} adopted strokes run. Next movement ${choice.moves[run.rows.length-1]} units.`;
  text('order-note',note);
  el('routes').replaceChildren(...(result?.frontier??[]).map(candidateCard));
  for(const control of el('limits').elements) control.disabled=!ready;
  el('clocks').value=run.limits.clocks;el('heat-limit').value=run.limits.heat;el('current-limit').value=run.limits.current;
  set('advance',Boolean(choice)&&!done);set('make-seal',done&&!source);set('save-seal',Boolean(source));
  text('seal-id',source?`Source ${source.id}`:'');
}
function renderDock(){
  set('mount-dock',source?.run.choice.id==='R1-222');
  set('measure',Boolean(receipt)&&receipt.readings.length<2);
  set('save-receipt',Boolean(receipt));set('receipt-csv',Boolean(receipt));
  const evaluated=receipt?judgment(receipt):null;
  text('dock-state',evaluated?.verdict??'No source mounted');
  let note='Mount the fixed fast three-clock seal. Each actual mean current magnitude must be between 0.075 and 0.25.';
  if(receipt){
    note=`${receipt.seal.id} · ${docks[receipt.dock].label}`;
    if(evaluated.firstFail)note+=` · first failure at clock ${evaluated.firstFail}`;
    if(docks[receipt.dock].covered&&receipt.readings.length===1)note+=' · second clock is covered';
  }
  text('dock-note',note);
  table('readings',[1,2].map(i=>{
    const r=receipt?.readings[i-1];
    return [i,r?.before??'—',r?.mean??'—',r?.after??'—',r?(r.within?'In band':'Out of band'):'Unread'];
  }));
}
function render(){renderRail();renderOrder();renderDock();}
function save(name,file){
  const url=URL.createObjectURL(file);const a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
function exportText(name,content,type){save(name,new Blob([content],{type}));}
function exportPhoto(physical){
  const c=document.createElement('canvas');c.width=art.width;c.height=art.height;displayImage(c,physical);
  c.toBlob(file=>save(physical?'flux-rail-field.png':'flux-rail-position.png',file),'image/png');
}
function addOptions(id,options){for(const [key,entry] of Object.entries(options))el(id).add(new Option(entry.label,key));}
addOptions('cassette',fields);addOptions('dock',docks);
el('mount').onclick=()=>action(()=>{run=newRun(el('cassette').value);source=null;receipt=null;el('manual-r').value='2';},'Field cassette mounted.');
for(const i of [1,2])el(`move-${i}`).onclick=()=>action(()=>{run=advanceManual(run,i,Number(el('manual-r').value));});
el('old').onclick=()=>exportPhoto(false);el('physical').onclick=()=>exportPhoto(true);
el('limits').onsubmit=event=>{
  event.preventDefault();
  action(()=>{run=setLimits(run,{clocks:el('clocks').valueAsNumber,heat:el('heat-limit').valueAsNumber,current:el('current-limit').valueAsNumber});});
};
el('advance').onclick=()=>action(()=>{run=advanceOrder(run);});
el('make-seal').onclick=()=>action(()=>{source=seal(run);receipt=null;},'Completed physical run sealed.');
el('mount-dock').onclick=()=>action(()=>{receipt=mount(source,el('dock').value);},'Original discharge seal opened at this dock.');
el('measure').onclick=()=>action(()=>{receipt=measure(receipt);});
el('trace').onclick=()=>exportText('flux-rail-strokes.csv',railCSV(run),'text/csv');
el('receipt-csv').onclick=()=>exportText('flux-rail-dock.csv',dockCSV(receipt,judgment(receipt)),'text/csv');
for(const [button,kind,get] of [['save-rail','rail',()=>run],['save-seal','seal',()=>source],['save-receipt','receipt',()=>receipt]]){
  el(button).onclick=()=>exportText(`flux-rail-${kind}.json`,pack(kind,get()),'application/json');
}
el('open').onchange=async event=>{
  const f=event.target.files[0];event.target.value='';if(!f)return;
  try{
    if(f.size>110000) throw new Error('Choose an archive smaller than 110 kB.');
    const {kind,data}=unpack(await f.text());
    if(kind==='rail'){run=data;source=null;receipt=null;}
    if(kind==='seal'){source=data;run=data.run;receipt=null;}
    if(kind==='receipt'){receipt=data;source=data.seal;run=source.run;el('dock').value=data.dock;}
    el('cassette').value=run.key;el('manual-r').value=run.rows.at(-1)?.resistance??'2';
    render();announce('Actual archive reopened.');
  }catch(error){announce(error.message,true);}
};
render();
