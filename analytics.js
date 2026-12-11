/* Tidy Spot experiment: analytics, ad pixel and email capture.
   Fill in CONFIG, then deploy. Anything left blank is skipped. */
const CONFIG = {
  posthogKey: "phc_mPYCXdPpEWsaViACvagaBXy5QwZ9n6T8sfMb6ubFhVhz",                          // PostHog project API key, starts with phc_
  posthogHost: "https://us.i.posthog.com", // US region
  metaPixelId: "1201489065636722",         // Meta Events Manager > dataset (pixel) ID
  leadEndpoint: "https://script.google.com/macros/s/AKfycbzBZWiKxF-9U3XD4dtSYLdE-1CRZyASLH89lWKMO5JnuMuc-68LLRpawvrxttO9_ome/exec", // Google Apps Script web app URL (see apps-script/README)
  contactEmail: "tabhopapp@gmail.com"       // shown on the privacy page, e.g. hello@yourdomain.com
};

(function(){
  const qs = new URLSearchParams(location.search);
  const debug = qs.has("debug") || localStorage.getItem("ts_debug") === "1";
  if(qs.get("debug") === "1") localStorage.setItem("ts_debug","1");
  if(qs.get("debug") === "0") localStorage.removeItem("ts_debug");
  // ?internal=1 tags this browser as you, so your own visits can be filtered out. ?internal=0 clears it.
  if(qs.get("internal") === "1") localStorage.setItem("ts_internal","1");
  if(qs.get("internal") === "0") localStorage.removeItem("ts_internal");
  const internal = localStorage.getItem("ts_internal") === "1";

  /* ---------- attribution: first touch (kept) and this visit ---------- */
  const KEYS = ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","fbclid"];
  const now = {};
  KEYS.forEach(k=>{ if(qs.get(k)) now[k] = qs.get(k); });
  if(Object.keys(now).length || !sessionStorage.getItem("ts_visit")){
    sessionStorage.setItem("ts_visit", JSON.stringify({...now, landing: location.pathname + location.search + location.hash, referrer: document.referrer || ""}));
  }
  if(!localStorage.getItem("ts_first")) localStorage.setItem("ts_first", JSON.stringify({...now, landing: location.pathname + location.search + location.hash, referrer: document.referrer || "", at: new Date().toISOString()}));
  const visit = JSON.parse(sessionStorage.getItem("ts_visit") || "{}");
  const first = JSON.parse(localStorage.getItem("ts_first") || "{}");
  const device = matchMedia("(max-width: 760px)").matches ? "mobile" : "desktop";
  const base = { ...Object.fromEntries(KEYS.filter(k=>visit[k]).map(k=>[k, visit[k]])), device, internal };

  /* ---------- PostHog ---------- */
  let phReady = false; const phQueue = [];
  function ph(fn, ...args){ if(!CONFIG.posthogKey) return; if(phReady) window.posthog[fn](...args); else phQueue.push([fn,args]); }
  if(CONFIG.posthogKey){
    const s = document.createElement("script");
    s.async = true; s.crossOrigin = "anonymous";
    s.src = CONFIG.posthogHost.replace(".i.posthog.com", "-assets.i.posthog.com") + "/static/array.js";
    s.onload = ()=>{
      window.posthog.init(CONFIG.posthogKey, {
        api_host: CONFIG.posthogHost,
        person_profiles: "always",
        capture_pageview: false,      // sent on every route change below
        capture_pageleave: true,      // gives time on page and scroll depth
        autocapture: true,            // every click
        enable_heatmaps: true,
        session_recording: { maskAllInputs: true },
        // Pages are hash routes (#/product/...), so report the route as the path. Otherwise every page shows up as "/".
        before_send: e => { if(e && e.properties){ e.properties.$pathname = (location.hash.replace(/^#/, "") || "/").split("?")[0]; } return e; },
        loaded: p => { p.register(base); if(debug) p.debug(); }
      });
      phReady = true; phQueue.splice(0).forEach(([fn,args])=>window.posthog[fn](...args));
    };
    document.head.appendChild(s);
  }

  /* ---------- Meta pixel ---------- */
  if(CONFIG.metaPixelId){
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', CONFIG.metaPixelId);
  }
  // Fires for every visitor, including ?internal=1 browsers, so you can always check the pixel yourself.
  function meta(type, name, params){
    if(!CONFIG.metaPixelId) return;
    if(window.fbq){ fbq(type, name, params || {}); show("meta " + name, params || {}); }
    else show("meta NOT LOADED " + name, {});
  }

  /* ---------- debug panel (?debug=1) ---------- */
  let panel;
  function show(name, props){
    if(!debug) return;
    console.log("[track]", name, props);
    if(!panel){ panel = document.createElement("div"); panel.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:9999;max-width:340px;max-height:40vh;overflow:auto;background:rgba(20,24,28,.92);color:#cfe8ff;font:11px/1.4 ui-monospace,Menlo,monospace;padding:8px 10px;border-radius:10px;pointer-events:none"; document.body.appendChild(panel); }
    const row = document.createElement("div"); row.textContent = name + " " + JSON.stringify(props); panel.prepend(row);
    while(panel.children.length > 14) panel.lastChild.remove();
  }

  /* ---------- public API used by the site ---------- */
  const once = new Set();
  window.TS = {
    config: CONFIG, internal, debug,
    track(name, props = {}, opts = {}){
      if(opts.once){ const k = name + "|" + opts.once; if(once.has(k)) return; once.add(k); }
      const p = { ...props, page: location.hash || "#/" };
      ph("capture", name, p); show(name, p);
    },
    pageview(){
      once.clear();
      ph("capture", "$pageview", { $current_url: location.href, page: location.hash || "#/" });
      meta("track", "PageView"); show("$pageview", { page: location.hash || "#/" });
    },
    meta,
    async lead(data){
      const row = {
        ...data,
        submitted_at: new Date().toISOString(),
        page: location.hash || "#/",
        ...Object.fromEntries(KEYS.map(k=>[k, visit[k] || ""])),
        first_utm_source: first.utm_source || "", first_utm_campaign: first.utm_campaign || "",
        landing: visit.landing || "", referrer: visit.referrer || "",
        device, internal,
        posthog_id: (phReady && window.posthog.get_distinct_id) ? window.posthog.get_distinct_id() : ""
      };
      ph("identify", data.email, { email: data.email, car_make: data.make || "", car_model: data.model || "", car_year: data.year || "" });
      ph("capture", "email_submitted", row);
      meta("track", "Lead", { content_name: data.source, content_category: data.product || "", value: data.cart_value || 0, currency: "USD" });
      show("email_submitted", row);
      if(CONFIG.leadEndpoint){
        try{
          // text/plain avoids a CORS preflight, which Apps Script can't answer
          await fetch(CONFIG.leadEndpoint, { method:"POST", mode:"no-cors", keepalive:true, headers:{ "Content-Type":"text/plain;charset=utf-8" }, body: JSON.stringify(row) });
        }catch(e){ show("lead_send_failed", { error: String(e) }); }
      }
      return row;
    }
  };
})();
