/* ============================================================================
   GATEWAY ACTIONS — every backend action the interface needs, as one named
   function. THIS FILE IS THE SEAM: replace each body with a real call and the
   screens do not change.

   Rules the real implementation must keep:
   - No function here ever stores or returns an API key. A key is checked once
     for shape, then reduced to a reference and its last four characters.
   - Health checks use documented status endpoints only and consume zero
     generation tokens. No documented endpoint means state "unknown".
   - Nothing is applied automatically; each function runs on an explicit click.
   - Every function returns a Promise. A failure rejects with an Error that
     carries `.code` (listed in CONTRACT[].errors).
   - An alias is resolved here, never in a screen: the caller asks for a name,
     the gateway returns the model that actually runs.

   In this build every function resolves with `simulated: true` after a short
   delay, so screens show loading, success and error states honestly.
   ============================================================================ */
window.NikaGateway = (function(){
  'use strict';
  var DELAY = 520;

  function sim(produce){
    return new Promise(function(resolve, reject){
      setTimeout(function(){
        try { var out = produce(); out.simulated = true; resolve(out); }
        catch (e) { reject(e); }
      }, DELAY);
    });
  }
  function fail(code, message){ var e = new Error(message); e.code = code; return e; }
  function now(){ return new Date().toISOString(); }

  /* name, inputs, result, errors, wired — the table in HANDOFF.md is this list */
  var CONTRACT = [
    { name:'checkProviderHealth', wired:'Settings > Provider health',
      inputs:'{ providers:[{ id, hasStatusEndpoint, reportedStatus }] }',
      result:'{ results:[{ providerId, state:"available|degraded|unavailable|unknown", source, checkedAt }] }',
      errors:'NETWORK, TIMEOUT. A provider with no documented endpoint returns state "unknown", not an error.' },
    { name:'validateConfiguration', wired:'Settings > Gateway operations',
      inputs:'{ summary:{ providers, models, modelsWithoutKey, port } }',
      result:'{ checks:[{ id, label, level:"pass|warn|fail|unknown", detail }] }',
      errors:'GATEWAY_UNREACHABLE' },
    { name:'restartGateway', wired:'Settings > Gateway operations',
      inputs:'{}', result:'{ restartedAt }', errors:'GATEWAY_UNREACHABLE, RESTART_REFUSED (requests in flight beyond grace period)' },
    { name:'previewReset', wired:'Settings > Reset and removal',
      inputs:'{ scope:"config|connections|full", summary:{ providers, models, clients, rules } }',
      result:'{ scope, counts:{ providers, models, clients, rules } }', errors:'UNKNOWN_SCOPE' },
    { name:'resetConfiguration', wired:'Settings > Reset and removal',
      inputs:'{}', result:'{ ok }', errors:'WRITE_FAILED (previous configuration is restored)' },
    { name:'removeAllConnections', wired:'Settings > Reset and removal',
      inputs:'{}', result:'{ removedProviders, removedModels, vaultEntriesDeleted }', errors:'VAULT_ERROR, WRITE_FAILED' },
    { name:'fullReset', wired:'Settings > Reset and removal',
      inputs:'{ confirmation:"RESET" }', result:'{ ok }', errors:'CONFIRMATION_MISMATCH, VAULT_ERROR, WRITE_FAILED. Must never delete app binaries, local model files or user projects.' },
    { name:'setLanguage', wired:'Settings > Language',
      inputs:'{ code }', result:'{ code, applied, fallbackUsed }', errors:'UNSUPPORTED_LANGUAGE' },
    { name:'saveProviderCredential', wired:'Connect provider > key step',
      inputs:'{ providerId, secret }  (sent once, never echoed or stored)', result:'{ credentialRef, last4 }',
      errors:'INVALID_KEY, RATE_LIMITED, TIMEOUT, VAULT_ERROR' },
    { name:'connectProvider', wired:'Connect provider > Add, Discovery > Connect',
      inputs:'{ providerId, credentialRef, models:[] }', result:'{ provider:{ id, status, latency, capacity }, models:[] }',
      errors:'PROVIDER_NOT_CONNECTED, INVALID_KEY, WRITE_FAILED' },
    { name:'addModel', wired:'Models > Add model (review step)',
      inputs:'{ name, providerId, providerConnected, duplicate, hasKey, keyLast4, context, priceIn, priceOut, latency, privacy, baseUrl }',
      result:'{ model:{ name, provider, context, priceIn, priceOut, latency, privacy, baseUrl, apiKeySet, apiKeyHint } }',
      errors:'INVALID_NAME, DUPLICATE_MODEL, MISSING_KEY, PROVIDER_NOT_CONNECTED, WRITE_FAILED' },
    { name:'discoverModels', wired:'Models > Discovery (catalogue read)',
      inputs:'{ providerId }', result:'{ models:[{ id, context, priceIn, priceOut, latency }] }',
      errors:'INVALID_KEY, RATE_LIMITED, TIMEOUT, MALFORMED_RESPONSE' },
    { name:'addModels', wired:'Model lists > Apply selected',
      inputs:'{ providerId, modelIds:[] }  (idempotent)', result:'{ added:[], alreadyPresent:[] }', errors:'PROVIDER_NOT_CONNECTED, TERMS_BLOCKED' },
    { name:'addClient', wired:'Client connections > Add client',
      inputs:'{ name, kind, endpoint }', result:'{ client:{ id, name, kind, endpoint, state:"detected" } }', errors:'INVALID_NAME, INVALID_ENDPOINT' },
    { name:'testClient', wired:'Client connections > Test',
      inputs:'{ clientId, state }', result:'{ reachable, latencyMs }', errors:'NO_TOKEN, UNREACHABLE' },
    { name:'connectClient', wired:'Client connections > Connect',
      inputs:'{ clientId, manual }', result:'{ client:{ id, state:"connected", token } }', errors:'MANUAL_SETUP_REQUIRED, UNREACHABLE' },
    { name:'disconnectClient', wired:'Client connections > Disconnect',
      inputs:'{ clientId }', result:'{ client:{ id, state:"detected", token:"" } }', errors:'WRITE_FAILED' },
    { name:'createClientToken', wired:'Client connections > Create token',
      inputs:'{ clientId }', result:'{ token, masked }', errors:'NO_TOKEN, WRITE_FAILED' },
    { name:'revokeClientToken', wired:'Client connections > Revoke token',
      inputs:'{ clientId }', result:'{ ok }', errors:'WRITE_FAILED' },
    { name:'applyClientSelectionRemoved', wired:'Client connections > Apply selected',
      inputs:'{ clientIds:[] }  (the only bulk commit action)', result:'{ applied:[], failed:[{ id, reason }] }',
      errors:'PARTIAL_FAILURE (selected clients roll back), NO_SELECTION' },
    { name:'saveRoutingPolicy', wired:'Routing (stored locally in this build)',
      inputs:'{ profile, taskRules, tiers, failover, paidCeilingUsd }', result:'{ version }', errors:'INVALID_POLICY, CEILING_BELOW_RESERVED' },
    { name:'cancelQueuedRequest', wired:'Routing > Live queue (simulated in this build)',
      inputs:'{ requestId }', result:'{ state:"cancelled" }', errors:'ALREADY_TERMINAL' }
  ];

  return {
    CONTRACT: CONTRACT,

    checkProviderHealth: function(input){
      return sim(function(){
        return { results:(input.providers || []).map(function(p){
          if (!p.hasStatusEndpoint) return { providerId:p.id, state:'unknown', source:'No documented zero-token status endpoint', checkedAt:now() };
          var st = p.reportedStatus === 'rate_limited' ? 'degraded' : (p.reportedStatus === 'connected' ? 'available' : 'unavailable');
          return { providerId:p.id, state:st, source:'Provider status API (sample)', checkedAt:now() };
        }) };
      });
    },

    validateConfiguration: function(input){
      return sim(function(){
        var s = input.summary || {}, c = [];
        c.push({ id:'providers', label:'Providers connected', level:s.providers ? 'pass' : 'fail',
          detail:s.providers ? s.providers+' connected' : 'No provider is connected. Connect one to route requests.' });
        c.push({ id:'models', label:'Models available', level:s.models ? 'pass' : 'fail',
          detail:s.models ? s.models+' listed' : 'No models. Add a model to continue.' });
        c.push({ id:'keys', label:'Every model has a key reference', level:s.modelsWithoutKey ? 'fail' : (s.models ? 'pass' : 'unknown'),
          detail:s.modelsWithoutKey ? s.modelsWithoutKey+' model(s) have no key' : (s.models ? 'All models have a key reference' : 'Nothing to check') });
        c.push({ id:'port', label:'Gateway port', level:/^\d{2,5}$/.test(String(s.port || '')) ? 'pass' : 'fail',
          detail:/^\d{2,5}$/.test(String(s.port || '')) ? 'Port '+s.port : 'Port is missing or not a number' });
        c.push({ id:'live', label:'Live gateway reachable', level:'unknown',
          detail:'Unknown — this build has no running gateway to contact.' });
        return { checks:c };
      });
    },

    restartGateway: function(){ return sim(function(){ return { restartedAt:now() }; }); },

    previewReset: function(input){
      return sim(function(){
        if (['config','connections','full'].indexOf(input.scope) < 0) throw fail('UNKNOWN_SCOPE', 'Unknown reset scope');
        return { scope:input.scope, counts:input.summary || {} };
      });
    },
    resetConfiguration: function(){ return sim(function(){ return { ok:true }; }); },
    removeAllConnections: function(){ return sim(function(){ return { removedProviders:0, removedModels:0, vaultEntriesDeleted:0 }; }); },
    fullReset: function(input){
      return sim(function(){
        if (!input || input.confirmation !== 'RESET') throw fail('CONFIRMATION_MISMATCH', 'Confirmation word did not match');
        return { ok:true };
      });
    },
    setLanguage: function(input){
      return sim(function(){
        var ok = ['en','es','fr','de','pt-BR','zh-Hans','yo'].indexOf(input.code) > -1;
        if (!ok) throw fail('UNSUPPORTED_LANGUAGE', 'Unsupported language');
        return { code:input.code, applied:input.code === 'en', fallbackUsed:input.code !== 'en' };
      });
    },

    /* -------- credentials, providers and models (no key ever stored) ----- */
    saveProviderCredential: function(input){
      return sim(function(){
        var secret = String((input && input.secret) || '').trim();
        if (secret.length < 8) throw fail('INVALID_KEY', 'That key looks too short. Paste the whole key.');
        if (!/^[A-Za-z0-9_\-.]{8,}$/.test(secret)) throw fail('INVALID_KEY', 'A key contains only letters, numbers, dashes, dots and underscores.');
        return { credentialRef:'vault://'+input.providerId+'/'+Math.random().toString(16).slice(2,10), last4:secret.slice(-4) };
      });
    },

    connectProvider: function(input){
      return sim(function(){
        if (!input || !input.providerId) throw fail('PROVIDER_NOT_CONNECTED', 'Choose a provider first');
        if (!input.credentialRef) throw fail('INVALID_KEY', 'A provider needs a stored key reference before it can connect');
        var S = window.NikaSample, c = null, i;
        for (i = 0; i < S.CATALOG.length; i++) if (S.CATALOG[i].id === input.providerId) c = S.CATALOG[i];
        return {
          provider:{ id:input.providerId, status:'connected', latency:c ? c.latency : 240,
            capacity:c ? c.capacity : 60, checked:'just now', retries:0 },
          models:(input.models || []).map(function(m){
            return { name:m.name, provider:input.providerId, context:m.context,
              priceIn:m.priceIn, priceOut:m.priceOut, latency:m.latency };
          })
        };
      });
    },

    addModel: function(input){
      return sim(function(){
        var name = String((input && input.name) || '').trim();
        if (!name) throw fail('INVALID_NAME', 'Use the model name your provider expects.');
        if (input.duplicate) throw fail('DUPLICATE_MODEL', 'A model with that name is already listed.');
        if (!input.providerId) throw fail('PROVIDER_NOT_CONNECTED', 'Choose the provider that serves this model.');
        if (input.providerConnected === false) throw fail('PROVIDER_NOT_CONNECTED', 'That provider is not connected. Connect it first.');
        if (!input.hasKey) throw fail('MISSING_KEY', 'An API key is required to add a model.');
        return {
          model:{
            name:name,
            provider:input.providerId,
            apiKeySet:true,
            apiKeyHint:'…'+String(input.keyLast4 || '0000'),
            privacy:input.privacy || 'internal',
            baseUrl:input.baseUrl || '',
            context:Math.max(1000, Number(input.context) || 128000),
            priceIn:Math.max(0, Number(input.priceIn) || 0),
            priceOut:Math.max(0, Number(input.priceOut) || 0),
            latency:Math.max(1, Number(input.latency) || 240)
          }
        };
      });
    },

    discoverModels: function(input){
      return sim(function(){
        var S = window.NikaSample, list = S.CATALOG_MODELS[input && input.providerId] || [];
        return { models:list.map(function(m){
          return { id:m.name, context:m.context, priceIn:m.priceIn, priceOut:m.priceOut, latency:m.latency };
        }) };
      });
    },

    addModels: function(input){
      return sim(function(){
        if (!input || !input.providerId) throw fail('PROVIDER_NOT_CONNECTED', 'Connect the provider first');
        return { added:(input.modelIds || []).slice(), alreadyPresent:[] };
      });
    },

    /* ------------------------------- client connections ----------------- */
    addClient: function(input){
      return sim(function(){
        var name = String((input && input.name) || '').trim();
        if (!name) throw fail('INVALID_NAME', 'Give the client a name.');
        var url = String((input && input.endpoint) || '').trim();
        if (url && !/^https?:\/\//.test(url)) throw fail('INVALID_ENDPOINT', 'An endpoint starts with http:// or https://');
        return { client:{ id:'c'+Date.now(), name:name, kind:input.kind || 'Desktop app',
          endpoint:url || 'http://localhost:4000/v1', state:'detected', manual:false,
          token:'', last:'Not connected', note:'' } };
      });
    },

    testClient: function(input){
      return sim(function(){
        var c = input || {};
        if (c.state !== 'connected') throw fail('NO_TOKEN', 'This client has no token yet — connect it first.');
        return { reachable:true, latencyMs:40 + Math.round(Math.random() * 80) };
      });
    },

    connectClient: function(input){
      return sim(function(){
        if (input && input.manual) throw fail('MANUAL_SETUP_REQUIRED', 'This app is configured by hand. Follow the setup steps instead.');
        var raw = 'sk-gw-' + Math.random().toString(16).slice(2, 8) + Math.random().toString(16).slice(2, 6);
        return { client:{ id:input && input.clientId, state:'connected', last:'Connected just now',
          token:raw.slice(0, 9) + '…' + raw.slice(-4) } };
      });
    },

    disconnectClient: function(input){
      return sim(function(){
        if (!input || !input.clientId) throw fail('WRITE_FAILED', 'No client to disconnect');
        return { client:{ id:input.clientId, state:'detected', token:'', last:'Disconnected just now' } };
      });
    },

    createClientToken: function(input){
      return sim(function(){
        if (!input || !input.clientId) throw fail('WRITE_FAILED', 'No client to issue a token to');
        var raw = 'sk-gw-' + Math.random().toString(16).slice(2, 8) + Math.random().toString(16).slice(2, 6);
        return { token:raw, masked:raw.slice(0, 9) + '…' + raw.slice(-4) };
      });
    },

    revokeClientToken: function(input){
      return sim(function(){
        if (!input || !input.clientId) throw fail('WRITE_FAILED', 'No client to revoke');
        return { ok:true };
      });
    },

    applyClientSelectionRemoved: function(input){
      return sim(function(){
        var ids = (input && input.clientIds) || [];
        if (!ids.length) throw fail('NO_SELECTION', 'Select at least one client first.');
        return { applied:ids.slice(), failed:[] };
      });
    },

    /* ------------------------------ still to build ---------------------- */
    saveRoutingPolicy: function(){ return sim(function(){ throw fail('NOT_IMPLEMENTED', 'Routing is stored locally in this build'); }); },
    cancelQueuedRequest: function(){ return sim(function(){ throw fail('NOT_IMPLEMENTED', 'Queue is simulated in this build'); }); }
  };
})();