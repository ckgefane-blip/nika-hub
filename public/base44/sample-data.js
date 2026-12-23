/* ============================================================================
   SAMPLE DATA — the one replaceable data layer.

   Everything the interface shows that is not derived from `state` lives here,
   labelled as sample data on every screen that renders it. A real build
   replaces the values below with responses from the gateway (gateway-api.js
   names the function that returns each one). No screen file contains a
   hardcoded provider, model, price, status or time.

   Replace order for a real build:
     1. CATALOG / MARKS / CATALOG_MODELS  → provider directory response
     2. seed()                            → first-run state from the backend
     3. defaultRouting()                  → saved routing policy
     4. sampleDiscovery / sampleClients / sampleLedger → those endpoints
     5. ALIASES / EVAL_RUNS / INCIDENTS   → their endpoints
   ============================================================================ */
window.NikaSample = (function(){
  'use strict';

  /* ---------------------------------------------------- provider directory */
  var CATALOG = [
    { id:'google',    name:'Google',    subtitle:'Google AI Studio',      tint:'#eef0fd', accent:'#4f5bd5', latency:342, capacity:78 },
    { id:'groq',      name:'Groq',      subtitle:'High-speed inference',  tint:'#fff1e8', accent:'#f26b21', latency:186, capacity:64 },
    { id:'anthropic', name:'Anthropic', subtitle:'Claude models',         tint:'#fbeee9', accent:'#c96442', latency:410, capacity:52 },
    { id:'openai',    name:'OpenAI',    subtitle:'GPT models',            tint:'#eef3f0', accent:'#1f3d33', latency:388, capacity:71 },
    { id:'mistral',   name:'Mistral',   subtitle:'Open-weight models',    tint:'#fff4e3', accent:'#c07a12', latency:295, capacity:12 },
    { id:'together',  name:'Together',  subtitle:'Open-source inference', tint:'#e8f6f2', accent:'#0f8a6a', latency:221, capacity:88 },
    { id:'cohere',    name:'Cohere',    subtitle:'Command models',        tint:'#eaf2fb', accent:'#2f6fb5', latency:305, capacity:60 },
    { id:'fireworks', name:'Fireworks', subtitle:'Fast open models',      tint:'#fdeef4', accent:'#c93a7a', latency:265, capacity:74 },
    { id:'deepinfra', name:'DeepInfra', subtitle:'Serverless inference',  tint:'#eef4ee', accent:'#3f7d4a', latency:340, capacity:58 }
  ];

  /* Real provider brand marks, embedded inline so the file stays offline.
     Each is a single path set drawn in the provider's own geometry and painted
     with `currentColor`, so the badge tint/accent from CATALOG still applies. */
  var MARKS = {
    google:'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M23 12.245c0-.905-.075-1.565-.236-2.25h-10.54v4.083h6.186c-.124 1.014-.797 2.542-2.294 3.569l-.021.136 3.332 2.53.23.022C21.779 18.417 23 15.593 23 12.245z"></path><path d="M12.225 23c3.03 0 5.574-.978 7.433-2.665l-3.542-2.688c-.948.648-2.22 1.1-3.891 1.1a6.745 6.745 0 01-6.386-4.572l-.132.011-3.465 2.628-.045.124C4.043 20.531 7.835 23 12.225 23z"></path><path d="M5.84 14.175A6.65 6.65 0 015.463 12c0-.758.138-1.491.361-2.175l-.006-.147-3.508-2.67-.115.054A10.831 10.831 0 001 12c0 1.772.436 3.447 1.197 4.938l3.642-2.763z"></path><path d="M12.225 5.253c2.108 0 3.529.892 4.34 1.638l3.167-3.031C17.787 2.088 15.255 1 12.225 1 7.834 1 4.043 3.469 2.197 7.062l3.63 2.763a6.77 6.77 0 016.398-4.572z"></path></svg>',
    groq:'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M12.036 2c-3.853-.035-7 3-7.036 6.781-.035 3.782 3.055 6.872 6.908 6.907h2.42v-2.566h-2.292c-2.407.028-4.38-1.866-4.408-4.23-.029-2.362 1.901-4.298 4.308-4.326h.1c2.407 0 4.358 1.915 4.365 4.278v6.305c0 2.342-1.944 4.25-4.323 4.279a4.375 4.375 0 01-3.033-1.252l-1.851 1.818A7 7 0 0012.029 22h.092c3.803-.056 6.858-3.083 6.879-6.816v-6.5C18.907 4.963 15.817 2 12.036 2z"></path></svg>',
    anthropic:'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M13.827 3.52h3.603L24 20h-3.603l-6.57-16.48zm-7.258 0h3.767L16.906 20h-3.674l-1.343-3.461H5.017l-1.344 3.46H0L6.57 3.522zm4.132 9.959L8.453 7.687 6.205 13.48H10.7z"></path></svg>',
    openai:'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z"></path></svg>',
    mistral:'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path clip-rule="evenodd" d="M3.428 3.4h3.429v3.428h3.429v3.429h-.002 3.431V6.828h3.427V3.4h3.43v13.714H24v3.429H13.714v-3.428h-3.428v-3.429h-3.43v3.428h3.43v3.429H0v-3.429h3.428V3.4zm10.286 13.715h3.428v-3.429h-3.427v3.429z"></path></svg>',
    together:'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M23.197 4.503A6 6 0 0015 2.307a5.973 5.973 0 00-2.995 4.933l5.996.008v.515h-5.996c.039.937.298 1.87.8 2.74a6 6 0 1010.39-6z"></path><path d="M.805 4.5A6 6 0 003 12.697a5.972 5.972 0 005.77.127L5.779 7.627l.446-.257 2.997 5.192A6 6 0 10.804 4.5z"></path><path d="M12 23.894a6 6 0 005.999-6c0-2.13-1.1-3.996-2.775-5.06l-3.005 5.189-.444-.258 2.997-5.192A6 6 0 1012 23.894z"></path></svg>',
    cohere:'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path clip-rule="evenodd" d="M8.128 14.099c.592 0 1.77-.033 3.398-.703 1.897-.781 5.672-2.2 8.395-3.656 1.905-1.018 2.74-2.366 2.74-4.18A4.56 4.56 0 0018.1 1H7.549A6.55 6.55 0 001 7.55c0 3.617 2.745 6.549 7.128 6.549z"></path><path clip-rule="evenodd" d="M9.912 18.61a4.387 4.387 0 012.705-4.052l3.323-1.38c3.361-1.394 7.06 1.076 7.06 4.715a5.104 5.104 0 01-5.105 5.104l-3.597-.001a4.386 4.386 0 01-4.386-4.387z"></path><path d="M4.776 14.962A3.775 3.775 0 001 18.738v.489a3.776 3.776 0 007.551 0v-.49a3.775 3.775 0 00-3.775-3.775z"></path></svg>',
    fireworks:'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path clip-rule="evenodd" d="M14.8 5l-2.801 6.795L9.195 5H7.397l3.072 7.428a1.64 1.64 0 003.038.002L16.598 5H14.8zm1.196 10.352l5.124-5.244-.699-1.669-5.596 5.739a1.664 1.664 0 00-.343 1.807 1.642 1.642 0 001.516 1.012L16 17l8-.02-.699-1.669-7.303.041h-.002zM2.88 10.104l.699-1.669 5.596 5.739c.468.479.603 1.189.343 1.807a1.643 1.643 0 01-1.516 1.012l-8-.018-.002.002.699-1.669 7.303.042-5.122-5.246z"></path></svg>',
    deepinfra:'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="M3.294 7.821A2.297 2.297 0 011 5.527a2.297 2.297 0 012.294-2.295A2.297 2.297 0 015.59 5.527 2.297 2.297 0 013.294 7.82zm0-3.688a1.396 1.396 0 000 2.79 1.396 1.396 0 000-2.79zM3.294 14.293A2.297 2.297 0 011 11.998a2.297 2.297 0 012.294-2.294 2.297 2.297 0 012.295 2.294 2.297 2.297 0 01-2.295 2.295zm0-3.688a1.395 1.395 0 000 2.788 1.395 1.395 0 100-2.788zM3.294 20.761A2.297 2.297 0 011 18.467a2.297 2.297 0 012.294-2.295 2.297 2.297 0 012.295 2.295 2.297 2.297 0 01-2.295 2.294zm0-3.688a1.396 1.396 0 000 2.79 1.396 1.396 0 000-2.79zM20.738 7.821a2.297 2.297 0 01-2.295-2.294 2.297 2.297 0 012.294-2.295 2.297 2.297 0 012.295 2.295 2.297 2.297 0 01-2.294 2.294zm0-3.688a1.396 1.396 0 101.395 1.395c0-.77-.626-1.395-1.395-1.395zM20.738 14.293a2.297 2.297 0 01-2.295-2.295 2.297 2.297 0 012.294-2.294 2.297 2.297 0 012.295 2.294 2.297 2.297 0 01-2.294 2.295zm0-3.688c-.769 0-1.395.625-1.395 1.393a1.396 1.396 0 002.79 0c0-.77-.626-1.393-1.395-1.393zM20.738 20.761a2.297 2.297 0 01-2.295-2.294 2.297 2.297 0 012.294-2.295 2.297 2.297 0 012.295 2.295 2.297 2.297 0 01-2.294 2.294zm0-3.688a1.396 1.396 0 101.395 1.395c0-.77-.626-1.395-1.395-1.395zM12.016 11.057a2.297 2.297 0 01-2.294-2.294 2.297 2.297 0 012.294-2.295 2.297 2.297 0 012.295 2.295 2.297 2.297 0 01-2.295 2.294zm0-3.688a1.396 1.396 0 101.395 1.395c0-.77-.625-1.395-1.395-1.395zM12.017 4.589a2.297 2.297 0 01-2.295-2.295A2.297 2.297 0 0112.017 0a2.297 2.297 0 012.294 2.294 2.297 2.297 0 01-2.294 2.295zm0-3.688a1.396 1.396 0 101.395 1.395c0-.77-.626-1.395-1.395-1.395zM12.017 17.529a2.297 2.297 0 01-2.295-2.295 2.297 2.297 0 012.295-2.294 2.297 2.297 0 012.294 2.294 2.297 2.297 0 01-2.294 2.295zm0-3.688a1.396 1.396 0 101.395 1.395c0-.77-.626-1.395-1.395-1.395zM12.016 24a2.297 2.297 0 01-2.294-2.295 2.297 2.297 0 012.294-2.294 2.297 2.297 0 012.295 2.294A2.297 2.297 0 0112.016 24zm0-3.688a1.396 1.396 0 101.395 1.395c0-.77-.625-1.395-1.395-1.395z"></path><path d="M8.363 8.222a.742.742 0 01-.277-.053l-1.494-.596a.75.75 0 11.557-1.392l1.493.595a.75.75 0 01-.278 1.446h-.001zM8.363 14.566a.743.743 0 01-.277-.053l-1.494-.595a.75.75 0 11.557-1.393l1.493.596a.75.75 0 01-.278 1.445h-.001zM17.124 11.397a.741.741 0 01-.277-.054l-1.493-.595a.75.75 0 11.555-1.392l1.493.595a.75.75 0 01-.278 1.446zM17.124 5.05a.744.744 0 01-.277-.054L15.354 4.4a.75.75 0 01.555-1.392l1.493.596a.75.75 0 01-.278 1.445zM17.124 17.739a.743.743 0 01-.277-.053l-1.494-.596a.75.75 0 11.556-1.392l1.493.596a.75.75 0 01-.278 1.445zM6.91 17.966a.75.75 0 01-.279-1.445l1.494-.595a.749.749 0 11.556 1.392l-1.493.595a.743.743 0 01-.277.053H6.91zM6.91 11.66a.75.75 0 01-.279-1.446l1.494-.595a.75.75 0 01.556 1.392l-1.493.595a.743.743 0 01-.277.053H6.91zM6.91 5.033a.75.75 0 01-.279-1.446l1.494-.595a.75.75 0 01.556 1.392l-1.493.596a.744.744 0 01-.277.053H6.91zM8.363 21.364a.743.743 0 01-.277-.053l-1.494-.596a.75.75 0 01.555-1.392l1.494.595a.75.75 0 01-.278 1.446zM15.63 8.223a.75.75 0 01-.278-1.447l1.494-.595a.75.75 0 01.556 1.393l-1.494.595a.744.744 0 01-.276.054h-.002zM15.63 14.567a.75.75 0 01-.278-1.446l1.494-.596a.75.75 0 01.556 1.394l-1.494.595a.743.743 0 01-.276.053h-.002zM15.63 21.363a.749.749 0 01-.278-1.445l1.494-.595a.75.75 0 11.555 1.392l-1.494.595a.741.741 0 01-.277.053z"></path></svg>'
  };

  /* models a provider offers that are not in the user's list yet */
  var CATALOG_MODELS = {
    cohere:[
      { name:'command-r-plus', context:128000, priceIn:2.5, priceOut:10, latency:320 },
      { name:'command-r', context:128000, priceIn:0.15, priceOut:0.6, latency:210 }
    ],
    fireworks:[
      { name:'llama-v3p1-405b', context:131072, priceIn:3, priceOut:3, latency:420 },
      { name:'qwen-2.5-coder-32b', context:32768, priceIn:0.9, priceOut:0.9, latency:260 }
    ],
    deepinfra:[
      { name:'mixtral-8x22b', context:65536, priceIn:0.65, priceOut:0.65, latency:300 }
    ]
  };

  /* ------------------------------------------------------------- first run */
  function seed(){
    return {
      health:'healthy',
      range:'today',
      ws:{ name:'Personal workspace', sub:'Local gateway', initial:'P' },
      budgets:{ monthlyUsd:0, agents:{} },
      providers:[
        { id:'google', status:'connected', latency:342, capacity:78, checked:'just now', retries:0 },
        { id:'groq', status:'connected', latency:186, capacity:64, checked:'just now', retries:0 },
        { id:'anthropic', status:'connected', latency:410, capacity:52, checked:'just now', retries:0 },
        { id:'openai', status:'connected', latency:388, capacity:71, checked:'just now', retries:0 },
        { id:'mistral', status:'rate_limited', latency:295, capacity:12, checked:'2 min ago', retries:0 },
        { id:'together', status:'connected', latency:221, capacity:88, checked:'just now', retries:0 }
      ],
      models:[
        { name:'gemini-2.5-pro', provider:'google', context:1048576, priceIn:1.25, priceOut:10, latency:512 },
        { name:'gemini-2.5-flash', provider:'google', context:1048576, priceIn:0.3, priceOut:2.5, latency:214 },
        { name:'gemini-2.0-flash', provider:'google', context:1048576, priceIn:0.1, priceOut:0.4, latency:168 },
        { name:'gemini-2.5-flash-lite', provider:'google', context:1048576, priceIn:0.075, priceOut:0.3, latency:142 },
        { name:'llama-3.3-70b-versatile', provider:'groq', context:131072, priceIn:0.59, priceOut:0.79, latency:186 },
        { name:'llama-3.1-8b-instant', provider:'groq', context:131072, priceIn:0.05, priceOut:0.08, latency:96 },
        { name:'mixtral-8x7b-32768', provider:'groq', context:32768, priceIn:0.24, priceOut:0.24, latency:132 },
        { name:'claude-opus-4.6', provider:'anthropic', context:200000, priceIn:15, priceOut:75, latency:1180 },
        { name:'claude-sonnet-4.6', provider:'anthropic', context:200000, priceIn:3, priceOut:15, latency:640 },
        { name:'claude-sonnet-4.5', provider:'anthropic', context:200000, priceIn:3, priceOut:15, latency:620 },
        { name:'claude-haiku-4.5', provider:'anthropic', context:200000, priceIn:0.8, priceOut:4, latency:310 },
        { name:'gpt-5.2', provider:'openai', context:400000, priceIn:1.75, priceOut:14, latency:720 },
        { name:'gpt-5-mini', provider:'openai', context:400000, priceIn:0.25, priceOut:2, latency:305 },
        { name:'gpt-4.1', provider:'openai', context:1047576, priceIn:2, priceOut:8, latency:480 },
        { name:'o4-mini', provider:'openai', context:200000, priceIn:1.1, priceOut:4.4, latency:560 },
        { name:'gpt-4o', provider:'openai', context:128000, priceIn:2.5, priceOut:10, latency:390 },
        { name:'mistral-large-2', provider:'mistral', context:131072, priceIn:2, priceOut:6, latency:295 },
        { name:'mistral-small-3', provider:'mistral', context:131072, priceIn:0.1, priceOut:0.3, latency:175 },
        { name:'codestral', provider:'mistral', context:262144, priceIn:0.3, priceOut:0.9, latency:205 },
        { name:'pixtral-large', provider:'mistral', context:131072, priceIn:2, priceOut:6, latency:340 },
        { name:'deepseek-r1', provider:'together', context:163840, priceIn:3, priceOut:7, latency:890 },
        { name:'qwen-2.5-72b', provider:'together', context:32768, priceIn:1.2, priceOut:1.2, latency:240 },
        { name:'llama-4-maverick', provider:'together', context:1048576, priceIn:0.27, priceOut:0.85, latency:221 },
        { name:'llama-4-scout', provider:'together', context:1048576, priceIn:0.18, priceOut:0.59, latency:198 },
        { name:'kimi-k2', provider:'together', context:262144, priceIn:0.6, priceOut:2.5, latency:410 }
      ],
      rules:[
        { id:'r1', name:'Default route', desc:'Every request without a matching rule', cond:'Always', target:'gemini-2.5-flash', on:true },
        { id:'r2', name:'Long context', desc:'Prompts above 100k tokens', cond:'Context > 100k', target:'claude-sonnet-4.6', on:true },
        { id:'r3', name:'Fast lane', desc:'Latency sensitive traffic', cond:'Latency first', target:'llama-3.3-70b-versatile', on:true },
        { id:'r4', name:'Cheap batch', desc:'Offline jobs, cost over speed', cond:'Cost sensitive', target:'mistral-small-3', on:false },
        { id:'r5', name:'Failover', desc:'When a provider returns 429', cond:'On 429', target:'gpt-5-mini', on:true }
      ],
      usage:[
        { name:'gemini-2.5-flash', provider:'google', requests:4820, tokens:9200000, cost:1.42 },
        { name:'gemini-2.0-flash', provider:'google', requests:2140, tokens:3100000, cost:0.28 },
        { name:'llama-3.3-70b-versatile', provider:'groq', requests:1980, tokens:2400000, cost:0.92 },
        { name:'gpt-5-mini', provider:'openai', requests:1420, tokens:1800000, cost:0.61 },
        { name:'claude-sonnet-4.6', provider:'anthropic', requests:860, tokens:1100000, cost:1.24 },
        { name:'llama-3.1-8b-instant', provider:'groq', requests:620, tokens:600000, cost:0.04 },
        { name:'deepseek-r1', provider:'together', requests:340, tokens:400000, cost:0.29 },
        { name:'mistral-small-3', provider:'mistral', requests:300, tokens:300000, cost:0.06 }
      ],
      series:[180,142,120,96,84,110,168,240,320,296,268,310,342,388,412,364,330,298,352,404,372,318,264,208],
      /* `requested` is what the client asked for; `model` is what answered. */
      activity:[
        { t:'14:32:08', requested:'nika-fast', model:'gemini-2.5-flash', provider:'google', status:200, latency:214, tokens:1840, path:'/v1/chat/completions' },
        { t:'14:31:44', requested:'llama-3.3-70b-versatile', model:'llama-3.3-70b-versatile', provider:'groq', status:200, latency:186, tokens:960, path:'/v1/chat/completions' },
        { t:'14:31:12', requested:'nika-smart', model:'claude-sonnet-4.6', provider:'anthropic', status:200, latency:641, tokens:12480, path:'/v1/messages' },
        { t:'14:30:57', requested:'nika-cheap', model:'mistral-small-3', provider:'mistral', status:429, latency:92, tokens:0, path:'/v1/chat/completions' },
        { t:'14:30:41', requested:'nika-fast', model:'gemini-2.5-flash', provider:'google', status:200, latency:198, tokens:2210, path:'/v1/chat/completions' },
        { t:'14:30:02', requested:'gpt-5.2', model:'gpt-5.2', provider:'openai', status:500, latency:2380, tokens:0, path:'/v1/responses' },
        { t:'14:29:38', requested:'nika-cheap', model:'gemini-2.0-flash', provider:'google', status:200, latency:168, tokens:640, path:'/v1/chat/completions' },
        { t:'14:29:05', requested:'llama-3.1-8b-instant', model:'llama-3.1-8b-instant', provider:'groq', status:200, latency:96, tokens:420, path:'/v1/chat/completions' },
        { t:'14:28:31', requested:'deepseek-r1', model:'deepseek-r1', provider:'together', status:200, latency:892, tokens:5120, path:'/v1/chat/completions' },
        { t:'14:27:59', requested:'gpt-5-mini', model:'gpt-5-mini', provider:'openai', status:200, latency:305, tokens:1340, path:'/v1/responses' },
        { t:'14:27:22', requested:'claude-haiku-4.5', model:'claude-haiku-4.5', provider:'anthropic', status:200, latency:311, tokens:2100, path:'/v1/messages' },
        { t:'14:26:48', requested:'gemini-2.5-flash-lite', model:'gemini-2.5-flash-lite', provider:'google', status:200, latency:142, tokens:780, path:'/v1/chat/completions' },
        { t:'14:26:03', requested:'llama-4-maverick', model:'llama-4-maverick', provider:'together', status:200, latency:221, tokens:3260, path:'/v1/chat/completions' },
        { t:'14:25:37', requested:'nika-code', model:'codestral', provider:'mistral', status:429, latency:88, tokens:0, path:'/v1/chat/completions' }
      ],
      notifications:[
        { kind:'warn', title:'Mistral is rate limited', desc:'4 models paused. Traffic is failing over to Groq.', read:false },
        { kind:'ok', title:'claude-opus-4.6 added', desc:'Now available through Anthropic.', read:false },
        { kind:'info', title:'Weekly summary ready', desc:'18.9M tokens across 25 models.', read:true }
      ],
      filters:{
        models:{ q:'', provider:'all', status:'all', sort:'name', dir:1 },
        activity:{ q:'', status:'all', provider:'all' },
        usage:{ sort:'cost', dir:-1 }
      },
      settings:{
        gatewayName:'Personal workspace gateway',
        port:'4000',
        defaultProvider:'google',
        defaultModel:'gemini-2.5-flash',
        timeout:30,
        retries:2,
        logLevel:'info',
        autoRetry:true,
        stream:true,
        logPrompts:false,
        requireKey:false,
        retention:'30 days',
        telemetry:false,
        theme:'system',
        simulate:'healthy'
      }
    };
  }

  /* -------------------------------------------------- advanced routing seed */
  function defaultRouting(){
    return {
      master:false,
      features:{ tasks:true, agents:true, priority:true, failover:true, queue:true },
      profile:'local-first',
      ceiling:0,
      exhausted:'queue',
      taskRules:[
        { id:'t1', task:'Code', match:'Any coding request', target:'codestral', local:false, on:true },
        { id:'t2', task:'Long documents', match:'Context above 100k', target:'gemini-2.5-pro', local:false, on:true },
        { id:'t3', task:'Quick chat', match:'Under 2k tokens, interactive', target:'llama-3.1-8b-instant', local:false, on:true },
        { id:'t4', task:'Private content', match:'Marked private', target:'local:qwen2.5-14b', local:true, on:true },
        { id:'t5', task:'Batch jobs', match:'Offline, cost first', target:'mistral-small-3', local:false, on:false }
      ],
      agents:[
        { id:'jael', name:'JAEL AI', kind:'Client', on:true, profile:'local-first', paid:'none' },
        { id:'n8n', name:'n8n', kind:'Client', on:true, profile:'local-first', paid:'limited' },
        { id:'cli', name:'nika-cli', kind:'Client', on:false, profile:'remote-first', paid:'ceiling' },
        { id:'claude', name:'Claude Desktop', kind:'Manual setup', on:false, profile:'remote-first', paid:'none' }
      ],
      tiers:[
        { id:'free', label:'Free', hint:'Local models and free tiers', items:[
          { id:'l1', label:'ollama · qwen2.5-14b', kind:'local' },
          { id:'l2', label:'lmstudio · llama-3.2-8b', kind:'local' },
          { id:'f1', label:'gemini-2.0-flash', kind:'free' },
          { id:'f2', label:'llama-3.1-8b-instant', kind:'free' }
        ]},
        { id:'limited', label:'Limited-time paid', hint:'Trials and promotional credit', items:[
          { id:'p1', label:'claude-sonnet-4.6', kind:'trial' },
          { id:'p2', label:'gpt-5-mini', kind:'trial' }
        ]},
        { id:'paid', label:'Paid within limit', hint:'Only up to your ceiling', items:[
          { id:'c1', label:'gpt-5.2', kind:'paid' },
          { id:'c2', label:'claude-opus-4.6', kind:'paid' }
        ]}
      ],
      failover:{ attempts:3, budget:20, retries:1, on429:true, on5xx:true, onTimeout:false },
      queue:[
        { id:'q1', task:'Chat', agent:'JAEL AI', tier:'Free', state:'running', age:2, reason:'Interactive first',
          requested:'nika-fast', actual:'gemini-2.5-flash' },
        { id:'q2', task:'Code', agent:'JAEL AI', tier:'Free', state:'queued', age:4, reason:'Next in line',
          requested:'nika-code', actual:'codestral' },
        { id:'q3', task:'Long document', agent:'n8n', tier:'Limited-time paid', state:'queued', age:18, reason:'Waiting on a rate limit',
          requested:'nika-smart', actual:'claude-sonnet-4.6' },
        { id:'q4', task:'Batch', agent:'nika-cli', tier:'Paid', state:'blocked', age:64, reason:'Paid tier locked — ceiling is $0',
          requested:'nika-cheap', actual:'gemini-2.0-flash' }
      ],
      log:[
        { t:'14:32:08', text:'gemini-2.5-flash answered · free tier' },
        { t:'14:31:44', text:'mistral-large-2 returned 429 · switched to llama-3.3-70b' },
        { t:'14:30:57', text:'gpt-5.2 skipped · paid ceiling reached' }
      ]
    };
  }

  /* --------------------------------------------------- operations screens */
  function sampleDiscovery(){
    return [
      { id:'d1', provider:'google', name:'gemini-3-pro-preview', context:2097152, priceIn:2, priceOut:12, latency:520, found:'2 hours ago',
        evidence:{ source:'Provider model catalogue', checked:'22 Dec 2026, 01:40', endpoint:'/v1/models',
          note:'Listed with a 2M context window. Prices read from the provider price page on the same check.' } },
      { id:'d2', provider:'groq', name:'llama-4-scout-17b', context:131072, priceIn:0.11, priceOut:0.34, latency:210, found:'5 hours ago',
        evidence:{ source:'Provider model catalogue', checked:'21 Dec 2026, 22:15', endpoint:'/v1/models',
          note:'New entry since the previous check. Two price tiers listed; the standard tier is shown.' } },
      { id:'d3', provider:'openai', name:'gpt-5.2-mini', context:400000, priceIn:0.25, priceOut:2, latency:290, found:'yesterday',
        evidence:{ source:'Provider catalogue and status page', checked:'21 Dec 2026, 09:05', endpoint:'/v1/models',
          note:'Catalogue entry appeared after the model reached general availability.' } }
    ];
  }

  function sampleClients(){
    return [
      { id:'c1', name:'Claude Desktop', kind:'Desktop app', state:'detected', manual:true,
        endpoint:'http://localhost:4000/v1', token:'', last:'Not connected',
        note:'Manual setup — Claude Desktop reads its own config file.' },
      { id:'c2', name:'Cursor', kind:'Code editor', state:'connected', manual:false,
        endpoint:'http://localhost:4000/v1', token:'sk-gw-…3f9a', last:'2 min ago', note:'' },
      { id:'c3', name:'Continue (VS Code)', kind:'Extension', state:'connected', manual:false,
        endpoint:'http://localhost:4000/v1', token:'sk-gw-…b71c', last:'18 min ago', note:'' },
      { id:'c4', name:'Open WebUI', kind:'Self-hosted UI', state:'detected', manual:false,
        endpoint:'http://localhost:4000/v1', token:'', last:'Seen 1 hour ago', note:'' },
      { id:'c5', name:'LM Studio', kind:'Desktop app', state:'detected', manual:true,
        endpoint:'http://localhost:4000/v1', token:'', last:'Seen yesterday',
        note:'Manual setup — paste the endpoint in its server settings.' }
    ];
  }

  /* 7-day baseline; the date filter scales it */
  function sampleLedger(){
    return [
      { provider:'google',    delivered:8.4, remaining:3.1, expiring:1.2, wasted:0.4, paid:42.80 },
      { provider:'anthropic', delivered:6.2, remaining:2.4, expiring:0.9, wasted:0.3, paid:61.50 },
      { provider:'openai',    delivered:5.1, remaining:1.8, expiring:0.6, wasted:0.2, paid:38.20 },
      { provider:'groq',      delivered:4.8, remaining:3.6, expiring:1.4, wasted:0.1, paid:6.40 },
      { provider:'together',  delivered:2.2, remaining:1.9, expiring:0.5, wasted:0.2, paid:4.10 },
      { provider:'mistral',   delivered:0.9, remaining:0.4, expiring:0.3, wasted:0.5, paid:2.20 }
    ];
  }

  /* key pages: an address and a sentence, never a key */
  var KEY_PAGES = {
    google:{ url:'aistudio.google.com/apikey', note:'Create a key in Google AI Studio, then paste it here.' },
    openai:{ url:'platform.openai.com/api-keys', note:'Create a project key in the OpenAI dashboard.' },
    anthropic:{ url:'console.anthropic.com/settings/keys', note:'Create a workspace key in the Anthropic console.' },
    groq:{ url:'console.groq.com/keys', note:'Create a key in the Groq console.' },
    mistral:{ url:'console.mistral.ai/api-keys', note:'Create a key in La Plateforme.' },
    together:{ url:'api.together.ai/settings/api-keys', note:'Create a key in the Together dashboard.' }
  };

  var WORKSPACES = [
    { name:'Personal workspace', sub:'Local gateway', initial:'P' },
    { name:'Team sandbox', sub:'Shared gateway', initial:'T' }
  ];

  /* --------------------------------------------------------- alias table */
  /* A client may ask for an alias. The gateway answers with `target`. The two
     names are always shown separately, so a request is never mistaken for the
     model that actually ran. */
  var ALIASES = [
    { alias:'nika-fast',  target:'gemini-2.5-flash',  why:'Lowest p50 among connected models under $1 per million input tokens' },
    { alias:'nika-smart', target:'claude-sonnet-4.6', why:'Highest quality tier inside the paid ceiling' },
    { alias:'nika-cheap', target:'gemini-2.0-flash',  why:'Cheapest model that fits the requested context window' },
    { alias:'nika-code',  target:'codestral',         why:'Code-tuned model on a connected provider' },
    { alias:'nika-local', target:'local:qwen2.5-14b', why:'Stays on this machine — used for confidential prompts' }
  ];

  /* ------------------------------------------------------ quality lab runs */
  var EVAL_SUITES = ['Instruction following','Code repair','Long-context recall','Structured output'];

  function evalRuns(){
    return [
      { id:'e1', at:'22 Dec 2026, 01:10', suite:'Instruction following', model:'claude-sonnet-4.6', score:94, cases:120, cost:0.42, state:'done' },
      { id:'e2', at:'22 Dec 2026, 00:40', suite:'Instruction following', model:'gemini-2.5-flash',   score:88, cases:120, cost:0.06, state:'done' },
      { id:'e3', at:'21 Dec 2026, 23:05', suite:'Code repair',           model:'codestral',          score:91, cases:80,  cost:0.09, state:'done' },
      { id:'e4', at:'21 Dec 2026, 22:30', suite:'Code repair',           model:'gpt-5-mini',         score:86, cases:80,  cost:0.14, state:'done' },
      { id:'e5', at:'21 Dec 2026, 21:12', suite:'Long-context recall',   model:'gemini-2.5-pro',     score:97, cases:40,  cost:0.51, state:'done' },
      { id:'e6', at:'21 Dec 2026, 20:44', suite:'Structured output',     model:'llama-3.3-70b-versatile', score:79, cases:100, cost:0.05, state:'done' }
    ];
  }

  /* --------------------------------------------------- reliability center */
  function incidents(){
    return [
      { id:'i1', at:'22 Dec 2026, 14:25', provider:'mistral', kind:'Rate limit (429)', impact:'2 requests failed over to Groq', state:'open', minutes:null },
      { id:'i2', at:'22 Dec 2026, 11:02', provider:'openai',  kind:'Server error (500)', impact:'1 request returned an error', state:'resolved', minutes:6 },
      { id:'i3', at:'21 Dec 2026, 19:48', provider:'groq',    kind:'Timeout after 30 s', impact:'1 request retried on the same provider', state:'resolved', minutes:2 },
      { id:'i4', at:'21 Dec 2026, 09:15', provider:'mistral', kind:'Rate limit (429)', impact:'4 models paused for 4 minutes', state:'resolved', minutes:4 }
    ];
  }

  var SLOS = [
    { name:'Answer rate',      target:'99.5%', note:'Requests that returned a 2xx response' },
    { name:'p50 latency',      target:'< 400 ms', note:'Half of all requests finish faster than this' },
    { name:'Failover success', target:'99.0%', note:'Requests that recovered on a second provider' },
    { name:'Queue wait',       target:'< 30 s', note:'Interactive requests never wait longer' }
  ];

  return {
    CATALOG: CATALOG,
    MARKS: MARKS,
    CATALOG_MODELS: CATALOG_MODELS,
    seed: seed,
    defaultRouting: defaultRouting,
    sampleDiscovery: sampleDiscovery,
    sampleClients: sampleClients,
    sampleLedger: sampleLedger,
    KEY_PAGES: KEY_PAGES,
    WORKSPACES: WORKSPACES,
    ALIASES: ALIASES,
    EVAL_SUITES: EVAL_SUITES,
    evalRuns: evalRuns,
    incidents: incidents,
    SLOS: SLOS,

    /* Seven languages, owner-resolved. English is the fallback. */
    LANGUAGES: [
      { code:'en',    label:'English' },
      { code:'es',    label:'Español' },
      { code:'fr',    label:'Français' },
      { code:'de',    label:'Deutsch' },
      { code:'pt-BR', label:'Português (Brasil)' },
      { code:'zh-Hans', label:'中文（简体）' },
      { code:'yo',    label:'Yorùbá' }
    ],
    FALLBACK_LANGUAGE: 'en',

    /* Whether a documented, zero-token status endpoint is known for a provider.
       Anything not listed is Unknown. Values are sample data, not live facts. */
    HEALTH_SOURCES: {
      google:    { label:'Provider status API (sample)', zeroToken:true },
      groq:      { label:'Provider status API (sample)', zeroToken:true },
      openai:    { label:'Provider status API (sample)', zeroToken:true },
      anthropic: { label:'Provider status API (sample)', zeroToken:true }
    },
    HEALTH_INTERVAL_DEFAULT: '5',

    GATEWAY: { host:'localhost', scheme:'http', path:'/v1' },

    DENSITIES: [
      { v:'comfortable', label:'Comfortable' },
      { v:'compact',     label:'Compact' }
    ],

    /* Three different operations. Text is schema copy, not operational data. */
    RESET_SCOPES: {
      config: {
        title:'Reset configuration',
        short:'Put settings, routing and rules back to defaults. Connections stay.',
        button:'Reset configuration',
        tone:'',
        removes:['Gateway settings and appearance','Routing rules and advanced routing choices','Table filters and saved views'],
        keeps:['Connected providers and their key references','Models you added','Client connections and tokens','Usage history and the audit log']
      },
      connections: {
        title:'Remove all connections',
        short:'Disconnect every provider and client. Models and key references are removed.',
        button:'Remove all connections',
        tone:'danger',
        removes:['All connected providers','All models added from those providers','Client tokens and connection state','Model include / apply selections'],
        keeps:['Gateway settings and appearance','Routing rules (they will have no models to target)','The audit log']
      },
      full: {
        title:'Full reset',
        short:'Remove everything you configured in the Hub and start from the first-run state.',
        button:'Full reset',
        tone:'danger',
        confirmWord:'RESET',
        removes:['Providers, models, rules and clients','Settings, appearance and profile picture','Saved selections, notifications and the audit log'],
        keeps:['The application itself','Local model files on this computer','Your projects and unrelated files','Anything outside this Hub']
      }
    }
  };
})();