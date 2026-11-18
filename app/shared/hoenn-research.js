// Rivals research costs and gates; item effects and imagery remain Emerald's.
export const HOENN_PROJECTS = [
  {id:'hfield',region:'hoenn',name:'Hoenn field studies',cost:1600,level:60,dex:100,badges:1,art:'birch',icon:'beautytreat',text:'Beauty Treats and Everstones in the Poké Mart.'},
  {id:'hincense',region:'hoenn',name:'Hoenn incense research',cost:2400,level:65,dex:120,badges:2,requires:'hfield',icon:'seaincense',text:'Sea Incense and Lax Incense in the Poké Mart for Azurill and Wynaut breeding.'},
  {id:'hsea',region:'hoenn',name:'Deep-sea evolution study',cost:3200,level:75,dex:150,badges:5,requires:'hincense',icon:'deepseatooth',text:'Deep Sea Tooth and Deep Sea Scale in the Poké Mart for Clamperl’s evolutions.'},
  {id:'hherbs',region:'hoenn',name:'Hoenn battle herb studies',cost:3600,level:85,dex:170,badges:6,requires:'hsea',icon:'whiteherb',text:'White Herb and Mental Herb in the Poké Mart.'},
  {id:'hsoul',region:'hoenn',name:'Soul Dew research',cost:4800,level:100,dex:200,badges:8,requires:'hherbs',icon:'souldew',text:'Soul Dew in the Poké Mart, one each week.'},
];
export const HOENN_PROJECT_BONUS = {
 hfield:{items:{beautytreat:2}},hincense:{egg:'uncommon'},hsea:{items:{linking_cord:1}},hherbs:{items:{whiteherb:2,mentalherb:2}},hsoul:{egg:'rare',tickets:2},
};
