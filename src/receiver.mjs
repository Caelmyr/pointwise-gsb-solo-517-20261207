import {dockBand,docks,rail} from './stock.mjs';
import {stroke} from './loop.mjs';

export function mount(seal,dock){
  if(!Object.hasOwn(docks,dock)) throw new RangeError('Choose a named dock.');
  if(seal.run.choice.id!=='R1-222') throw new RangeError('This dock needs the completed fast R1 three-clock seal.');
  return {seal,dock,readings:[]};
}

export function nextAllowed(state){
  if(!state||state.readings.length>=2) return false;
  return !(docks[state.dock].covered&&state.readings.length===1);
}

export function measure(state){
  const rig=docks[state.dock];
  const count=state.readings.length;
  if(count===2) throw new RangeError('Both clocks have already been read.');
  if(count===1&&rig.covered) throw new RangeError('Second clock is covered and remains unread.');
  const start=state.readings.at(-1)?.after??state.seal.run.rows.at(-1).after;
  const step=stroke(state.seal.run.key,rail.exit,start,0,rig.resistance);
  const absolute=Math.abs(step.mean);
  return {...state,readings:[...state.readings,{tick:count+1,...step,within:absolute>=dockBand[0]&&absolute<=dockBand[1]}]};
}

export function judgment(state){
  const reject=state.readings.find(row=>!row.within);
  if(reject) return {verdict:'Reject',firstFail:reject.tick};
  return {verdict:state.readings.length===2?'Accept':'Pending',firstFail:null};
}
