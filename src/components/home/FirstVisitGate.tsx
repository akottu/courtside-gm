import {
  CRAWLER,
  FIRST_VISIT_ATTRIBUTE,
  FIRST_VISIT_HIDE_MS,
  SESSION_KEY,
  VISITED_KEY,
} from "@/domain/draft/firstDraft";

/**
 * Keeps the home page from flashing before a first-time guest is moved into their first draft (useFirstVisit).
 * Runs while the page is still loading, before anything is drawn: if this browser could be starting a first draft
 * (the same test as startsFirstDraft), it hides the page until the move, or for a few seconds at most. The move
 * itself is React's (useFirstVisit), which also shows the page again whenever it stays.
 */
export default function FirstVisitGate() {
  const script = `try{var l=localStorage;if(l.getItem(${JSON.stringify(VISITED_KEY)})===null&&!location.hash.includes("access_token")&&!${CRAWLER.toString()}.test(navigator.userAgent)&&!Object.keys(l).some(function(k){return ${SESSION_KEY.toString()}.test(k)})){var h=document.documentElement;h.setAttribute(${JSON.stringify(FIRST_VISIT_ATTRIBUTE)},"");setTimeout(function(){h.removeAttribute(${JSON.stringify(FIRST_VISIT_ATTRIBUTE)})},${FIRST_VISIT_HIDE_MS})}}catch(e){}`;
  return (
    <>
      <style>{`html[${FIRST_VISIT_ATTRIBUTE}] body{visibility:hidden}`}</style>
      <script dangerouslySetInnerHTML={{ __html: script }} />
    </>
  );
}
