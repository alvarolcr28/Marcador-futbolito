/* Shared photo crop controls for the result and MVP editors. */
window.FutbolitoFoto=function(container,canvas,draw){
 const node=document.createElement('details');node.className='fhub-line';
 node.innerHTML='<summary>Ajustar fotografía</summary><label class="fhub-field">Zoom<input type="range" min="100" max="260" value="100"></label><label class="fhub-field">Posición horizontal<input type="range" min="-50" max="50" value="0"></label><label class="fhub-field">Posición vertical<input type="range" min="-50" max="50" value="0"></label><label class="fhub-field">Rotación<input type="range" min="-45" max="45" value="0"></label><label class="fhub-field">Opacidad<input type="range" min="15" max="100" value="100"></label><button type="button" class="btn">Restablecer foto</button>';
 container.insertAdjacentElement('afterend',node);
 const [z,x,y,angle,opacity]=node.querySelectorAll('input');
 const reset=()=>{z.value=100;x.value=0;y.value=0;angle.value=0;opacity.value=100;draw()};
 node.querySelector('button').onclick=reset;
 node.querySelectorAll('input').forEach(i=>i.oninput=draw);
 return {reset,visible:yes=>node.hidden=!yes,paint(ctx,img,box){
  if(!img?.naturalWidth||!img.naturalHeight)return false;
  const a=Number(angle.value)*Math.PI/180,cos=Math.abs(Math.cos(a)),sin=Math.abs(Math.sin(a));
  const cover=Math.max((box.w*cos+box.h*sin)/img.naturalWidth,(box.h*cos+box.w*sin)/img.naturalHeight)*Number(z.value)/100;
  const w=img.naturalWidth*cover,h=img.naturalHeight*cover;
  ctx.save();ctx.beginPath();ctx.rect(box.x,box.y,box.w,box.h);ctx.clip();
  ctx.translate(box.x+box.w*(.5+Number(x.value)/100),box.y+box.h*(.5+Number(y.value)/100));ctx.rotate(a);ctx.globalAlpha=Number(opacity.value)/100;
  ctx.drawImage(img,-w/2,-h/2,w,h);ctx.restore();return true;
 }};
};
