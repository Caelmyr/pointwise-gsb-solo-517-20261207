import {adopt,advanceManual,advanceOrder,completed,setLimits,start} from './order.mjs';
import {measure,mount} from './receiver.mjs';

function checksum(value){
  let code=2166136261;
  for(const char of JSON.stringify(value)) code=Math.imul(code^char.charCodeAt(0),16777619);
  return (code>>>0).toString(16).toUpperCase().padStart(8,'0');
}

function checkRun(supplied){
  if(!Array.isArray(supplied.rows)||supplied.rows.length>7) throw new Error('The rail history is out of range.');
  let actual=setLimits(start(supplied.key,supplied.id),supplied.limits);
  for(const [index,row] of supplied.rows.entries()){
    if(index===1&&supplied.choice) actual=adopt(actual,supplied.choice.id);
    actual=actual.choice?advanceOrder(actual):advanceManual(actual,row.move,row.resistance);
  }
  if(supplied.rows.length===1&&supplied.choice) actual=adopt(actual,supplied.choice.id);
  if(JSON.stringify(actual)!==JSON.stringify(supplied)) throw new Error('The recorded rail movement or current differs from replay.');
  return actual;
}

export function seal(run){
  if(!completed(run)) throw new Error('Complete the adopted physical route before sealing.');
  return {id:`FR-${checksum(run)}`,run};
}

function checkSeal(supplied){
  const verified=seal(checkRun(supplied.run));
  if(verified.id!==supplied.id) throw new Error('The rail source seal has changed.');
  return verified;
}

function checkReceipt(supplied){
  if(!Array.isArray(supplied.readings)||supplied.readings.length>2) throw new Error('Open no more than two actual dock clocks.');
  let actual=mount(checkSeal(supplied.seal),supplied.dock);
  for(const _ of supplied.readings) actual=measure(actual);
  if(JSON.stringify(actual)!==JSON.stringify(supplied)) throw new Error('The dock readings differ from the real load.');
  return actual;
}

const kinds={rail:checkRun,seal:checkSeal,receipt:checkReceipt};

export function pack(kind,data){
  return JSON.stringify({version:1,kind,data,checksum:checksum({kind,data})});
}

export function unpack(text){
  const {version,kind,data,checksum:claimed}=JSON.parse(text);
  if(version!==1||!Object.hasOwn(kinds,kind)||claimed!==checksum({kind,data})) throw new Error('Choose an intact Flux Rail archive.');
  return {kind,data:kinds[kind](data)};
}
