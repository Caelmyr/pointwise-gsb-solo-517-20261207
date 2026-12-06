export const rail=Object.freeze({start:-2,exit:5,width:2,inductance:1.5,firstResistance:2});
export const fields=Object.freeze({
  opposed:Object.freeze({label:'Right opposed',right:-1}),
  aligned:Object.freeze({label:'Right aligned',right:1}),
});
export const motions=Object.freeze([1,2]);
export const resistances=Object.freeze([1,2,3]);
export const defaultLimits=Object.freeze({clocks:6,heat:.8,current:.4});
export const docks=Object.freeze({
  slow:Object.freeze({label:'Slow drain',resistance:1,covered:false}),
  fast:Object.freeze({label:'Fast drain',resistance:2,covered:false}),
  cover:Object.freeze({label:'Covered second clock',resistance:1,covered:true}),
});
export const dockBand=Object.freeze([.075,.25]);

export function field(key){
  if(!Object.hasOwn(fields,key)) throw new RangeError('Mount a named field cassette.');
  return fields[key];
}
