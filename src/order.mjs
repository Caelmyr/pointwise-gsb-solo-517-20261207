import {defaultLimits,field,motions,rail,resistances} from './stock.mjs';
import {stroke} from './loop.mjs';

const close=1e-12;
export const currentPosition=run=>run.rows.at(-1)?.to??rail.start;
export const terminalCurrent=run=>run.rows.at(-1)?.after??0;

export function start(key,id){
  field(key);
  if(typeof id!=='string'||id.length<1||id.length>72) throw new RangeError('Invalid rail batch identifier.');
  return {key,id,limits:{...defaultLimits},rows:[],choice:null};
}

export function setLimits(run,limits){
  const {clocks,heat,current}=limits;
  if(!Number.isInteger(clocks)||clocks<1||clocks>6||[heat,current].some(v=>!Number.isFinite(v)||v<0||v>10)) throw new RangeError('Choose valid clock, heat and current limits.');
  if(run.choice) throw new RangeError('Reopen the actual first stroke to compare another order.');
  return {...run,limits:{clocks,heat,current}};
}

function append(run,move,resistance){
  if(!motions.includes(move)||currentPosition(run)+move>rail.exit) throw new RangeError('Choose a marked movement that stays on the rail.');
  const row=stroke(run.key,currentPosition(run),terminalCurrent(run),move,resistance);
  return {...run,rows:[...run.rows,row]};
}

export function advanceManual(run,move,resistance){
  if(run.choice) throw new RangeError('Use the adopted order to advance this carriage.');
  if(!run.rows.length&&(move!==1||resistance!==rail.firstResistance)) throw new RangeError('Start with one real unit at resistance 2.');
  return append(run,move,resistance);
}

function routes(remaining){
  if(!remaining) return [[]];
  return motions.filter(n=>n<=remaining).flatMap(n=>routes(remaining-n).map(rest=>[n,...rest]));
}

export function readyForOrder(run){
  return run.key==='opposed'&&run.rows.length===1&&currentPosition(run)===-1&&run.choice===null;
}

function preview(run,resistance,moves){
  const history=moves.reduce((next,move)=>append(next,move,resistance),run);
  const extra=history.rows.slice(run.rows.length);
  return {id:`R${resistance}-${moves.join('')}`,resistance,moves,clocks:moves.length,peak:Math.max(...extra.map(x=>x.heat)),terminal:terminalCurrent(history)};
}

export function evaluate(run){
  if(!readyForOrder(run)) throw new RangeError('Open the actual first stroke of the opposed cassette.');
  const all=resistances.flatMap(r=>routes(rail.exit-currentPosition(run)).map(moves=>preview(run,r,moves)));
  const l=run.limits;
  const feasible=all.filter(o=>o.clocks<=l.clocks&&o.peak<=l.heat+close&&Math.abs(o.terminal)<=l.current+close);
  const frontier=feasible.filter(o=>!feasible.some(p=>p.clocks<=o.clocks&&p.peak<=o.peak+close&&(p.clocks<o.clocks||p.peak<o.peak-close)))
    .sort((a,b)=>a.clocks-b.clocks||a.peak-b.peak||a.resistance-b.resistance||a.id.localeCompare(b.id));
  return {count:all.length,feasible,frontier};
}

export function adopt(run,id){
  const selected=evaluate(run).frontier.find(row=>row.id===id);
  if(!selected) throw new RangeError('Select an available non-dominated order.');
  return {...run,choice:selected};
}

export function advanceOrder(run){
  const move=run.choice?.moves[run.rows.length-1];
  if(move===undefined) throw new RangeError('No remaining adopted motion.');
  return append(run,move,run.choice.resistance);
}

export function completed(run){
  return Boolean(run.choice)&&run.rows.length===run.choice.moves.length+1&&currentPosition(run)===rail.exit;
}
