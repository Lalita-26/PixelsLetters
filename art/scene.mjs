// Used to render the WebP backdrop and the example clip.
export function spark(x, y, r, fill = '#ffe5ac', opacity = 1) {
  return `<path d="M${x} ${y-r}l${r*.22} ${r*.78} ${r*.78} ${r*.22} -${r*.78} ${r*.22} -${r*.22} ${r*.78} -${r*.22} -${r*.78} -${r*.78} -${r*.22} ${r*.78} -${r*.22}Z" fill="${fill}" opacity="${opacity}"/>`;
}
export const unit = (n) => ((Math.imul(n + 47, 2654435761) >>> 0) % 997) / 997;
export const skyDefs = `<defs>
  <linearGradient id="night" x2="0" y2="1"><stop stop-color="#11182d"/><stop offset=".55" stop-color="#1c3952"/><stop offset="1" stop-color="#758f8d"/></linearGradient>
  <radialGradient id="moonGlow"><stop stop-color="#fee2a2" stop-opacity=".28"/><stop offset="1" stop-color="#fee2a2" stop-opacity="0"/></radialGradient>
  <linearGradient id="moonInk" x2=".75" y2="1"><stop stop-color="#fff7d7"/><stop offset="1" stop-color="#f1ca86"/></linearGradient>
  <linearGradient id="front" x2="0" y2="1"><stop stop-color="#214f54"/><stop offset="1" stop-color="#0c2332"/></linearGradient>
  <linearGradient id="pathInk" x2="0" y2="1"><stop stop-color="#6c857a"/><stop offset="1" stop-color="#223b45"/></linearGradient>
</defs>`;
function pine(x, y, size, dark, bright) {
  return `<g transform="translate(${x} ${y}) scale(${size})"><path fill="${dark}" d="M-4 2h8v-14h23v-5h-7v-7h-6v-6h7v-5h-7v-7H9v-7h5v-5H8v-8H4v-9h-8v9h-4v8h-6v5h5v7h-5v7h-7v5h7v6h-6v7h-7v5h23z"/><path fill="${bright}" d="M-4-62h4v15h-3v9h-8v-5h5v-8h2zm-5 28h6v5h-5v6h-12v-4h11zm-8 15h14v4h-18v-4z"/></g>`;
}
function cloud(x,y,scale) {
  return `<path transform="translate(${x},${y}) scale(${scale})" fill="#83a6ae" opacity=".15" d="M0 22h15v-7h19V7h19V0h28v7h16v8h34v7h22v7H0z"/>`;
}
export function sky(moonY = 137) {
  const stars = Array.from({length:120}, (_,i) => {
    const x=Math.floor(unit(i*3)*1280), y=Math.floor(unit(i*8+203)*485);
    return i%11===0 ? spark(x,y,3+unit(i+75)*4,'#f8e1ad',.72) : `<rect x="${x}" y="${y}" width="${i%3+1}" height="${i%3+1}" fill="#cde4db" opacity="${.18+unit(i+300)*.56}"/>`;
  }).join('');
  const trees = Array.from({length:32}, (_,i) => {
    const x=i*43-14;
    return pine(x, 571+unit(i*3)*20, .45+unit(i+29)*.55, '#2a555b', '#33646a');
  }).join('');
  const border = Array.from({length:19}, (_,i) => {
    const x=(i<=9? i*36-100 : 911+(i-10)*43);
    return pine(x,645+unit(i)*85,.95+unit(i+157)*1.75,'#102e3a','#19424a');
  }).join('');
  const florets = Array.from({length:82}, (_,i) => {
    const x=unit(i*13+17)*1280,y=607+unit(i*7+11)*113;
    if(x>458 && x<817)return '';
    return `<rect x="${x}" y="${y}" width="${i%3+2}" height="${i%3+2}" fill="${['#a1d2a5','#e8c686','#e2a9b0'][i%3]}" opacity="${.2+unit(i*3+7)*.48}"/>`;
  }).join('');
  return `<rect width="1280" height="720" fill="url(#night)"/>${stars}${cloud(38,242,2.2)}${cloud(842,298,2.35)}${cloud(420,375,1.65)}
  <g transform="translate(640 ${moonY})"><circle r="139" fill="url(#moonGlow)"/><circle r="52" fill="url(#moonInk)"/><path d="M-11-51C-56-35-51 13-20 36Q4 52 28 44a52 52 0 0 1-39-95Z" fill="#dca45d" opacity=".31"/><circle cx="-19" cy="11" r="9" fill="#d6ab72" opacity=".23"/><circle cx="17" cy="-23" r="6" fill="#d6ab72" opacity=".25"/><circle cx="14" cy="26" r="13" fill="#d6ab72" opacity=".18"/><circle cx="-6" cy="-19" r="4" fill="#d6ab72" opacity=".22"/></g>
  <path d="M0 535V482h55v-12h50v-17h72v-13h56v-18h79v10h72v20h55v14h53v12h58v20h121v-12h74v-20h70v-19h55v-13h78v9h64v17h49v19h60v15h60v104H0Z" fill="#496d77"/>
  <path d="M0 551v-36h68v-19h81v-17h46v-18h64v15h52v12h45v18h120v17h102v10h98v-10h122v-14h102v-21h61v-12h77v13h106v15h59v96H0z" fill="#3a626d"/>
  ${trees}<path d="M0 577h130v10h146v-10h111v-12h125v-9h200v9h145v10h153v9h137v-10h133v146H0Z" fill="url(#front)"/>
  <path d="M570 720H844L795 695L721 681L682 664L680 650L706 631L717 613L709 597L669 580L664 580L696 599L700 612L680 629L646 644L630 662L642 676L616 699Z" fill="url(#pathInk)" opacity=".78"/>
  ${border}${florets}`;
}
export function svg(content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">${skyDefs}${content}</svg>`;
}
