// Original four-frame Emerald trainer back sprite and palette, with pinned provenance.
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const source = new URL('../../../work/pokeemerald/', import.meta.url);
const imagePath='graphics/trainers/back_pics/brendan.png', palettePath='graphics/trainers/palettes/brendan.pal';
const image=readFileSync(new URL(imagePath,source)), pal=readFileSync(new URL(palettePath,source));
const decoded=PNG.sync.read(image), colors=pal.toString().trim().split(/\r?\n/).slice(3).filter(Boolean).map(s=>s.trim().split(/\s+/).map(Number));
let table=[];
for(let offset=8;offset<image.length;) {let len=image.readUInt32BE(offset);if(image.toString('ascii',offset+4,offset+8)==='PLTE') for(let i=0;i<len;i+=3)table.push([...image.subarray(offset+8+i,offset+11+i)]);offset+=len+12;}
const indices=new Map(table.map((c,i)=>[c.join(','),i]));
const output=new PNG({width:decoded.width,height:decoded.height});
for(let i=0;i<decoded.width*decoded.height;i++){const index=indices.get([...decoded.data.subarray(i*4,i*4+3)].join(','));if(index)output.data.set([...colors[index],255],i*4);}
const bytes=PNG.sync.write(output), sha=b=>createHash('sha256').update(b).digest('hex');
writeFileSync(new URL('../public/emerald/brendan-sendout.png',import.meta.url),bytes);
writeFileSync(new URL('../public/emerald/trainer-sendout-provenance.json',import.meta.url),JSON.stringify({source:'pret/pokeemerald',commit:execFileSync('git',['rev-parse','HEAD'],{cwd:source,encoding:'utf8'}).trim(),notice:'Original Emerald trainer back-sprite pixels and palette. Third-party Pokémon IP.',inputs:[{path:imagePath,sha256:sha(image)},{path:palettePath,sha256:sha(pal)}],output:{path:'emerald/brendan-sendout.png',sha256:sha(bytes),width:64,height:256}},null,2)+'\n');
