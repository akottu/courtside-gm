/**
 * A browser page for component and hook tests (tests/ui/): happy-dom's `window`, `document` and the rest, as
 * globals, before React loads (react-dom decides at load whether it has a DOM). `scripts/test/run.ts` loads this
 * first in every tests/ui process (`--import`); tests/helpers/ui.tsx imports it too, so one file run by hand
 * (`npx tsx --test tests/ui/…`) gets it as well. Loading it twice does nothing the second time.
 */
import { GlobalRegistrator } from "@happy-dom/global-registrator";

if (!GlobalRegistrator.isRegistered) GlobalRegistrator.register({ url: "http://localhost:3000/" });

// Tells React this is a test, so updates outside act() are reported instead of passing silently.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
