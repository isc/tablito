const r={fr:{present:"pr\xE9sent",imparfait:"imparfait",futur:"futur",passe:"pass\xE9 compos\xE9",infinitif:"infinitif"},en:{present:"present",imparfait:"imperfect",futur:"future",passe:"perfect",infinitif:"infinitive"}};function i(n,e=""){const t=r.fr[n];return/^[aeiouyéèê]/i.test(t)?`${e?`${e} `:""}l\u2019${t}`:`${{"":"le",\u00E0:"au",de:"du"}[e]} ${t}`}export{r as TENSE_NAMES,i as tenseFr};

//# sourceMappingURL=tense.js.map
