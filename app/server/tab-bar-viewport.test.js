import test from "node:test";
import assert from "node:assert/strict";
import {tabBarViewportBottom,tabBarCorrection,tabBarKeyboardHidden} from "../src/tab-bar-viewport.js";
test("full screen native viewport ignores a stale keyboard height after dismissal",()=>{
 assert.equal(tabBarViewportBottom({layoutHeight:852,visualHeight:496,native:true,editing:false}),852);
 assert.equal(tabBarViewportBottom({layoutHeight:852,visualHeight:496,visualTop:40,native:true,editing:true}),852);
 assert.equal(tabBarViewportBottom({layoutHeight:852,visualHeight:852,native:true}),852);
});
test("visual viewport anchoring is measured in layout coordinates, not document scrollY",()=>{
 assert.equal(tabBarViewportBottom({layoutHeight:852,visualHeight:700,visualTop:50}),750);
 assert.equal(tabBarViewportBottom({layoutHeight:852,visualHeight:425,scale:2}),852);
 assert.equal(tabBarCorrection({viewportBottom:852,bottomInset:12,rectBottom:480}),360);
 assert.equal(tabBarCorrection({viewportBottom:852,bottomInset:12,rectBottom:840,previous:360}),360);
 assert.equal(tabBarCorrection({viewportBottom:852,bottomInset:12,rectBottom:1200,previous:360}),0);
 assert.equal(tabBarCorrection({viewportBottom:852,bottomInset:12,rectBottom:839.7}),0);
});

test("keyboard owns the bottom of the screen; focused input never lifts the nav",()=>{
 const v={layoutHeight:852,visualHeight:496,editing:true};
 assert.equal(tabBarKeyboardHidden(v),true);
 assert.equal(tabBarKeyboardHidden({...v,editing:false,previouslyHidden:true}),true);
 assert.equal(tabBarKeyboardHidden({...v,editing:false,previouslyHidden:true,visualHeight:852}),false);
 assert.equal(tabBarKeyboardHidden({...v,nativeState:"up",visualHeight:852}),true);
 assert.equal(tabBarKeyboardHidden({...v,nativeState:"down"}),false);
 assert.equal(tabBarKeyboardHidden({...v,scale:2}),false);
 assert.equal(tabBarKeyboardHidden({...v,visualHeight:852}),false);
});
test("native resized layout and hardware keyboard preserve correct behavior",()=>{
 assert.equal(tabBarKeyboardHidden({layoutHeight:496,visualHeight:496,baselineHeight:852,editing:true}),true);
 assert.equal(tabBarKeyboardHidden({layoutHeight:852,visualHeight:852,editing:true}),false);
 assert.equal(tabBarKeyboardHidden({layoutHeight:852,visualHeight:496,editing:false}),false);
});
