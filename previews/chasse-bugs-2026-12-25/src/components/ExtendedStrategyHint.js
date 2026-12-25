import{jsx as e}from"preact/jsx-runtime";import r from"./StrategyHintShell.js";import{useStrategyHintStrings as o}from"../i18n/strategies.js";function a({strategy:t,variant:n="feedback"}){const i=o();return e(r,{variant:n,title:t.title,lines:[t.intro,e("span",{className:"strategy-hint-pivot",children:t.pivot}),t.conclusion],eyebrow:i.eyebrowDiv})}export{a as default};

//# sourceMappingURL=ExtendedStrategyHint.js.map
