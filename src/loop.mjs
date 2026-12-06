import {field,rail,resistances} from './stock.mjs';

function covered(position,low,high){
  return Math.max(0,Math.min(position+rail.width,high)-Math.max(position,low));
}

export function flux(key,position){
  return covered(position,0,2)+field(key).right*covered(position,3,5);
}

export function stroke(key,from,current,move,resistance){
  if(!resistances.includes(resistance)) throw new RangeError('Use a marked resistance.');
  const to=from+move;
  const linked=flux(key,to);
  const emf=flux(key,from)-linked;
  const ind=rail.inductance;
  const next=((ind-resistance/2)*current+emf)/(ind+resistance/2);
  const mean=(current+next)/2;
  return {from,to,move,resistance,flux:linked,emf,before:current,after:next,mean,
    heat:resistance*mean*mean,stored:ind*(next*next-current*current)/2,work:emf*mean};
}
