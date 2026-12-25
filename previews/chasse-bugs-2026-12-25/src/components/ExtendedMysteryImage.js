import{jsx as p}from"preact/jsx-runtime";import{useMemo as y}from"react";import l from"./MysteryGrid.js";import{getExtendedFactKey as n}from"../lib/extendedFacts.js";import{useFactCellStrings as c}from"../i18n/progress.js";function i({facts:o,theme:a}){const m=c(),s=y(()=>new Map(o.map(e=>[n(e.factor,e.tens),e])),[o]);return p(l,{theme:a,cellFor:(e,r)=>{const t=s.get(n(e,r)),d=m.extLabel(e,r);return{level:t?.introduced?t.box:0,introduced:t?.introduced??!1,ariaLabel:d,detailHeading:t?d:"",gridA:e,gridB:r,box:t?.box??1}}})}export{i as default};

//# sourceMappingURL=ExtendedMysteryImage.js.map
