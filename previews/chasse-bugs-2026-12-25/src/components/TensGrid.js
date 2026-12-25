import{jsx as e}from"preact/jsx-runtime";function d({rows:n,tens:r,animated:s=!1}){return e("div",{className:`tens-grid${s?" animated":""}`,"aria-hidden":"true",children:Array.from({length:n},(t,a)=>e("div",{className:"tens-grid-row",style:{animationDelay:`${a*120}ms`},children:Array.from({length:r},(o,i)=>e("span",{className:"tens-grid-rod",children:"10"},i))},a))})}export{d as default};

//# sourceMappingURL=TensGrid.js.map
