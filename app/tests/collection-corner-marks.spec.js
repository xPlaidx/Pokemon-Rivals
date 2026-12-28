import {test,expect} from "@playwright/test";
import {setup} from "../server/test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {changelog} from "../src/changelog.js";
const now=Date.UTC(2026,11,14,12);
for (const [width,height] of [[393,852],[320,700],[852,393]]) {
  test(`four corner artwork indicators at ${width}x${height}`,async({page},info)=>{
    await page.setViewportSize({width,height});
    const {store}=setup(),data=JSON.parse(store.getItem(GUEST_KEY)),p=data.player;
    const [lead,template]=p.party;
    const boxed=["Starmie","Gyarados","Gengar","Pikachu","Metagross","Bulbasaur"].map((species,i)=>({
      ...template,id:`corner-${i}`,species,level:100,nickname:null,shiny:i<4,favorite:i!==5,heldItem:i!==5?"leftovers":null,
      pokerus:i===5?null:i===1?{since:now-5*86400000,until:now-86400000}:{since:now-86400000,until:now+86400000},
      ivs:{hp:31,atk:31,def:31,spa:31,spd:31,spe:28}
    }));
    p.party=[lead,...boxed];p.teamIds=[lead.id];p.boxSlots=Array.from({length:30},(_,i)=>boxed[i]?.id??null);
    p.idleExpedition=null;
    await page.clock.setFixedTime(now);
    await page.route("**/api/**",r=>r.abort());
    await page.addInitScript(({data,key,version})=>{
      localStorage.setItem("rivals.mode","guest");
      localStorage.setItem(key,JSON.stringify(data));
      localStorage.setItem("rivals.whats-changed.v1",version);
      localStorage.setItem("rivals.motion","reduced");
      localStorage.setItem("rivals.appearance","dark");
      localStorage.setItem("rivals.tipsSeen.v1",JSON.stringify(["pokemon","gym","trainers","research","journal","quests","idle","oak-lab","daycare"]));
    },{data,key:GUEST_KEY,version:changelog[0].version});
    await page.goto("/");
    const nav=page.getByRole("navigation",{name:"Main navigation"});
    await expect(nav).toBeVisible();
    await expect(page.locator(".opening-animation")).toHaveCount(0);
    for(const name of ["Got it","Later","Close what's changed"]){
      const b=page.getByRole("button",{name,exact:true}); if(await b.isVisible())await b.click();
    }
    await nav.getByRole("button",{name:/^Pokémon/}).click();
    await page.getByRole("tab",{name:"Collection",exact:true}).click();
    await expect(page.locator(".pokerus-legend")).toHaveCount(0);
    await expect(page.locator(".box-grid .collection-shiny-corner")).toHaveCount(4);
    for(const sort of ["default","ivs","species"]){
      await page.getByLabel("Sort",{exact:true}).selectOption(sort);
      const slot=page.locator(".box-grid > button").filter({has:page.locator(".sprite[aria-label='Shiny Starmie']")});
      await expect(slot).toHaveCount(1);
      await expect(slot.locator(">small .shiny-mark")).toHaveCount(0);
      const failures=await slot.evaluate(el=>{
        const rect=n=>n.getBoundingClientRect(), sprite=el.querySelector(".sprite"),sr=rect(sprite),tile=rect(el),lv=rect(el.querySelector("small")),bad=[];
        for(const [sel,vertical,horizontal] of [
          [".pokemon-favorite-mark","top","left"],[".collection-shiny-corner","top","right"],
          [".pokerus-slot-mark","bottom","left"],[".held-item-mark","bottom","right"]
        ]){
          const n=el.querySelector(sel),r=rect(n),style=getComputedStyle(n);
          if (Number(style.zIndex)>=Number(getComputedStyle(sprite).zIndex)||style.pointerEvents!=="none"||r.top<tile.top||r.bottom>lv.top+1||r.left<tile.left||r.right>tile.right
            || (vertical==="top" ? r.top>sr.top+10 : r.bottom<sr.bottom-10)
            || (horizontal==="left"?r.left>tile.left+8:r.right<tile.right-8))bad.push({sel,r:r.toJSON(),sr:sr.toJSON(),tile:tile.toJSON(),lv:lv.toJSON(),z:style.zIndex});
        }
        return bad;
      });
      expect(failures).toEqual([]);
      await slot.scrollIntoViewIfNeeded();
      await page.screenshot({path:info.outputPath(`collection-${sort}.png`)});
      await slot.screenshot({path:info.outputPath(`starmie-${sort}.png`)});
    }
    await expect(page.locator(".box-grid .pokerus-slot-mark[data-pokerus='cured']")).toHaveCount(1);
    await expect(page.locator(".box-grid .pokerus-slot-mark[data-pokerus='active']")).toHaveCount(4);
  });
}
