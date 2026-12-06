const colors={paper:[243,244,240],bed:[222,227,225],line:[150,167,165],wear:[244,129,71],left:[45,130,185],negative:[173,92,164],brass:[234,192,104],ink:[29,48,51],white:[251,250,241],green:[59,157,130]};
export const art=Object.freeze({width:352,height:160});
const x=value=>44+33*(value+2);

function horizontal(rect,x1,x2,y,pen){rect(Math.min(x1,x2),y,Math.abs(x2-x1)+1,2,pen);}

export function image(run,physical,fieldRight){
  const {width,height}=art;
  const pixels=new Uint8ClampedArray(width*height*4);
  function rect(left,top,w,h,c){
    for(let i=Math.max(0,left);i<Math.min(width,left+w);i++)for(let j=Math.max(0,top);j<Math.min(height,top+h);j++){
      const p=4*(j*width+i);pixels[p]=c[0];pixels[p+1]=c[1];pixels[p+2]=c[2];pixels[p+3]=255;
    }
  }
  rect(0,0,width,height,colors.paper);
  rect(14,35,width-28,90,colors.bed); rect(14,76,width-28,3,colors.line);
  for(let i=-2;i<=5;i++)rect(x(i),81,2,9,colors.line);
  for(const [lo,hi,pen,sign] of [[0,2,colors.left,1],[3,5,fieldRight>0?colors.left:colors.negative,fieldRight]]){
    rect(x(lo),39,x(hi)-x(lo),37,physical?pen:colors.line);
    if(physical)for(let i=x(lo)+12;i<x(hi)-5;i+=16){
      rect(i-4,55,9,2,colors.white);
      if(sign>0)rect(i,51,2,10,colors.white);
    }
  }
  const recent=run.rows.at(-1);
  const left=x(recent?.to??-2);
  rect(left,67,66,35,colors.brass);rect(left+4,72,58,25,colors.ink);rect(left+8,76,50,17,colors.bed);
  rect(left+9,99,11,8,colors.ink);rect(left+47,99,11,8,colors.ink);
  if(physical){
    const middle=176;
    rect(28,137,296,6,colors.line);rect(middle,129,2,22,colors.ink);
    const bar=middle+Math.round(Math.max(-1.3,Math.min(1.3,recent?.after??0))*106);
    horizontal(rect,middle,bar,136,(recent?.after??0)<0?colors.wear:colors.green);
    rect(bar-2,133,4,8,colors.ink);
  }
  return pixels;
}

const clean=n=>Number(n.toFixed(12));
export function railCSV(run){
  const rows=run.rows.map((r,i)=>[run.id,run.key,i+1,r.from,r.to,r.move,r.resistance,r.flux,r.emf,r.before,r.mean,r.after,r.heat,r.stored,r.work]);
  return csv(['batch','field','clock','from','to','move','resistance','flux','emf','current_before','current_mean','current_after','resistor_heat','stored_energy_change','magnetic_work'],rows);
}

export function dockCSV(receipt,judgment){
  const rows=[1,2].map(i=>{
    const r=receipt.readings[i-1];
    return [receipt.seal.id,receipt.dock,i,r?.resistance??'',r?.before??'',r?.mean??'',r?.after??'',r?Number(r.within):'',judgment.verdict,judgment.firstFail??''];
  });
  return csv(['seal','dock','clock','resistance','current_before','current_mean','current_after','within','verdict','first_fail'],rows);
}

function csv(header,rows){
  const escape=value=>{
    const cell=typeof value==='number'?String(clean(value)):String(value);
    return /[",\r\n]/.test(cell)?`"${cell.replaceAll('"','""')}"`:cell;
  };
  return [header,...rows].map(row=>row.map(escape).join(',')).join('\n')+'\n';
}
