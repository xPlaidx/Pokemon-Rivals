import test from "node:test";
import assert from "node:assert/strict";
import {CHRISTMAS_START,CHRISTMAS_END,CHRISTMAS_THEME_END,christmasThemeOpen,christmasOpen,christmasEligible,claimChristmasGift} from "../shared/christmas-gift.js";
import {setup} from "./test-support/hoenn-journey.js";
import {GUEST_KEY} from "../src/guest.js";
import {readTrophyRoom} from "../shared/trophy-room.js";
const player=()=>JSON.parse(setup().store.getItem(GUEST_KEY)).player;
test("Central date window and expiry",()=>{assert.equal(christmasOpen(CHRISTMAS_START-1),false);assert.equal(christmasOpen(CHRISTMAS_START),true);assert.equal(christmasOpen(CHRISTMAS_END-1),true);assert.equal(christmasOpen(CHRISTMAS_END),false)});
test("fixed bundle once, no tickets, guaranteed shiny, permanent keepsake",()=>{const p=player(),money=p.money,rp=p.research||0,tickets=p.tickets,rare=p.items.rarecandy||0,master=p.items.mastertrainingcandy||0,eggs=p.eggs?.list?.length||0;assert.equal(claimChristmasGift(p,CHRISTMAS_START),true);assert.equal(p.money,money+100000);assert.equal(p.research,rp+5000);assert.equal(p.tickets,tickets);assert.equal(p.items.rarecandy,rare+25);assert.equal(p.items.mastertrainingcandy,master+1);assert.equal(p.eggs.list.length,eggs+1);assert.equal(p.eggs.list.at(-1).guaranteedShiny,true);assert.equal(p.eggs.list.at(-1).tier,"rare");assert.ok(readTrophyRoom(p).keepsakes.some(k=>k.id==="christmas-2026"));const copy=JSON.parse(JSON.stringify(p));assert.equal(claimChristmasGift(copy,CHRISTMAS_START+1000),false);assert.deepEqual(copy,p)});
test("not available to simulated accounts, no partial gifts, no battle claiming",()=>{for(const edit of [p=>p.simulated=true,p=>p.money=950000,p=>p.items.rarecandy=980,p=>p.encounter={}]){let p=player();edit(p);let before=JSON.stringify(p);assert.throws(()=>claimChristmasGift(p,CHRISTMAS_START));assert.equal(JSON.stringify(p),before)}assert.throws(()=>claimChristmasGift(player(),CHRISTMAS_END))});

test("winter theme ends Sunday midnight Central; gift remains through Jan 1",()=>{assert.equal(CHRISTMAS_THEME_END,Date.parse("2026-12-28T06:00:00Z"));assert.equal(christmasThemeOpen(CHRISTMAS_THEME_END-1),true);assert.equal(christmasThemeOpen(CHRISTMAS_THEME_END),false);assert.equal(christmasOpen(CHRISTMAS_THEME_END),true);const p=player();assert.equal(claimChristmasGift(p,CHRISTMAS_THEME_END),true)});
