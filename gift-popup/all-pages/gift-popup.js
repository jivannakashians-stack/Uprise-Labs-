/* UPRISE Labs: free gift popup. app.js loads this on every page for visitors who haven't had it; the whole popup is in this file.
   Step 1: an email claims the gift (api/handle.php gift_claim, rules in api/gift.php) and the box opens.
   Step 2: an account, Google or password, for 25% off (api/account.php). Saves UPRISE25 for the cart; the server still
   checks it. An optional mobile number signs up for texts (api/sms.php, consent version on #gift-sms-legal).
   Step 3: the recap, with a text form for people who left the number out.
   After any change here, raise the ?v= in app.js and flush Hostinger's CDN. */
(function () {
  "use strict";
  if (!window.fetch || document.querySelector(".ul-gift")) return;
  var SEEN = "uprise_capture_seen_v3";

  var CSS = `
    /* Restock alerts by text, on the last step */
    .ul-sms { margin-top: 1.4rem; padding-top: 1.3rem; border-top: 1px solid var(--ul-line); }
    .ul-sms__kicker { margin: 0 0 0.4rem; color: var(--ul-red); font-family: var(--ul-mono); font-size: 0.76rem; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; }
    .ul-sms__body { margin: 0 0 0.9rem; font-size: 0.98rem; line-height: 1.5; }
    .ul-sms form { display: flex; flex-direction: column; gap: 0.75rem; }
    .ul-sms input[type="tel"] { padding: 0.8rem 0.9rem; border: 1px solid var(--ul-line); background: transparent; color: var(--ul-ink); font: inherit; font-size: 0.98rem; }
    .ul-sms input[type="tel"]:focus { outline: 2px solid var(--ul-red); outline-offset: 1px; border-color: var(--ul-red); }
    .ul-sms__check { display: flex; gap: 0.6rem; align-items: flex-start; font-size: 0.92rem; line-height: 1.45; cursor: pointer; }
    .ul-sms__check input { margin-top: 0.2rem; accent-color: var(--ul-red); }
    .ul-sms__legal { margin: 0; color: var(--ul-muted); font-size: 0.72rem; line-height: 1.5; }
    .ul-sms__legal a { color: var(--ul-ink); text-decoration: underline; text-decoration-color: var(--ul-red); text-underline-offset: 3px; }
    .ul-sms__done { margin: 0; padding: 0.9rem 1rem; border: 1px solid var(--ul-ink); font-size: 0.95rem; line-height: 1.5; }
    .ul-sms form[hidden], .ul-sms__done[hidden] { display: none; }
    .ul-sms__skip { display: block; width: 100%; margin-top: 0.9rem; padding: 0.6rem; border: 0; background: transparent; color: var(--ul-muted); cursor: pointer; font: inherit; font-family: var(--ul-mono); font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase; }
    .ul-sms__skip:hover { color: var(--ul-red); }
    @media (max-width: 560px) {
      .ul-sms { margin-top: 1rem; padding-top: 1rem; }
      .ul-sms__body { margin-bottom: 0.7rem; }
      .ul-sms form { gap: 0.6rem; }
    }
    /* Free gift popup: email box, gift revealed, account for 25% off */
    .ul-gift { padding: 1.25rem; animation: ul-gift-fade 260ms ease both; }
    @keyframes ul-gift-fade { from { opacity: 0; } }
    html.ul-gift-lock { overflow: hidden; background: #4f4f50; }
    .ul-gift__panel { --ul-paper: #0b0b0d; --ul-ink: #fff; --ul-muted: #a8aab3; --ul-line: rgba(255, 255, 255, 0.2); box-sizing: border-box; position: relative; display: grid; grid-template-columns: 0.94fr 1fr; width: min(57rem, 100%); height: min(41rem, calc(100dvh - 2.5rem)); overflow: hidden; background: var(--ul-paper); color: var(--ul-ink); box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.12), 0 32px 90px rgba(0, 0, 0, 0.6); }
    .ul-gift__panel { animation: ul-gift-in 420ms cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    @keyframes ul-gift-in { from { opacity: 0; transform: translateY(18px) scale(0.985); } to { opacity: 1; transform: none; } }
    .ul-gift .ul-capture__close { z-index: 6; top: 0.8rem; right: 0.8rem; display: grid; place-items: center; width: 2.5rem; height: 2.5rem; padding: 0; border-radius: 50%; background: rgba(12, 12, 14, 0.55); color: #fff; }
    .ul-gift .ul-capture__close:hover { background: var(--ul-red); color: #fff; }
    .ul-gift .ul-capture__close svg { width: 1.05rem; height: 1.05rem; }

    /* The picture side: vials behind, gift box in front. .is-opening shakes the box, .is-open lifts the lid and the vial. */
    .ul-gift__stage { position: relative; z-index: 1; }
    .ul-gift__view { position: absolute; inset: 0; overflow: hidden; }
    .ul-gift__photo { position: absolute; inset: 0; width: 100%; height: 90%; object-fit: cover; object-position: 50% 0; -webkit-mask: linear-gradient(#000 70%, transparent 98%); mask: linear-gradient(#000 70%, transparent 98%); transform: scale(1.08); translate: calc(var(--px, 0) * -12px) calc(var(--py, 0) * -7px); transition: transform 1200ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 700ms ease, filter 700ms ease, translate 260ms ease-out; }
    .ul-gift__box { position: absolute; z-index: 2; left: 50%; bottom: 1.6rem; width: min(13.5rem, 56%, 32vh); aspect-ratio: 500 / 580; margin-left: calc(min(13.5rem, 56%, 32vh) / -2); transform-origin: 50% 90%; translate: calc(var(--px, 0) * 9px) calc(var(--py, 0) * 4px); cursor: pointer; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; transition: transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1), translate 260ms ease-out; }
    .ul-gift__box > * { position: absolute; }
    .ul-gift__box::before { content: ""; position: absolute; left: -12%; right: -12%; bottom: -5%; height: 17%; background: radial-gradient(closest-side, rgba(0, 0, 0, 0.85), transparent); }
    .ul-gift__body, .ul-gift__front, .ul-gift__lid { inset: 0; width: 100%; height: 100%; }
    .ul-gift__front { clip-path: inset(43.4% 0 0 0); }
    .ul-gift__lid { z-index: 4; transform-origin: 60% 45%; }
    .ul-gift__front { z-index: 3; }
    /* The vial: 24 pictures of half a turn in one file, 6 across and 4 down. The script picks the picture (--fx, --fy). */
    .ul-gift__prize { z-index: 2; left: 50%; bottom: 53%; width: 74%; aspect-ratio: 294 / 630; margin-left: -37%; opacity: 0; cursor: grab; touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
    .ul-gift__prize.is-held { cursor: grabbing; }
    .ul-gift__prize i { position: absolute; inset: 0; background: 0 0 / 600% 400% no-repeat; background-position: calc(var(--fx, 0) * 20%) calc(var(--fy, 0) * 33.3333%); }
    .ul-gift__hint { position: absolute; z-index: 5; left: 0.9rem; bottom: 0.9rem; padding: 0.35rem 0.6rem; background: rgba(12, 12, 14, 0.6); color: #fff; font-family: var(--ul-mono); font-size: 0.64rem; letter-spacing: 0.1em; text-transform: uppercase; opacity: 0; pointer-events: none; transition: opacity 400ms ease; }
    .is-open:not(.is-reveal) .ul-gift__hint { opacity: 1; transition-delay: 700ms; }
    .is-open .ul-gift__stage.is-touched .ul-gift__hint { opacity: 0; transition-delay: 0s; }
    .ul-gift__bits, .ul-gift__hint, .is-open .ul-gift__lid, .is-open .ul-gift__front { pointer-events: none; }
    .is-peek .ul-gift__lid { animation: ul-gift-peek 760ms cubic-bezier(0.3, 0.9, 0.3, 1); }
    .is-peek .ul-gift__box { animation: ul-gift-shake 380ms ease-in-out 2 !important; }
    .is-peek .ul-gift__burst { opacity: 0.75; transition: opacity 180ms ease; }
    @keyframes ul-gift-peek { 0%, 100% { transform: none; } 35%, 60% { transform: translateY(-17%) rotate(-7deg); } }
    .is-peek #gift-mail { animation: ul-gift-ask 900ms ease; }
    @keyframes ul-gift-ask { 0%, 100% { box-shadow: 0 0 0 0 rgba(228, 0, 43, 0); } 35% { box-shadow: 0 0 0 5px rgba(228, 0, 43, 0.9); } }
    .is-open .ul-gift__bits::before { content: ""; position: absolute; width: 9rem; height: 9rem; margin: -4.5rem 0 0 -4.5rem; border: 3px solid #fff; border-radius: 50%; opacity: 0; animation: ul-gift-ring 800ms 420ms ease-out; }
    /* .is-reveal: after the email the present has the whole popup to itself, opens, and then the next screen comes in. */
    .ul-gift__panel { transition: grid-template-columns 650ms cubic-bezier(0.5, 0, 0.2, 1); }
    .ul-gift__main { min-width: 0; transition: opacity 300ms 480ms ease; }
    .is-reveal .ul-gift__panel { grid-template-columns: 1fr 0fr; }
    .is-reveal .ul-gift__main { overflow: hidden; padding-inline: 0; opacity: 0; pointer-events: none; transition: opacity 160ms ease; }
    .is-reveal .ul-gift__box { bottom: 2.6rem; }
    .is-reveal.is-open .ul-gift__box { transform: scale(1.2); }
    @keyframes ul-gift-ring { 0% { opacity: 0.9; transform: scale(0.2); } 100% { opacity: 0; transform: scale(2.4); } }
    .ul-gift__burst { position: absolute; left: 50%; top: 50%; opacity: 0; }
    .ul-gift__burst::before { content: ""; position: absolute; width: 46rem; height: 46rem; margin: -23rem 0 0 -23rem; background: repeating-conic-gradient(from 0deg, rgba(255, 90, 110, 0.20) 0deg 7deg, transparent 7deg 20deg); -webkit-mask: radial-gradient(closest-side, #000 6%, transparent 82%); mask: radial-gradient(closest-side, #000 6%, transparent 82%); animation: ul-gift-spin 40s linear infinite; }
    .ul-gift__burst::after { content: ""; position: absolute; width: 26rem; height: 26rem; margin: -13rem 0 0 -13rem; background: radial-gradient(closest-side, rgba(255, 60, 85, 0.75), rgba(228, 0, 43, 0.30) 45%, transparent); }
    @keyframes ul-gift-spin { to { transform: rotate(360deg); } }
    .ul-gift__bits { z-index: 5; left: 50%; top: 40%; }
    .ul-gift__bits i { position: absolute; width: 0.5rem; height: 0.28rem; background: var(--c); opacity: 0; animation: ul-gift-bit var(--t) cubic-bezier(0.15, 0.7, 0.4, 1) forwards; }
    @keyframes ul-gift-bit { 0% { opacity: 1; transform: translate(0, 0) rotate(0); } 45% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), var(--y)) rotate(var(--r)); } }
    .ul-gift[data-step="email"]:not(.is-opening) .ul-gift__box { animation: ul-gift-nudge 4.2s 1.6s ease-in-out infinite; }
    @keyframes ul-gift-nudge { 0%, 84%, 100% { transform: none; } 87% { transform: rotate(-3.2deg) translateY(-3px); } 90% { transform: rotate(3deg); } 93% { transform: rotate(-2deg) translateY(-2px); } 96% { transform: rotate(1.2deg); } }
    .is-opening .ul-gift__box { animation: ul-gift-shake 420ms ease-in-out infinite; }
    .is-opening .ul-gift__photo { transform: scale(1.1); filter: brightness(0.7); }
    @keyframes ul-gift-shake { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(-4deg) translateY(-3px); } 45% { transform: rotate(4deg) translateY(-1px); } 70% { transform: rotate(-3deg) translateY(-3px); } 88% { transform: rotate(2deg); } }
    .is-open .ul-gift__photo { transform: scale(1.16); filter: brightness(0.42) blur(3px); }
    .is-open .ul-gift__box { transform: translateY(2%) scale(1.06); cursor: default; }
    .is-open .ul-gift__lid { animation: ul-gift-lid 900ms cubic-bezier(0.3, 0.1, 0.4, 1) forwards; }
    @keyframes ul-gift-lid { 0% { transform: none; opacity: 1; } 18% { transform: translateY(6%) scaleY(0.94); } 70% { opacity: 1; } 100% { transform: translate(78%, -105%) rotate(58deg) scale(0.86); opacity: 0; } }
    .is-open .ul-gift__burst { opacity: 1; transition: opacity 500ms 160ms ease; }
    .is-open .ul-gift__prize { animation: ul-gift-rise 1350ms 300ms both, ul-gift-float 4.6s 1650ms ease-in-out infinite; }
    @keyframes ul-gift-rise { 0% { opacity: 0; transform: translateY(75%) scale(0.45); animation-timing-function: cubic-bezier(0.15, 0.75, 0.35, 1); } 8% { opacity: 1; } 42% { opacity: 1; transform: translateY(-11%) scale(1.12) rotate(9deg); animation-timing-function: cubic-bezier(0.5, 0, 0.7, 0.6); } 66% { transform: translateY(5%) scale(1.03, 0.95) rotate(-7deg); animation-timing-function: ease-out; } 83% { transform: translateY(-3%) scale(1) rotate(-1deg); animation-timing-function: ease-in-out; } 100% { opacity: 1; transform: rotate(-3deg); } }
    @keyframes ul-gift-float { 0%, 100% { transform: rotate(-3deg); } 50% { transform: translateY(-3%) rotate(2deg); } }

    /* The words side */
    .ul-gift__main { position: relative; display: flex; flex-direction: column; overflow-y: auto; overscroll-behavior: contain; padding: 2.4rem clamp(1.6rem, 3.4vw, 2.8rem) 1.8rem; }
    .ul-gift__step { width: 100%; margin: auto 0; }
    .ul-gift__step[hidden] { display: none; }
    .ul-gift__step:not([hidden]) { animation: ul-gift-step 480ms cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    @keyframes ul-gift-step { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    .ul-gift__logo { display: block; width: 7.4rem; height: 6rem; margin: 0 auto 1.1rem; object-fit: cover; object-position: 50% 52%; mix-blend-mode: lighten; }
    .ul-gift__kicker { margin: 0 0 0.55rem; color: #ff4d67; font-family: var(--ul-mono); font-size: 0.74rem; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; }
    .ul-gift__title { margin: 0; font-family: var(--ul-display); font-size: clamp(2.1rem, 4.4vw, 3.05rem); font-weight: 700; letter-spacing: -0.035em; line-height: 0.98; text-wrap: balance; }
    .ul-gift__title:focus, .ul-gift__panel:focus { outline: none; }
    #gift-name { font-size: clamp(1.85rem, 9vw, 2.35rem); }
    .ul-gift__sub { margin: 0.9rem 0 0; color: rgba(255, 255, 255, 0.86); font-size: 1.04rem; line-height: 1.45; text-wrap: balance; }
    .ul-gift__sub b, .ul-gift__fine b { color: #fff; font-weight: 700; }
    .ul-gift__sub s { color: var(--ul-muted); }
    #gift-email { background: var(--ul-paper); text-align: center; }
    #gift-email .ul-gift__title { text-transform: uppercase; }
    .ul-gift__form { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; margin: 1.4rem 0 0; }
    .ul-gift__form > :not(.ul-gift__half) { grid-column: 1 / -1; }
    .ul-gift__form input:not([type="checkbox"]) { box-sizing: border-box; width: 100%; min-width: 0; height: 3.1rem; padding: 0 0.95rem; border: 1px solid #fff; border-radius: 0; background: #fff; color: #0c0c0e; font: inherit; font-size: 1rem; }
    .ul-gift__form input.ul-gift__half { padding: 0 0.75rem; }
    .ul-gift__form input:not([type="checkbox"])::placeholder { color: #6d6f78; opacity: 1; }
    .ul-gift__form input:not([type="checkbox"]):focus-visible { outline: 3px solid var(--ul-red); outline-offset: 1px; }
    .ul-gift__cta { width: 100%; min-height: 3.35rem; margin-top: 0.1rem; padding: 0.9rem 1rem; border: 0; background: var(--ul-red); color: #fff; cursor: pointer; font: inherit; font-family: var(--ul-mono); font-size: 0.92rem; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; transition: background 180ms ease, color 180ms ease, transform 90ms ease; }
    @media (hover: hover) { .ul-gift__cta:hover:not(:disabled) { background: #fff; color: #0c0c0e; } }
    .ul-gift__cta:active:not(:disabled) { transform: scale(0.985); }
    .ul-gift__cta:focus-visible, .ul-gift__skip:focus-visible, .ul-gift__change:focus-visible, .ul-gift .ul-capture__close:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    .ul-gift__cta:disabled { cursor: progress; opacity: 0.75; }
    .ul-gift__error { margin: 0; color: #ff6f84; font-size: 0.9rem; line-height: 1.45; }
    .ul-gift__error:empty { display: none; }
    .ul-gift__fine { margin: 1rem 0 0; color: var(--ul-muted); font-size: 0.78rem; line-height: 1.55; }
    .ul-gift__fine a, .ul-gift__legal a { color: #fff; text-decoration: underline; text-decoration-color: var(--ul-red); text-underline-offset: 3px; }
    .ul-gift__next { margin-top: 1.15rem; padding-top: 1.1rem; border-top: 1px solid var(--ul-line); }
    .ul-gift__offer { display: flex; align-items: center; gap: 0.85rem; margin: 0 0 0.95rem; }
    .ul-gift__offer strong { flex: none; padding: 0.42rem 0.6rem 0.46rem; background: var(--ul-red); font-size: 1.35rem; font-weight: 700; letter-spacing: -0.03em; line-height: 1; }
    .ul-gift__offer span { font-size: 0.98rem; line-height: 1.35; }
    .ul-gift__google[hidden] { display: none; }
    .ul-gift__gbtn { display: flex; justify-content: center; min-height: 44px; }
    .ul-gift__or { display: flex; align-items: center; gap: 0.8rem; margin: 0.8rem 0; color: var(--ul-muted); font-family: var(--ul-mono); font-size: 0.68rem; letter-spacing: 0.16em; text-transform: uppercase; }
    .ul-gift__or::before, .ul-gift__or::after { content: ""; flex: 1; border-top: 1px solid var(--ul-line); }
    .ul-gift__next .ul-gift__form { margin: 0; }
    .ul-gift__as { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.6rem; margin: 0; color: var(--ul-muted); font-size: 0.88rem; line-height: 1.4; overflow-wrap: anywhere; }
    .ul-gift__as b { color: #fff; font-weight: 600; }
    .ul-gift__change { padding: 0; border: 0; background: none; color: #fff; cursor: pointer; font: inherit; font-size: 0.84rem; text-decoration: underline; text-decoration-color: var(--ul-red); text-underline-offset: 3px; }
    .ul-gift__check { display: flex; gap: 0.6rem; align-items: flex-start; color: rgba(255, 255, 255, 0.8); font-size: 0.88rem; line-height: 1.45; cursor: pointer; }
    .ul-gift__check input { flex: none; margin-top: 0.22rem; accent-color: var(--ul-red); }
    .ul-gift__legal { margin: 0; color: var(--ul-muted); font-size: 0.7rem; line-height: 1.5; }
    .ul-gift__legal[hidden] { display: none; }
    .ul-gift__skip { display: block; width: 100%; min-height: 2.75rem; margin-top: 0.35rem; border: 0; background: transparent; color: rgba(255, 255, 255, 0.8); cursor: pointer; font: inherit; font-size: 0.92rem; text-decoration: underline; text-decoration-color: rgba(255, 255, 255, 0.35); text-underline-offset: 4px; }
    .ul-gift__skip:hover { color: #fff; text-decoration-color: var(--ul-red); }
    .ul-gift__perks { display: grid; gap: 0.55rem; margin: 1.2rem 0 0; padding: 0; list-style: none; }
    .ul-gift__perks li { display: grid; grid-template-columns: 4.3rem 1fr; align-items: center; min-height: 4rem; border: 1px solid var(--ul-line); }
    .ul-gift__perks li > strong { display: grid; place-items: center; align-self: stretch; background: var(--ul-red); font-size: 1.12rem; font-weight: 700; letter-spacing: -0.02em; }
    .ul-gift__perks span { padding: 0.6rem 0.9rem; font-size: 0.95rem; line-height: 1.35; }
    .ul-gift__perks small { display: block; margin-top: 0.1rem; color: var(--ul-muted); font-size: 0.82rem; }
    .ul-gift.is-returning .ul-gift__perks li + li { display: none; }
    .ul-gift .ul-sms { margin-top: 1.2rem; padding-top: 1.1rem; }
    .ul-gift .ul-sms__kicker, .ul-gift .ul-field__error { color: #ff6f84; }
    .ul-gift .ul-sms input[type="tel"] { box-sizing: border-box; border-color: #fff; border-radius: 0; background: #fff; color: #0c0c0e; }
    .ul-gift .ul-capture__enter { background: #fff; color: #0c0c0e; }
    .ul-gift .ul-capture__enter:hover:not(:disabled) { background: var(--ul-red); color: #fff; }

    /* Phones: fills the screen, picture on top */
    @media (max-width: 760px) {
      .ul-gift { align-items: stretch; padding: 0; background: #0b0b0d; backdrop-filter: none; }
      .ul-gift__panel { display: flex; flex-direction: column; width: 100%; height: 100dvh; max-height: none; overflow-y: auto; overscroll-behavior: contain; box-shadow: none; }
      .ul-gift .ul-capture__close { position: fixed; top: max(0.75rem, env(safe-area-inset-top)); right: 0.75rem; }
      .ul-gift__stage { flex: none; height: clamp(11rem, 36svh, 24rem); }
      .ul-gift__photo { height: 100%; object-position: 50% 0; -webkit-mask: linear-gradient(#000 82%, transparent); mask: linear-gradient(#000 82%, transparent); }
      .is-open .ul-gift__box { transform: translateY(-0.6rem) scale(1.5); }
      .ul-gift__stage { transition: height 650ms cubic-bezier(0.5, 0, 0.2, 1); }
      .is-reveal .ul-gift__panel { overflow: hidden; }
      .is-reveal .ul-gift__stage { height: 100dvh; }
      .is-reveal .ul-gift__box { bottom: 17dvh; width: 9.5rem; margin-left: -4.75rem; }
      .is-reveal.is-open .ul-gift__box { transform: scale(1.12); }
      .ul-gift__box { bottom: -1.45rem; width: 5rem; margin-left: -2.5rem; transition: transform 650ms cubic-bezier(0.5, 0, 0.2, 1), translate 260ms ease-out, bottom 650ms cubic-bezier(0.5, 0, 0.2, 1), width 650ms cubic-bezier(0.5, 0, 0.2, 1), margin-left 650ms cubic-bezier(0.5, 0, 0.2, 1); }
      .ul-gift__main { flex: 1 0 auto; overflow: visible; padding: 1.9rem 1.3rem max(1.1rem, env(safe-area-inset-bottom)); }
      #gift-email { margin: auto 0; }
      .ul-gift__logo { width: 4.8rem; height: 3.7rem; margin-bottom: 0.55rem; }
      .ul-gift__title { font-size: clamp(2.05rem, 10.4vw, 2.9rem); }
      .ul-gift__sub { margin-top: 0.65rem; font-size: 1rem; }
      .ul-gift__form { margin-top: 1rem; }
      .ul-gift__form input[name="password"], #gift-phone { grid-column: 1 / -1; }
      #gift-email .ul-gift__fine { margin-top: 0.8rem; font-size: 0.74rem; }
    }
    @media (max-width: 760px) and (max-height: 700px) { .is-open .ul-gift__box { transform: translateY(-0.3rem) scale(1.22); } }
    @media (max-width: 760px) and (max-height: 620px) {
      .ul-gift__stage { height: 10rem; }
      .is-open:not(.is-reveal) .ul-gift__stage { height: 12.6rem; }
      .ul-gift__photo { object-position: 50% 30%; }
      .ul-gift:not(.is-reveal) .ul-gift__box { width: 4rem; margin-left: -2rem; }
      .ul-gift__logo { width: 3.9rem; height: 3rem; }
      #gift-email .ul-gift__title { font-size: 1.9rem; }
    }
    @media (min-width: 761px) and (max-height: 520px) {
      .ul-gift__main { padding-block: 1.1rem; }
      .ul-gift__logo { display: none; }
      .ul-gift__title { font-size: 1.8rem; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ul-gift__panel, .ul-gift__step, .ul-gift .ul-gift__box, .ul-gift__burst::before { animation: none !important; }
      .ul-gift__photo, .ul-gift__box, .ul-gift__stage { transition: none; }
      .is-open .ul-gift__lid { animation: none; opacity: 0; }
      .is-open .ul-gift__prize { animation: none; opacity: 1; transform: rotate(-3deg); }
      .ul-gift__bits::before, .is-peek .ul-gift__lid, .is-peek #gift-mail { animation: none !important; }
    }
  `;

  var HTML = `
    <div class="ul-capture ul-gift" data-step="email" data-nosnippet role="dialog" aria-modal="true" aria-labelledby="gift-title">
      <div class="ul-gift__panel" tabindex="-1">
        <button class="ul-capture__close" type="button" aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
        <div class="ul-gift__stage" aria-hidden="true">
          <div class="ul-gift__view">
            <picture>
              <source media="(max-width: 760px)" srcset="/assets/hero/gift-photo-phone.avif?v=1" width="1200" height="816">
              <img class="ul-gift__photo" src="/assets/hero/gift-photo.avif?v=1" alt="" width="912" height="1200" decoding="async">
            </picture>
            <span class="ul-gift__burst"></span>
          </div>
          <div class="ul-gift__box">
            <img class="ul-gift__body" src="/assets/hero/gift-box.avif?v=1" alt="" width="500" height="580" decoding="async">
            <span class="ul-gift__prize"><i></i></span>
            <img class="ul-gift__front" src="/assets/hero/gift-box.avif?v=1" alt="" width="500" height="580" decoding="async">
            <img class="ul-gift__lid" src="/assets/hero/gift-box-lid.avif?v=1" alt="" width="500" height="580" decoding="async">
            <span class="ul-gift__bits"></span>
          </div>
          <span class="ul-gift__hint">Drag to spin</span>
        </div>
        <div class="ul-gift__main">
          <div class="ul-gift__step" id="gift-email">
            <img class="ul-gift__logo" src="/assets/brand/uprise-logo.png" alt="UPRISE" decoding="async">
            <h2 class="ul-gift__title" id="gift-title">Unlock your free gift</h2>
            <p class="ul-gift__sub">Enter your email to see what's inside, plus <b>25% off</b> your first order with a new account.</p>
            <form class="ul-gift__form" id="gift-form" novalidate>
              <input id="gift-mail" type="email" inputmode="email" autocomplete="email" aria-label="Email" placeholder="Enter your email" maxlength="200" required>
              <p class="ul-gift__error" id="gift-error" role="alert"></p>
              <button class="ul-gift__cta" id="gift-submit" type="submit">Reveal my gift</button>
            </form>
            <p class="ul-gift__fine">Free with a qualifying order, one per customer, while it lasts. We'll also email you new drops and restocks. Unsubscribe anytime. <a href="/privacy.html">Privacy&nbsp;policy</a></p>
          </div>
          <div class="ul-gift__step" id="gift-account" hidden>
            <p class="ul-gift__kicker">Your free gift</p>
            <h2 class="ul-gift__title" id="gift-name" tabindex="-1">Recon Solution 10ML</h2>
            <p class="ul-gift__sub"><s>$13.99</s> <b>Free.</b> We add it to your next <b>order of $50 or more</b>.</p>
            <div class="ul-gift__next">
              <p class="ul-gift__offer"><strong>25%</strong><span>off your first order when you create a free account.</span></p>
              <div class="ul-gift__google" id="gift-google">
                <div class="ul-gift__gbtn" id="gift-google-btn"></div>
                <p class="ul-gift__or">or set a password</p>
              </div>
              <form class="ul-gift__form" id="gift-join" novalidate>
                <p class="ul-gift__as" id="gift-as">Email: <b></b> <button class="ul-gift__change" type="button">Change</button></p>
                <input name="email" type="email" aria-label="Email" placeholder="Email" autocomplete="username" maxlength="200" required hidden>
                <input class="ul-gift__half" name="first" aria-label="First name" placeholder="First name" autocomplete="given-name" maxlength="100" required>
                <input class="ul-gift__half" name="last" aria-label="Last name" placeholder="Last name" autocomplete="family-name" maxlength="100" required>
                <input class="ul-gift__half" name="password" type="password" aria-label="Password, at least 8 characters" placeholder="Password (8+ chars)" autocomplete="new-password" minlength="8" required>
                <input class="ul-gift__half" id="gift-phone" type="tel" inputmode="tel" autocomplete="tel-national" aria-label="Mobile number for text alerts (optional)" placeholder="Mobile (optional)" maxlength="20">
                <label class="ul-gift__check"><input id="gift-sms-agree" type="checkbox"><span>Yes, text me restock alerts and offers from UPRISE Labs.</span></label>
                <p class="ul-gift__legal" id="gift-sms-legal" data-consent-version="2026-12-22" hidden>By checking the box and creating your account, you agree to receive recurring automated marketing text messages (such as restock alerts and offers) from UPRISE Labs at the number provided. Consent is not a condition of any purchase. Message frequency varies. Message and data rates may apply. Reply HELP for help or STOP to cancel at any time. See our <a href="/terms.html#sms">SMS terms</a> and <a href="/privacy.html#sms">privacy policy</a>.</p>
                <p class="ul-gift__error" id="gift-join-error" role="alert"></p>
                <button class="ul-gift__cta" id="gift-join-submit" type="submit">Create account, get 25% off</button>
              </form>
              <button class="ul-gift__skip" id="gift-skip" type="button">No thanks, just the gift</button>
              <p class="ul-gift__fine">Already have an account? <a href="/account.html#login">Log in</a>. By creating an account you agree to the <a href="/terms.html">terms</a> and <a href="/privacy.html">privacy policy</a>.</p>
            </div>
          </div>
          <div class="ul-gift__step" id="gift-done" hidden>
            <p class="ul-gift__kicker">Welcome to the lab</p>
            <h2 class="ul-gift__title" id="gift-done-title" tabindex="-1">You're in.</h2>
            <ul class="ul-gift__perks">
              <li><strong>Free</strong><span>Recon Solution 10ML<small>Added to your next order of $50 or more.</small></span></li>
              <li><strong>25%</strong><span>Off your first order<small>Comes off at checkout, no code to type.</small></span></li>
            </ul>
            <p class="ul-gift__fine" id="gift-done-note" hidden>The 25% is for first orders, and this account already has one.</p>
            <input id="capture-email" type="hidden">
            <!-- Wording change = new consent version here and in api/sms.php. -->
            <div class="ul-sms">
              <p class="ul-sms__kicker">Restock alerts by text</p>
              <p class="ul-sms__body">Get a text the minute we restock, plus text-only offers.</p>
              <form id="sms-form" data-consent-version="2026-12-18" novalidate>
                <input id="sms-phone" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="Mobile number" aria-label="Mobile number" maxlength="20">
                <label class="ul-sms__check"><input id="sms-agree" type="checkbox"><span>Yes, text me restock alerts and offers from UPRISE Labs.</span></label>
                <p class="ul-field__error" id="sms-status" role="status"></p>
                <button class="ul-capture__enter" id="sms-submit" type="submit">Text me</button>
                <p class="ul-sms__legal">By checking the box and tapping Text me, you agree to receive recurring automated marketing text messages (such as restock alerts and offers) from UPRISE Labs at the number provided. Consent is not a condition of any purchase. Message frequency varies. Message and data rates may apply. Reply HELP for help or STOP to cancel at any time. See our <a href="/terms.html#sms">SMS terms</a> and <a href="/privacy.html#sms">privacy policy</a>.</p>
              </form>
              <p class="ul-sms__done" id="sms-done" hidden>You're on the text list. We'll text the number ending in <span id="sms-last4"></span> when we restock. Reply STOP to any text to opt out.</p>
            </div>
            <button class="ul-sms__skip" id="gift-continue" type="button">No thanks, continue to the catalog</button>
          </div>
        </div>
      </div>
    </div>
  `;

  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {}
    return null;
  }
  function post(url, data) {
    var body = Object.keys(data).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(data[k]); }).join("&");
    return fetch(url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body })
      .then(function (r) { return r.json(); });
  }
  // Signed-in customers aren't new.
  post("/api/account.php", { action: "me" })
    .then(function (d) { return d && d.ok ? d.user : null; }, function () { return null; })
    .then(function (user) { if (!user) start(); });

  function start() {
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    document.body.insertAdjacentHTML("beforeend", HTML);
    var root = document.querySelector(".ul-gift");
    var CLIENT_ID = "539314582249-l0h4rafl1cgvq9pp6fli8ljqnim8k2en.apps.googleusercontent.com"; // same as google-signin.js + api/account.php
    var CODE = window.UPRISE_PROMO || "UPRISE25";
    var $ = function (id) { return document.getElementById(id); };
    var panel = root.querySelector(".ul-gift__panel");
    var mail = $("gift-mail"), join = $("gift-join"), phone = $("gift-phone"), smsAgree = $("gift-sms-agree"), smsLegal = $("gift-sms-legal");
    var gift = null; // what the server says was claimed: { product, option, name, value, min }

    // Tells the cart (app.js) about the gift and the saved code; say = also show it in the message bar.
    function tellCart(say) {
      if (gift) window.dispatchEvent(new CustomEvent("uprise:gift", { detail: { gift: gift, say: !!say } }));
    }
    // A button that is waiting for the server.
    function busy(btn, text) {
      if (!btn.dataset.label) btn.dataset.label = btn.textContent;
      btn.disabled = !!text;
      btn.textContent = text || btn.dataset.label;
    }

    /* Open and close. The page behind is out of reach while the popup is up. */
    var behind = [];
    function shown() { return root.getClientRects().length > 0; }
    function open() {
      if (shown() || store(SEEN) === "ok") return; // the second is for a popup answered in another tab
      root.style.display = "flex";
      document.documentElement.classList.add("ul-gift-lock");
      behind = Array.prototype.filter.call(root.parentNode.children, function (el) { return el !== root && el.tagName !== "SCRIPT" && !el.inert; });
      behind.forEach(function (el) { el.inert = true; });
      panel.focus({ preventScroll: true });
    }
    function close() {
      store(SEEN, "ok");
      root.style.display = "none";
      document.documentElement.classList.remove("ul-gift-lock");
      behind.forEach(function (el) { el.inert = false; });
      behind = [];
      tellCart(true);
    }
    var catalog = $("catalog"), onward = catalog ? "Continue to the catalog" : "Keep browsing";
    function toCatalog() {
      close();
      if (catalog) catalog.scrollIntoView(); // everywhere else people stay on the page they came for
    }
    if (!catalog) $("gift-continue").textContent = "No thanks, keep browsing";
    root.querySelector(".ul-capture__close").addEventListener("click", close);
    $("gift-skip").addEventListener("click", toCatalog);
    $("gift-continue").addEventListener("click", toCatalog);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && shown()) close(); });

    function step(name, title) {
      root.dataset.step = name;
      ["email", "account", "done"].forEach(function (s) { $("gift-" + s).hidden = s !== name; });
      panel.scrollTop = panel.lastElementChild.scrollTop = 0;
      root.setAttribute("aria-labelledby", title);
      $(title).focus({ preventScroll: true });
    }

    /* The picture side is a toy: the photo leans toward the pointer, a tap on the closed box makes it peek,
       and the vial that jumps out can be dragged around or tapped for another jump. */
    var stage = root.querySelector(".ul-gift__stage"), box = root.querySelector(".ul-gift__box"), vial = root.querySelector(".ul-gift__prize");
    var calm = matchMedia("(prefers-reduced-motion: reduce)").matches, SHEET = "/assets/hero/gift-recon-10-spin.avif?v=1";
    var turn = 0, speed = 0, spinning = 0, held = null, sheet = null, moving = false;
    function loadVial() {
      if (sheet) return sheet;
      sheet = new Promise(function (done) {
        var i = new Image();
        i.onload = function () { vial.firstChild.style.backgroundImage = 'url("' + SHEET + '")'; done(); };
        i.onerror = done;
        i.src = SHEET;
      });
      return sheet;
    }
    function face(deg) { // the label repeats every half turn
      turn = deg;
      var f = Math.round((((deg % 180) + 180) % 180) / 7.5) % 24;
      vial.style.setProperty("--fx", f % 6);
      vial.style.setProperty("--fy", Math.floor(f / 6));
    }
    // Turns to an angle, slowing down on the way.
    function spinTo(target, ms) {
      cancelAnimationFrame(spinning);
      if (calm) { face(target); return; }
      var from = turn, t0 = performance.now();
      (function tick(now) {
        var p = Math.min(1, Math.max(0, now - t0) / ms);
        face(from + (target - from) * (1 - Math.pow(1 - p, 3)));
        if (p < 1) spinning = requestAnimationFrame(tick);
      })(t0);
    }
    function lean(e) {
      var r = stage.getBoundingClientRect();
      stage.style.setProperty("--px", Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)).toFixed(3));
      stage.style.setProperty("--py", Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1)).toFixed(3));
    }
    function level() { stage.style.setProperty("--px", 0); stage.style.setProperty("--py", 0); }
    if (!calm) {
      stage.addEventListener("pointermove", lean);
      ["pointerleave", "pointerup", "pointercancel"].forEach(function (n) { stage.addEventListener(n, level); });
    }
    box.addEventListener("click", function () {
      if (root.dataset.step !== "email" || root.classList.contains("is-opening") || root.classList.contains("is-peek")) return;
      root.classList.add("is-peek");
      setTimeout(function () { root.classList.remove("is-peek"); }, 900);
      if (matchMedia("(hover: hover)").matches) mail.focus({ preventScroll: true });
    });
    vial.addEventListener("pointerdown", function (e) {
      cancelAnimationFrame(spinning);
      held = { x: e.clientX, last: e.clientX, from: turn, moved: false };
      speed = 0;
      vial.setPointerCapture(e.pointerId);
      vial.classList.add("is-held");
    });
    vial.addEventListener("pointermove", function (e) {
      if (!held) return;
      if (Math.abs(e.clientX - held.x) > 5) held.moved = true;
      speed = speed * 0.6 + (e.clientX - held.last) * 0.4;
      held.last = e.clientX;
      face(held.from + (e.clientX - held.x) * 1.5);
    });
    function letGo(e) {
      if (!held) return;
      var tapped = !held.moved && e.type === "pointerup";
      held = null;
      vial.classList.remove("is-held");
      stage.classList.add("is-touched");
      if (tapped) {
        if (!calm && vial.animate) vial.animate([{ translate: "0 0" }, { translate: "0 -13%", easing: "ease-in" }, { translate: "0 2%" }, { translate: "0 0" }], { duration: 750, easing: "ease-out" });
        confetti();
      }
      // Coasts on, then stops with the label to the front.
      spinTo(Math.round((turn + (tapped ? 360 : speed * 22)) / 180) * 180, tapped ? 1000 : 700 + Math.min(1100, Math.abs(speed) * 40));
    }
    vial.addEventListener("pointerup", letGo);
    vial.addEventListener("pointercancel", letGo);
    mail.addEventListener("focus", loadVial);

    /* Step 1 */
    function confetti() {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var bits = root.querySelector(".ul-gift__bits"), html = "", colors = ["#e4002b", "#fff", "#c3c6cf", "#ff4d67"];
      for (var i = 0; i < 40; i++) {
        var a = Math.PI * (1 + Math.random()), d = 6 + Math.random() * 13; // up and out, then falling
        html += '<i style="--c:' + colors[i % 4] + ";--x:" + (Math.cos(a) * d).toFixed(1) + "rem;--y:" + (Math.sin(a) * d * 0.9 + 5).toFixed(1) +
          "rem;--r:" + Math.round(Math.random() * 1400 - 700) + "deg;--t:" + (1.1 + Math.random() * 1.2).toFixed(2) + 's"></i>';
      }
      bits.innerHTML = html;
    }
    $("gift-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var btn = $("gift-submit"), err = $("gift-error"), email = mail.value.trim(), started = Date.now();
      err.textContent = "";
      if (!mail.checkValidity()) { mail.reportValidity(); return; }
      busy(btn, "Opening...");
      root.classList.add("is-opening");
      var fail = function (msg) {
        root.classList.remove("is-opening");
        busy(btn);
        err.textContent = msg || "Something went wrong. Please try again.";
      };
      post("/api/handle.php", { action: "gift_claim", email: email }).then(function (d) {
        if (!d || !d.ok || !d.gift) { fail(d && d.error); return; }
        gift = d.gift;
        tellCart();
        store(SEEN, "ok");
        join.elements.email.value = email;
        $("gift-as").querySelector("b").textContent = email;
        // The present takes over the popup, shakes for at least a second and until the vial's pictures are here
        // (2.5 seconds at most), opens, and once the vial has landed the next screen comes in.
        var ready = Promise.race([loadVial(), new Promise(function (r) { setTimeout(r, 2500); })]);
        root.classList.remove("is-peek");
        root.classList.toggle("is-reveal", !calm);
        moving = !calm;
        panel.scrollTop = 0;
        if (document.activeElement) document.activeElement.blur(); // puts a phone's keyboard away
        setTimeout(function () { ready.then(function () {
          root.classList.remove("is-opening");
          root.classList.add("is-open");
          level();
          face(calm ? 0 : -720);
          setTimeout(function () { spinTo(0, 1900); }, calm ? 0 : 300);
          confetti();
          setTimeout(function () {
            root.classList.remove("is-reveal");
            step("account", "gift-name");
            (function settled(last, tries) { // Google's button is drawn as wide as the finished column, so wait until that stops growing
              var now = $("gift-google-btn").clientWidth;
              if (calm || tries > 20 || (tries > 3 && now && now === last)) { moving = false; googleButton(); }
              else setTimeout(settled, 120, now, tries + 1);
            })(0, 0);
          }, calm ? 0 : 2300);
        }); }, calm ? 0 : Math.max(800, 1000 - (Date.now() - started)));
      }, function () { fail("Network error. Please try again."); });
    });

    /* Step 2 */
    root.querySelector(".ul-gift__change").addEventListener("click", function () {
      $("gift-as").hidden = true;
      join.elements.email.hidden = false;
      join.elements.email.focus();
    });
    // Optional texts: the legal wording shows as soon as a number is typed or the box is ticked.
    function usDigits(v) {
      var d = String(v || "").replace(/\D+/g, "");
      if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1);
      return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? d : "";
    }
    function pretty(d) { return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6); }
    function syncSms() { smsLegal.hidden = !phone.value.trim() && !smsAgree.checked; }
    phone.addEventListener("input", syncSms);
    smsAgree.addEventListener("change", syncSms);
    [phone, $("sms-phone")].forEach(function (el) {
      el.addEventListener("blur", function () { var d = usDigits(el.value); if (d) el.value = pretty(d); });
    });
    // null = no texts, a string = what to fix, else { phone: 10 digits }.
    function smsChoice() {
      if (!phone.value.trim() && !smsAgree.checked) return null;
      var d = usDigits(phone.value);
      if (!d) return "Enter a 10-digit US mobile number for texts, or leave it blank.";
      if (!smsAgree.checked) return "Tick the text box to get texts, or clear the mobile number.";
      return { phone: d };
    }
    function sendTexts(digits, version, fail) {
      post("/api/sms.php", {
        action: "signup", phone: digits, consent: "1", consent_version: version,
        email: $("capture-email").value, page: location.origin + location.pathname
      }).then(function (d) {
        if (!d || !d.ok) { fail(d && d.error); return; }
        $("sms-form").hidden = true;
        $("sms-last4").textContent = d.last4 || digits.slice(6);
        $("sms-done").hidden = false;
        $("gift-continue").textContent = onward;
      }, function () { fail(); });
    }
    function textSignup() {
      var c = smsChoice();
      if (!c) return;
      if (typeof c === "string") { $("sms-phone").value = phone.value; return; } // step 3 form, ready to finish
      $("sms-phone").value = pretty(c.phone);
      sendTexts(c.phone, smsLegal.getAttribute("data-consent-version"), function (msg) {
        $("sms-status").textContent = msg || "Your text signup did not go through. Try again here.";
      });
    }
    function joinFail(msg) {
      busy($("gift-join-submit"));
      $("gift-join-error").textContent = msg || "Something went wrong. Please try again.";
    }
    function signedIn(d) {
      if (!d || !d.ok || !d.user) { joinFail(d && d.error); return; }
      var u = d.user, name = String(u.first || "").trim();
      $("capture-email").value = u.email || "";
      if (u.first_order) store("uprise_promo_v1", CODE);
      tellCart();
      textSignup();
      $("gift-done-title").textContent = name ? "You're in, " + name + "." : "You're in.";
      root.classList.toggle("is-returning", !u.first_order);
      $("gift-done-note").hidden = !!u.first_order;
      step("done", "gift-done-title");
    }
    join.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var err = $("gift-join-error"), c = smsChoice(), data = { action: "register" };
      err.textContent = "";
      if (!join.checkValidity()) { join.reportValidity(); return; }
      if (typeof c === "string") { err.textContent = c; phone.focus(); return; }
      ["email", "first", "last", "password"].forEach(function (n) {
        var v = join.elements[n].value;
        data[n] = n === "password" ? v : v.trim();
      });
      busy($("gift-join-submit"), "Creating your account...");
      post("/api/account.php", data).then(signedIn, function () { joinFail("Network error. Please try again."); });
    });

    /* Step 3 */
    $("sms-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var d = usDigits($("sms-phone").value), note = $("sms-status"), btn = $("sms-submit");
      if (!d) { note.textContent = "Enter a 10-digit US mobile number."; $("sms-phone").focus(); return; }
      if (!$("sms-agree").checked) { note.textContent = "Check the box to get texts, or skip this step."; $("sms-agree").focus(); return; }
      note.textContent = "";
      btn.disabled = true;
      sendTexts(d, this.getAttribute("data-consent-version"), function (msg) {
        btn.disabled = false;
        note.textContent = msg || "Network error. Please try again.";
      });
    });

    // Google: its script loads when someone starts typing their email, and the button is drawn once step 2 is on screen.
    var gsi = "";
    function noGoogle() { gsi = "off"; $("gift-google").hidden = true; }
    function googleButton() {
      var box = $("gift-google-btn");
      if (moving || gsi !== "ready" || !box.clientWidth || box.firstChild) return;
      google.accounts.id.renderButton(box, {
        type: "standard", theme: "outline", size: "large", shape: "rectangular",
        text: "continue_with", logo_alignment: "center", width: Math.max(200, Math.min(400, Math.round(box.clientWidth)))
      });
    }
    function loadGoogle() {
      if (gsi) return;
      gsi = "loading";
      var s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onerror = noGoogle;
      s.onload = function () {
        if (!window.google || !google.accounts || !google.accounts.id) { noGoogle(); return; }
        google.accounts.id.initialize({
          client_id: CLIENT_ID, ux_mode: "popup", context: "signup",
          callback: function (resp) {
            $("gift-join-error").textContent = "";
            post("/api/account.php", { action: "google", credential: resp.credential })
              .then(signedIn, function () { joinFail("Google sign-in did not work. Please try again."); });
          }
        });
        gsi = "ready";
        googleButton();
      };
      document.head.appendChild(s);
    }
    mail.addEventListener("focus", loadGoogle);
    $("gift-form").addEventListener("submit", loadGoogle);

    /* When it opens: on the homepage once the researcher gate is passed, on the research articles once someone starts
       to read (Google marks pages down for covering them on arrival), anywhere else as soon as its pictures are in. */
    var pictures = Array.prototype.map.call(root.querySelectorAll("img"), function (i) { return i.decode().catch(function () {}); });
    var ready = Promise.race([Promise.all(pictures), new Promise(function (r) { setTimeout(r, 2500); })]);
    var enter = $("gate-enter");
    if (enter && store("uprise_gate_v1") !== "ok") {
      enter.addEventListener("click", function () { if (store("uprise_gate_v1") === "ok") open(); }); // app.js sets it first
    } else if (/^\/research\//.test(location.pathname) && !window.scrollY) {
      window.addEventListener("scroll", function () { ready.then(open); }, { once: true, passive: true });
    } else {
      ready.then(open);
    }
  }
})();
