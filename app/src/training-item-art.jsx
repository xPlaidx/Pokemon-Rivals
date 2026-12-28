import React from "react";

// Original Rivals pixel-art assets, drawn on a 24px grid. No external asset
// or allocated sprite-sheet index needed. Both sprite themes use this art.
const sprites = {
  // Same 24px round silhouette and horizontal candy bands as FamilyCandy,
  // with a master-only dark violet and gold palette.
  mastertrainingcandy: [
    ["#46354e","M8 2h8v1h3v2h2v3h1v8h-1v3h-2v2h-3v1H8v-1H5v-2H3v-3H2V8h1V5h2V3h3Z"],
    ["#fff0c4","M8 3h8v1h3v2h1v2h1v8h-1v2h-1v2h-3v1H8v-1H5v-2H4v-2H3V8h1V6h1V4h3Z"],
    ["#fff9e8","M5 5h3V4h8v1h3v2H7v2H4V7h1Z"],
    ["#7543a4","M3 8h18v3H3Z"],
    ["#e6ad32","M3 14h18v2h-1v1H4v-1H3Z"],
    ["#c2a580","M19 6h1v2h1v8h-1v2h-1v2h-3v1H8v-1h8v-2h2V8h1Z"],
    ["#ac83d2","M5 8h2v3H5Z"],
    ["#ffe19b","M5 14h2v3H5Z"],
    // Embossed gold rim and star medallion, readable at inventory size.
    ["#ad873f","M8 2h8v1H8zM5 3h3v1H5zM3 5h1v3H3zM16 3h3v1h-3zM19 5h1v2h-1zM8 21h8v1H8zM5 19h2v1H5zM17 19h2v1h-2z"],
    ["#fff5ba","M8 3h7v1H8zM5 4h2v1H5z"],
    ["#6d462c","M11 7h2v2h1v1h2v1h2v2h-2v1h-2v1h-1v2h-2v-2h-1v-1H8v-1H6v-2h2v-1h2V9h1z"],
    ["#e8b83a","M11 9h2v2h3v2h-3v2h-2v-2H8v-2h3z"],
    ["#fff5b2","M11 10h1v1h2v1h-2v2h-1v-2H9v-1h2z"],
  ],
  competitivetrainingkit: [
    ["#1c2e46","M8 2h8v4h5v2h2v13h-2v2H3v-2H1V8h2V6h5z"],
    ["#c2a04d","M9 3h6v3h-2V5h-2v1H9zM3 8h18v12H3z"],
    ["#486487","M4 8h16v5H4zM4 15h16v5H4z"],
    ["#7899bb","M5 9h14v2H5zM5 16h14v2H5z"],
    ["#233b55","M2 12h20v3H2zM5 19h14v2H5z"],
    ["#eac964","M10 11h4v5h-4zM3 13h3v2H3zM18 13h3v2h-3z"],
    ["#8c6830","M11 13h2v2h-2z"],
    ["#a5e9df","M7 9h2v2H7zM11 9h2v2h-2zM15 9h2v2h-2zM7 17h2v2H7zM11 17h2v2h-2zM15 17h2v2h-2z"],
  ],
};
export function trainingItemSprite(id,size,fitted) {
  if(!sprites[id]) return null;
  const art=<svg className="item-icon" data-item-id={id} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" shapeRendering="crispEdges" style={fitted?{width:size*.84,height:size*.84,position:"absolute",left:size*.08,top:size*.08}:undefined}>
    {sprites[id].map(([fill,d],i)=><path key={i} fill={fill} d={d}/>)}
  </svg>;
  return fitted?<span className="fitted-item-icon" style={{width:size,height:size}}>{art}</span>:art;
}
