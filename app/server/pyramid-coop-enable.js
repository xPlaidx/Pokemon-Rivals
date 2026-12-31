// Release metadata is local packaging metadata, not a client-controlled flag.
// An explicitly disabled environment always wins. Test deployments retain
// their separate disposable-account gates and never activate production.
export function pyramidCoopProductionEnabled(env,buildInfo){
 if(env?.NODE_ENV==="test"||env?.RIVALS_PYRAMID_COOP_ENABLED==="0")return false;
 return env?.RIVALS_PYRAMID_COOP_ENABLED==="1"||buildInfo?.pyramidCoopEnabled===true;
}
