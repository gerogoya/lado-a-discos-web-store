import { handle } from "./handler.js";
Deno.serve(request => handle(request, key => Deno.env.get(key), fetch));
