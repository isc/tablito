import{extendedProduct as i}from"../types.js";import{getExtendedStrategyText as d}from"../i18n/strategies.js";function x(t){const{factor:r,tens:c}=t.fact,e=d(),n=[r,c,i(t.fact)],o=t.form==="mult"?e.mult:e.div;return{title:e.title,intro:o.intro(...n),pivot:o.pivot(...n),conclusion:o.conclusion(...n)}}export{x as getExtendedStrategy};

//# sourceMappingURL=extendedStrategies.js.map
