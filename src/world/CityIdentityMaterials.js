import * as THREE from 'three';

// Original procedural art. Reuses the existing facade, sign and shopfront meshes.
// No asset fetches, geometry, materials per building, or additional render groups.
function texture(name,width,height,paint){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('City identity requires a 2D canvas');
  paint(ctx,width,height);
  const map=new THREE.CanvasTexture(canvas);
  map.name=name;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=2;
  return map;
}
const rect=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
const line=(c,x1,y1,x2,y2,color,width=1)=>{
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
};

export function createCityIdentityTextures(){
  const facade=texture('Sanlu tiled concrete',128,128,(c,w,h)=>{
    rect(c,0,0,w,h,'#dedede');
    for(let row=0;row<8;row++){
      for(let col=0;col<8;col++){
        const shade=210+((row*19+col*11)%24);
        rect(c,col*16+1,row*16+1,15,15,`rgb(${shade},${shade},${shade})`);
      }
      line(c,0,row*16,w,row*16,'#bcbcbc');
    }
    for(let x=0;x<w;x+=16)line(c,x,0,x,h,'#c4c4c4');
    rect(c,0,0,5,h,'#b6b6b6');rect(c,w-5,0,5,h,'#b6b6b6');
  });
  const sign=texture('Sanlu night shop sign',256,128,(c,w,h)=>{
    rect(c,0,0,w,h,'#282828');rect(c,5,5,w-10,h-10,'#ededed');
    rect(c,10,10,w-20,h-20,'#393939');
    rect(c,16,16,10,h-32,'#ededed');rect(c,w-26,16,10,h-32,'#ededed');
    // A hand-drawn three-bar mark and Latin place name remain readable without CJK fonts.
    for(const [x,y,len] of [[45,30,43],[50,47,33],[41,65,51]])rect(c,x,y,len,5,'#ffffff');
    c.fillStyle='#ffffff';c.font='bold 30px sans-serif';c.textBaseline='middle';
    c.fillText('SANLU',101,49);
    rect(c,40,81,176,2,'#a5a5a5');
    c.font='bold 15px sans-serif';c.fillText('NIGHT MARKET',46,99);
  });
  const shop=texture('Sanlu storefront glazing and shutter',256,128,(c,w,h)=>{
    rect(c,0,0,w,h,'#373737');
    rect(c,7,7,w-14,20,'#f0f0f0');
    for(let bay=0;bay<4;bay++){
      const x=8+bay*61;
      rect(c,x,33,55,86,bay===3?'#949494':'#bdbdbd');
      if(bay===3){for(let y=39;y<118;y+=7)line(c,x,y,x+55,y,'#626262',2)}
      else{
        rect(c,x+5,38,45,36,'#e7e7e7');
        rect(c,x+5,80,45,33,'#969696');
        line(c,x+27,38,x+27,113,'#777777',3);
        line(c,x+6,66,x+47,49,'#f8f8f8',2);
      }
    }
    rect(c,0,h-7,w,7,'#575757');
  });
  return {facade,sign,shop};
}
