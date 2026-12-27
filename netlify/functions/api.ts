// @ts-expect-error — bundled during build via apps/api build:netlify
import { netlifyHandler } from "../../apps/api/dist/netlify.mjs";

export default netlifyHandler;