import{getRemainderFactKey as n}from"./remainderFacts.js";function d(e,t){return`${e}x${t}0`}function a(){const e=[];for(let t=2;t<=9;t++)for(let r=2;r<=9;r++)e.push({factor:t,tens:r,box:1,lastSeen:"",nextDue:"",history:[],introduced:!1});return e}function c(e){return n(e.factor,e.tens)}function m(){return Math.random()<.5?{form:"div",swapped:!1}:{form:"mult",swapped:Math.random()<.5}}export{a as createInitialExtendedFacts,m as drawExtendedForm,d as getExtendedFactKey,c as parentRemainderKey};

//# sourceMappingURL=extendedFacts.js.map
