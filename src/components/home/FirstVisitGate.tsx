import {
  CRAWLER,
  FIRST_DRAFT_PATH,
  FIRST_VISIT_ATTRIBUTE,
  FIRST_VISIT_HIDE_MS,
  LANDING_REFERRER_KEY,
  SESSION_KEY,
  TUTORIAL_SEEN_KEY,
  VISITED_KEY,
} from "@/domain/draft/firstDraft";

/**
 * Moves a first-time guest into their first draft before the home page loads at all: it runs while the page is
 * still arriving, before anything is drawn or any of the home page's JavaScript is fetched. If this browser could
 * be starting a first draft (the same test as startsFirstDraft), it marks the browser visited (as useFirstVisit
 * would), keeps where the visit came from (the draft page's referrer will be this page), hides the page and goes
 * to the draft, with the visit's own query (utm_source…) along. Should that fail, the page shows again after a
 * few seconds and useFirstVisit, React's, is the fallback.
 */
export default function FirstVisitGate() {
  const go = `l.setItem(${JSON.stringify(VISITED_KEY)},"1");l.setItem(${JSON.stringify(TUTORIAL_SEEN_KEY)},"1");try{if(document.referrer)sessionStorage.setItem(${JSON.stringify(LANDING_REFERRER_KEY)},document.referrer)}catch(e){}location.replace(${JSON.stringify(FIRST_DRAFT_PATH)}+(location.search?"&"+location.search.slice(1):""));`;
  const script = `try{var l=localStorage;if(l.getItem(${JSON.stringify(VISITED_KEY)})===null&&!location.hash.includes("access_token")&&!${CRAWLER.toString()}.test(navigator.userAgent)&&!Object.keys(l).some(function(k){return ${SESSION_KEY.toString()}.test(k)})){var h=document.documentElement;h.setAttribute(${JSON.stringify(FIRST_VISIT_ATTRIBUTE)},"");setTimeout(function(){h.removeAttribute(${JSON.stringify(FIRST_VISIT_ATTRIBUTE)})},${FIRST_VISIT_HIDE_MS});${go}}}catch(e){}`;
  return (
    <>
      <style>{`html[${FIRST_VISIT_ATTRIBUTE}] body{visibility:hidden}`}</style>
      <script dangerouslySetInnerHTML={{ __html: script }} />
    </>
  );
}
