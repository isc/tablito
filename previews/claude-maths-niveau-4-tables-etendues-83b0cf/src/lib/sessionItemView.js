import{remainderDividend as i,extendedProduct as f}from"../types.js";function n(r){if(r.kind==="rem")return{left:i(r),op:"\xF7",right:r.fact.divisor};if(r.kind==="ext"){const{factor:t,tens:e}=r.fact;return r.form==="div"?{left:f(r.fact),op:"\xF7",right:t}:r.swapped?{left:e*10,op:"\xD7",right:t}:{left:t,op:"\xD7",right:e*10}}return r.kind==="div"?{left:r.fact.dividend,op:"\xF7",right:r.fact.divisor}:{left:r.displayA,op:"\xD7",right:r.displayB}}export{n as itemDisplay};

//# sourceMappingURL=sessionItemView.js.map
